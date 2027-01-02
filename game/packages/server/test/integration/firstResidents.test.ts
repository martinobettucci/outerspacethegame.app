/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import {
  type Pyramid,
  reviewedDocket,
  settlerManifestTotal,
  weightedHeads,
  OXYGEN_PER_1000_PER_DAY,
} from '@atg/shared';
import { createTestPool, staffTestHull, readyTestHull, LUCK_PEPPER } from './helpers.js';
import { registerPlayer } from '../../src/services/players.js';
import { requestCharter, resolveCharter } from '../../src/services/charters.js';
import { bodyIntel } from '../../src/services/world.js';
import { foundHolding } from '../../src/services/firstResidents.js';
import { transferSettlers } from '../../src/services/colonization.js';
import { landShip } from '../../src/services/ships.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { placeBuilding, unlockNode, planetDetail } from '../../src/services/planets.js';
import { worldLot } from '../../src/services/exchangeInventory.js';
import { popDaily, survivalLow } from '../../src/sim/handlers.js';
import { config } from '../../src/config.js';
let pool: pg.Pool,
  owner: string,
  home: string,
  world: string,
  fumes: string,
  quiet: string,
  remote: string;
const group: Pyramid = { children: 40, actives: 120, seniors: 39 };
const single: Pyramid = { children: 0, actives: 1, seniors: 0 };
const row = async (id: string) => (await pool.query('SELECT * FROM bodies WHERE id=$1', [id])).rows[0];
async function transport(body: string, manifest: Pyramid) {
  const {
    rows: [ship],
  } = await pool.query(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,
   settlers,settlers_children,settlers_actives,settlers_seniors,settlers_origin_body_id)
   SELECT $1,'civil','m','Daybreak',x,y,'docked',id,$3,$4,$5,$6,$7 FROM bodies WHERE id=$2 RETURNING id`,
    [
      owner,
      body,
      settlerManifestTotal(manifest),
      manifest.children,
      manifest.actives,
      manifest.seniors,
      home,
    ],
  );
  await staffTestHull(pool, ship.id);
  await readyTestHull(pool, ship.id);
  return { shipId: ship.id as string, manifest };
}
beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: 'atmosphere-test@atg.local',
    displayName: 'Touchdown',
    password: 'Hold-steady-857',
    politics: 'industrialist',
    universeSeed: 'standstill', luckPepper: LUCK_PEPPER,
  });
  owner = a.playerId;
  home = a.spawn.starterPlanetId;
  const { docket } = await requestCharter(pool, owner, {
    requestId: randomUUID(),
    worlds: 5,
    minimumGrade: null,
  });
  const issued = await resolveCharter(pool, owner, reviewedDocket(docket), 'confirm');
  const ids = issued.docket.worlds.map((w) => w.id);
  world = ids[0]!;
  fumes = ids[1]!;
  quiet = ids[2]!;
  remote = ids[3]!;
  // Technical fixtures impose the three climates; the player proof uses the actual draw.
  await pool.query(
    "UPDATE bodies SET climate='cold',tiles=8,created_at=now()-interval '20 days' WHERE id=$1",
    [world],
  );
  await pool.query("UPDATE bodies SET climate='poison',tiles=0 WHERE id=$1", [fumes]);
  await pool.query("UPDATE bodies SET climate='temperate',tiles=8 WHERE id=$1", [quiet]);
});
afterAll(async () => {
  await pool?.end();
});
describe('First transported cohort at an empty title', () => {
  it('projects visibility and resources from one snapshot even if control changes while reading', async () => {
    const snapshot = await bodyIntel(pool, owner, remote, Date.now());
    expect(snapshot.tier).toBe(4);
    expect(snapshot.deposits?.length).toBeGreaterThan(0);
    let changed = false;
    // Pause after the authority query and change control on another physical
    // connection. An ordinary READ COMMITTED reader would return depleted
    // reserves together with rights observed before the transfer.
    const interleaved = new Proxy(pool, {
      get(target, key) {
        if (key !== 'connect') return Reflect.get(target, key);
        return async () => {
          const client = await target.connect();
          return new Proxy(client, {
            get(database, k) {
              if (k === 'release') return database.release.bind(database);
              if (k !== 'query') return Reflect.get(database, k);
              return async (sql: string, params?: unknown[]) => {
                const result = await database.query(sql, params);
                if (!changed && sql.includes('AS owner_name')) {
                  changed = true;
                  await pool.query(
                    `WITH moved AS (
               UPDATE bodies SET owner_id=NULL,x=101,y=129 WHERE id=$1 RETURNING id
             ) UPDATE deposits SET amount_t=0 WHERE body_id IN (SELECT id FROM moved)`,
                    [remote],
                  );
                }
                return result;
              };
            },
          });
        };
      },
    });
    const shown = await bodyIntel(interleaved, owner, remote, Date.now());
    expect(changed).toBe(true);
    expect(shown.ownerId).toBe(owner);
    expect(shown.deposits).toEqual(snapshot.deposits);
    await expect(bodyIntel(pool, owner, remote, Date.now())).rejects.toThrow();
  });
  it('ignores a stale population wake and keeps the last inhabited world', async () => {
    await combatTransaction(pool, (c) =>
      popDaily(c, { kind: 'pop_daily', id: '0', dueAt: new Date(), payload: { bodyId: world } }),
    );
    expect(await row(world)).toMatchObject({
      population: 0,
      owner_id: owner,
      awaiting_founders: true,
      colonized_at: null,
    });
    expect(await planetDetail(pool, owner, world)).toMatchObject({
      awaitingFounders: true,
      population: 0,
      embarkable: { children: 0, actives: 0, seniors: 0 },
    });
    await expect(unlockNode(pool, owner, world, 'mine')).rejects.toThrow('First disembark');
    await expect(placeBuilding(pool, owner, world, 'mine', 0)).rejects.toThrow('First disembark');
    const inhabited = (
      await pool.query('SELECT * FROM bodies WHERE owner_id=$1 AND NOT awaiting_founders', [owner])
    ).rows;
    expect(inhabited.length).toBeGreaterThanOrEqual(1);
    const lived = await row(home);
    // Assess after the real account bind, with empty titles as the only other properties.
    await combatTransaction(pool, async (c) => {
      await c.query(
        'UPDATE bodies SET owner_id=NULL WHERE owner_id=$1 AND id<>$2 AND NOT awaiting_founders',
        [owner, home],
      );
      const lot = await worldLot(c, lived, owner, Date.now() + 100 * 86400000);
      expect(lot.blocked).toBe('Keep at least one inhabited world.');
    });
  });
  it('rejects a poison landing through the ordinary physical port authority', async () => {
    const ship = await transport(fumes, single);
    await pool.query(
      "UPDATE ships SET status='hovering',docked_body_id=null,hover_body_id=$2 WHERE id=$1",
      [ship.shipId, fumes],
    );
    await expect(landShip(pool, owner, ship.shipId)).rejects.toThrow('Toxic');
    await expect(foundHolding(pool, owner, fumes, [ship])).rejects.toThrow('founding party');
    expect((await pool.query('SELECT status FROM ships WHERE id=$1', [ship.shipId])).rows[0].status).toBe(
      'hovering',
    );
  });
  it('rejects 199, stale or duplicate manifests, wrong locations and oxygen still aboard', async () => {
    const main = await transport(world, group),
      extra = await transport(world, single),
      other = await transport(quiet, single);
    await expect(foundHolding(pool, owner, world, [main])).rejects.toThrow('200');
    await expect(foundHolding(pool, owner, world, [main, main])).rejects.toThrow();
    await expect(
      foundHolding(pool, owner, world, [
        main,
        { ...extra, manifest: { children: 1, actives: 0, seniors: 0 } },
      ]),
    ).rejects.toThrow();
    await expect(foundHolding(pool, owner, world, [main, other])).rejects.toThrow();
    await expect(foundHolding(pool, owner, world, [main, extra])).rejects.toThrow('oxygen');
    const day = (weightedHeads({ ...group, actives: 121 }) * OXYGEN_PER_1000_PER_DAY) / 1000;
    await pool.query(
      "INSERT INTO planet_stock(body_id,resource,amount_t) VALUES($1,'oxygen',$2) ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=EXCLUDED.amount_t",
      [world, day - 0.001],
    );
    await expect(foundHolding(pool, owner, world, [main, extra])).rejects.toThrow('oxygen');
    expect((await row(world)).population).toBe(0);
    expect(
      (await pool.query('SELECT sum(settlers) n FROM ships WHERE docked_body_id=$1', [world])).rows[0].n,
    ).toBe('200');
    await pool.query("UPDATE planet_stock SET amount_t=$2 WHERE resource='oxygen' AND body_id=$1", [
      world,
      day,
    ]);
    const flyer = await transport(world, single);
    await pool.query(
      "UPDATE ships SET status='hovering',docked_body_id=NULL,docked_at=NULL,hover_body_id=$2 WHERE id=$1",
      [flyer.shipId, world],
    );
    const overhead = (await planetDetail(pool, owner, world)).foundingStock!.orbitOxygen;
    expect(overhead).toBeGreaterThan(0);
    await expect(foundHolding(pool, owner, world, [main, extra])).rejects.toThrow('oxygen');
    expect((await row(world)).population).toBe(0);
    await pool.query(
      "UPDATE planet_stock SET amount_t=$2,as_of=now() WHERE resource='oxygen' AND body_id=$1",
      [world, day + overhead],
    );
    const arrived = Date.now();
    const issued = await Promise.allSettled([
      foundHolding(pool, owner, world, [main, extra]),
      foundHolding(pool, owner, world, [extra, main]),
    ]);
    expect(issued.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const saved = await row(world);
    expect(saved).toMatchObject({
      owner_id: owner,
      awaiting_founders: false,
      population: 200,
      pop_children: 40,
      pop_seniors: 39,
    });
    expect(saved.colonized_at.getTime()).toBeGreaterThanOrEqual(arrived);
    expect(saved.pop_as_of).toEqual(saved.colonized_at);
    const events = await pool.query(
      `SELECT due_at FROM events WHERE kind='pop_daily' AND payload->>'bodyId'=$1 AND processed_at IS NULL`,
      [world],
    );
    expect(events.rowCount).toBe(1);
    expect(
      Math.abs(events.rows[0].due_at.getTime() - saved.pop_as_of.getTime() - 86400000 / config.TIME_SCALE),
    ).toBeLessThan(2);
    for (const table of ['tech_unlocks', 'buildings'])
      expect((await pool.query('SELECT 1 FROM ' + table + ' WHERE body_id=$1', [world])).rowCount).toBe(0);
    expect(
      (await pool.query("SELECT id FROM news_events WHERE kind='settled' AND body_id=$1", [world]))
        .rowCount,
    ).toBe(1);
    expect(
      (
        await pool.query(
          "SELECT id FROM ships WHERE docked_body_id=$1 AND settlers=0 AND status='docked'",
          [world],
        )
      ).rowCount,
    ).toBe(2);
    const late = await transport(world, single);
    await expect(
      transferSettlers(pool, owner, late.shipId, { ...single, direction: 'disembark' }),
    ).rejects.toThrow(/spaceport/);
    await expect(foundHolding(pool, owner, world, [late])).rejects.toThrow('founding party');
  });
  it('sends an automatic rescue past an unopened title and an owned Nox seam', async () => {
    const base = await row(home),
      now = Date.now();
    await pool.query('UPDATE bodies SET x=$2,y=$3 WHERE id=$1', [fumes, base.x + 4, base.y]);
    await pool.query('UPDATE bodies SET x=$2,y=$3 WHERE id=$1', [quiet, base.x + 6, base.y]);
    const {
      rows: [ship],
    } = await pool.query(
      `UPDATE ships SET status='hovering',x=$2,y=$3,docked_body_id=NULL,docked_at=NULL,
     hover_body_id=$4,flee_armed=true,fuel_rate_u_per_day=0,cargo='{}',fuel=jsonb_build_object(engine_type,60)
     WHERE owner_id=$1 AND hull_category='cargo' RETURNING id`,
      [owner, base.x + 4, base.y, fumes],
    );
    await combatTransaction(pool, (c) =>
      survivalLow(config.TIME_SCALE)(c, {
        kind: 'survival_low',
        id: '0',
        dueAt: new Date(now),
        payload: { shipId: ship.id },
      }),
    );
    expect(
      (await pool.query('SELECT status,dest_body_id FROM ships WHERE id=$1', [ship.id])).rows[0],
    ).toMatchObject({ status: 'transit', dest_body_id: home });
  });
  it('allows the ordinary one-transport landing without oxygen on a mild surface', async () => {
    const hull = await transport(quiet, { ...group, seniors: 40 });
    expect((await foundHolding(pool, owner, quiet, [hull])).residents).toBe(200);
    expect((await row(quiet)).awaiting_founders).toBe(false);
  });
});
