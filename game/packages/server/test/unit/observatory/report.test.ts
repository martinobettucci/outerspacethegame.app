/** @spec docs/BACKLOG.md#O6-45 | docs/OBSERVATORY.md §§1, 2, 4.1, 5 | docs/BOURSE.md §2 | docs/BALANCE_LOG.md M8 */
/** @verifies docs/BACKLOG.md#O6-45 | docs/OBSERVATORY.md §§1, 2, 4.1, 5 | docs/BOURSE.md §2 | docs/BALANCE_LOG.md M8 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
/** @verifies docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { describe, expect, it } from 'vitest';
import { ARCHETYPES } from '@atg/shared';
import { measure, encodeReport, boundary } from '../../../src/observatory/report.js';
import { DAY } from '../../../src/observatory/timeline.js';
import type { Details, Stream, Evidence } from '../../../src/observatory/journal.js';
const hidden = 'private/NEVER-PRINT-KEY';
function script(scale = 1) {
  const data: Evidence = { universe: hidden + 'universe', installedAt: 0, facts: [] };
  const emit = (stream: Stream, at: number, d: Details) => {
    const sequence = String(data.facts.length + 1);
    data.facts.push({ at, sequence, key: hidden + sequence, data: d, stream, scale });
  };
  const change = (stream: Stream, at: number, subject: string, state: Details) =>
    emit(stream, at, { subject: hidden + subject, state });
  function flight(
    label: string,
    at: number,
    expense: Details = { fuel_cells: 2 },
    a = hidden + 'home',
    b = hidden + 'port',
  ) {
    const ship = hidden + label,
      owner = hidden + 'crew',
      trip = label;
    const stores = { food: 5, water: 5, oxygen: 0.01 };
    emit('voyage', at, {
      ship,
      owner,
      trip,
      from: a,
      to: b,
      kind: 'depart',
      spent: expense,
      stores,
      escorts: 0,
    });
    emit('voyage', at + DAY, { ship, owner, trip, to: b, kind: 'arrive', stores });
    return { ship, owner };
  }
  const market = (
    at: number,
    ship: string,
    visitor: string,
    give: string,
    take: string,
    given: number,
    taken: number,
  ) =>
    emit('bargain', at, {
      owner: hidden + 'proprietor',
      world: hidden + 'port',
      ship,
      trader: visitor,
      channel: 'posted',
      give,
      take,
      given,
      taken,
    });
  return {
    data,
    emit,
    market,
    change,
    flight,
    report: (from = 0, until = DAY * 4) => measure(data, from, until, scale),
  };
}
describe('Closed local campaign', () => {
  it('permits unknowns without leaking accounts, worlds, lots, articles or prints', () => {
    const { data, report, emit, change, market } = script();
    expect(() => boundary(data, 100, 'census')).toThrow();
    const none = report();
    expect(none.M1.driftPercent.available).toBe(false);
    expect(none.M2.ratio).toBe(null);
    expect(none.M4.share).toBe(null);
    expect(none.M10.share).toBe(null);
    emit('census', 0, { cells: 100, residents: 100, complete: true });
    emit('registration', 2, { deposits: { ore: 123 } });
    emit('census', DAY * 4, { cells: 120, residents: 100, complete: true });
    emit('personnel', DAY, { kind: 'appointment', archetype: ARCHETYPES[0] });
    emit('personnel', DAY, { kind: 'pod' });
    emit('personnel', DAY + 5, { kind: 'death' });
    emit('personnel', DAY * 4, { kind: 'death' });
    emit('gear', 5, { kind: 'produced', quantity: 1, itemClass: 'armament', foundry: true });
    emit('gear', 6, { kind: 'dismantled', quantity: 1, itemClass: 'armament', foundry: true });
    emit('engagement', 7, { attack: [{ ore: 10 }], defense: [{ fuel_cells: 5 }] });
    emit('engagement', 7, { attack: [{ ore: 10 }], defense: [] });
    emit('auction', 8, { resource: 'fuel_cells', reserve: 4, paid: 4, bidders: 1, outcome: 'sold' });
    emit('auction', 9, { resource: 'fuel_cells', reserve: 4, paid: 5, bidders: 2, outcome: 'sold' });
    change('empire', 0, 'port', {
      active: true,
      empire: hidden + 'proprietor',
      sites: [hidden + 'refinery'],
    });
    change('empire', 0, 'port2', { active: true, empire: hidden + 'proprietor', sites: [] });
    change('empire', 0, 'port3', { active: true, empire: hidden + 'proprietor', sites: [] });
    change('assembly', 1, 'habitat', { active: true, initial: true, empire: hidden + 'proprietor' });
    change('assembly', DAY + 1, 'habitat', { active: false, deployed: true });
    change('escrow', 0, 'shelf/port', { active: true, display: [hidden + 'card'] });
    change('escrow', 1, 'offer', { active: true, kind: 'item', asset: hidden + 'card' });
    change('escrow', 1 + DAY, 'offer', {
      active: false,
      kind: 'item',
      asset: hidden + 'card',
      beforePlunder: true,
    });
    change('storage', 0, 'ship', { active: true, allied: true });
    change('storage', DAY, 'ship', { active: true, allied: false });
    change('storage', DAY * 2, 'ship', { active: false });
    market(20, hidden + 'carrier', hidden + 'buyer', 'ore', 'fuel_cells', 4, 8);
    market(21, hidden + 'carrier', hidden + 'buyer', 'item:' + hidden + 'card', 'fuel_cells', 1, 5);
    const r = report();
    expect(boundary(data, DAY * 5, 'census')).toEqual({ from: 0, until: DAY * 4 });
    expect(r.M1.alert).toMatchObject({ available: true, value: 'within-tolerance' });
    expect(r.M1.registeredWorlds).toMatchObject({ value: 1 });
    expect(r.M3.measured).toBe(1);
    expect(r.M4).toMatchObject({ share: 1, atReserve: 1, settled: 2 });
    expect(r.M5.share).toBeCloseTo(0.25);
    expect(r.M5.returnedBeforePlunder).toBe(1);
    expect(r.M6.dismantled).toBe(1);
    expect(r.M7.unfortified).toBe(1);
    expect(r.M8.unpriced).toBe(2);
    expect(r.M9.observed).toEqual({ pods: 1, deaths: 1, appointments: 1 });
    expect(r.M10.share).toBeCloseTo(0.5);
    expect(r.M11.samples).toBe(2);
    expect(encodeReport(r)).not.toContain(hidden);
  });
  it('keeps a zero initial stock, missing census and interrupted coverage distinct', () => {
    const { report, emit, data } = script();
    data.installedAt = 10;
    emit('census', 0, { cells: 0, residents: 100, complete: true });
    emit('census', DAY * 4, { cells: 9, residents: 100, complete: true });
    expect(report().M1.driftPercent).toMatchObject({ available: false, reason: 'zero-baseline' });
    expect(report(0, DAY).M1.driftPercent).toMatchObject({ available: false, reason: 'absent-closing' });
    expect(report().window.coverage).toBe('partial');
    expect(report().M6.all.rows[0]?.produced).toMatchObject({ reason: 'coverage-gap' });
    data.facts[1]!.scale = 600;
    expect(() => report()).toThrow('one global clock');
  });
  it('nets inputs and fuel against exact recoveries on the same route with a prior independent quote', () => {
    const { emit, flight, market, report } = script();
    market(0, 'external', 'independent', 'junk', 'fuel_cells', 1, 4);
    market(0, 'external', 'independent', 'ore', 'fuel_cells', 1, 1);
    const p = flight('attacker', 100),
      h = flight('hauler', 100);
    emit('piracy', DAY + 100, { kind: 'wreck', field: hidden, ...p });
    emit('piracy', DAY + 100, { kind: 'recovered', field: hidden, ...p, collected: { junk: 3 } });
    market(DAY + 100, h.ship, h.owner, 'ore', 'fuel_cells', 1, 7);
    const a = report().M2;
    expect(a.included).toBe(2);
    expect(a.claimant.profitPerDay).toBe(10);
    expect(a.transport.profitPerDay).toBe(4);
    expect(a.ratio).toBe(2.5);
    emit('piracy', DAY + 101, { kind: 'merge', field: hidden });
    emit('piracy', DAY + 102, { kind: 'recovered', field: hidden, ...p, collected: { junk: 1000 } });
    expect(report().M2.unattributed).toBe(1);
    expect(report().M2.ratio).toBe(2.5);
  });
  it('does not let a traveller value their own trade or re-use gate exposure', () => {
    const { emit, flight, market, report } = script();
    const h = flight('outbound', 3);
    market(DAY + 3, h.ship, h.owner, 'ore', 'fuel_cells', 1, 7);
    emit('voyage', DAY + 4, { kind: 'gate', ...h });
    market(DAY + 9, h.ship, h.owner, 'ore', 'fuel_cells', 1, 1000);
    expect(report().M2).toMatchObject({ orphan: 1, gates: 1, excluded: { unknownRate: 1 }, ratio: null });
  });
  it('charges a witnessed wait until settlement, excluding unmeasured dwell and emptying profit on a missed recovery', () => {
    const { emit, flight, market, report } = script();
    market(0, 'external', 'independent', 'junk', 'fuel_cells', 1, 4);
    market(0, 'external', 'independent', 'ore', 'fuel_cells', 1, 1);
    const p = flight('attacker', 100),
      empty = flight('empty', 100);
    const a = flight('direct', 100),
      b = flight('wait', 100),
      c = flight('unknownWait', 100);
    emit('piracy', DAY + 100, { kind: 'wreck', field: 'debris', ...p });
    emit('piracy', DAY + 100, { kind: 'recovered', field: 'debris', ...p, collected: { junk: 3 } });
    emit('piracy', DAY + 100, { kind: 'wreck', field: 'uncollected', ...empty });
    emit('voyage', DAY + 102, { kind: 'gate', ...empty });
    market(DAY + 100, a.ship, a.owner, 'ore', 'fuel_cells', 1, 7);
    const wait = { since: DAY + 100, used: { food: 0, water: 0, oxygen: 0, fuel_cells: 1 } };
    emit('bargain', 2 * DAY + 100, {
      trader: b.owner,
      ship: b.ship,
      owner: 'shop',
      world: hidden + 'port',
      give: 'ore',
      given: 1,
      take: 'fuel_cells',
      taken: 7,
      channel: 'posted',
      wait,
    });
    market(2 * DAY + 100, c.ship, c.owner, 'ore', 'fuel_cells', 1, 7);
    const r = report().M2;
    expect(r.excluded.incomplete).toBe(1);
    expect(r.claimant).toMatchObject({ passages: 2, profit: 8, days: 2 });
    expect(r.transport).toMatchObject({ passages: 2, profit: 7, days: 3 });
    expect(r.ratio).toBeCloseTo(12 / 7);
  });
  it('adds Exchange fees to commissions without touching bargains, prices or volumes', () => {
    const { change, emit, market, report } = script();
    change('empire', 0, 'port', { active: true, empire: hidden + 'proprietor', sites: [] });
    change('empire', DAY * 3, 'port', { active: false });
    market(10, hidden + 'carrier', hidden + 'buyer', 'ore', 'fuel_cells', 1, 4);
    const before = report();
    const fee = (at: number, resource: string, amount: number, world = 'port') =>
      emit('house_fee', at, { world: hidden + world, owner: hidden + 'proprietor', trader: hidden + 'buyer', resource, amount });
    fee(5, 'ore', 0.5); // No price is known yet.
    fee(10, 'fuel_cells', 0.25);
    fee(20, 'ore', 0.5);
    fee(DAY * 3 + 1, 'ore', 100); // The place no longer has a Sovereign.
    fee(DAY * 4, 'ore', 100); // Outside the window.
    const priced = report(6);
    expect(priced.M8).toMatchObject({ receipts: 3, exchangeFees: 2, feesOutsideHubs: 1, unpriced: 1, hubs: 1 });
    expect(priced.M8.groups).toHaveLength(1);
    expect(priced.M8.groups[0]!.commission.amounts.total).toEqual({ status: 'known', value: 2_250_000n });
    expect(priced.M8.groups[0]!.commission.perDayMinor.status).toBe('known');
    const all = report();
    expect(all.M8).toMatchObject({ receipts: 4, exchangeFees: 3, feesOutsideHubs: 1, unpriced: 2 });
    expect(all.M8.groups[0]!.commission.amounts.total.status).toBe('unknown');
    expect(all.M8.replacement).toEqual(before.M8.replacement);
    expect(all.M11).toEqual(before.M11);
    expect(encodeReport(all)).not.toContain(hidden);
  });
  it('counts a fee of an unobserved world without inventing its daily rate', () => {
    const { emit, report } = script();
    emit('house_fee', 5, { world: hidden + 'port', owner: 'o', trader: 't', resource: 'fuel_cells', amount: 1 });
    const { M8 } = report();
    expect(M8).toMatchObject({ receipts: 1, exchangeFees: 1, feesOutsideHubs: 0 });
    expect(M8.groups[0]!.commission.amounts.total).toEqual({ status: 'known', value: 1_000_000n });
    expect(M8.groups[0]!.commission.perDayMinor.status).toBe('unknown');
  });
  it('stays readable when a fee is older than the first reign observed on its world', () => {
    const { change, emit, report } = script();
    const fee = (at: number) =>
      emit('house_fee', at, { world: hidden + 'port', owner: 'o', trader: 't', resource: 'fuel_cells', amount: 1 });
    fee(5);
    change('empire', 10, 'port', { active: true, empire: 'o', sites: [] });
    for (const at of [10, 19]) fee(at); // Both ends of the reign.
    change('empire', 20, 'port', { active: false });
    fee(20);
    // First seen without a Sovereign, and never seen with one.
    change('empire', 30, 'ruin', { active: false });
    emit('house_fee', 31, { world: hidden + 'ruin', owner: 'o', trader: 't', resource: 'fuel_cells', amount: 1 });
    const { M8 } = report();
    expect(M8).toMatchObject({ receipts: 2, hubs: 1, exchangeFees: 2, feesOutsideHubs: 3 });
    expect(M8.groups[0]!.commission.amounts.total).toEqual({ status: 'known', value: 2_000_000n });
  });
  it('does not re-count earlier projects, missing clocks and late closures in later periods', () => {
    const { emit, change, report } = script();
    change('empire', 0, 'site', { active: true, empire: 'one', sites: ['works'] });
    change('assembly', DAY, 'construction', { active: true, empire: 'one', initial: true });
    change('assembly', DAY * 2, 'construction', { active: false, deployed: true });
    emit('storage', DAY, { late: true, subject: 'unknown', state: { active: false } });
    emit('settlement', DAY * 3, { kind: 'ship', method: 'fixed', resource: 'ore', paid: 12 });
    const earlier = report();
    expect(earlier.M3).toMatchObject({ projects: 1, measured: 1, deliveries: 1 });
    expect(earlier.M10).toMatchObject({ late: 1, missing: 1 });
    const later = report(3 * DAY, 4 * DAY);
    expect(later.M4).toMatchObject({
      fixed: 1,
      timed: 0,
      fixedTenders: [{ tender: 'ore', tons: 12, count: 1 }],
    });
    expect(later.M3).toMatchObject({ projects: 0, measured: 0, deliveries: 0 });
    expect(later.M10).toMatchObject({ late: 0, missing: 0 });
  });
});
