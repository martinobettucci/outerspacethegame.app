/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ENGINE_TRAVEL, HULLS, HULL_WEAR_FRACTION_PER_DAY, PROBE, type EngineType } from '@atg/shared';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';
import { config } from '../../src/config.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { fleet, moveShip } from '../../src/services/ships.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
const timeScale = config.TIME_SCALE;
const day = gameDaysToRealMs(1, timeScale);
const engines = Object.entries(ENGINE_TRAVEL) as [EngineType, (typeof ENGINE_TRAVEL)[EngineType]][];

/** A small freighter of the given engine, tanked with the fuel this engine burns. */
async function trial(engine: EngineType) {
  const s = new CombatSite(pool);
  const captain = await s.player();
  const id = await s.ship(captain, 'Runner', { category: 'cargo', size: 's', crew: 1 });
  await pool.query('UPDATE ships SET engine_type=$2,fuel=$3 WHERE id=$1', [id, engine, { [engine]: 50 }]);
  const hull = async () => (await s.row('SELECT * FROM ships WHERE id=$1', [id]))!;
  const fly = (dx: number, dy = 0, nowMs = s.now) =>
    moveShip(pool, captain, id, { x: s.x + dx, y: s.y + dy }, { nowMs, timeScale });
  return { s, captain, id, hull, fly };
}

describe.each(engines)('a freighter with a %s engine', (engine, effect) => {
  it('takes its engine effect once on arrival, on the bill and on the return estimate', async () => {
    const { s, captain, id, hull, fly } = await trial(engine);
    const r = await fly(24);
    expect(r.fuelBurned).toBeCloseTo(24 * HULLS.cargo_s.burnUPerPc * effect.burn, 9);
    expect(r.arrivesAt.getTime()).toBe(s.now + Math.ceil((day * 24) / (HULLS.cargo_s.speedPcPerDay * effect.speed)));
    expect((await hull()).fuel[engine]).toBeCloseTo(50 - r.fuelBurned, 9);
    const seen = (await fleet(pool, captain, s.now)).find((v) => v.id === id)!;
    expect(seen.engineType).toBe(engine);
    await s.edge('ship_arrival', { shipId: id });
    expect(await hull()).toMatchObject({ status: 'idle', x: s.x + 24 });
  });

  it('settles the wear of a crossing on each half of a turned course, once', async () => {
    const { s, id, hull, fly } = await trial(engine);
    await pool.query(
      `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,r_nova,star_fuel_initial,star_fuel_stock)
         VALUES ('star','Sol',$1,$2,$3,'s','hot',16,1000,1000)`, [s.x + 12, s.y, randomUUID()],
    );
    const first = await fly(24);
    const at = Math.round((s.now + first.arrivesAt.getTime()) / 2);
    const hp = HULLS.cargo_s.armorHp;
    // The field reaches 8 pc on both sides of the star.
    const toll = (hp * HULL_WEAR_FRACTION_PER_DAY * effect.wear * 8) / (HULLS.cargo_s.speedPcPerDay * effect.speed);
    await fly(12, 24, at);
    expect((await hull()).hull_hp).toBeCloseTo(hp - toll, 3);
    await s.edge('ship_arrival', { shipId: id });
    expect((await hull()).hull_hp).toBeCloseTo(hp - 2 * toll, 3);
  });
});

it('leaves a probe and the personal ship at their published values', async () => {
  const s = new CombatSite(pool);
  const captain = await s.player();
  const home = await s.planet(captain), away = await s.planet(captain, { dx: 30 });
  const probe = await s.ship(captain, 'Scout', { category: 'probe' });
  const sovereign = await s.ship(captain, 'Sovereign', { category: 'personal', dock: home, fuel: 0 });
  // Away from the other world: a world on the line adds a day (O2.47).
  const scout = await moveShip(pool, captain, probe, { x: s.x, y: s.y + 60 }, { nowMs: s.now, timeScale });
  expect(scout.fuelBurned).toBeCloseTo(60 * PROBE.burnUPerPc, 9);
  expect(scout.arrivesAt.getTime()).toBe(s.now + Math.ceil((day * 60) / PROBE.speedPcPerDay));
  const visit = await moveShip(pool, captain, sovereign, { bodyId: away }, { nowMs: s.now, timeScale });
  expect(visit.arrivesAt.getTime()).toBe(s.now + Math.ceil((day * 30) / HULLS.civil_s.speedPcPerDay));
});

it('keeps the arrival and the receipt of a ship that already flew before the rule', async () => {
  const { s, id, hull, fly } = await trial('hot');
  // The leg as the previous release wrote it: neutral speed and neutral burn.
  const promised = new Date(s.now + (day * 24) / HULLS.cargo_s.speedPcPerDay);
  const legId = randomUUID();
  await pool.query(
    `UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x+24,dest_y=y,departed_at=$2,arrives_at=$3,
        fuel='{"hot":44}',flight_leg=$4 WHERE id=$1`,
    [id, new Date(s.now), promised, { id: legId, draws: [{ grade: 'hot', units: 6 }] }],
  );
  const flying = await hull();
  expect(flying.arrives_at).toEqual(promised);
  const at = s.now + (promised.getTime() - s.now) / 4;
  const turned = await fly(6, 12, at);
  expect(turned.turn).toMatchObject({ x: s.x + 6, y: s.y });
  expect(turned.turn!.unburned.hot).toBeCloseTo(4.5, 9);
  expect(turned.arrivesAt.getTime() - at).toBeCloseTo((day * 12) / (HULLS.cargo_s.speedPcPerDay * ENGINE_TRAVEL.hot.speed), -1);
});
