/** @verifies docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§7, 9, 14, 17, 21 | docs/DAT.md §14.77 | docs/ANIMATION.md §16 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
import { describe, expect, it } from 'vitest';
import type { ShipView } from '../../api';
import { colonyCraft, signCraft } from '../colonyCraft';
import { MARK, ORBIT_PERIOD, orbitLane, orbitReach, placeMarks } from './chartOrbit';
import { groundAprons } from './groundCraft';

const disc = { x: 300, y: 200, r: 52 };
const plate = { x: 0, y: 75, w: 132, h: 22 };
describe('orbit', () => {
  it('goes round once per period, outside the disc and clear of the name', () => {
    const at = (t: number) => orbitLane(disc, 0, 1, 14, t, plate);
    expect(at(ORBIT_PERIOD).x).toBeCloseTo(at(0).x);
    for (let t = 0; t < ORBIT_PERIOD; t += 0.25) {
      const p = at(t);
      expect(Math.hypot(p.x - disc.x, p.y - disc.y)).toBeGreaterThan(disc.r + p.r);
      const under =
        Math.abs(p.x - disc.x - plate.x) < plate.w / 2 && Math.abs(p.y - disc.y - plate.y) < plate.h / 2 + p.r;
      expect(under).toBe(false);
      const next = at(t + 0.25);
      expect(Math.hypot(next.x - p.x, next.y - p.y)).toBeLessThan(5);
    }
  });
  it('keeps a crowd apart on as many rings as it needs', () => {
    const crowd = Array.from({ length: 40 }, (_, i) => orbitLane(disc, i, 40, 14, 12));
    for (const [i, a] of crowd.entries())
      for (const b of crowd.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(27);
  });
  it('stays on the plain ring when the name is close enough', () => {
    expect(orbitReach(200, 1, 10, plate)).toBe(200);
    expect(orbitReach(80, 1, 10)).toBe(80);
  });
});

describe('marks', () => {
  const frame = { width: 900, height: 600 };
  it('marks each visible world that holds craft, and only those', () => {
    const discs = [
      { id: 'a', x: 200, y: 200, r: 50 },
      { id: 'b', x: 600, y: 200, r: 50 },
      { id: 'far', x: 4000, y: 200, r: 50 },
    ];
    const marks = placeMarks(discs, new Map([['a', 3], ['far', 2]]), [], frame);
    expect(marks.map((m) => [m.id, m.count])).toEqual([['a', 3]]);
    expect(marks[0]!.x).toBeGreaterThan(200);
    expect(marks[0]!.y).toBeLessThan(200);
  });
  it('takes another shoulder when a name is in the way, and is never lost', () => {
    const world = [{ id: 'a', x: 200, y: 200, r: 50 }];
    const held = new Map([['a', 1]]);
    const [mark] = placeMarks(world, held, [{ x: 200, y: 100, w: 90, h: 100 }], frame);
    expect(mark!.y).toBeGreaterThan(200);
    expect(placeMarks(world, held, [{ x: 0, y: 0, w: 900, h: 600 }], frame)).toHaveLength(1);
    const [tiny] = placeMarks([{ id: 'a', x: 200, y: 200, r: 9 }], held, [], frame);
    expect(tiny!.x - MARK.w / 2).toBeGreaterThanOrEqual(200);
  });
});

describe('ground', () => {
  const ship = (id: string, hullCategory: string, hullSize: string | null) => ({ id, hullCategory, hullSize });
  it('keeps every hull off the parcels, the guards, the piers and the others', () => {
    const grid = { cols: 3, rows: 4 };
    const guards = [{ x: 0, z: 2.246 }, { x: 1.746, z: 0 }, { x: 0.43, z: 2.246 }];
    const piers = [{ x: 2.6, z: 1.5 }];
    const ships = [
      ...Array.from({ length: 30 }, (_, i) => ship('c' + String(i).padStart(2, '0'), 'combat', 's')),
      ship('z', 'personal', null),
      ship('y', 'civil', 'l'),
    ];
    const aprons = groundAprons(grid, ships, guards, piers);
    expect(aprons).toHaveLength(ships.length);
    // The Sovereign stands nearest the camera, whatever its identity.
    expect(aprons[0]!.id).toBe('z');
    for (const [i, a] of aprons.entries()) {
      expect(Math.abs(a.x) > 1.5 + a.radius || Math.abs(a.z) > 2 + a.radius).toBe(true);
      for (const g of guards) expect(Math.hypot(g.x - a.x, g.z - a.z)).toBeGreaterThan(a.radius + 0.2);
      for (const q of piers) expect(Math.hypot(q.x - a.x, q.z - a.z)).toBeGreaterThan(a.radius + 0.59);
      for (const b of aprons.slice(i + 1))
        expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(a.radius + b.radius);
    }
    expect(groundAprons(grid, [...ships].reverse(), guards, piers)).toEqual(aprons);
  });
});

describe('one world', () => {
  const at = (id: string, over: Partial<ShipView>) =>
    ({ id, name: id, status: 'docked', dockedBodyId: 'w', hoverBodyId: null, followShipId: null, ...over }) as ShipView;
  const building = (id: string, key: string, level: number, status = 'active') =>
    ({ id, key, level, status, tileIndex: 0 }) as never;
  const fleet = [
    at('anchor', { hullCategory: 'personal', hullSize: null }),
    at('one', { hullCategory: 'cargo', hullSize: 's' }),
    at('two', { hullCategory: 'cargo', hullSize: 's' }),
    at('three', { hullCategory: 'cargo', hullSize: 's' }),
    at('kept', { hullCategory: 'cargo', hullSize: 'm', status: 'warehoused' }),
  ];
  it('puts hulls on the ground without a port, and on its berths with one', () => {
    const bare = colonyCraft({ id: 'w', buildings: [], docks: null }, fleet);
    expect(bare.ground.map((s) => s.id).sort()).toEqual(['anchor', 'one', 'three', 'two']);
    expect(bare.storeId).toBeNull();
    const built = colonyCraft(
      { id: 'w', buildings: [building('p', 'spaceport', 1), building('h', 'warehouse', 1)], docks: null },
      fleet,
    );
    expect(built.ground.map((s) => s.id)).toEqual(['anchor']);
    expect(built.loads).toEqual([{ portId: 'p', taken: 2, berths: 2, overflow: 1 }]);
    // The hull without a berth is still in the list of the port.
    expect(signCraft(built, 'p').craft).toHaveLength(3);
    expect(signCraft(built, 'h').craft.map((s) => s.id)).toEqual(['kept']);
  });
});
