/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 */
/** @verifies docs/BACKLOG.md#O2-47 | docs/GAME_BOOK.md §§6,7 | docs/DIPLOMACY.md §4 | docs/EXCHANGE.md §11.7 | docs/FLIGHT.md §29 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { CRUSADER, LINE_STOP_DAYS, lineHoverFuel, type LineToll } from '@atg/shared';
import { config } from '../../src/config.js';
import { combatReports } from '../../src/services/combatReports.js';
import { sendExpedition } from '../../src/services/expeditions.js';
import { fleetProgrammes, signFlight } from '../../src/services/flightProgrammes.js';
import { reviewFlight } from '../../src/services/fleetTravel.js';
import { missionLog, organizeFleet } from '../../src/services/formations.js';
import { setFuelRates } from '../../src/services/fuelRates.js';
import { setAutoTrade } from '../../src/services/hoverTrade.js';
import { orderAtStop } from '../../src/services/lineOrders.js';
import { postLineToll } from '../../src/services/lineTolls.js';
import { setMarketSlot } from '../../src/services/market.js';
import { dockAtCrusader, fleet, landShip, moveShip } from '../../src/services/ships.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import type { LineCourse } from '../../src/sim/lineCourse.js';
import { tankAtShare } from '../../src/sim/paidLeg.js';
import { evalShipFuel, evalShipSurvival } from '../../src/sim/shipDrain.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
let census: string;
beforeAll(async () => {
  pool = await createTestPool();
  // Give the automatic market purchases and the fuel counterprice an
  // explicit reference. A census from an earlier suite may still exist.
  const snapshot = await pool.query(
    `INSERT INTO census_snapshots(taken_at,totals)
     SELECT greatest(now(),max(taken_at)+interval '1 millisecond'),
       '{"ore":{"totalT":100},"food_1":{"totalT":100},"fuel_cold":{"totalT":100}}'::jsonb
     FROM census_snapshots RETURNING id`);
  census = snapshot.rows[0].id;
});
afterAll(async () => {
  try { if (census) await pool.query('DELETE FROM census_snapshots WHERE id=$1', [census]); }
  finally { await pool?.end(); }
});
const scale = config.TIME_SCALE;
const day = gameDaysToRealMs(LINE_STOP_DAYS, scale);
const high: LineToll = { resource: 'ore', tons: 1_000_000 };
const low: LineToll = { resource: 'ore', tons: 0.125 };

async function site(dx = 10, cargo: Record<string, number> = {}) {
  const s = new CombatSite(pool), captain = await s.player(), host = await s.player('Livia');
  const stop = await s.planet(host, { dx });
  const craft = (name: string) => s.ship(captain, name, { category: 'cargo', size: 's', crew: 1, cargo, fuel: 50 });
  const id = await craft('Oriel');
  const nowMs = s.now + 1000;
  const to = { x: s.x + 60, y: s.y };
  const launch = (ship = id) => moveShip(pool, captain, ship, to, { nowMs, timeScale: scale });
  const hull = (ship = id) => s.row('SELECT * FROM ships WHERE id=$1', [ship]).then(row => row!);
  const route = async (ship = id): Promise<LineCourse> => (await hull(ship)).line_course;
  const reading = async (when: number, ship = id) => (await fleet(pool, captain, when)).find(h => h.id === ship)!;
  const stock = async (resource: string, port = stop) => Number((await s.row(
    'SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', [port, resource]))?.amount_t ?? 0);
  const ask = (price: LineToll | null) => postLineToll(pool, host, stop, price);
  // Only this wave advances. Keep the tests independent even when another
  // captain is waiting at a port, and use the exact instants of the real queue.
  const meet = async (ship = id) => {
    const { wave } = await route(ship);
    for (let i = 0; i < 10; i++) {
      const edge = await s.edge('line_watch', { wave });
      const held = (await route(ship)).held;
      if (held) {
        expect(held.until - edge.dueAt.getTime()).toBe(day);
        return { ...held, start: edge.dueAt.getTime(), edge };
      }
    }
    throw new Error('No stop in this wave');
  };
  const ready = (ticket: string) => s.edge('line_ready', { ticket });
  const order = (ticket: string, action: 'wait' | 'continue' | 'return' | 'release', at: number) =>
    orderAtStop(pool, captain, id, { action, ticket }, at);
  return { s, host, captain, stop, craft, id, nowMs, to, launch, hull, route, reading, stock, ask, meet, ready, order };
}

it('drains two real stops in order, at the rim and on the line, without extra passenger landings', async () => {
  const q = await site(9);
  const { s, id, captain, stop, host, nowMs } = q;
  await pool.query('UPDATE bodies SET y=y+1 WHERE id=$1', [stop]);
  const second = await s.planet(host, { dx: 16 });
  const home = await s.planet(captain);
  const goal = await s.planet(captain, { dx: 60 });
  await pool.query(`UPDATE ships SET hull_category='civil',settlers=200,settlers_actives=200,
    settlers_origin_body_id=$2 WHERE id=$1`, [id, home]);
  const flight = await moveShip(pool, captain, id, { bodyId: goal }, { nowMs, timeScale: scale });
  const before = await q.hull();
  expect(flight.arrivesAt.getTime() - before.arrives_at.getTime()).toBe(2 * day);
  expect((await q.reading(nowMs)).line?.stops.map(w => w.id)).toEqual([stop, second]);
  const advance = async (through: number) => {
    const result = await processDueEvents(pool, baseHandlers(scale), { nowMs: through });
    expect(result.failed).toBe(0);
  };
  const firstAt = nowMs + Math.ceil((before.arrives_at.getTime() - nowMs) * 9 / 60);
  await advance(firstAt + 1);
  expect(await q.hull()).toMatchObject({ status: 'hovering', hover_body_id: stop, settlers: 200, y: s.y + 1 });
  const first = (await q.route()).held!;
  await advance(first.until - 1);
  expect((await q.hull()).status).toBe('hovering');
  await advance(first.until);
  const moving = await q.hull();
  expect(moving.flight_origin_id).toBe(before.flight_origin_id);
  expect(moving).toMatchObject({ status: 'transit', origin_x: s.x + 9, origin_y: s.y, settlers: 200 });
  await advance(first.until + Math.ceil((moving.arrives_at.getTime() - first.until) * 7 / 51) + 1);
  expect(await q.hull()).toMatchObject({ status: 'hovering', hover_body_id: second, settlers: 200 });
  expect((await q.route()).served).toEqual([stop, second]);
  const billed = async () => (await pool.query(
    'SELECT dest_body_id FROM settler_routes WHERE origin_body_id=$1', [home])).rows;
  expect(await billed()).toEqual([]);
  await advance(flight.arrivesAt.getTime() + 10);
  expect(await q.hull()).toMatchObject({ status: 'hovering', hover_body_id: goal, settlers: 190, line_course: null });
  expect(await billed()).toEqual([{ dest_body_id: goal }]);
});

it('announces a surprise at the edge, holds for a day with fuel and closed stores, then rearms ordinary stores', async () => {
  const q = await site(40);
  const trip = await q.launch();
  expect((await q.reading(q.nowMs)).line).toBeUndefined();
  const arrived = await q.meet();
  expect(arrived.surprise).toBe(true);
  expect((await q.route()).arrival).toBe(trip.arrivesAt.getTime() + day);
  const stopped = await q.hull();
  expect(stopped.survival_watch).toBeNull();
  const { start, until, ticket } = arrived;
  const fuel = evalShipFuel(stopped, start).units;
  expect(fuel - evalShipFuel(stopped, until).units).toBeCloseTo(lineHoverFuel({ hullCategory: 'cargo', hullSize: 's' }), 8);
  expect(evalShipSurvival(stopped, until)).toEqual(evalShipSurvival(stopped, start));
  await q.order(ticket, 'wait', start + 1);
  await q.ready(ticket);
  const waiting = await q.hull();
  expect(waiting.survival_watch).toBeTruthy();
  expect(evalShipSurvival(waiting, until + day).water).toBeLessThan(evalShipSurvival(waiting, until).water!);
  await q.order(ticket, 'continue', until + day);
  expect((await q.hull()).status).toBe('transit');
  await q.s.edge('ship_arrival', { shipId: q.id });
  expect(await q.hull()).toMatchObject({ status: 'idle', ...q.to, line_course: null });
});

it('pays exactly once from the hold, even after a replay, a new price and a long stay', async () => {
  const q = await site(12, { ore: 1 });
  await q.ask(low);
  await q.launch();
  expect((await q.reading(q.nowMs)).line?.stops[0]?.toll).toEqual(low);
  const { ticket, start, until, edge } = await q.meet();
  expect((await q.hull()).cargo.ore).toBeCloseTo(1 - low.tons);
  await q.s.apply(edge);
  await q.ask(high);
  await q.order(ticket, 'wait', start + 1);
  await expect(q.order(ticket, 'release', until - 1)).rejects.toMatchObject({ code: 'not_available' });
  await q.ready(ticket);
  expect((await q.reading(until)).line?.held).toMatchObject({ paid: true, reason: 'orders', world: { toll: low } });
  await q.order(ticket, 'release', until + 50);
  expect((await q.hull()).line_course).toBeNull();
  await expect(q.order(ticket, 'return', until + 100)).rejects.toMatchObject({ code: 'not_available' });
  expect(await q.stock('ore')).toBeCloseTo(low.tons);
  const reports = await combatReports(pool, q.captain);
  expect(reports.some(r => r.stopShipId === q.id && r.french?.title.startsWith('Escale · '))).toBe(true);
});

it('settles only the shortfall in tank fuel under the shared automatic rule', async () => {
  const q = await site(8, { ore: 0.25 });
  await q.ask({ resource: 'ore', tons: 1 });
  await setFuelRates(pool, q.host, q.stop, { resource: 'ore', rates: { fuel_cold: 0.001 } });
  await q.launch();
  const before = await q.hull();
  const { ticket, start } = await q.meet();
  expect((await q.route()).held!.paid).toBe(true);
  expect(await q.stock('ore')).toBeCloseTo(0.25, 8);
  expect(await q.stock('fuel_cold')).toBeCloseTo(0.00075, 8);
  // The queue wakes on a whole tick. The fuel payment is exact at the projection.
  const atPort = tankAtShare(before, 8 / 60)!.fuel.cold!;
  expect(atPort - evalShipFuel(await q.hull(), start).units).toBeCloseTo(0.00075, 8);
  await q.ready(ticket);
  expect((await q.hull()).status).toBe('transit');
});

it('leaves an unseen toll unpaid when its fuel costs far more than the good, even below the service ceiling', async () => {
  const q = await site(30);
  await q.ask({ resource: 'ore', tons: 0.01 });
  await setFuelRates(pool, q.host, q.stop, { resource: 'ore', rates: { fuel_cold: 500 } });
  await q.launch();
  const { ticket } = await q.meet();
  expect((await q.route()).held).toMatchObject({ paid: false });
  expect(await q.stock('fuel_cold')).toBe(0);
  await q.ready(ticket);
  expect((await q.reading(q.nowMs)).line?.held).toMatchObject({ paid: false, reason: 'toll' });
});

it('keeps an unpaid order blocked, rejects a stale price, and accepts a deliberate fuel signature once', async () => {
  const q = await site(10, { ore: 0.125 });
  await q.ask(high);
  await setFuelRates(pool, q.host, q.stop, { resource: 'ore', rates: { fuel_cold: 2 } });
  await q.launch();
  const { ticket, until } = await q.meet();
  await q.ready(ticket);
  expect((await q.hull()).cargo.ore).toBe(0.125);
  expect(await q.stock('ore')).toBe(0);
  expect((await q.reading(until)).line?.held?.reason).toBe('toll');
  await expect(q.order(ticket, 'release', until + 1)).rejects.toBeTruthy();
  await expect(q.order(ticket, 'continue', until + 1)).rejects.toBeTruthy();
  await expect(moveShip(pool, q.captain, q.id, q.to, { nowMs: until + 1, timeScale: scale })).rejects.toBeTruthy();
  await expect(landShip(pool, q.captain, q.id, { nowMs: until + 1 })).rejects.toBeTruthy();
  const pay = (price: LineToll, maxT: number) => orderAtStop(pool, q.captain, q.id, {
    ticket, action: 'pay', price, fuel: { resource: 'fuel_cold', maxT },
  }, until + 2);
  const amended: LineToll = { resource: 'ore', tons: 0.625 };
  await q.ask(amended);
  expect((await q.reading(until)).line?.held?.world.toll).toEqual(amended);
  await expect(pay(high, 1)).rejects.toBeTruthy();
  await expect(pay(amended, 0.99)).rejects.toBeTruthy();
  expect(await q.stock('ore')).toBe(0);
  await pay(amended, 1);
  await expect(pay(amended, 1)).rejects.toBeTruthy();
  expect(await q.stock('ore')).toBeCloseTo(0.125, 8);
  expect(await q.stock('fuel_cold')).toBeCloseTo(1, 8);
  expect((await q.hull()).status).toBe('transit');
});

it('refuses before the minimum, returns to the departure fix and owes no second toll on the way home', async () => {
  const q = await site(18, { ore: 1 });
  const first = await q.s.planet(q.host, { dx: 7 });
  await postLineToll(pool, q.host, first, low);
  await q.ask(high);
  await q.launch();
  const paid = await q.meet();
  expect(paid.world.id).toBe(first);
  await q.ready(paid.ticket);
  const refused = await q.meet();
  expect(refused.paid).toBe(false);
  await q.order(refused.ticket, 'return', refused.start + 1);
  expect((await q.hull()).status).toBe('hovering');
  await q.ready(refused.ticket);
  const back = await q.hull();
  expect(back).toMatchObject({ status: 'transit', dest_x: q.s.x, dest_y: q.s.y, line_course: { free: true } });
  const homeward = await q.meet();
  expect(homeward.world.id).toBe(first);
  expect(homeward.world.toll).toBeUndefined();
  await q.ready(homeward.ticket);
  await q.s.edge('ship_arrival', { shipId: q.id });
  expect(await q.hull()).toMatchObject({ status: 'idle', x: q.s.x, y: q.s.y });
  expect(await q.stock('ore', first)).toBeCloseTo(low.tons);
  expect(await q.stock('ore')).toBe(0);
});

it.each(['conquest', 'annihilation', 'withdrawal', 'reposting', 'movement', 'orbit back'])('drops the former toll on %s and never pays a new ruler', async change => {
  const q = await site();
  await q.ask(high);
  await q.launch();
  const held = await q.meet();
  expect(held.paid).toBe(false);
  if (change === 'conquest') {
    const successor = await q.s.player('New title');
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [q.stop, successor]);
    expect((await q.s.row('SELECT line_toll FROM bodies WHERE id=$1', [q.stop]))!.line_toll).toBeNull();
    await postLineToll(pool, successor, q.stop, low);
  } else if (change === 'annihilation') {
    await pool.query(`UPDATE bodies SET owner_id=NULL,config=config || '{"annihilated":true}' WHERE id=$1`, [q.stop]);
    await pool.query("UPDATE ships SET status='idle',hover_body_id=NULL WHERE id=$1", [q.id]);
  } else if (change === 'movement' || change === 'orbit back') {
    // The orbital drive leaves a hovering ship at the old coordinates.
    await pool.query('UPDATE bodies SET y=y+2 WHERE id=$1', [q.stop]);
    expect((await q.route()).held?.creditor).toBeUndefined();
    await pool.query("UPDATE ships SET status='idle',hover_body_id=NULL WHERE id=$1", [q.id]);
    if (change === 'orbit back') {
      await pool.query('UPDATE bodies SET y=y-2 WHERE id=$1', [q.stop]);
      expect((await q.s.row('SELECT line_toll FROM bodies WHERE id=$1', [q.stop]))!.line_toll).toEqual(high);
    }
  } else {
    await q.ask(null);
    if (change === 'reposting') await q.ask(low);
  }
  expect((await q.reading(held.start + 1)).line?.held?.paid).toBe(true);
  await q.ready(held.ticket);
  expect((await q.hull()).status).toBe('transit');
  expect(await q.stock('ore')).toBe(0);
});

it('wakes an empty course when a planet moves into its path, without disclosing a future stop', async () => {
  const q = await site(42);
  await pool.query('UPDATE bodies SET y=y+2 WHERE id=$1', [q.stop]);
  await q.launch();
  const { wave } = await q.route();
  await q.s.edge('line_watch', { wave });
  const shifted = q.nowMs + 1;
  await pool.query(`WITH instant AS (SELECT set_config('atg.probe_ms',$2,true))
    UPDATE bodies SET y=y-2 FROM instant WHERE id=$1`, [q.stop, String(shifted)]);
  const change = await q.s.edge('line_watch', { wave, changed: true });
  expect(change.dueAt.getTime()).toBe(shifted);
  expect((await q.reading(shifted)).line).toBeUndefined();
  const contact = await q.s.edge('line_watch', { wave });
  expect(contact.dueAt.getTime()).toBeGreaterThan(shifted);
  expect((await q.reading(contact.dueAt.getTime())).line?.stops).toMatchObject([{ id: q.stop }]);
  expect((await q.meet()).world.id).toBe(q.stop);
});

it.each([true, false])('allows a turn if a world moved into the wake, even with a late survey (%s)', async run => {
  const q = await site(8);
  await pool.query('UPDATE bodies SET y=y+2 WHERE id=$1', [q.stop]);
  await q.launch();
  const { wave } = await q.route();
  await q.s.edge('line_watch', { wave });
  const flight = await q.hull();
  const shifted = q.nowMs + Math.ceil((flight.arrives_at.getTime() - q.nowMs) / 2);
  await pool.query(`WITH instant AS (SELECT set_config('atg.probe_ms',$2,true))
    UPDATE bodies SET y=y-2 FROM instant WHERE id=$1`, [q.stop, String(shifted)]);
  if (run) await q.s.edge('line_watch', { wave, changed: true });
  const result = await moveShip(pool, q.captain, q.id,
    { ...q.to, y: q.s.y + 10, legId: flight.flight_leg.id }, { nowMs: shifted + 1, timeScale: scale });
  expect(result.turn).toBeTruthy();
  expect((await q.route()).known).toEqual([]);
});

it('does not skip a reached stop by turning before the worker has run', async () => {
  const q = await site(8);
  await q.launch();
  const flight = await q.hull();
  const at = q.nowMs + Math.ceil((flight.arrives_at.getTime() - q.nowMs) / 2);
  await expect(moveShip(pool, q.captain, q.id,
    { ...q.to, y: q.s.y + 10, legId: flight.flight_leg.id }, { nowMs: at, timeScale: scale }))
    .rejects.toMatchObject({ code: 'not_available' });
  expect((await q.meet()).world.id).toBe(q.stop);
});

it('can trade at a public market through the ordinary hover alarm', async () => {
  const q = await site(12, { ore: 1 });
  const port = await q.s.building(q.stop, 'spaceport');
  await pool.query(`UPDATE buildings SET config='{"landing":"everyone"}' WHERE id=$1`, [port]);
  const market = await q.s.building(q.stop, 'market');
  await q.s.stock(q.stop, 'food_1', 300);
  await setMarketSlot(pool, q.host, q.stop, market, 0,
    { give: 'ore', get: 'food_1', rate: 1, dailyLimitT: 0, absoluteLimitT: 0, whitelist: [] });
  await pool.query(`UPDATE ships SET survival='{"food_2":0.002,"water":0.01}' WHERE id=$1`, [q.id]);
  await setAutoTrade(pool, q.captain, q.id, [{ resource: 'food_1', belowT: 0.005, buyT: 0.01 }]);
  await q.launch();
  const { start, until } = await q.meet();
  const edge = await q.s.edge('auto_trade_check', { shipId: q.id });
  expect(edge.dueAt.getTime()).toBeGreaterThanOrEqual(start);
  expect(edge.dueAt.getTime()).toBeLessThan(until);
  expect((await q.hull()).cargo.ore).toBeLessThan(1);
  expect(await q.s.count('SELECT id FROM trades WHERE trader=$1', [q.captain])).toBe(1);
});

it('holds a real target of an attack past the day and keeps the reason on its orders', async () => {
  const q = await site();
  await q.launch();
  const { ticket, until } = await q.meet();
  const attacker = await q.s.ship(q.host, 'Talon', { hover: q.stop, dx: 10 });
  await q.s.order(q.host, { action: 'attack', shipIds: [attacker], targetId: q.id }, until - 1);
  await q.ready(ticket);
  expect((await q.reading(until)).line?.held?.reason).toBe('battle');
  expect((await q.hull()).status).toBe('hovering');
  expect(await q.s.count('SELECT FROM combat_participants WHERE ship_id=$1', [q.id])).toBe(1);
  await q.s.nextRound(q.id);
  const reports = await combatReports(pool, q.captain);
  expect(reports.some(r => r.hits.some(h => h.target === 'Oriel'))).toBe(true);
});

it.each([1, 2, 3])('stops a level %i probe and leaves its discoveries off the permanent mail', async level => {
  const q = await site();
  const probe = await q.s.ship(q.captain, 'Scout', { category: 'probe' });
  await pool.query('UPDATE ships SET probe_level=$2 WHERE id=$1', [probe, level]);
  await q.launch(probe);
  const { ticket, until } = await q.meet(probe);
  expect((await q.reading(until - 1, probe)).line?.held?.world.id).toBe(q.stop);
  expect(await combatReports(pool, q.captain)).toEqual([]);
  await q.ready(ticket);
  expect((await q.hull(probe)).status).toBe('transit');
});

it('leaves the personal vessel and a leg already in flight on their original clocks', async () => {
  const q = await site();
  const goal = await q.s.planet(q.captain, { dx: 60 });
  const personal = await q.s.ship(q.captain, 'Crown', { category: 'personal' });
  const direct = await moveShip(pool, q.captain, personal, { bodyId: goal }, { nowMs: q.nowMs, timeScale: scale });
  expect((await q.hull(personal)).line_course).toBeNull();
  expect((await q.hull(personal)).arrives_at).toEqual(direct.arrivesAt);
  await q.launch();
  const legacy = await q.hull();
  // Shape left by the additive migration on an existing row. A stale alarm is harmless.
  await pool.query('UPDATE ships SET line_course=NULL WHERE id=$1', [q.id]);
  await q.s.edge('line_watch', { wave: legacy.line_course.wave });
  const ship = await q.reading(q.nowMs);
  expect(ship.line).toBeUndefined();
  expect(ship.mission!.arrivesAt).toBe(legacy.arrives_at.toISOString());
  await q.s.edge('ship_arrival', { shipId: q.id });
  expect(await q.hull()).toMatchObject({ status: 'idle', ...q.to });
});

it('binds a known price to the fleet review, stops once per hull and replaces the final muster receipts', async () => {
  const q = await site(12, { ore: 1 });
  const partner = await q.craft('Orion');
  const group = await organizeFleet(pool, q.captain, { name: 'Aurora', members: [partner, q.id] });
  const draft = { wing: { group: { id: group.id, revision: group.revision } }, goal: { kind: 'point' as const, ...q.to } };
  const draft1 = await reviewFlight(pool, q.captain, draft, q.nowMs);
  await q.ask(low);
  await expect(sendExpedition(pool, q.captain, draft, draft1.signature, q.nowMs)).rejects.toBeTruthy();
  const review = await reviewFlight(pool, q.captain, draft, q.nowMs);
  expect(review.stops).toMatchObject([{ id: q.stop, toll: low }]);
  expect(review.stopMs).toBe(day);
  expect(review.charges.every(c => c.lineReserve!.hover > 0)).toBe(true);
  const sent = await sendExpedition(pool, q.captain, draft, review.signature, q.nowMs);
  const { ticket, until } = await q.meet();
  expect((await q.route(partner)).held).toMatchObject({ ticket, until, together: true, paid: true });
  expect(await q.stock('ore')).toBeCloseTo(2 * low.tons, 8);
  await q.ready(ticket);
  expect((await q.hull()).arrives_at).toEqual((await q.hull(partner)).arrives_at);
  for (const shipId of [q.id, partner]) await q.s.edge('ship_arrival', { shipId });
  await q.s.edge('fleet_muster', { id: sent.id });
  expect(await q.s.row('SELECT outcome FROM fleet_expeditions WHERE id=$1', [sent.id])).toEqual({ outcome: 'arrived' });
});

it('shows a single unpaid hull as a wait for the whole wing until a new order', async () => {
  const q = await site(12, { ore: 1 });
  const partner = await q.craft('Orion');
  await pool.query("UPDATE ships SET cargo='{}' WHERE id=$1", [partner]);
  await q.ask(low);
  await setFuelRates(pool, q.host, q.stop, { resource: 'ore', rates: { fuel_cold: 1000 } });
  const group = await organizeFleet(pool, q.captain, { name: 'Aurora', members: [partner, q.id] });
  const draft = { wing: { group: { id: group.id, revision: group.revision } }, goal: { kind: 'point' as const, ...q.to } };
  const review = await reviewFlight(pool, q.captain, draft, q.nowMs);
  const sent = await sendExpedition(pool, q.captain, draft, review.signature, q.nowMs);
  const status = async () => (await missionLog(pool, q.captain)).find(m => m.id === sent.id)!;
  const { ticket, until, start } = await q.meet();
  expect((await q.reading(start)).line).toMatchObject({ arrival: null, held: { paid: true, reason: 'fleet' } });
  expect((await q.route(partner)).held).toMatchObject({ ticket, paid: false, reason: 'toll' });
  expect((await status()).dueAt).toBeNull();
  await q.ready(ticket);
  await expect(q.order(ticket, 'release', until + 1)).rejects.toMatchObject({ code: 'not_available' });
  await q.ask(null);
  await q.order(ticket, 'continue', until + 2);
  expect((await q.hull()).status).toBe('transit');
  expect((await q.hull(partner)).status).toBe('transit');
  expect((await status()).dueAt).toBe((await q.route()).arrival);
  expect(await q.stock('ore')).toBeCloseTo(low.tons, 8);
});

it('keeps the signed delivery, changes its clock on discovery and issues one new arrival after waiting', async () => {
  const q = await site(68);
  const { s, captain, nowMs, id } = q;
  const home = await s.planet(captain);
  const away = await s.planet(captain, { dx: 136 });
  await s.building(home, 'spaceport', 3);
  await s.building(away, 'spaceport', 3);
  await s.stock(home, 'ore', 4);
  await pool.query("UPDATE ships SET status='docked',docked_body_id=$2,fuel='{\"cold\":60}' WHERE id=$1", [id, home]);
  await q.ask(low);
  await setFuelRates(pool, q.host, q.stop, { resource: 'ore', rates: { fuel_cold: 1000 } });
  const start = { x: s.x, y: s.y };
  const signed = await signFlight(pool, captain, id, {
    kind: 'shuttle', period: 30, checks: [], start, home: { id: home, ...start },
    away: { id: away, x: s.x + 136, y: s.y }, out: { resource: 'ore', tons: 1, floor: 1 }, back: null,
  }, nowMs);
  const read = async () => (await fleetProgrammes(pool, captain))[0]!;
  const advance = () => s.edge('fleet_instruction', { id: signed.id });
  await advance(); // load
  await advance(); // fly
  const outbound = await read();
  expect(outbound.phase).toBe('arrive');
  const { wave } = await q.route();
  await s.edge('line_watch', { wave });
  await s.edge('line_watch', { wave });
  const later = await read();
  expect(later.due).toBe(outbound.due! + day);
  expect(later.progress.course?.at).toBe(later.due);
  const held = await q.meet();
  expect(held.paid).toBe(false);
  expect((await read()).due).toBeNull();
  expect((await q.hull()).cargo.ore).toBe(1);
  await q.ready(held.ticket);
  await q.ask(null);
  await q.order(held.ticket, 'continue', held.until + day);
  const resumed = await read();
  expect(resumed).toMatchObject({ id: signed.id, anchor: signed.anchor, phase: 'arrive', blocked: null });
  const arrival = await s.edge('ship_arrival', { shipId: id });
  expect(resumed.due).toBe(arrival.dueAt.getTime());
  expect(resumed.progress.course?.at).toBe(resumed.due);
  expect(await s.count("SELECT FROM events WHERE kind='fleet_instruction' AND payload->>'id'=$1 AND processed_at IS NULL",
    [signed.id])).toBe(1);
  await advance(); // arrive
  await advance(); // land
  await advance(); // unload
  expect((await read()).blocked).toBeNull();
  expect(await q.stock('ore', away)).toBeCloseTo(1);
  expect(await q.stock('ore')).toBe(0);
});

it('stops and charges an exterior escort with its carrier, leaving berthed passengers out of the bill', async () => {
  const q = await site(10, { ore: 1 });
  const { s, captain, nowMs } = q;
  const host = await s.ship(captain, 'Eclipse', { category: 'combat', size: 'l', fuel: 120, cargo: { ore: 1 } });
  await pool.query(`UPDATE ships SET crusader_infra=$2, crusader_stock='{"food_1":40,"water":40,"oxygen":40,"fuel_cold":50}',
    crusader_pop='{"children":5,"actives":50,"seniors":5}' WHERE id=$1`, [host, CRUSADER.infra]);
  const guest = await q.craft('Guest');
  await dockAtCrusader(pool, captain, guest, host, { nowMs: nowMs - 1 });
  await q.ask(low);
  await q.launch(host);
  expect((await q.hull()).follow_ship_id).toBe(host);
  const held = await q.meet(host);
  expect((await q.route()).held).toMatchObject({ ticket: held.ticket, together: true, paid: true });
  expect(await q.hull(guest)).toMatchObject({ status: 'docked', follow_ship_id: host, line_course: null });
  expect(await q.stock('ore')).toBeCloseTo(2 * low.tons, 8);
  await q.ready(held.ticket);
  expect(await q.hull(host)).toMatchObject({ status: 'transit' });
  expect(await q.hull()).toMatchObject({ status: 'hovering', follow_ship_id: host, line_course: null });
});

it('keeps an independent escort at its signed rendezvous while its leader waits for passage', async () => {
  const q = await site(30), { s, captain, nowMs } = q;
  const escort = await s.ship(captain, 'Lookout', { category: 'combat', size: 's', dx: 60 });
  await q.ask(high);
  const trip = await q.launch();
  const programme = await signFlight(pool, captain, escort, {
    kind: 'escort', leader: q.id, retaliate: true, period: 30, checks: [], start: q.to,
  }, nowMs);
  const service = () => s.edge('fleet_instruction', { id: programme.id });
  const read = async () => (await fleetProgrammes(pool, captain)).find(p => p.id === programme.id)!;
  await service();
  expect(await read()).toMatchObject({ phase: 'meet', due: trip.arrivesAt.getTime() });
  const { wave } = await q.route();
  await s.edge('line_watch', { wave });
  await s.edge('line_watch', { wave });
  expect((await read()).due).toBe(trip.arrivesAt.getTime() + day);
  const held = await q.meet();
  expect((await read()).due).toBeNull();
  await q.ready(held.ticket);
  const wait = await service();
  expect(await read()).toMatchObject({ phase: 'meet', blocked: null, due: null });
  await q.ask(null);
  await q.order(held.ticket, 'continue', wait.dueAt.getTime() + 1);
  const resume = await read();
  const landed = await s.edge('ship_arrival', { shipId: q.id });
  expect(resume.due).toBe(landed.dueAt.getTime());
  await service();
  await service();
  expect(await read()).toMatchObject({ completed: 1, blocked: null });
  expect(await q.hull(escort)).toMatchObject({ ...q.to, status: 'idle', follow_ship_id: null });
});
