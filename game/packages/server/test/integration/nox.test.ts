/** @verifies docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import { afterAll, beforeAll, beforeEach, describe, it, expect } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { type NoxWork, NOX_MATERIAL, NOX_PULL_HOURS, noxWearPerDay } from '@atg/shared';
import { shipFuelOut, survivalLow } from '../../src/sim/handlers.js';
import { config } from '../../src/config.js';
import { moveShip, transferFuel } from '../../src/services/ships.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';
import { registerPlayer } from '../../src/services/players.js';
import { startWinch, stopWinch, noxPull } from '../../src/services/nox.js';
import { gameHoursMs } from '../../src/services/combatRules.js';
import { exchangeTransaction } from '../../src/services/exchangeBase.js';
import { evalShipHull } from '../../src/sim/shipDrain.js';

let pool: pg.Pool, world: string, now: number;
const run = randomUUID(),
  step = gameHoursMs(NOX_PULL_HOURS);
type Captain = { player: string; ship: string; home: string };
let a: Captain, b: Captain;
async function captain(tag: string) {
  const { playerId, spawn } = await registerPlayer(pool, {
    email: tag + '-' + run + '@test.local',
    password: 'seam-check-83',
    displayName: tag,
    politics: 'industrialist',
    universeSeed: run, luckPepper: LUCK_PEPPER,
  });
  return { player: playerId, ship: spawn.cargoShipId, home: spawn.starterPlanetId };
}
beforeAll(async () => {
  pool = await createTestPool();
  a = await captain('NoxOne');
  b = await captain('NoxTwo');
  world = (
    await pool.query(
      `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles)
 VALUES('planet','Upper haze',0,0,$1,'s','poison','F',0) RETURNING id`,
      [randomUUID()],
    )
  ).rows[0].id;
  await pool.query('INSERT INTO deposits(body_id,resource,initial_t,amount_t) VALUES($1,$2,30,30)', [
    world,
    NOX_MATERIAL,
  ]);
});
afterAll(() => pool.end());
async function onStation({ player, ship }: Captain) {
  await pool.query(
    `UPDATE ships SET status='hovering',x=0,y=0,docked_body_id=NULL,docked_at=NULL,
 hover_body_id=$2,owner_id=$3,harvest_rig=true,accessories='["harvest_rig"]'::jsonb,nox_work=NULL,
 fuel_rate_u_per_day=0, cargo='{}',fuel=jsonb_build_object(engine_type,60),hull_hp=NULL,hull_as_of=NULL,
 hull_wear_hp_per_day=0,shield_radio=false WHERE id=$1`,
    [ship, world, player],
  );
}
async function inspect({ ship } = a) {
  return (await pool.query('SELECT * FROM ships WHERE id=$1', [ship])).rows[0];
}
async function left() {
  return (await pool.query('SELECT amount_t FROM deposits WHERE body_id=$1', [world])).rows[0].amount_t;
}
async function begin(c: Captain = a, tonnes = 2, at = now) {
  return (await startWinch(pool, c.player, c.ship, world, tonnes, at)).work;
}
async function wake(work: NoxWork, captain = a, due = work.due) {
  await exchangeTransaction(pool, (c) =>
    noxPull(c, {
      id: randomUUID(),
      kind: 'nox_pull',
      dueAt: new Date(due),
      payload: { shipId: captain.ship, run: work.id },
    }),
  );
}
beforeEach(async () => {
  await pool.query('UPDATE deposits SET amount_t=30,as_of=now() WHERE body_id=$1', [world]);
  await onStation(a);
  await onStation(b);
  now = Date.now() + 1000;
});
describe('Nox extraction', () => {
  it('respects control, station, rig, provision, idle cargo and kg precision', async () => {
    await expect(startWinch(pool, b.player, a.ship, world, 1, now)).rejects.toMatchObject({
      code: 'not_found',
    });
    await expect(startWinch(pool, a.player, a.ship, a.home, 1, now)).rejects.toThrow();
    for (const t of [NaN, Infinity, -2, 0, 0.0001, 0.0011, 3.01])
      await expect(begin(a, t)).rejects.toThrow();
    for (const set of [
      'harvest_rig=false',
      'x=x+0.1',
      "fuel='{}'",
      'cargo=\'{"ore":2.1}\'',
      "status='idle',hover_body_id=NULL",
    ]) {
      await pool.query('UPDATE ships SET ' + set + ' WHERE id=$1', [a.ship]);
      await expect(begin(a, 1)).rejects.toThrow();
      await onStation(a);
    }
    expect(await left()).toBe(30);
    expect((await inspect()).nox_work).toBeNull();
  });
  it('pays exactly once per due pull, follows effective time and keeps a last partial tonne', async () => {
    const work = await begin(a, 1.075);
    expect(work.due).toBe(now + step);
    expect(work).not.toHaveProperty('owner');
    await expect(begin()).rejects.toThrow();
    await wake(work, a, work.due - 1);
    expect((await inspect()).cargo).toEqual({});
    await expect(stopWinch(pool, a.player, a.ship, work.id, work.due)).rejects.toThrow();
    await wake(work);
    await wake(work);
    const s = await inspect();
    expect(s.cargo).toEqual({ crystal_nox: 1 });
    expect(s.nox_work).toMatchObject({
      id: work.id,
      delivered: 1,
      started: work.due,
      due: now + 2 * step,
    });
    await wake(s.nox_work);
    await wake(s.nox_work);
    const end = await inspect();
    expect(end.nox_work).toBeNull();
    expect(end.cargo[NOX_MATERIAL]).toBeCloseTo(1.075);
    expect(await left()).toBeCloseTo(28.925);
    expect(end.hull_as_of.getTime()).toBe(now + 2 * step);
  });
  it('manual stop settles only elapsed dose and invalidates the cancelled wake, even after restart', async () => {
    const w = await begin();
    const { maxHp } = evalShipHull(await inspect(), now);
    await expect(stopWinch(pool, b.player, a.ship, w.id, now + 1)).rejects.toThrow();
    await expect(stopWinch(pool, a.player, a.ship, randomUUID(), now + 1)).rejects.toThrow();
    const time = now + Math.floor(step / 2);
    expect(await stopWinch(pool, a.player, a.ship, w.id, time)).toEqual({ delivered: 0 });
    const parked = await inspect();
    const hp = maxHp - (((noxWearPerDay(maxHp, false) * NOX_PULL_HOURS) / 24) * (time - now)) / step;
    expect(parked.hull_hp).toBeCloseTo(hp, 5);
    expect(evalShipHull(parked, now + step * 4).hp).toBeCloseTo(hp, 5);
    const second = await begin(a, 1, time);
    await wake(w);
    expect((await inspect()).nox_work.id).toBe(second.id);
    await wake(second);
    expect(await left()).toBe(29);
  });
  it('radio adaptation avoids the dose, and a multi-pull stop keeps only received mass', async () => {
    await pool.query('UPDATE ships SET shield_radio=true WHERE id=$1', [a.ship]);
    const w = await begin();
    const { maxHp } = evalShipHull(await inspect(), now);
    await wake(w);
    expect(await stopWinch(pool, a.player, a.ship, w.id, w.due + 1)).toEqual({ delivered: 1 });
    const s = await inspect();
    expect(s.hull_hp).toBe(maxHp);
    expect(s.cargo[NOX_MATERIAL]).toBe(1);
  });
  it('serialises two simultaneous pay-outs against the very last crystals', async () => {
    await pool.query('UPDATE deposits SET amount_t=1.25 WHERE body_id=$1', [world]);
    const [one, two] = await Promise.all([begin(a), begin(b)]);
    await Promise.all([wake(one), wake(two, b)]);
    const ships = await Promise.all([inspect(a), inspect(b)]);
    expect(ships.map((s) => s.cargo[NOX_MATERIAL]).sort()).toEqual([0.25, 1]);
    expect(await left()).toBe(0);
    for (const s of ships) {
      expect(s.nox_work).toBeNull();
      expect(evalShipHull(s, now + 2 * step).hp).toBeCloseTo(s.hull_hp, 7);
    }
    await expect(begin(a, 1, now + 3 * step)).rejects.toThrow();
    expect((await inspect()).nox_work).toBeNull();
    expect((await inspect(b)).nox_work).toBeNull();
  });
  it('shares no space with unrelated cargo and rechecks just before crediting', async () => {
    const w = await begin();
    await pool.query(`UPDATE ships SET cargo='{"water":1.1,"crystal_nox":0.83}' WHERE id=$1`, [a.ship]);
    await wake(w);
    expect((await inspect()).cargo).toEqual({ water: 1.1, crystal_nox: 1 });
    expect((await inspect()).nox_work).toBeNull();
    expect(await left()).toBeCloseTo(29.83);
  });
  it('leaving, losing the rig or changing owner irrevocably revokes pending work', async () => {
    for (const set of ["status='idle',hover_body_id=NULL", 'harvest_rig=false', 'owner_id=NULL']) {
      const w = await begin();
      await pool.query('UPDATE ships SET ' + set + ' WHERE id=$1', [a.ship]);
      expect((await inspect()).nox_work).toBeNull();
      await wake(w);
      expect(await left()).toBe(30);
      await onStation(a);
    }
  });
  it('the loss of a source or a more recent combat basis stops a delayed wake', async () => {
    const w = await begin();
    await pool.query('UPDATE bodies SET config=config || \'{"annihilated":true}\'::jsonb WHERE id=$1', [
      world,
    ]);
    await wake(w);
    expect((await inspect()).nox_work).toBeNull();
    await pool.query("UPDATE bodies SET config=config-'annihilated' WHERE id=$1", [world]);
    const second = await begin(a, 1, w.due + 1);
    await pool.query('UPDATE ships SET hull_as_of=$2 WHERE id=$1', [a.ship, new Date(second.due + 10)]);
    await wake(second);
    expect((await inspect()).nox_work).toBeNull();
    expect(await left()).toBe(30);
  });
});
describe('Nox safety interlocks', () => {
  async function interrupt(kind: 'survival_low' | 'ship_fuel_out', at: number) {
    const fn = kind === 'survival_low' ? survivalLow(config.TIME_SCALE) : shipFuelOut;
    return exchangeTransaction(pool, (c) =>
      fn(c, { id: randomUUID(), kind, payload: { shipId: a.ship }, dueAt: new Date(at) }),
    );
  }
  it('stranding halfway pays half the dose even when the wake arrives later', async () => {
    const at = now + Math.floor(step / 2);
    const { maxHp } = evalShipHull(await inspect(), now);
    const work = await begin();
    await pool.query("UPDATE ships SET fuel='{}',fuel_rate_u_per_day=-.2,fuel_as_of=$2 WHERE id=$1", [
      a.ship,
      new Date(at),
    ]);
    await interrupt('ship_fuel_out', at);
    await wake(work);
    const s = await inspect();
    expect(s.status).toBe('stranded');
    expect(s.nox_work).toBeNull();
    expect(s.hull_hp).toBeCloseTo(maxHp * (1 - 0.05 / 8), 5);
    expect(s.cargo).toEqual({});
    expect(evalShipHull(s, work.due + step).hp).toBeCloseTo(s.hull_hp, 5);
  });
  it('keeps the active winch after an impossible escape, then settles the partial dose for an emergency launch', async () => {
    const at = now + Math.floor(step / 2);
    const { maxHp } = evalShipHull(await inspect(), now);
    await pool.query('UPDATE ships SET flee_armed=true WHERE id=$1', [a.ship]);
    const work = await begin();
    await interrupt('survival_low', now + 1);
    expect((await inspect()).nox_work.id).toBe(work.id);
    await pool.query('UPDATE bodies SET x=5,y=0 WHERE id=$1', [a.home]);
    await interrupt('survival_low', at);
    await wake(work);
    const s = await inspect();
    expect(s.status).toBe('transit');
    expect(s.dest_body_id).toBe(a.home);
    expect(s.nox_work).toBeNull();
    expect(s.hull_hp).toBeCloseTo(maxHp * (1 - 0.05 / 8), 5);
    expect(s.cargo).toEqual({});
  });
  it('disallows transhipment from either fuel tap while hot', async () => {
    const w = await begin();
    await pool.query(
      `UPDATE ships SET owner_id=$2,engine_type=(SELECT engine_type FROM ships WHERE id=$3),
    fuel=(SELECT jsonb_build_object(engine_type,40) FROM ships WHERE id=$3) WHERE id=$1`,
      [b.ship, a.player, a.ship],
    );
    const fuelA = (await inspect()).fuel,
      fuelB = (await inspect(b)).fuel;
    for (const [from, to] of [
      [a, b],
      [b, a],
    ] as const) {
      await expect(
        transferFuel(pool, a.player, from.ship, { toShipId: to.ship, units: 1, nowMs: now + 1 }),
      ).rejects.toThrow(/Nox/);
    }
    expect((await inspect()).nox_work.due).toBe(w.due);
    expect((await inspect()).fuel).toEqual(fuelA);
    expect((await inspect(b)).fuel).toEqual(fuelB);
  });
  it('serialises a voluntary departure against settlement without losing the first tonne', async () => {
    const work = await begin();
    const [escape, settle] = await Promise.allSettled([
      moveShip(
        pool,
        a.player,
        a.ship,
        { bodyId: a.home },
        { nowMs: work.due - 1, timeScale: config.TIME_SCALE },
      ),
      wake(work),
    ]);
    expect(escape).toMatchObject({ status: 'rejected', reason: { code: 'not_available' } });
    expect(settle.status).toBe('fulfilled');
    const s = await inspect();
    expect(s.nox_work.delivered).toBe(1);
    expect(s.status).toBe('hovering');
    expect(s.cargo[NOX_MATERIAL]).toBe(1);
    expect(await left()).toBe(29);
  });
});
