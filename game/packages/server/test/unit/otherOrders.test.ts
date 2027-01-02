/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-45 | docs/DAT.md §14.192 */
import { describe, expect, it } from 'vitest';
import { newWork, ORDER_KINDS, steelChoices, usedGrams, type OrderKind } from '@atg/shared';
import { deliveryKind, orderDeadline, orderSubject, type Delivery } from '../../src/services/orderClock.js';
import { yardSupply } from '../../src/db/orbitalProof.js';
import { projectShipWorks, guestRepair } from '../../src/services/shipWorks.js';
import { bringWorks, dayMs, serveSites, worksReadings, workReturn, type SiteWork } from '../../src/services/works.js';

const events = {
  ship: 'ship_built', item: 'item_fabricated', unit: 'combat_ground', install: 'item_installed',
  remove: 'item_uninstalled', repair: 'structure_mended', port: 'hull_repaired', gate: 'stargate_built',
  habitat: 'work_step', course: 'orbital_step', batch: 'conversion_edge', retool: 'retool_complete', burn: 'work_step',
};
function order(kind: OrderKind): SiteWork {
  const delivery: Delivery = { kind, payload: { playerId: 'private', secret: 'private', itemKey: 'harvest_rig', mounted: [], cores: 4 },
    bodyId: 'world', cargo: false, hostId: 'host' };
  return { ...newWork({ ore: 1 }, 1234, 'id'), kind, buildingId: 'id', asOfMs: 111, wasRunning: false,
    startedAtMs: 111, turnAtMs: null, toldAtMs: null, endsAtMs: null, order: delivery };
}
describe.each(ORDER_KINDS)('%s delivery', kind => {
  it('uses the same store, progress, suspension and refund as a building', () => {
    const free = kind === 'remove' || kind === 'retool';
    const w: SiteWork = { ...order(kind), ...newWork(free ? {} : { ore: 1.000003 }, 1234, 'id') };
    const serve = (job: SiteWork, amount: number) =>
      serveSites([job], { ore: amount }, {}, { stockRates: {}, flows: [] }, true);
    const dry = serve(w, 0).works[0]!;
    expect(dry.state).toBe(free ? 'running' : 'waiting');
    expect(dry.waitingFor).toEqual(free ? [] : ['ore']);
    const start = serve(dry, 2).works[0]!;
    expect(start.state).toBe('running');
    expect(start.doneMs).toBe(0);
    const ratePerDay = free ? 0 : -1.000003 * dayMs() / w.totalMs;
    const stocks = { ore: 2 + ratePerDay * 757 / dayMs() };
    const at = w.asOfMs + 757;
    const [part] = bringWorks([start], { ore: { amount: 2, ratePerDay, asOfMs: w.asOfMs } }, stocks, {}, at);
    const used = free ? 0 : Math.floor(1000003 * 757 / 1234);
    expect(part!.doneMs).toBe(757);
    expect(usedGrams(part!).ore ?? 0).toBe(used);
    expect(Math.round(stocks.ore * 1e6)).toBe(2000000 - used);
    const paused = serve({ ...part!, state: 'suspended' }, stocks.ore);
    const reading = worksReadings(paused, stocks, at).get(w.id)!;
    expect(reading).toMatchObject({ kind, state: 'suspended', doneMs: 757, endsAt: null });
    expect(reading.taken.ore ?? 0).toBe(used / 1e6);
    // What a smelter burned is lost: a burning gives nothing back (DG §6.5).
    expect(workReturn(paused.works[0]!).ore ?? 0).toBe(kind === 'burn' ? 0 : Math.floor(used / 2) / 1e6);
    const next = serve({ ...paused.works[0]!, state: 'waiting' }, stocks.ore).works[0]!;
    expect(orderDeadline(next, at + 563)).toBe(at + 563 + 1234 - 757);
  });
  it('only announces an end while running and never passes the private payload to the owner', () => {
    const w = order(kind);
    expect(deliveryKind(w.order!)).toBe(events[kind]);
    expect(orderDeadline(w, 111)).toBeNull();
    expect(orderDeadline({ ...w, state: 'suspended' }, 111)).toBeNull();
    expect(orderDeadline({ ...w, state: 'running', doneMs: 45 }, 111)).toBe(1300);
    expect(orderDeadline({ ...w, doneMs: 1234, endsAtMs: 999 }, 2000)).toBe(999);
    expect(JSON.stringify(orderSubject(w))).not.toContain('private');
  });
});
it('keeps the original handover instant on a late reading', () => {
  const w = order('course');
  expect(orderDeadline({ ...w, limitMs: 100, doneMs: 30, state: 'running' }, 400)).toBe(470);
  expect(orderDeadline({ ...w, limitMs: 100, doneMs: 100, endsAtMs: 470 }, 800)).toBe(470);
  expect(deliveryKind({ ...order('unit').order!, shipId: 'deck' })).toBe('unit_built');
});

it('replaces an obsolete alarm when the clock records an intervening stop', () => {
  const w = order('course');
  expect(orderDeadline({ ...w, limitMs: 370, doneMs: 370, endsAtMs: 470, paidAtMs: 670 }, 800)).toBe(670);
});

it.each([true, false])('keeps a ship store exact across arbitrarily split readings (hold %s)', cargo => {
  const w = order(cargo ? 'batch' : 'item');
  w.order = { ...w.order!, bodyId: undefined, shipId: 'deck', cargo };
  const key = cargo ? 'cargo' : 'crusader_stock';
  const store = cargo ? 'hold' : 'ship';
  const ship = { cargo: { ore: 1 }, crusader_stock: { ore: 1 } };
  const all = projectShipWorks(ship, [w], store, w.asOfMs + 1234);
  let split = projectShipWorks(ship, [w], store, w.asOfMs);
  for (const ms of [33, 416, 575, 578, 580, 616, 777, 1233, 1234]) {
    split = projectShipWorks({ ...ship, [key]: split.stock }, split.served.works, store, w.asOfMs + ms);
    const paid = usedGrams(split.served.works[0]!).ore!;
    expect(Math.round((split.stock.ore ?? 0) * 1e6) + paid).toBe(1000000);
  }
  expect(split.served.works[0]!.doneMs).toBe(all.served.works[0]!.doneMs);
  expect(Math.round((split.stock.ore ?? 0) * 1e6)).toBe(0);
  expect(projectShipWorks(ship, [w], cargo ? 'ship' : 'hold', w.asOfMs + 500).served.works).toHaveLength(0);
});

it('feeds the orbital yard in shifts with enough room for the rest of the town', () => {
  const price = { steel_h: 15000, crystal_temperate: 2000, fuel_cells: 8000 };
  const goals = yardSupply({ price, taken: {} });
  expect(goals.steel_h).toBeGreaterThan(0);
  expect(Object.values(goals).reduce((a, b) => a + b, 0)).toBeLessThan(800);
  expect(yardSupply({ price, taken: { steel_h: 14997.75, crystal_temperate: 2000, fuel_cells: 7999.999999 } }))
    .toEqual({ steel_h: 3, crystal_temperate: 0, fuel_cells: 1 });
});

it('shows the captain the repair alone without revealing the workshop, reserve or cargo', () => {
  const w: SiteWork = { ...order('port'), ...newWork({ steel_l: 1 }, 1000, 'id'),
    ...steelChoices(10, { steel_l: 67 }), state: 'running', limitMs: 400 };
  const guest = guestRepair(w, w.asOfMs + 600);
  expect(guest).toMatchObject({ kind: 'port', subject: { store: 'ship', name: 'workshop' },
    state: 'running', doneMs: 400, taken: { steel_l: 0.4 }, returns: { steel_l: 0.2 }, endsAt: null, stop: null });
  expect(guest.subject).toEqual({ store: 'ship', name: 'workshop' });
  expect(JSON.stringify(guest)).not.toMatch(/floor|cargo|private|hostId|targetId|menus/i);
  const next = guestRepair({ ...w, limitMs: 1000 }, w.asOfMs + 10);
  expect(next.endsAt).toBe(new Date(w.asOfMs + 1000).toISOString());
  expect(guestRepair({ ...w, state: 'suspended' }, w.asOfMs + 1000).taken).toEqual({ steel_l: 0 });
});

it('draws the boost from the tank alongside hover, never from cargo, and can restart from a refill', () => {
  const d = dayMs();
  const ship = { fuel: { cold: 0.5 }, fuel_rate_u_per_day: -0.5, fuel_as_of: new Date(111),
    engine_type: 'cold', cargo: { fuel_cold: 6 }, crusader_stock: { fuel_cold: 2 } };
  const b = order('batch');
  const w: SiteWork = { ...b, ...newWork({ fuel_cold: 0.5 }, d, 'id'),
    order: { kind: 'batch', shipId: 'v', cargo: false, payload: { itemKey: 'kedge_winch', tank: 'fuel_cold' } } };
  expect(orderSubject(w)?.store).toBe('tank');
  expect(projectShipWorks(ship, [w], 'ship', 111 + d).served.works).toHaveLength(0);
  expect(projectShipWorks(ship, [w], 'hold', 111 + d).served.works).toHaveLength(0);
  const mid = projectShipWorks(ship, [w], 'tank', 111 + d / 4);
  expect(mid.stock).toEqual({ fuel_cold: 0.25 });
  expect(workReturn(mid.served.works[0]!)).toEqual({ fuel_cold: 0.0625 });
  expect(ship.fuel.cold).toBe(0.5);
  const stop = projectShipWorks(ship, [w], 'tank', 111 + d);
  expect(stop.served.works[0]!.state).toBe('waiting');
  expect(stop.stock).toEqual({ fuel_cold: 0 });
  const held = { ...stop.served.works[0]!, state: 'suspended' as const };
  const refill = { ...ship, fuel: { cold: 1 }, fuel_as_of: new Date(111 + d), fuel_rate_u_per_day: 0 };
  const paused = projectShipWorks(refill, [held], 'tank', 111 + 2 * d);
  expect(paused.stock.fuel_cold).toBe(1);
  const done = projectShipWorks(refill, stop.served.works, 'tank', 111 + 2 * d);
  expect(done.served.works[0]!.doneMs).toBe(d);
  const returned = Math.round(done.stock.fuel_cold! * 1e6);
  expect(1000000 - returned + usedGrams(held).fuel_cold!).toBe(500000);
});
