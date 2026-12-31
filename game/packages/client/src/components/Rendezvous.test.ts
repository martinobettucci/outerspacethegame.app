/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @verifies docs/BACKLOG.md#O1-67 | docs/BACKLOG.md#O1-75 | docs/DESIGN_SYSTEM_APP.md §14.96, §14.100 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
import { describe, expect, it } from 'vitest';
import { FUEL_TRANSFER_RADIUS_PC, PROBE } from '@atg/shared';
import { debrisFamilies, debrisFamily } from '../scenes/debrisField';
import type { GalaxyBody, ShipView } from '../api';
import { receivers, rendezvous, starWithinRange, transferPlan, validFix } from './Rendezvous';

const ship = (id: string, v: Partial<ShipView> = {}) =>
  ({
    id,
    x: 0,
    y: 0,
    name: 'Tanker',
    status: 'idle',
    hullCategory: 'cargo',
    hullSize: 'm',
    accessories: [],
    engineType: 'cold',
    fuel: { cold: 39.25 },
    tankU: 60,
    ...v,
  }) as ShipView;
const probe = ship('probe1', {
  hullCategory: 'probe',
  probeLevel: 3,
  fuel: { cold: 45, hot: 5, gas: 18 },
});
const receiver = ship('rescue', { x: FUEL_TRANSFER_RADIUS_PC, status: 'stranded' });

describe('fixed chart contacts', () => {
  it('passes world-independent coordinates to the helm and excludes the source, moving and hosted contacts', () => {
    const wreck = { name: 'Alfa', id: 'wreck', x: 10, y: 15, hullCategory: 'combat', hullSize: 'l' };
    const debris = { id: 'debris', x: 3, y: 3, amountT: 4.5 };
    const fixes = rendezvous(
      [
        probe,
        receiver,
        ship('a', { status: 'transit' }),
        ship('b', { hoverBodyId: 'world' }),
        ship('c', { followShipId: 'parent' }),
        ship('d', { status: 'docked' }),
      ],
      [wreck],
      [debris],
      probe.id,
    );
    expect(fixes.map((f) => f.beacon.id)).toEqual(['rescue', 'wreck', 'debris']);
    for (const f of fixes) {
      expect(f).not.toHaveProperty('id');
      expect(validFix(fixes, f)).toBe(true);
      expect(validFix([], f)).toBe(false);
      expect(validFix(fixes, { ...f, x: f.x + 1e-4 })).toBe(false);
    }
    expect(validFix([], { x: 20, y: 25 })).toBe(true);
  });
  it('hands the family and the load of a debris field to its picture, the same as on the map', () => {
    const fields = Array.from({ length: 40 }, (_, i) => ({ id: 'field-' + i, x: i, y: 1, amountT: i + 1 }));
    const fixes = rendezvous([], [], fields, 'source');
    for (const [i, { beacon }] of fixes.entries())
      expect(beacon.field).toEqual({ family: debrisFamily(fields[i]!.id), amountT: i + 1 });
    expect(new Set(fixes.map((f) => f.beacon.field?.family)).size).toBe(debrisFamilies.length);
  });
  it('keeps the mark after a scoop and gives the course picture only the local shape', () => {
    const field = { id: 'fallen', x: -0.5, y: 1, amountT: 0 };
    const [remote] = rendezvous([], [], [field], 'source');
    const [local] = rendezvous([], [], [{ ...field, floating: { gold: 0.22 } }], 'source');
    expect(remote!.beacon.name).toBe('Debris · fallen');
    expect(remote!.beacon.field).not.toHaveProperty('containers');
    expect(local!.beacon.name).toBe('Closed containers · fallen');
    expect(local!.beacon.field).toEqual({ amountT: 0, family: debrisFamily(field.id), containers: true });
    expect(validFix([local!], remote!)).toBe(true);
    expect(validFix([], remote!)).toBe(false);
  });
  it('allows stranded open-space recipients at the exact limit, with a matching engine and only spare capacity', () => {
    const fleet = [
      probe,
      receiver,
      ship('far', { x: FUEL_TRANSFER_RADIUS_PC + 0.0001 }),
      ship('collect', { harvestingStarId: 'star' }),
      ship('probe2', { hullCategory: 'probe' }),
      ship('person', { hullCategory: 'personal' }),
      ship('held', { followShipId: 'carrier' }),
    ];
    expect(receivers(probe, fleet)).toEqual([receiver]);
    const p = transferPlan(probe, receiver, fleet);
    expect(p).toEqual({ fuel: 'cold', available: 45, room: 20.75, limit: 20.75, busy: false });
    expect(transferPlan(probe, { ...receiver, engineType: 'hot' }, fleet).limit).toBe(5);
    expect(transferPlan(probe, { ...receiver, fuel: { cold: 60 } }, fleet).limit).toBe(0);
  });
  it('counts coupled tankers against the receiving fitting', () => {
    const line = ship('connected', {
      transfer: { targetId: receiver.id, unitsPlanned: 2, endsAt: null, fuelType: 'cold' },
    });
    expect(transferPlan(probe, receiver, [line]).busy).toBe(true);
    const advanced = { ...receiver, accessories: ['advanced_refueling_system'] };
    expect(transferPlan(probe, advanced, [line]).busy).toBe(false);
    expect(transferPlan(probe, advanced, [line, { ...line, id: 'other' }]).busy).toBe(true);
  });
  it('uses the nearest surveyed fuel star, tie breaking by identifier', () => {
    const edge = {
      id: 'b',
      x: 0,
      y: PROBE.scoopRangePc,
      bodyType: 'star',
      starFuelType: 'cold',
    } as GalaxyBody;
    const near = { ...edge, id: 'a', y: -edge.y };
    const far = { ...edge, y: edge.y + 0.001 };
    const hidden = { ...edge, starFuelType: null, y: 0.001 };
    expect(starWithinRange(probe, [far, hidden])).toBeUndefined();
    expect(starWithinRange(probe, [edge, near])).toBe(near);
    expect(starWithinRange(probe, [near, { ...edge, y: 0.1 }])?.id).toBe('b');
  });
});
