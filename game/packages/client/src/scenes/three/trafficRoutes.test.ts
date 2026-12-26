/** @verifies docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
// traffic.test.ts
import { describe, expect, it } from 'vitest';
import type { Point, Site, Traveler } from './streetTypes';
import { journey, roadMap } from './trafficRoutes';

const USES: readonly Site['use'][] = ['residential', 'industry', 'service', 'works'];
const town = (cells: readonly (readonly [number, number])[], load = 1): Site[] =>
  cells.map(([x, z], id) => ({ id, x, z, load, use: USES[(x + 2 * z) & 3] ?? 'service' }));
const DENSE = Array.from({ length: 24 }, (_, i) => [i % 6, Math.floor(i / 6)] as const);
// Ring around a hole, a diagonal-only neighbour and a detached site.
const SPARSE = [
  [0, 0],
  [1, 0],
  [2, 0],
  [0, 1],
  [2, 1],
  [0, 2],
  [1, 2],
  [2, 2],
  [3, 3],
  [-3, 0],
] as const;
const WORLDS = [
  DENSE,
  SPARSE,
  [[0, 0]] as const,
  [
    [0, 0],
    [1, 1],
  ] as const,
];
const id = (a: Point, b: Point): string => [`${a.x},${a.z}`, `${b.x},${b.z}`].sort().join('|');
const HL = 0.0285,
  HW = 0.0115;

function overlaps(a: Traveler, b: Traveler): boolean {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  if (Math.hypot(dx, dz) > 0.07) return false;
  return [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2].every((y) => {
    const reach = (c: Traveler) => HL * Math.abs(Math.cos(c.yaw - y)) + HW * Math.abs(Math.sin(c.yaw - y));
    return Math.abs(dx * Math.cos(y) - dz * Math.sin(y)) < reach(a) + reach(b);
  });
}

describe('roadMap', () => {
  it('builds unique unit lanes, all covered by closed loops without repeated edges', () => {
    for (const cells of WORLDS) {
      const { lanes, loops } = roadMap(town(cells));
      const ids = new Set(lanes.map((l) => id(l.from, l.to))),
        covered = new Set<string>();
      expect(ids.size).toBe(lanes.length);
      for (const l of lanes) expect(Math.abs(l.to.x - l.from.x) + Math.abs(l.to.z - l.from.z)).toBe(1);
      for (const loop of loops) {
        const edges = loop.map((p, i) => id(p, loop[(i + 1) % loop.length] ?? p));
        expect(new Set(edges).size).toBe(edges.length);
        for (const e of edges) {
          expect(ids.has(e)).toBe(true);
          covered.add(e);
        }
      }
      expect(covered.size).toBe(ids.size);
    }
  });
  it('accepts an empty world', () => {
    expect(roadMap([])).toEqual({ lanes: [], loops: [] });
    expect(journey(roadMap([]), [], 500, 1).tick(3)).toEqual([]);
  });
});

describe('journey', () => {
  it('keeps bodies on the road bed, outside buildings and apart', () => {
    for (const cells of WORLDS) {
      const sites = town(cells),
        roads = roadMap(sites),
        trip = journey(roads, sites, 1e4, 7);
      let offRoad = 0,
        inBuilding = 0,
        collisions = 0;
      for (let t = 0; t < 180; t += 0.15) {
        const cars = trip.tick(t);
        cars.forEach((c, i) => {
          for (const f of [-HL, HL])
            for (const r of [-HW, HW]) {
              const x = c.x + f * Math.cos(c.yaw) + r * Math.sin(c.yaw);
              const z = c.z - f * Math.sin(c.yaw) + r * Math.cos(c.yaw);
              if (sites.some((s) => Math.abs(x - s.x) < 0.435 && Math.abs(z - s.z) < 0.435)) inBuilding++;
              if (
                !roads.lanes.some(
                  ({ from: a, to: b }) =>
                    Math.abs(x - (a.x + b.x) / 2) <= Math.abs(a.x - b.x) / 2 + 0.0551 &&
                    Math.abs(z - (a.z + b.z) / 2) <= Math.abs(a.z - b.z) / 2 + 0.0551,
                )
              )
                offRoad++;
            }
          for (const other of cars.slice(i + 1)) if (overlaps(c, other)) collisions++;
        });
      }
      expect({ offRoad, inBuilding, collisions }).toEqual({ offRoad: 0, inBuilding: 0, collisions: 0 });
    }
  });

  it('is a pure function of time and reuses its output', () => {
    const sites = town(SPARSE),
      roads = roadMap(sites);
    const a = journey(roads, sites, 900, 42),
      b = journey(roads, sites, 900, 42);
    const first = a.tick(5);
    a.tick(9999);
    a.tick(-20);
    expect(a.tick(123.4)).toEqual(b.tick(123.4));
    expect(a.tick(6)).toBe(first);
  });

  it('has no jumps in position or heading, including loop seams, and both drives and stops', () => {
    const sites = town(SPARSE),
      trip = journey(roadMap(sites), sites, 1e4, 3),
      dt = 0.02;
    let before = trip.tick(0).map((c) => ({ ...c })),
      top = 0,
      spin = 0,
      waits = 0;
    for (let i = 1; i < 15000; i++) {
      const now = trip.tick(i * dt).map((c) => ({ ...c }));
      now.forEach((c, k) => {
        const p = before[k];
        if (!p) return;
        const speed = Math.hypot(c.x - p.x, c.z - p.z) / dt;
        top = Math.max(top, speed);
        spin = Math.max(spin, Math.abs(Math.sin((c.yaw - p.yaw) / 2)) * 2);
        if (speed < 1e-6 && c.stop > 0.99) waits++;
        if (c.stop < 0 || c.stop > 1 || c.lights < 0 || c.lights > 1)
          throw new Error('signal out of range');
      });
      before = now;
    }
    expect(top).toBeLessThanOrEqual(0.4);
    expect(top).toBeGreaterThan(0.25);
    expect(spin).toBeLessThan((0.4 / 0.06) * dt + 1e-6);
    expect(waits).toBeGreaterThan(0);
  });

  it('grows monotonically with load and population, from empty to the cap', () => {
    const count = (load: number, population: number): number => {
      const sites = town(DENSE, load);
      return journey(roadMap(sites), sites, population, 5).tick(0).length;
    };
    const steps = [0, 0.02, 0.1, 0.3, 0.6, 1];
    const byLoad = steps.map((s) => count(s, 1e4)),
      byPopulation = steps.map((s) => count(1, s * 1000));
    for (const series of [byLoad, byPopulation]) {
      expect(series).toEqual([...series].sort((a, b) => a - b));
      expect(series[0]).toBe(0);
    }
    expect(count(0.02, 5)).toBe(3);
    expect(count(1, 1e4)).toBe(56);
  });

  it('serves every street when all sites are busy', () => {
    const sites = town(SPARSE),
      roads = roadMap(sites),
      trip = journey(roads, sites, 1e4, 9);
    const seen = new Set<number>();
    for (let t = 0; t < 60; t += 0.1)
      for (const c of trip.tick(t))
        roads.lanes.forEach((l, i) => {
          if (Math.hypot(c.x - (l.from.x + l.to.x) / 2, c.z - (l.from.z + l.to.z) / 2) < 0.1) seen.add(i);
        });
    expect(seen.size).toBe(roads.lanes.length);
  });
});
