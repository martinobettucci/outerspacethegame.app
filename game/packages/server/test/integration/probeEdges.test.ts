/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { engineTravel, PROBE, HULLS, totalFuelUnits, hoverIdleFuelUPerDay } from '@atg/shared';
import { config } from '../../src/config.js';
import { registerPlayer } from '../../src/services/players.js';
import { startHarvest, stopHarvest } from '../../src/services/harvest.js';
import {
  anchorTransferFuel,
  cancelAnchorTransfer,
  transferFuel,
  fleet,
  moveShip,
  scoopProbeFuel,
  setProbeFuelOrder,
} from '../../src/services/ships.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { evalShipFuelTotal } from '../../src/sim/shipDrain.js';
import { createTestPool, staffTestHull, LUCK_PEPPER } from './helpers.js';
const timeScale = config.TIME_SCALE;
const day = 86_400_000 / timeScale;
const key = randomUUID();
let pool: pg.Pool, owner: string, home: string, now: number;
const one = async (q: string, args: unknown[] = []) => (await pool.query(q, args)).rows[0];
const vessel = (id: string) => one('SELECT * FROM ships WHERE id=$1', [id]);
const edge = async (nowMs: number) => {
  const result = await processDueEvents(pool, baseHandlers(timeScale), { nowMs, batchSize: 300 });
  expect(result.failed).toBe(0);
};
beforeAll(async () => {
  pool = await createTestPool();
  const p = await registerPlayer(pool, {
    displayName: 'Corona',
    politics: 'industrialist',
    email: key + '@test.local',
    password: 'Test-flight-47',
    universeSeed: key, luckPepper: LUCK_PEPPER,
  });
  owner = p.playerId;
  home = p.spawn.starterPlanetId;
  now = Date.now();
});
afterAll(() => pool.end());

const probe = async (
  x: number,
  level = 3,
  fuel: Record<string, number> = { cold: 1 },
  y = 5800,
  hover: string | null = null,
  hp = 50,
) => {
  const { id } = await one(
    `INSERT INTO ships(owner_id,hull_category,name,x,y,status,hover_body_id,probe_level,
   fuel, fuel_order,hull_hp,fuel_as_of) VALUES($1,'probe','Bistatic',$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
    [
      owner,
      x,
      y,
      hover ? 'hovering' : 'idle',
      hover,
      level,
      fuel,
      JSON.stringify(['hot', 'gas', 'cold']),
      hp,
      new Date(now),
    ],
  );
  // Arm real depletion events on every nonempty compartment.
  await pool.query('UPDATE ships SET fuel_rate_u_per_day=$2 WHERE id=$1', [
    id,
    -hoverIdleFuelUPerDay('probe', null, level),
  ]);
  await setProbeFuelOrder(pool, owner, id, ['hot', 'gas', 'cold'], now);
  return id as string;
};
const star = async (x: number, y = 5800) => {
  const { id } = await one(
    `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,star_fuel_stock,star_fuel_initial,star_fuel_as_of,r_nova)
    VALUES('star',$1,$2,$3,$1,'s','cold',1000,1000,$4,40) RETURNING id`,
    [randomUUID(), x, y, new Date(now)],
  );
  return id as string;
};
const ship = async (x: number, units = 10) => {
  const { id } = await one(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,engine_type,harvest_rig,survival,flee_armed)
    VALUES($1,'cargo','s','Shepherd',$2,5800,'idle',$3,'cold',true,$4,false) RETURNING id`,
    [owner, x, { cold: units }, { food_2: 2, water: 2, oxygen: 2 }],
  );
  await staffTestHull(pool, id);
  return id as string;
};
const snapshot = async (id: string, at: number) =>
  (await fleet(pool, owner, at)).find((s) => s.id === id)!;

it('settles two missed switches before fleet projection, reorder, transfer and departure', async () => {
  const mixed = { hot: 0.02, gas: 0.02, cold: 1 };
  const a = await probe(5400, 3, mixed),
    b = await probe(5420, 3, mixed),
    source = await probe(5440, 3, mixed);
  const target = await ship(5440.05);
  const later = now + 2 * day;
  const before = await snapshot(a, later);
  expect(before.fuelType).toBe('cold');
  expect(before.fuel.hot).toBeCloseTo(0, 10);
  expect(before.fuel.gas).toBeCloseTo(0, 10);
  expect(before.fuel.cold).toBeCloseTo(0.98, 10);
  await setProbeFuelOrder(pool, owner, a, ['cold', 'hot', 'gas'], later);
  expect(totalFuelUnits((await vessel(a)).fuel)).toBeCloseTo(0.98, 10);
  const flight = await moveShip(pool, owner, b, { x: 5421, y: 5800 }, { nowMs: later, timeScale });
  expect(flight.fuelBurned).toBeCloseTo(PROBE.burnUPerPc, 10);
  expect(totalFuelUnits((await vessel(b)).fuel)).toBeCloseTo(0.98 - flight.fuelBurned, 10);
  const line = await anchorTransferFuel(pool, owner, source, {
    toShipId: target,
    units: 2,
    nowMs: later,
    timeScale,
  });
  expect(line.unitsPlanned).toBeCloseTo(0.98, 10);
  await cancelAnchorTransfer(pool, owner, source, { nowMs: later, timeScale });
  expect(totalFuelUnits((await vessel(source)).fuel)).toBeCloseTo(0.98, 10);
});

it('prevents a terminally dry probe from cancelling its loss, even before the worker', async () => {
  await star(5620);
  const id = await probe(5621, 3, { hot: 0.01, gas: 0.01, cold: 0.01 });
  const end = now + day;
  await expect(setProbeFuelOrder(pool, owner, id, ['cold', 'gas', 'hot'], end)).rejects.toThrow(
    /exhausted/,
  );
  await expect(scoopProbeFuel(pool, owner, id, { nowMs: end + 1 })).rejects.toThrow(/exhausted/);
  await expect(moveShip(pool, owner, id, { x: 5623, y: 5800 }, { nowMs: end, timeScale })).rejects.toThrow(
    /exhausted/,
  );
  await edge(end + 2);
  expect(await vessel(id)).toBeUndefined();
  now += day * 3;
});

it('charges the correct idle amount after a mixed scoop and consumes the last HP on final collection', async () => {
  await star(5800);
  for (const level of [1, 3]) {
    const id = await probe(5802, level, { hot: 0.01, gas: 0.01, cold: 2 });
    const at = now + day;
    await scoopProbeFuel(pool, owner, id, { nowMs: at });
    const row = await vessel(id);
    expect(row.fuel.cold).toBeCloseTo(PROBE.tankU, 9);
    expect(totalFuelUnits(row.fuel)).toBeCloseTo(PROBE.tankU, 9);
    expect(evalShipFuelTotal(row, at + day)).toBeCloseTo(PROBE.tankU - (level === 1 ? 0.06 : 0.03), 8);
    expect(Number(row.hull_hp)).toBeCloseTo(PROBE.maxHp - PROBE.scoopHullDamage, 7);
    expect(
      await one(
        "SELECT id FROM events WHERE processed_at IS NULL AND kind='ship_fuel_out' AND payload->>'shipId'=$1",
        [id],
      ),
    ).toBeDefined();
  }
  const last = await probe(5804, 1, { cold: 1 }, 5800, null, PROBE.scoopHullDamage);
  await expect(scoopProbeFuel(pool, owner, last, { nowMs: now })).rejects.toThrow(/Confirm loss/);
  expect(Number((await vessel(last)).hull_hp)).toBe(PROBE.scoopHullDamage);
  expect((await scoopProbeFuel(pool, owner, last, { nowMs: now, acceptLoss:true })).destroyed).toBe(true);
  expect(await vessel(last)).toBeUndefined();
});

it('bills the home world once and leaves the probe full until the payer is exhausted', async () => {
  const { x, y } = await one('SELECT x,y FROM bodies WHERE id=$1', [home]);
  await star(Number(x) + 0.01, Number(y));
  await pool.query(
    `INSERT INTO planet_stock (body_id,resource,amount_t,rate_t_per_day,as_of) VALUES($1,'fuel_cold',15,0,$2)
    ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=15,rate_t_per_day=0,as_of=EXCLUDED.as_of`,
    [home, new Date(now)],
  );
  const id = await probe(Number(x), 1, { cold: 1 }, Number(y), home);
  await scoopProbeFuel(pool, owner, id, { nowMs: now });
  const row = await vessel(id);
  expect(Number(row.fuel_rate_u_per_day)).toBe(0);
  expect(evalShipFuelTotal(row, now + day)).toBe(PROBE.tankU);
  const local = await one("SELECT * FROM planet_stock WHERE body_id=$1 AND resource='fuel_cold'", [home]);
  expect(Number(local.rate_t_per_day)).toBeCloseTo(-PROBE.hoverUPerDay, 8);
});

it('keeps Stellar extraction, scooping, a supply hose and an anchor mutually exclusive in either order', async () => {
  const sun = await star(6260);
  const id = await probe(6261.5, 3, { cold: 40 }),
    receiver = await ship(6261),
    other = await ship(6261.3);
  const anchor = () =>
    anchorTransferFuel(pool, owner, id, { toShipId: receiver, units: 2, nowMs: now, timeScale });
  const start = () => startHarvest(pool, owner, receiver, sun, { nowMs: now });
  await anchor();
  await expect(scoopProbeFuel(pool, owner, id, { nowMs: now })).rejects.toThrow(/fuel line/);
  await expect(start()).rejects.toThrow(/fuel line/);
  await cancelAnchorTransfer(pool, owner, id, { nowMs: now, timeScale });
  await start();
  await expect(anchor()).rejects.toThrow(/stellar/);
  await expect(
    transferFuel(pool, owner, other, { toShipId: receiver, units: 1, nowMs: now }),
  ).rejects.toThrow(/stellar/);
  await expect(
    transferFuel(pool, owner, receiver, { toShipId: other, units: 1, nowMs: now }),
  ).rejects.toThrow(/stellar/);
  expect((await vessel(receiver)).harvesting_star_id).toBe(sun);
  await stopHarvest(pool, owner, receiver, { nowMs: now });
});

it('stops stellar billing at the original full edge and spends intervening idle drain before launch', async () => {
  const sun = await star(6820);
  const id = await ship(6821, HULLS.cargo_s.tankU - 0.01);
  const { yieldPerDay } = await startHarvest(pool, owner, id, sun, { nowMs: now });
  const { due_at } = await one(
    "SELECT due_at FROM events WHERE kind='harvest_full' AND processed_at IS NULL AND payload->>'shipId'=$1",
    [id],
  );
  const fullAt = due_at.getTime();
  const late = fullAt + day;
  const before = await snapshot(id, late);
  expect(totalFuelUnits(before.fuel)).toBeLessThanOrEqual(HULLS.cargo_s.tankU);
  // An attempted journey just below the maximum would fit an overfilled tank.
  await expect(
    moveShip(pool, owner, id, { x: 6821 + 240 / engineTravel('cargo', 'cold').burn, y: 5800 }, { nowMs: late, timeScale }),
  ).rejects.toMatchObject({ code: 'insufficient_resources' });
  expect((await vessel(id)).harvesting_star_id).toBe(sun);
  const flight = await moveShip(pool, owner, id, { x: 6827, y: 5800 }, { nowMs: late, timeScale });
  const fresh = await vessel(id);
  expect(fresh.harvesting_star_id).toBeNull();
  expect(fresh.fuel.cold).toBeCloseTo(
    HULLS.cargo_s.tankU - hoverIdleFuelUPerDay('cargo', 's') - flight.fuelBurned,
    7,
  );
  const after = await one('SELECT * FROM bodies WHERE id=$1', [sun]);
  expect(Number(after.star_fuel_stock)).toBeCloseTo(1000 - (yieldPerDay * (fullAt - now)) / day, 8);
  expect(Number(after.star_fuel_rate_u_per_day)).toBe(0);
});
