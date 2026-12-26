/** @verifies docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.4.1/4.4 | docs/SCHEMA.md §126 | docs/DAT.md §14.107 */
/** The real services on the real tables: what a full crew leaves as it was,
 * what each short crew slows down, and that nothing ever stops. */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  BASE_STORAGE_ALLOWANCE_T, PROBE, SERVICE_EFFECTS, SERVICE_FLOOR, SHIP_RETRIEVE_HOURS, crewDayLimitT, crewNeeded,
  efficiency, quayWaitHours, telescopeRangePc, type ServiceKey,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { exchangeBoard } from '../../src/services/exchangeBoard.js';
import { instruments } from '../../src/services/fleetRadar.js';
import { probeQuota } from '../../src/services/flightIndustry.js';
import { planetDetail, setBuildingSettings } from '../../src/services/planets.js';
import { fleet, retrieveShip, transferCargo } from '../../src/services/ships.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool, stockRecord } from './helpers.js';

const POP = 5000;
const HOUR = 3_600_000 / config.TIME_SCALE;
/** Seven tenths of the job is the full service, so half the crew sits at 0.35. */
const HALF = (needed: number, present: number) => efficiency(0.7 * present / needed);
let pool: pg.Pool;
let app: Awaited<ReturnType<typeof buildServer>>;
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config });
});
afterAll(async () => { await app.close(); await pool.end(); });

async function world(owner?: string) {
  const s = new CombatSite(pool);
  const player = owner ?? await s.player('Harbour master');
  const body = await s.planet(player);
  for (const r of ['water', 'food_1', 'oxygen', 'steel_l', 'ore']) await s.stock(body, r, 60);
  const raise = async (key: string, level = 1) => (await s.row(
    `INSERT INTO buildings(body_id,key,level,status,workforce,tile_index)
     VALUES ($1,$2,$3,'active',0,CASE WHEN $2<>'probe_pad'
       THEN (SELECT coalesce(max(tile_index),-1)+1 FROM buildings WHERE body_id=$1) END) RETURNING id`,
    [body, key, level]))!.id as string;
  const staff = (id: string, workforce: number) => setBuildingSettings(pool, player, body, id, { workforce });
  const rates = async () => (await s.row('SELECT service_rates FROM bodies WHERE id=$1', [body]))!.service_rates as Record<string, number>;
  const settle = async (at = s.now) => {
    const c = await pool.connect();
    try { await c.query('BEGIN'); await recomputePlanetRates(c, body, at); await c.query('COMMIT'); }
    catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
  };
  const detail = () => planetDetail(pool, player, body);
  return { s, player, body, raise, staff, rates, settle, detail };
}
const needed = (key: ServiceKey, level: 1 | 2 | 3 = 1) => crewNeeded(key, level, POP);

describe('a full crew', () => {
  it.each(Object.keys(SERVICE_EFFECTS) as ServiceKey[])('%s: the recommended crew leaves nothing to slow down', async (key) => {
    const w = await world();
    const id = await w.raise(key);
    await w.staff(id, needed(key));
    expect(await w.rates()).toEqual({});
    const reading = (await w.detail()).buildings[0]!.service;
    if (SERVICE_EFFECTS[key] === 'none') return expect(reading).toBeNull();
    expect(reading!.needed).toBe(needed(key));
    if (SERVICE_EFFECTS[key] !== 'clock') expect(reading!.rate).toBe(1);
    // More hands than the job takes add nothing, and take nothing away.
    await w.staff(id, needed(key) * 2);
    expect(await w.rates()).toEqual({});
  });

  it('keeps every figure of the world as it was without the rule', async () => {
    const w = await world();
    for (const [key, level] of [['spaceport', 2], ['depot', 1], ['telescope', 2], ['probe_pad', 1], ['market', 1], ['warehouse', 1]] as const)
      await w.staff(await w.raise(key, level), needed(key, level));
    const hull = await w.s.ship(w.player, 'Tender', { category: 'cargo', size: 's', dock: w.body, cargo: { food_1: 1 } });
    await pool.query('UPDATE ships SET docked_at=$2 WHERE id=$1', [hull, new Date(w.s.now)]);
    expect((await w.detail()).storageCapT).toBe(BASE_STORAGE_ALLOWANCE_T.m + 200);
    const c = await pool.connect();
    try {
      expect((await instruments(c, w.player, w.s.now)).find((x) => x.level === 2)!.radius).toBe(telescopeRangePc(2));
      expect((await probeQuota(c, w.body, w.s.now)).capacity).toBe(PROBE.buildCapPerDayPerPad);
    } finally { c.release(); }
    expect((await fleet(pool, w.player, w.s.now))[0]!.quayOpensAt).toBeUndefined();
    await transferCargo(pool, w.player, hull, { resource: 'food_1', tons: 1, direction: 'unload' }, { nowMs: w.s.now });
    await pool.query("UPDATE ships SET status='warehoused' WHERE id=$1", [hull]);
    const out = await retrieveShip(pool, w.player, hull, { nowMs: w.s.now, timeScale: config.TIME_SCALE });
    expect(+out.readyAt - w.s.now).toBe(Math.ceil(SHIP_RETRIEVE_HOURS.s * HOUR));
  });
});

describe('a short crew', () => {
  it('counts the buildings of one kind together, on the bell of the industries', async () => {
    const w = await world();
    const n = needed('depot'), first = await w.raise('depot');
    await w.raise('depot');
    await w.staff(first, n);
    // One full depot and one empty: half of the crew of both.
    expect((await w.rates()).depot).toBeCloseTo(HALF(2 * n, n), 9);
    const { buildings, storageCapT } = await w.detail();
    expect(storageCapT).toBeCloseTo(BASE_STORAGE_ALLOWANCE_T.m + 400 * HALF(2 * n, n), 6);
    for (const b of buildings) expect(b.service).toMatchObject({ present: n, needed: 2 * n });
    await w.staff(first, 2 * n);
    expect(await w.rates()).toEqual({});
  });

  it('shortens the watch, the starts of a day and the room, and lengthens the exit of a hull', async () => {
    const w = await world();
    const scope = await w.raise('telescope', 2), pad = await w.raise('probe_pad'), house = await w.raise('warehouse');
    await w.raise('spaceport', 1);
    for (const [id, key, level] of [[scope, 'telescope', 2], [pad, 'probe_pad', 1], [house, 'warehouse', 1]] as const)
      await w.staff(id, Math.round(needed(key, level) / 2));
    const rates = await w.rates();
    const c = await pool.connect();
    try {
      const radius = (await instruments(c, w.player, w.s.now)).find((x) => x.level === 2)!.radius;
      expect(radius).toBeCloseTo(telescopeRangePc(2, rates.telescope), 6);
      expect(radius).toBeLessThan(telescopeRangePc(2));
      expect((await probeQuota(c, w.body, w.s.now)).capacity)
        .toBe(Math.round(PROBE.buildCapPerDayPerPad * rates.probe_pad!));
    } finally { c.release(); }
    const hull = await w.s.ship(w.player, 'Stored', { category: 'cargo', size: 's', dock: w.body, status: 'warehoused' });
    const out = await retrieveShip(pool, w.player, hull, { nowMs: w.s.now, timeScale: config.TIME_SCALE });
    expect(+out.readyAt - w.s.now).toBeCloseTo(SHIP_RETRIEVE_HOURS.s * HOUR / rates.warehouse!, -1);
  });

  it('limits the pairs of a market by the day', async () => {
    const w = await world();
    const market = await w.raise('market');
    await w.staff(market, Math.round(needed('market') / 2));
    await pool.query(`UPDATE buildings SET config='{"slots":[{"give":"ore","get":"water","rate":1,"dailyLimitT":0,"absoluteLimitT":0,"whitelist":[]}]}' WHERE id=$1`, [market]);
    const pair = async () => (await exchangeBoard(pool, w.player, w.body, w.s.now)).selected!.markets[0]!.slots[0] as { crewLimitT?: number };
    expect((await pair()).crewLimitT).toBeCloseTo(crewDayLimitT(BASE_STORAGE_ALLOWANCE_T.m, (await w.rates()).market!)!, 6);
    await w.staff(market, needed('market'));
    expect((await pair()).crewLimitT).toBeUndefined();
  });
});

describe('nobody at work', () => {
  it('leaves the bottom of the bell to every service, never a stop', async () => {
    const w = await world();
    for (const key of ['telescope', 'depot', 'spaceport', 'workshop', 'market', 'warehouse', 'probe_pad']) await w.raise(key);
    await w.settle();
    for (const rate of Object.values(await w.rates())) expect(rate).toBeCloseTo(SERVICE_FLOOR, 12);
    expect((await w.detail()).buildings.every((b) => b.service!.rate >= SERVICE_FLOOR)).toBe(true);
  });

  it('delays food at the quay, says until when, and always lets it through', async () => {
    const reply = await app.inject({ method: 'POST', url: '/auth/register', payload: {
      email: `${randomUUID()}@test.local`, password: 'motdepasse-solide-9', displayName: 'Relief', politics: 'industrialist' } });
    const cookie = [reply.headers['set-cookie']].flat()[0]!.split(';')[0]!;
    const player = reply.json().playerId as string;
    const w = await world(player);
    await w.raise('spaceport');
    await w.settle();
    const at = Date.now();
    const hull = await w.s.ship(player, 'Bread', { category: 'cargo', size: 's', dock: w.body, cargo: { food_1: 2 } });
    // Tied up one real minute ahead: the wait is open at any speed of the clock.
    const tied = at + 60_000;
    await pool.query('UPDATE ships SET docked_at=$2 WHERE id=$1', [hull, new Date(tied)]);
    const order = { resource: 'food_1', tons: 2, direction: 'unload' as const };
    const refused = await app.inject({ method: 'POST', url: `/ships/${hull}/cargo`, headers: { cookie }, payload: order });
    expect(refused.statusCode).toBeGreaterThanOrEqual(400);
    expect(refused.json().message ?? refused.json().error).toMatch(/quay opens/);
    const shown = (await fleet(pool, player, tied)).find((h) => h.id === hull)!;
    const opens = Date.parse(shown.quayOpensAt!);
    expect(opens - tied).toBeCloseTo(quayWaitHours('s', SERVICE_FLOOR) * HOUR, -2);
    await expect(transferCargo(pool, player, hull, order, { nowMs: opens - 1 })).rejects.toMatchObject({ code: 'not_available' });
    // The desk of the market moves the same freight, and gives the same date.
    const desk = async (now: number) => (await exchangeBoard(pool, player, w.body, now)).ports
      .find((p) => p.id === w.body)!.ships.find((h) => h.id === hull)!.quayOpensAt;
    expect(await desk(tied)).toBe(shown.quayOpensAt);
    expect(await desk(opens)).toBeUndefined();
    const before = (await stockRecord(pool, w.body, 'food_1')).amount;
    await transferCargo(pool, player, hull, order, { nowMs: opens });
    expect((await stockRecord(pool, w.body, 'food_1')).amount).toBeGreaterThan(before - 60);
    expect((await w.s.row('SELECT cargo FROM ships WHERE id=$1', [hull]))!.cargo).toEqual({});
  });
});

describe('the team is read as in industry', () => {
  it('counts neither the Forged on standby nor a tenth of a new mixed team', async () => {
    const w = await world();
    const id = await w.raise('depot'), n = needed('depot');
    await w.staff(id, n);
    await pool.query(`UPDATE bodies SET peoples='{"forged":{"actives":4530}}' WHERE id=$1`, [w.body]);
    await pool.query('UPDATE buildings SET staffed_at=NULL WHERE id=$1', [id]);
    await w.settle();
    expect((await w.rates()).depot).toBeCloseTo(SERVICE_FLOOR, 9);
    for (const r of ['fuel_cells', 'silicon']) await w.s.stock(w.body, r, 100);
    await w.settle();
    expect(await w.rates()).toEqual({});
    await pool.query('UPDATE buildings SET staffed_at=$2 WHERE id=$1', [id, new Date(w.s.now)]);
    await w.settle();
    expect((await w.rates()).depot).toBeCloseTo(HALF(n, 0.9 * n), 6);
    // The world is computed again on the day the team has settled.
    const edge = await w.s.edge('stock_edge', { bodyId: w.body }, false);
    expect(+edge.dueAt).toBeLessThanOrEqual(w.s.now + 24 * HOUR + 2);
    await w.settle(w.s.now + 24 * HOUR + 2);
    expect(await w.rates()).toEqual({});
  });
});
