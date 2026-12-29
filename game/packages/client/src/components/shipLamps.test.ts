/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §2.3/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O2-46 | docs/DESIGN_SYSTEM_APP.md §14.118 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O1-63 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/DESIGN_SYSTEM.md §7 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-89 | docs/DESIGN_SYSTEM_APP.md §14.5 */
import { describe, expect, it } from 'vitest';
import { HULLS } from '@atg/shared';
import { lowGauge, shipLamps, type LampReading } from './shipLamps';

const full = { food_1: 0, food_2: 1e3, food_3: 0, water: 1e3, oxygen: 1e3, cells: 0, watch: null, standby: false };
const calm: LampReading = {
  hullCategory: 'cargo', hullSize: 's', status: 'docked', hull: { hp: 100, maxHp: 100, wearPerDay: 0 },
  fuel: { fuel_gas: 60 }, tankU: 60, crewPeople: { human: 1, forged: 0, vess: 0 }, survival: full, accessories: [], anchoredProbeId: null,
  retrievesAt: null, installingItem: null, establishesAt: null, noxWork: null, claimingTargetId: null,
  harvestingStarId: null, transfer: null, morphingShield: null, conversions: {}, crusader: null,
};
const lamps = (patch: Partial<LampReading>, programme?: { blocked?: unknown }) =>
  shipLamps({ ...calm, ...patch }, programme);
const soon = '2300-01-01T00:00:00.000Z';
const crusader = (patch: Partial<NonNullable<LampReading['crusader']>> = {}) => ({
  docks: { s: 0, m: 0, l: 0 }, stock: { oxygen: 1, water: 1, food_1: 1 }, orders: [], items: {},
  pop: { children: 0, actives: 10, seniors: 0 }, peoples: null, vehicles: [], vehiclePlaces: { s: 0, m: 0, l: 0 },
  probes: { built: 0, capacity: 5, maxLevel: 3 as const, nextAt: null }, ...patch,
});

describe('Lamps on the tabs of a ship', () => {
  it('stays dark on a healthy ship at rest, and for a hull without tanks or crew', () => {
    expect(HULLS.cargo_s).toBeDefined();
    expect(lamps({})).toEqual({});
    expect(lamps({ hullCategory: 'personal', hullSize: null, tankU: 0, fuel: {}, crewPeople: { human: 0, forged: 0, vess: 0 },
      hull: { hp: 0, maxHp: 0, wearPerDay: 0 }, survival: { ...full, food_2: 0 } })).toEqual({});
  });

  it('turns the gauge and the lamp amber at the same reading', () => {
    expect([lowGauge(15, 60), lowGauge(14.99, 60), lowGauge(0, 0)]).toEqual([false, true, false]);
    expect(lamps({ fuel: { fuel_gas: 15 } })).toEqual({});
    expect(lamps({ fuel: { fuel_gas: 10, fuel_hot: 4 } })).toEqual({ Flight: 'urgent' });
    expect(lamps({ hull: { hp: 24, maxHp: 100, wearPerDay: 0 } })).toEqual({ Flight: 'urgent' });
  });

  it.each(['food_2', 'water', 'oxygen'] as const)('asks for attention when %s runs out', (key) => {
    expect(lamps({ survival: { ...full, [key]: 0 } })).toEqual({ Flight: 'urgent' });
  });

  it('shows a programme under way, and a paused one as urgent', () => {
    expect(lamps({}, {})).toEqual({ Flight: 'active' });
    expect(lamps({}, { blocked: 'fuel' })).toEqual({ Flight: 'urgent' });
    expect(lamps({ anchoredProbeId: 'probe' })).toEqual({ Flight: 'active' });
  });

  it.each<[string, Partial<LampReading>, object]>([
    ['a retrieval', { status: 'warehoused', retrievesAt: soon }, { Berth: 'active' }],
    ['a fitting', { status: 'warehoused', installingItem: 'claim_rig' }, { Hold: 'active' }],
    ['a seal being packed', { status: 'warehoused', custody: 'packing' }, { Berth: 'active' }],
    ['a settlement', { status: 'colonizing', establishesAt: soon }, { Cabin: 'active' }],
    ['a claim', { claimingTargetId: 'wreck' }, { Systems: 'active' }],
    ['a harvest', { harvestingStarId: 'star' }, { Systems: 'active' }],
    ['a winch', { noxWork: {} as LampReading['noxWork'] }, { Systems: 'active' }],
    ['a transfer', { transfer: { targetId: 'a', fuelType: 'gas', unitsPlanned: 1, endsAt: soon } }, { Systems: 'active' }],
    ['a changing shield', { morphingShield: 'hot' }, { Systems: 'active' }],
    ['a running machine', { conversions: { a: { runPct: 40, direction: 'forward', startedAtMs: 0 } } }, { Systems: 'active' }],
    ['a batch', { conversions: { a: { runPct: 100, direction: 'forward', startedAtMs: 0, processEndsAtMs: 9 } } }, { Systems: 'active' }],
    ['a charged primer', { conversions: { a: { runPct: 0, direction: 'forward', startedAtMs: 0, boostUntilMs: 9 } } }, { Systems: 'active' }],
    ['a carrier order', { crusader: crusader({ orders: [{}] as never }) }, { Systems: 'active' }],
    ['a sealed hull', { status: 'warehoused', custody: 'sealed' }, {}],
  ])('marks %s', (_, patch, expected) => expect(lamps(patch)).toEqual(expected));

  it('puts what needs a decision before the work under way', () => {
    const starved = { runPct: 0, direction: 'forward', startedAtMs: 0 };
    expect(lamps({ claimingTargetId: 'wreck', conversions: { a: starved } })).toEqual({ Systems: 'urgent' });
    for (const key of ['oxygen', 'water', 'food_1'])
      expect(lamps({ crusader: crusader({ orders: [{}] as never, stock: { ...crusader().stock, [key]: 0 } }) }))
        .toEqual({ Systems: 'urgent' });
    expect(lamps({ crusader: crusader({ pop: null, stock: {} }) })).toEqual({});
  });

  it('follows debris to the tab where the captain can act', () => {
    const hull = { hp: 30, maxHp: 100, wearPerDay: 0.15, kineticPerDay: 40 };
    expect(lamps({ hull, status: 'idle' })).toEqual({ Systems: 'urgent' });
    expect(lamps({ hull, status: 'transit' })).toEqual({ Flight: 'urgent' });
    // Most fields thin out first: they ask for no decision.
    expect(lamps({ hull: { ...hull, hp: 90 }, status: 'idle' })).toEqual({});
    expect(lamps({ hull: { ...hull, wearPerDay: 0.05, kineticPerDay: 0.05 }, status: 'idle' })).toEqual({});
  });
});
