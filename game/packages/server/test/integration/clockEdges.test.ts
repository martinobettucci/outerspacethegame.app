/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { CRUSADER, CREW_OXYGEN_PER_DAY, HULLS, harvestYieldPerDay, hoverIdleFuelUPerDay, JUNK_DECAY_KEEP_PER_DAY } from '@atg/shared';
import { config } from '../../src/config.js';
import { registerPlayer } from '../../src/services/players.js';
import { startHarvest, stopHarvest } from '../../src/services/harvest.js';
import { moveShip, provisionShip, refuelShip } from '../../src/services/ships.js';
import { depositJunkAt } from '../../src/services/junk.js';
import { loadProductionSnapshot, recomputePlanetRates } from '../../src/sim/rebase.js';
import { enqueue, processDueEvents } from '../../src/sim/events.js';
import { rebaseShipSurvival } from '../../src/sim/shipDrain.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool, staffTestHull, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool, owner: string, home: string, now: number;
const clock = config.TIME_SCALE;
const day = 86_400_000 / clock;
const run = randomUUID();
const one = async (q: string, args: unknown[] = []) => (await pool.query(q, args)).rows[0];
const vessel = (id: string) => one('SELECT * FROM ships WHERE id=$1', [id]);
const processAt = async (nowMs: number) => {
  const result = await processDueEvents(pool, baseHandlers(clock), { nowMs, batchSize: 300 });
  expect(result.failed).toBe(0);
};
const tx = async (fn: (c: pg.PoolClient) => Promise<unknown>) => {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await fn(c);
    await c.query('COMMIT');
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
};
beforeAll(async () => {
  pool = await createTestPool();
  const player = await registerPlayer(pool, {
    displayName: 'Timekeeper',
    politics: 'industrialist',
    email: run + '@test.local',
    password: 'Test-flight-47',
    universeSeed: run, luckPepper: LUCK_PEPPER,
  });
  owner = player.playerId;
  home = player.spawn.starterPlanetId;
  now = Date.now();
});
afterAll(() => pool.end());

const create = async (x: number, units = 20) => {
  const { id } = await one(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,engine_type,harvest_rig,survival,flee_armed)
   VALUES($1,'cargo','s','Quill',$2,5050,'idle',$3,'cold',true,$4,false) RETURNING id`,
    [owner, x, { cold: units }, { food_2: 1, water: 1, oxygen: 1 }],
  );
  await staffTestHull(pool, id);
  return id as string;
};

it('preserves depletion after the last extractor stops on a late worker, including a full tank at the same instant', async () => {
  for (const delta of [-1, 0, 1]) {
    const x = 6000 + delta * 350;
    // At 3600x this is 120.3 ms. Include a fractional crossing at 1x.
    const ms = Math.floor(0.005 * day) + 0.3;
    const due = now + Math.ceil(ms);
    const yieldU = harvestYieldPerDay(1);
    const { id: star } = await one(
      `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,star_fuel_stock,star_fuel_initial,
        star_fuel_as_of,r_nova) VALUES('star',$1,$2,5050,$1,'s','cold',$3,1000,$4,40) RETURNING id`,
      [run + delta, x, (yieldU * ms) / day, new Date(now)],
    );
    const id = await create(
      x + 1,
      HULLS.cargo_s.tankU - ((yieldU - hoverIdleFuelUPerDay('cargo', 's')) * ms) / day,
    );
    await startHarvest(pool, owner, id, star, { nowMs: now });
    const { rows } = await pool.query(
      `SELECT kind,due_at FROM events WHERE processed_at IS NULL AND (payload->>'bodyId'=$1
        OR payload->>'shipId'=$2) AND kind IN ('star_supernova','harvest_full')`,
      [star, id],
    );
    expect(rows).toHaveLength(2);
    for (const ev of rows) expect(ev.due_at.getTime()).toBe(due);
    if (delta < 0) {
      await stopHarvest(pool, owner, id, { nowMs: due + delta });
    } else {
      await expect(stopHarvest(pool, owner, id, { nowMs: due + delta })).rejects.toThrow(/telemetry/);
      await expect(
        moveShip(pool, owner, id, { x: x + 23, y: 5050 }, { nowMs: due + delta, timeScale: clock }),
      ).rejects.toThrow(/telemetry/);
    }
    await processAt(due + 2);
    const sun = await one('SELECT * FROM bodies WHERE id=$1', [star]);
    if (delta < 0) {
      expect(Number(sun.star_fuel_stock)).toBeGreaterThan(0);
      expect(Number(sun.star_fuel_rate_u_per_day)).toBe(0);
      expect((await vessel(id)).status).toBe('idle');
    } else {
      expect(sun).toBeUndefined();
      expect(await vessel(id)).toBeUndefined();
    }
    now = due + 5;
  }
});

it('catches a crossing with both endpoints outside, attached craft included, and spares the grazing trajectory', async () => {
  const { id } = await one(
    `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,star_fuel_stock,star_fuel_initial,
    star_fuel_as_of,r_nova) VALUES('star',$1,7300,5050,$1,'s','cold',0,1000,$2,40) RETURNING id`,
    [run + '-nova', new Date(now)],
  );
  const exposed = await create(7240),
    spared = await create(7240),
    guest = await create(7240);
  await pool.query(
    `UPDATE ships SET status='transit',origin_x=7240,dest_x=7360,origin_y=5050,dest_y=5050,
    departed_at=$2,arrives_at=$3 WHERE id=ANY($1::uuid[])`,
    [[exposed, spared], new Date(now - 5000), new Date(now + 5000)],
  );
  await pool.query('UPDATE ships SET y=5090,origin_y=5090,dest_y=5090 WHERE id=$1', [spared]);
  // Only a Crusader carries another hull.
  await pool.query("UPDATE ships SET crusader_infra=$2,crusader_items='{}',crusader_stock='{}' WHERE id=$1", [exposed, CRUSADER.infra]);
  await pool.query("UPDATE ships SET status='docked',follow_ship_id=$2 WHERE id=$1", [guest, exposed]);
  await tx((c) => enqueue(c, 'star_supernova', new Date(now), { bodyId: id }));
  await processAt(now + 1);
  expect(await vessel(exposed)).toBeUndefined();
  expect(await vessel(guest)).toBeUndefined();
  expect((await vessel(spared)).status).toBe('transit');
});

it('uses the game day, not the wall day, for a second deposit into a junk field', async () => {
  await tx(async (c) => {
    await depositJunkAt(c, 8600, 4800, 100, now - day);
    await depositJunkAt(c, 8600, 4800, 10, now);
  });
  const result = await one(
    'SELECT amount_t FROM junk_fields WHERE x>=8600 AND x<8601 AND y>=4800 AND y<4801',
  );
  expect(Number(result.amount_t)).toBeCloseTo(100 * JUNK_DECAY_KEEP_PER_DAY + 10, 8);
});

it('does not let a late command or rescheduled planetary service erase an oxygen death', async () => {
  for (const delta of [-1, 0, 1]) {
    const id = await create(9100 + delta * 5);
    const due = now + Math.ceil(day / 20);
    const tank = { food_2: 1, water: 1, oxygen: CREW_OXYGEN_PER_DAY / 20 };
    await tx(async (c) => {
      const {
        rows: [s],
      } = await c.query(
        `UPDATE ships SET status='hovering',hover_body_id=$2,
         survival=$3,survival_as_of=$4 WHERE id=$1 RETURNING *`,
        [id, home, tank, new Date(now)],
      );
      await rebaseShipSurvival(c, s, now);
    });
    const alarm = await one(
      "SELECT due_at FROM events WHERE kind='survival_out' AND payload->>'shipId'=$1 AND processed_at IS NULL",
      [id],
    );
    expect(alarm.due_at.getTime()).toBe(due);
    const t = due + delta;
    if (delta < 0) {
      const res = await provisionShip(pool, owner, id, { nowMs: t });
      expect(res.loaded.oxygen).toBeGreaterThan(0);
    } else {
      await expect(provisionShip(pool, owner, id, { nowMs: t })).rejects.toThrow(/expired/);
      await expect(refuelShip(pool, owner, id, { nowMs: t })).rejects.toThrow(/expired/);
      await expect(
        moveShip(pool, owner, id, { x: 9115, y: 5050 }, { nowMs: t, timeScale: clock }),
      ).rejects.toThrow(/expired/);
      await tx((c) => recomputePlanetRates(c, home, t));
    }
    await processAt(due + 2);
    const hull = await vessel(id);
    if (delta < 0) {
      expect(hull.owner_id).toBe(owner);
      expect(hull.survival.oxygen).toBeGreaterThan(0);
    } else {
      expect(hull.status).toBe('derelict');
      expect(hull.survival.oxygen).toBeCloseTo(0, 10);
      expect(hull.survival.water).toBeCloseTo(1 - 0.001 / 20, 8);
    }
    now = due + 6;
  }
});

it('launches the armed return from the arrival point when the threshold passed in transit', async () => {
  // A lucky account owns several homes. Launch east from the
  // easternmost one: all other refuges are necessarily farther away.
  const base=await one("SELECT id,x,y FROM bodies WHERE owner_id=$1 AND body_type='planet' ORDER BY x DESC,id LIMIT 1",[owner]);
  const x = Number(base.x),
    y = Number(base.y);
  const id = await create(x, 60);
  await pool.query(`UPDATE ships SET y=$2,survival=$3,flee_armed=true WHERE id=$1`, [
    id,
    y,
    { water: 1, food_2: 0.00375, oxygen: 1 },
  ]);
  const flight = await moveShip(pool, owner, id, { x: x + 12, y }, { nowMs: now, timeScale: clock });
  const due = flight.arrivesAt.getTime();
  expect(due - now).toBeCloseTo(day / 2, 1);
  await processAt(due);
  const returning = await vessel(id);
  expect(returning.status).toBe('transit');
  expect(returning.dest_body_id).toBe(base.id);
  expect(returning.departed_at.getTime()).toBe(due);
  expect(returning.arrives_at.getTime() - due).toBeCloseTo(day / 2, 1);
  await processAt(due + day / 2);
  const atHome = await vessel(id);
  expect(atHome.status).toBe('hovering');
  expect(atHome.hover_body_id).toBe(base.id);
  now = due + day / 2 + 1;
});

it('binds one timer and the standard fitting to each of two identical carrier names on a catch-up tick', async () => {
  const name = 'Cutter ' + run.slice(0, 5);
  const earlier = await create(8700);
  await pool.query('UPDATE ships SET name=$2,created_at=$3 WHERE id=$1', [earlier, name, new Date(now)]);
  await tx(async (c) => {
    for (let i = 0; i < 2; ++i)
      await enqueue(c, 'ship_built', new Date(now), {
        planetId: home,
        playerId: owner,
        name,
        category: 'combat',
        size: 'l',
        engine: 'cold',
      });
  });
  await processAt(now);
  expect((await vessel(earlier)).accessories).toEqual([]);
  const built = await pool.query("SELECT * FROM ships WHERE name=$1 AND hull_size='l'", [name]);
  expect(built.rows).toHaveLength(2);
  for (const ship of built.rows) {
    expect(ship.accessories).toContain('metamorphic_hull');
    expect(ship.created_at.getTime()).toBe(now);
    const check = await pool.query(
      "SELECT due_at FROM events WHERE kind='crusader_daily' AND payload->>'shipId'=$1 AND processed_at IS NULL",
      [ship.id],
    );
    expect(check.rows).toHaveLength(1);
    expect(check.rows[0].due_at.getTime()).toBe(now + day);
  }
  const mobile = built.rows[0];
  const count = (p: Record<string, number>) => p.actives! + p.children! + p.seniors!;
  const baseline = count(mobile.crusader_pop);
  await pool.query(`UPDATE ships SET crusader_stock='{"water":0,"food_1":100,"oxygen":10}' WHERE id=$1`, [
    mobile.id,
  ]);
  await processAt(now + day);
  const affected = await vessel(mobile.id);
  const survivors = count(affected.crusader_pop);
  expect(survivors / baseline).toBeGreaterThan(0.6);
  expect(survivors / baseline).toBeLessThan(0.72);
  // The dry day already counts, so the last crew die three days after it began.
  expect(Number(affected.crusader_pop.clock_deadlines.water)).toBe(now + 3 * day);
});

/** @verifies docs/BACKLOG.md#O6-27 | docs/DESIGN_GUIDE.md §3.3b | docs/DAT.md §14 */
it('schedules the storage halt from ready goods and pooled reserves together', async () => {
  const start = now + 40 * day;
  await tx(async (c) => {
    await c.query('DELETE FROM planet_stock WHERE body_id=$1', [home]);
    await c.query(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config)
       VALUES($1,'market',2,9,'active',0,$2)`,
      [home, { slots: [{ mode: 'amm', pool: { x: 'gold', y: 'steel_h', rx: 60, ry: 40, shares: {} } }] }],
    );
    await c.query(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,recipe)
       VALUES($1,'mine',1,8,'active',40,'extract:ore')`, [home]);
    await c.query('UPDATE deposits SET as_of=$2 WHERE body_id=$1', [home, new Date(start)]);
    await recomputePlanetRates(c, home, start);
  });
  await tx(async (c) => {
    const empty = await loadProductionSnapshot(c, home, start);
    // One pooled hundred short of the first brake, once ready stock is added.
    const ready = empty!.storageCapT * 0.7 - 110;
    await c.query(
      `INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,'ore',$2,$3)
       ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=$2,as_of=$3`, [home, ready, new Date(start)]);
    const snap = await recomputePlanetRates(c, home, start);
    expect(snap!.pooledT).toBe(100);
    const rate = Object.values(snap!.rates.stockRates).reduce((n, r) => n + (r ?? 0), 0);
    expect(rate).toBeGreaterThan(0);
    const { rows: [edge] } = await c.query(
      `SELECT due_at FROM events WHERE processed_at IS NULL AND kind='stock_edge' AND payload->>'bodyId'=$1`, [home]);
    const total = Object.values(snap!.stocks).reduce((n, r) => n + (r ?? 0), 0) + 100;
    const expected = start + ((snap!.storageCapT * 0.7 - total) / rate) * day;
    expect(edge).toBeDefined();
    expect(Math.abs(new Date(edge.due_at).getTime() - expected)).toBeLessThanOrEqual(2);
  });
});
