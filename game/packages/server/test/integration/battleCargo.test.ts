/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @verifies docs/SCHEMA.md §173 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  COMBAT, CREW_OXYGEN_PER_DAY, JUNK_DECAY_KEEP_PER_DAY, JUNK_FIELD_EPSILON_T, evalFloating, junkCellOf, junkWearDrive,
  type ResourceBundle, type ResourceId,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { destroyShip } from '../../src/services/combatDamage.js';
import { combatReports } from '../../src/services/combatReports.js';
import { combatTransaction, receivedToday, recordTradeTransfer, tradeAllowance } from '../../src/services/combatRules.js';
import { collectJunk, depositJunkAt, visibleJunkFields } from '../../src/services/junk.js';
import { createSession } from '../../src/services/sessions.js';
import { BASE_SKY_PC, PROBE_SCAN_PC, SHIP_SCAN_PC, TELESCOPE_SCOPE_PC_PER_LEVEL } from '../../src/services/world.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { survivalDeadline } from '../../src/sim/shipDrain.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool, app: FastifyInstance;
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config });
});
afterAll(async () => { await app.close(); await pool.end(); });

const scale = config.TIME_SCALE;
const day = gameDaysToRealMs(1, scale);
const scopes = { baseSkyPc: BASE_SKY_PC, probePc: PROBE_SCAN_PC, shipPc: SHIP_SCAN_PC,
  telescopePcPerLevel: TELESCOPE_SCOPE_PC_PER_LEVEL };
const read = (s: CombatSite, id: string) => s.row('SELECT * FROM ships WHERE id=$1', [id]);
const field = (s: CombatSite, dx = 0) => s.row('SELECT * FROM junk_fields WHERE cell_x=$1 AND cell_y=$2',
  [junkCellOf(s.x + dx), junkCellOf(s.y)]);
async function drop(s: CombatSite, floating: ResourceBundle, fragments = 10, at = s.now, dx = 0) {
  await combatTransaction(pool, c => depositJunkAt(c, s.x + dx, s.y, fragments, at, null, floating));
  return (await field(s, dx))!.id as string;
}
const take = (owner: string, ship: string, fieldId: string, resource: ResourceId, nowMs: number, tons?: number) =>
  collectJunk(pool, owner, ship, { nowMs, pick: { fieldId, resource, tons } });
const refusal = { code: 'not_available' };

describe('one field, one loss, at the clock of the battle', () => {
  it('creates a private receipt on a real kill, keeps it after a pickup and never awards it twice', async () => {
    const s = new CombatSite(pool), raider = await s.player(), trader = await s.player(), guest = await s.player();
    const gun = await s.ship(raider, 'Gun', { dx: 1 });
    const ship = await s.ship(trader, 'Gold', { category: 'cargo', crew: 3, hp: 1, cargo: { gold: 4, ore: 2 } });
    const skiff = await s.ship(guest, 'First', { category: 'cargo', size: 's', crew: 1, dx: 0.1 });
    const existing = await drop(s, { water: 1 });
    await s.order(raider, { action: 'attack', shipIds: [gun], targetId: ship });
    const hit = await s.nextRound(ship);
    const at = hit.dueAt.getTime();
    await s.apply(hit);
    expect(await read(s, ship)).toBeUndefined();
    const receipt = { gold: 0.6, ore: 0.3 };
    const merged = (await field(s))!;
    expect(merged.id).toBe(existing);
    expect(merged.floating).toMatchObject(receipt);
    expect(merged.floating.water).toBeLessThan(1);
    expect(merged.as_of.getTime()).toBe(at);
    const actual = await take(guest, skiff, existing, 'gold', at);
    expect(actual.collected).toBeCloseTo(0.6, 8);
    expect((await read(s, skiff))?.cargo).toEqual({ gold: 0.6 });
    expect((await field(s))?.floating).not.toHaveProperty('gold');
    await expect(take(raider, gun, existing, 'gold', at)).rejects.toMatchObject(refusal);
    for (const owner of [trader, raider]) {
      const losses = (await combatReports(pool, owner)).filter(r => r.kind === 'lost');
      expect(losses).toHaveLength(1);
      expect(losses[0]!.hits.map(h => h.floating).filter(Boolean)).toEqual([receipt]);
    }
    const token = await createSession(pool, guest);
    const response = await app.inject({ method: 'GET', url: '/combat/reports', headers: { cookie: 'atg_session=' + token.token } });
    expect(response.statusCode).toBe(200);
    expect(response.body).not.toContain('floating');
    expect(response.body).not.toContain('Gold');
  });

  it('re-reads a stale hold under lock and leaves nothing on nova, wear or a second call', async () => {
    const s = new CombatSite(pool), owner = await s.player();
    for (const cause of ['nova', 'wear', 'combat'] as const) {
      const id = await s.ship(owner, 'Spar', { category: 'cargo', cargo: { ore: 3 } });
      const stale = (await read(s, id))!;
      await pool.query('UPDATE ships SET cargo=$2 WHERE id=$1', [id, { gold: 2 }]);
      const lose = () => combatTransaction(pool, c => destroyShip(c, stale, s, s.now, cause));
      expect(await lose()).toBe(1);
      expect(await lose()).toBe(0);
      if (cause !== 'combat') expect(await field(s)).toBeUndefined();
    }
    expect((await field(s))?.floating).toEqual({ gold: 0.3 });
  });

  it('thins both balances off line, without rewinding a crossing, reviving a pile or changing the scoop clock', async () => {
    const s = new CombatSite(pool), owner = await s.player();
    const ship = await s.ship(owner, 'Tug', { size: 'l', category: 'cargo', crew: 1 });
    await pool.query("UPDATE ships SET junk_collector=true, accessories='[\"junk_collector\"]' WHERE id=$1", [ship]);
    const nearby = await s.player();
    await s.ship(nearby, 'Other cell', { category: 'cargo', crew: 1, dx: 1 });
    const id = await drop(s, { gold: 2, ore: 0.101, junk: 1 });
    expect((await visibleJunkFields(pool, nearby, scopes, s.now)).find(f => f.id === id))
      .toMatchObject({ amountT: 10 });
    const now = s.now + day;
    await expect(take(owner, ship, id, 'ore', now)).rejects.toMatchObject(refusal);
    const gold = await take(owner, ship, id, 'gold', now, 0.5);
    expect(gold.collected).toBe(0.5);
    const before = (await field(s))!;
    expect(before.as_of.getTime()).toBe(s.now);
    expect(before.amount_t).toBe(10);
    expect(before.floating.junk).toBe(1);
    expect(before.floating.ore).toBeUndefined();
    expect((await read(s, ship))?.last_junk_scoop).toBeNull();
    expect(evalFloating(before.floating, s.now, now, scale).gold).toBeCloseTo(2 * JUNK_DECAY_KEEP_PER_DAY - 0.5);
    await pool.query("INSERT INTO events(kind,due_at,payload) VALUES('combat_crossing',$1,$2)",
      [new Date(now - 1), { field: id, ship: randomUUID() }]);
    const fragments = await collectJunk(pool, owner, ship, { nowMs: now });
    expect(fragments.collected).toBeCloseTo(10 * JUNK_DECAY_KEEP_PER_DAY, 8);
    expect((await field(s))?.amount_t).toBe(0);
    const event = await s.row("SELECT payload FROM events WHERE kind='combat_crossing' AND payload->>'field'=$1", [id]);
    expect(event!.payload.snapshot.amountT).toBe(10);
    expect(event!.payload.snapshot).not.toHaveProperty('floating');
    const sight = (await visibleJunkFields(pool, owner, scopes, now)).find(f => f.id === id);
    expect(sight?.amountT).toBe(0);
    const distant = (await visibleJunkFields(pool, nearby, scopes, now)).find(f => f.id === id);
    expect(distant).toEqual({ id, x: before.x, y: before.y, amountT: 0 });
    expect(sight?.floating?.junk).toBeCloseTo(JUNK_DECAY_KEEP_PER_DAY);
    const boxed = await take(owner, ship, id, 'junk', now);
    expect(boxed.collected).toBeCloseTo(JUNK_DECAY_KEEP_PER_DAY);
    expect((await read(s, ship))?.last_junk_scoop.getTime()).toBe(now);
    expect((await read(s, ship))?.hull_kinetic_hp_per_day).toBe(0);
    expect(await drop(s, { ore: 1, gold: 1 }, 4, now + day)).toBe(id);
    const next = (await field(s))!;
    expect(next.floating.ore).toBe(1);
    expect(next.floating.gold).toBeCloseTo((2 * JUNK_DECAY_KEEP_PER_DAY - 0.5) * JUNK_DECAY_KEEP_PER_DAY + 1);
    expect(next.amount_t).toBe(4);
    expect((await read(s, ship))?.hull_kinetic_hp_per_day).toBeCloseTo(junkWearDrive(4), 9);
    const gone = now + 500 * day;
    expect((await visibleJunkFields(pool, owner, scopes, gone)).some(f => f.id === id)).toBe(false);
    await expect(take(owner, ship, id, 'gold', gone)).rejects.toMatchObject(refusal);
    expect(await drop(s, { ore: 1 }, 1, gone)).not.toBe(id);
    expect((await field(s))?.floating).toEqual({ ore: 1 });
  });
});

describe('first come, first served, including a new account', () => {
  it('lets two simultaneous orders take the last pile exactly once', async () => {
    const s = new CombatSite(pool), a = await s.player(), b = await s.player();
    const one = await s.ship(a, 'A', { category: 'cargo', crew: 1 });
    const two = await s.ship(b, 'B', { category: 'cargo', crew: 1 });
    const id = await drop(s, { gold: 1.5, water: 1 });
    const results = await Promise.allSettled([take(a, one, id, 'gold', s.now), take(b, two, id, 'gold', s.now)]);
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find(r => r.status === 'rejected')).toMatchObject({ reason: refusal });
    const receipts = [await receivedToday(pool, a, s.now), await receivedToday(pool, b, s.now)];
    const holds = [(await read(s, one))!.cargo.gold ?? 0, (await read(s, two))!.cargo.gold ?? 0];
    expect(holds).toEqual(receipts);
    expect(holds.sort()).toEqual([0, 1.5]);
    expect((await field(s))?.floating).toEqual({ water: 1 });
    expect((await tradeAllowance(pool, a, s.now)).protected).toBe(true);
    expect((await tradeAllowance(pool, b, s.now)).protected).toBe(true);
  });

  it('serializes competing receipts in different cells and shares the UTC limit with ordinary trades', async () => {
    const s = new CombatSite(pool), a = await s.player(), b = await s.player();
    const now = s.now;
    const one = await s.ship(a, 'A', { category: 'cargo', crew: 1 });
    const two = await s.ship(a, 'B', { category: 'cargo', crew: 1, dx: 1 });
    const first = await drop(s, { gold: 1 }), second = await drop(s, { ore: 1 }, 10, now, 1);
    const trade = (amount: number) => combatTransaction(pool, c => recordTradeTransfer(c, b, a, amount, now));
    await trade(COMBAT.receiptLimitT - 1);
    const results = await Promise.allSettled([take(a, one, first, 'gold', now), take(a, two, second, 'ore', now)]);
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find(r => r.status === 'rejected')).toMatchObject({ reason: refusal });
    expect(await receivedToday(pool, a, now)).toBe(COMBAT.receiptLimitT);
    expect((await tradeAllowance(pool, a, now)).protected).toBe(false);
    await expect(trade(0.01)).rejects.toMatchObject(refusal);
    const left = (await field(s))!.floating.gold ?? 0;
    expect(left + ((await field(s, 1))!.floating.ore ?? 0)).toBe(1);
    const next = new Date(now);
    next.setUTCHours(24, 0, 0, 0);
    expect(await receivedToday(pool, a, next.getTime())).toBe(0);
    expect((await tradeAllowance(pool, a, next.getTime() - 1)).remainingT).toBe(0);
  });

  it('refuses the whole pile one millisecond before the real age limit and releases it on the edge', async () => {
    const s = new CombatSite(pool), owner = await s.player(), sender = await s.player();
    const ship = await s.ship(owner, 'Birthday', { category: 'cargo', crew: 1 });
    // Keep both instants in the same UTC day without leaving the
    // ship adrift for thousands of game days at the faster clock.
    const at = Math.ceil(s.now / 1000) * 1000 + 1;
    await pool.query('UPDATE players SET created_at=$2 WHERE id=$1',
      [owner, new Date(at - gameDaysToRealMs(COMBAT.shieldDays, 1))]);
    const id = await drop(s, { ore: 2 }, 10, at - 1);
    await combatTransaction(pool, c => recordTradeTransfer(c, sender, owner, COMBAT.receiptLimitT - 0.25, at - 1));
    await expect(take(owner, ship, id, 'ore', at - 1)).rejects.toMatchObject(refusal);
    expect((await field(s))?.floating).toEqual({ ore: 2 });
    expect((await read(s, ship))?.cargo).toEqual({});
    expect((await take(owner, ship, id, 'ore', at - 1, 0.25)).collected).toBe(0.25);
    expect((await tradeAllowance(pool, owner, at - 1)).remainingT).toBe(0);
    expect((await tradeAllowance(pool, owner, at)).remainingT).toBeNull();
    expect((await take(owner, ship, id, 'ore', at)).collected).toBeCloseTo(1.75, 4);
    expect(await receivedToday(pool, owner, at)).toBe(COMBAT.receiptLimitT);
    expect((await field(s))?.floating).toEqual({});
  });

  it('charges a return to the former owner, including after reloading the other account and sinking again', async () => {
    const s = new CombatSite(pool), a = await s.player(), b = await s.player();
    const lose = async (ship: string) => {
      const row = (await read(s, ship))!;
      await combatTransaction(pool, c => destroyShip(c, row, s, s.now));
      return (await field(s))!.id;
    };
    const source = await s.ship(a, 'Loaded', { category: 'cargo', size: 'l', cargo: { ore: 20 } });
    const helper = await s.ship(b, 'Helper', { category: 'cargo', size: 'm', crew: 3 });
    const back = await s.ship(a, 'Return', { category: 'cargo', size: 'm', crew: 3 });
    const id = await lose(source);
    expect((await take(b, helper, id, 'ore', s.now)).collected).toBeCloseTo(3);
    expect(await lose(helper)).toBe(id);
    expect((await take(a, back, id, 'ore', s.now)).collected).toBeCloseTo(0.45);
    expect(await receivedToday(pool, b, s.now)).toBeCloseTo(3);
    expect(await receivedToday(pool, a, s.now)).toBeCloseTo(0.45);
    const self = await s.ship(a, 'Own', { category: 'cargo', cargo: { water: 4 } });
    await lose(self);
    expect((await take(a, back, id, 'water', s.now)).collected).toBeCloseTo(0.6);
    expect(await receivedToday(pool, a, s.now)).toBeCloseTo(1.05);
    expect((await tradeAllowance(pool, a, s.now)).protected).toBe(true);
  });

  it('uses the real partial container, refuses a full one and preserves the exact remainder', async () => {
    const s = new CombatSite(pool), owner = await s.player();
    const ship = await s.ship(owner, 'Filled', { category: 'cargo', size: 's', crew: 1, cargo: { gold: 0.6, ore: 2 } });
    const id = await drop(s, { water: 1, gold: 1 });
    await expect(take(owner, ship, id, 'water', s.now)).rejects.toMatchObject(refusal);
    expect(await receivedToday(pool, owner, s.now)).toBe(0);
    expect((await take(owner, ship, id, 'gold', s.now, 1)).collected).toBeCloseTo(0.4);
    expect((await read(s, ship))!.cargo.gold).toBe(1);
    expect((await field(s))!.floating).toEqual({ water: 1, gold: 0.6 });
    await expect(take(owner, ship, id, 'gold', s.now)).rejects.toMatchObject(refusal);
    expect(await receivedToday(pool, owner, s.now)).toBeCloseTo(0.4);
  });
});

it('authorizes chart and order independently on the wire, including a stale field and an invented request', async () => {
  const s = new CombatSite(pool), a = await s.player(), b = await s.player();
  const ship = await s.ship(a, 'Finder', { category: 'cargo', crew: 1 });
  const distant = await s.ship(b, 'Nearby', { category: 'cargo', crew: 1, dx: 1 });
  const id = await drop(s, { gold: 1, ore: 0.5 });
  const cookie = async (owner: string) => 'atg_session=' + (await createSession(pool, owner)).token;
  const mine = await cookie(a), other = await cookie(b);
  const sky = async (session: string) => {
    const answer = await app.inject({ method: 'GET', url: '/galaxy', headers: { cookie: session } });
    expect(answer.statusCode).toBe(200);
    return answer.json().junkFields.find((f: { id: string }) => f.id === id);
  };
  const pick = { fieldId: id, resource: 'gold', tons: 0.25 };
  const post = (vessel: string, session: string, body: object = pick, viewer?: string) =>
    app.inject({ method: 'POST', url: '/ships/' + vessel + '/collect-junk', payload: body,
      headers: { cookie: session, ...(viewer && { 'x-atg-viewer': viewer }) } });
  expect((await sky(mine)).floating.gold).toBeGreaterThan(0);
  expect(Object.keys(await sky(other)).sort()).toEqual(['amountT', 'id', 'x', 'y']);
  expect((await post(ship, '')).statusCode).toBe(401);
  expect((await post(ship, other)).statusCode).toBe(403);
  expect((await post(ship, mine, pick, b)).statusCode).toBe(403);
  expect((await post(distant, other)).statusCode).toBe(409);
  expect((await post(ship, mine, { ...pick, fieldId: randomUUID() })).statusCode).toBe(409);
  expect((await post(ship, mine, { ...pick, resource: 'silicon' })).statusCode).toBe(409);
  for (const payload of [{ ...pick, ownerId: b }, { ...pick, tons: 0 }, { ...pick, tons: -1 }, { ...pick, tons: '1' },
    { ...pick, tons: null }, { ...pick, resource: '__proto__' }, { resource: 'ore' }, { ...pick, nowMs: s.now }]) {
    expect((await post(ship, mine, payload)).statusCode).toBe(400);
  }
  expect((await post(ship, mine, {})).statusCode).toBe(409);
  expect(await receivedToday(pool, a, s.now)).toBe(0);
  expect((await field(s))!.floating).toEqual({ gold: 1, ore: 0.5 });
  const ok = await post(ship, mine);
  expect(ok.statusCode).toBe(200);
  expect(ok.json().collected).toBe(0.25);
  expect((await read(s, ship))!.cargo).toEqual({ gold: 0.25 });
  await pool.query('UPDATE ships SET x=$2 WHERE id=$1', [ship, s.x + 0.5]);
  expect(await sky(mine)).not.toHaveProperty('floating');
  expect((await post(ship, mine)).statusCode).toBe(409);
  await pool.query("UPDATE ships SET x=$2, status='stranded' WHERE id=$1", [ship, s.x]);
  expect((await post(ship, mine)).statusCode).toBe(409);
});

it.each(['fuel', 'crew', 'wear'] as const)('cannot collect over the %s loss edge while the worker is late', async edge => {
  const s = new CombatSite(pool), owner = await s.player();
  const ship = await s.ship(owner, 'Late', { category: 'cargo', crew: 1 });
  const id = await drop(s, { ore: 1 });
  const due = s.now + day;
  if (edge === 'fuel') {
    await pool.query('UPDATE ships SET fuel=$2,fuel_as_of=$3,fuel_rate_u_per_day=-1 WHERE id=$1',
      [ship, { cold: 1 }, new Date(s.now)]);
  } else if (edge === 'crew') {
    await pool.query('UPDATE ships SET survival=$2,survival_as_of=$3,survival_watch=$4 WHERE id=$1',
      [ship, { food_2: 10, water: 10, oxygen: CREW_OXYGEN_PER_DAY }, new Date(s.now), { human: 1, forged: 0, vess: 0 }]);
    expect(survivalDeadline((await read(s, ship))!)!.getTime()).toBe(due);
  } else {
    await pool.query('UPDATE ships SET hull_hp=0,hull_as_of=$2,hull_kinetic_hp_per_day=0.1,hull_wear_hp_per_day=-0.1 WHERE id=$1',
      [ship, new Date(due)]);
  }
  const before = await read(s, ship);
  for (const at of [due, due + 1]) await expect(take(owner, ship, id, 'ore', at)).rejects.toMatchObject(refusal);
  expect(await read(s, ship)).toEqual(before);
  expect((await field(s))!.floating).toEqual({ ore: 1 });
  expect(await receivedToday(pool, owner, due)).toBe(0);
});

it('refuses a future deposit, a vanished pile and an order after the field has changed identity', async () => {
  const s = new CombatSite(pool), owner = await s.player();
  const ship = await s.ship(owner, 'Scout', { category: 'cargo', crew: 1 });
  const id = await drop(s, { gold: JUNK_FIELD_EPSILON_T + 0.001 });
  await expect(take(owner, ship, id, 'gold', s.now - 1)).rejects.toMatchObject(refusal);
  await expect(take(owner, ship, id, 'gold', s.now + day)).rejects.toMatchObject(refusal);
  const later = s.now + 500 * day;
  const fresh = await drop(s, { gold: 1 }, 5, later);
  expect(fresh).not.toBe(id);
  await expect(take(owner, ship, id, 'gold', later)).rejects.toMatchObject(refusal);
  expect((await field(s))?.floating).toEqual({ gold: 1 });
});

it('returns migration 173 only with no live goods and preserves the earlier fragments on the way back', async () => {
  const path = (dir: string) => new URL('../../migrations/' + dir + '173_battle_cargo.sql', import.meta.url);
  const back = await readFile(path('return/'), 'utf8'), forward = await readFile(path(''), 'utf8');
  const s = new CombatSite(pool);
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    // Keep this test independent of fields left by the other battles in the file.
    await c.query("UPDATE junk_fields SET floating='{}'");
    const { rows: [row] } = await c.query(
      'INSERT INTO junk_fields(cell_x,cell_y,x,y,amount_t,as_of,floating) VALUES($1,$2,$3,$4,20,$5,$6) RETURNING id',
      [junkCellOf(s.x), junkCellOf(s.y), s.x + 0.25, s.y + 0.25, new Date(s.now), { ore: 1 }]);
    const readCell = async () => (await c.query('SELECT * FROM junk_fields WHERE id=$1', [row.id])).rows[0];
    const clock = (at: number) => c.query("SELECT set_config('atg.return_ms',$1,true),set_config('atg.return_scale',$2,true)",
      [String(at), String(scale)]);
    await c.query("SELECT set_config('atg.return_ms','',true),set_config('atg.return_scale','',true)");
    await c.query('SAVEPOINT undated');
    await expect(c.query(back)).rejects.toThrow('set atg.return_ms and atg.return_scale first');
    await c.query('ROLLBACK TO undated');
    await clock(s.now);
    await c.query('SAVEPOINT protected');
    await expect(c.query(back)).rejects.toThrow('intact cargo is still available');
    await c.query('ROLLBACK TO protected');
    expect((await readCell()).floating).toEqual({ ore: 1 });
    // A very old cargo-only mark must also be removable. At the fast
    // clock a few real weeks can exceed the range of a decay factor.
    const empty = await c.query(
      'INSERT INTO junk_fields(cell_x,cell_y,x,y,amount_t,as_of,floating) VALUES($1,$2,$3,$4,0,$5,$6) RETURNING id',
      [junkCellOf(s.x + 1), junkCellOf(s.y), s.x + 1.25, s.y + 0.25, new Date(s.now - 100_000 * day), { water: 1 }]);
    await clock(s.now + 200 * day);
    await c.query(back);
    expect((await c.query('SELECT id FROM junk_fields WHERE id=$1', [empty.rows[0].id])).rowCount).toBe(0);
    expect(await readCell()).not.toHaveProperty('floating');
    await c.query(forward);
    expect(await readCell()).toMatchObject({ amount_t: 20, as_of: new Date(s.now), floating: {} });
  } finally {
    await c.query('ROLLBACK');
    c.release();
  }
});
