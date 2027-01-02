/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §2.3/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O1-67 | docs/FLIGHT.md §§13, §15, §22 | docs/DESIGN_SYSTEM_APP.md §14.100, §14.106 | docs/MANUAL_PLAN.md §10.82, §10.90 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 */
/** @verifies docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import { describe, it, expect } from 'vitest';
import type { ShipView, DerelictView, JunkFieldView } from '../api';
import { debrisCraft, recoveryChoices, pressure, recoveryCraft, recoveryMark, sameCell } from './recovery';
import { CLAIM_RADIUS_PC, JUNK_CELL_PC, PEOPLE_NEEDS } from '@atg/shared';

const derelict = {
  id: 'lost',
  x: 52,
  y: 20,
  name: 'Hauler',
  hullCategory: 'cargo',
  hullSize: 's',
} as DerelictView;
const scrap = { id: 'field', x: 52, y: 20, amountT: 0.125 } as JunkFieldView;
const make = (id: string, x: number, overrides: Partial<ShipView> = {}) =>
  ({ id, x, y: 20, status: 'idle', claimRig: true, ...overrides }) as ShipView;
const report = recoveryMark({ kind: 'wreck', id: 'lost' }, [derelict], [scrap])!;
describe('Recovery watch', () => {
  it('drops vanished contacts and never borrows a different kind of target', () => {
    expect(recoveryMark(null, [derelict], [scrap])).toBeNull();
    expect(recoveryMark({ kind: 'wreck', id: 'field' }, [derelict], [scrap])).toBeNull();
    expect(recoveryMark({ kind: 'junk', id: 'field' }, [derelict], [])).toBeNull();
    expect(report.point).toBe(derelict);
  });
  it('chooses by the available equipment, actual reach then range and a stable tie', () => {
    const ready = make('a', 52 + CLAIM_RADIUS_PC);
    const fleet = [
      make('b', ready.x),
      make('c', 54),
      make('d', 52, { claimRig: false }),
      make('e', 52, { followShipId: 'c' }),
      make('f', 52, { claimingTargetId: 'other' }),
      ready,
    ];
    const target = recoveryCraft(report, fleet)!;
    expect(target.ship).toBe(ready);
    expect(target.here).toBe(true);
    expect(target.bearing).toBe(270);
    expect(recoveryCraft(report, [fleet[1]!])?.here).toBe(false);
    expect(recoveryCraft(report, [])).toBeUndefined();
  });
  it('bounds a scoop by the cell rather than Euclidean proximity', () => {
    const field = recoveryMark({ kind: 'junk', id: 'field' }, [], [scrap])!;
    expect(sameCell(scrap, { x: 52 + JUNK_CELL_PC, y: 20 })).toBe(false);
    const below = make('a', 51.999, { junkCollector: true });
    const above = make('b', 52 + 0.99 * JUNK_CELL_PC, { junkCollector: true });
    expect(recoveryCraft(field, [make('c', 52), below, above])?.ship).toBe(above);
    expect(recoveryCraft(field, [below])?.here).toBe(false);
  });
});
it('prefers a ready ship and keeps a more distant reviewed call sign distinct from a twin', () => {
  const relief = make('help', 58, { crewCount: 1 });
  expect(
    recoveryCraft(report, [make('s', 52, { status: 'stranded' }), make('a', 54, { crewCount: 0 }), relief])
      ?.ship,
  ).toBe(relief);
  const twin = { ...derelict, x: 52 + 0.7 * CLAIM_RADIUS_PC, id: 'second' };
  const lost = { ...derelict, x: 52 + 1.01 * CLAIM_RADIUS_PC, id: 'far' };
  const craft = make('c', 52);
  expect(recoveryChoices([derelict, lost, twin], craft, twin.id).map((o) => [o.w.id, o.reviewed])).toEqual(
    [
      ['second', true],
      ['lost', false],
    ],
  );
  expect(recoveryChoices([derelict], craft, twin.id)[0]?.reviewed).toBe(false);
});
describe('Reserve instruments', () => {
  const manifest = {
    crewPeople: { human: 1, forged: 0, vess: 0 },
    hullCategory: 'cargo',
    hullSize: 's',
    accessories: [],
    survival: { food_1: 0, food_2: 0.2, food_3: 0, water: 0.2, oxygen: 0.2, cells: 0, watch: null, standby: false },
  };
  const fill = (p: ReturnType<typeof pressure>, key: string) => p!.reserves.find((r) => r.key === key)?.fill;
  it('separates initial supplies from the service ceiling, alert and first loss', () => {
    const p = pressure(manifest)!;
    expect(p.days).toBeCloseTo(200);
    expect(p.nominal).toBeCloseTo(14);
    expect(p.extra).toBeCloseTo(186);
    expect(p.alarm).toBeCloseTo(3.5);
    expect(p.reserves.map((r) => r.key)).toEqual(['food', 'water', 'oxygen']);
    expect(fill(p, 'oxygen')).toBeCloseTo(0.2 / (14 * PEOPLE_NEEDS.human.oxygen));
  });
  it('reads no data only without crew, reads an empty reservoir as zero', () => {
    const survival = manifest.survival;
    expect(pressure({ ...manifest, crewPeople: { human: 0, forged: 0, vess: 0 } })).toBeNull();
    expect(pressure({ ...manifest, survival: { ...survival, food_2: 0 } })?.days).toBe(0);
    expect(pressure({ ...manifest, survival: { ...survival, oxygen: PEOPLE_NEEDS.human.oxygen } })?.days).toBeCloseTo(1);
    expect(fill(pressure({ ...manifest, survival: { ...survival, oxygen: null } }), 'oxygen')).toBeNull();
  });
  it('watches the cells of a Forged crew and nothing it does not use', () => {
    const forged = { ...manifest, crewPeople: { human: 0, forged: 1, vess: 0 } };
    const p = pressure({ ...forged, survival: { ...manifest.survival, food_2: 0, oxygen: 0, cells: 0.00025 * 3 } })!;
    expect(p.reserves.map((r) => r.key)).toEqual(['water', 'cells']);
    expect(p.days).toBeCloseTo(3);
    expect(p.days).toBeLessThanOrEqual(p.alarm);
    expect(pressure(forged)!.days).toBe(0);
  });
});

describe('Ships for a debris field', () => {
  const ship = (id: string, x: number, over: Partial<ShipView> = {}) =>
    make(id, x, { hullCategory: 'cargo', crewCount: 1, junkCollector: false, ...over } as Partial<ShipView>);
  it('lists the hulls with a collector first, ready ones before the others, then by distance', () => {
    const list = debrisCraft(scrap, [
      ship('near', 53),
      ship('scout', 52.6, { hullCategory: 'probe' } as Partial<ShipView>),
      ship('coat', 52.6, { hullCategory: 'personal' } as Partial<ShipView>),
      ship('dry', 54, { junkCollector: true, status: 'stranded' }),
      ship('far', 90, { junkCollector: true }),
      ship('close', 70, { junkCollector: true }),
    ]);
    expect(list.map((c) => c.ship.id)).toEqual(['close', 'far', 'dry', 'near']);
    expect(list.map((c) => c.collector)).toEqual([true, true, true, false]);
  });
  it.each([
    [{ status: 'transit' }, 'flight'],
    [{ followShipId: 'lead' }, 'escort'],
    [{ status: 'warehoused' }, 'stored'],
    [{ status: 'stranded' }, 'fuel'],
    [{ claimingTargetId: 'wreck' }, 'claim'],
    [{ crewCount: 0 }, 'crew'],
    [{ status: 'hovering' }, undefined],
  ] as [Partial<ShipView>, string | undefined][])('%o holds a ship for: %s', (over, reason) => {
    expect(debrisCraft(scrap, [ship('a', 60, over)])[0]!.reason).toBe(reason);
  });
  it('asks a docked ship at the site to undock and lets a stopped one collect', () => {
    expect(debrisCraft(scrap, [ship('a', 52, { status: 'docked' })])[0]).toMatchObject({ here: true, reason: 'undock' });
    expect(debrisCraft(scrap, [ship('a', 52, { crewCount: 0 })])[0]).toMatchObject({ here: true, reason: undefined });
  });
});
