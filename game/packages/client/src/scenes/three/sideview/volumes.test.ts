/** @spec docs/BACKLOG.md#O1-78 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-78 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Kit, type V3 } from './kit';
import { bodiesOf, depth, Grid, move, place, type Solid } from './volumes';

beforeAll(() => { Kit.witness = true; });
afterAll(() => { Kit.witness = false; });
const solids = (make: (k: Kit) => void, at: V3 = [0, 0, 0]): Solid[] => {
  const k = new Kit(), m = new T.Matrix4().setPosition(...at).elements;
  make(k);
  return k.volumes.flatMap((v) => bodiesOf(v).map((b) => { const s = place(b, v.part, 0); move(s, b, m); return s; }));
};
const box = (at: V3, size: V3, rot?: V3) => solids((k) => k.box('paint', 0, [0, 0, 0], size, rot ? { rot } : {}), at)[0]!;
const bar = (from: V3, to: V3, r: number) => solids((k) => k.rod('paint', 0, from, to, r))[0]!;

describe('volumes of the parts', () => {
  it('measures how deep two boxes enter each other', () => {
    const a = box([0, 0, 0], [1, 1, 1]);
    expect(depth(a, box([1.001, 0, 0], [1, 1, 1]))).toBe(0);
    expect(depth(a, box([0.98, 0, 0], [1, 1, 1]))).toBeCloseTo(0.02, 4);
    expect(depth(a, box([0.98, 0, 0], [1, 1, 1]), 0.03)).toBe(0);
    expect(depth(a, box([0.3, 0.2, 0], [1, 1, 1]))).toBeCloseTo(0.06, 4);
  });
  it('follows a turned box and a bar', () => {
    const turned = box([0, 0, 0], [2, 0.2, 0.2], [0, Math.PI / 4, 0]);
    expect(depth(turned, box([0.6, 0, -0.6], [0.2, 0.2, 0.2]))).toBeGreaterThan(0.03);
    expect(depth(turned, box([0.6, 0, 0.6], [0.2, 0.2, 0.2]))).toBe(0);
    expect(depth(bar([0, 0, 0], [0, 2, 0], 0.05), bar([0.09, 0.5, -1], [0.09, 0.5, 1], 0.05))).toBeCloseTo(0.01, 4);
  });
  it('knows a wheel from the ball around it', () => {
    const wheel = bar([-0.1, 0.33, 0], [0.1, 0.33, 0], 0.33);
    expect(depth(wheel, box([0, -0.05, 0], [4, 0.1, 4]))).toBeLessThan(0.002);
    expect(depth(wheel, box([0.25, 0.33, 0], [0.2, 0.2, 0.2]))).toBe(0);
  });
  it('names a hose, a pressed sheet and a turned group', () => {
    const s = solids((k) => k.part('hose', (n) => n.hose('rubber', 0, [[0, 0, 0], [1, 0, 0], [2, 1, 0]], 0.05)).part('sheet', (n) => n.at([5, 0, 0], Math.PI / 2, (q) => q.ribs('paint', 0, [0, 1, 0], 2, 2, 0.2, 0.1))));
    expect(new Set(s.map((x) => x.name))).toEqual(new Set(['hose', 'sheet']));
    const sheet = s.find((x) => x.name === 'sheet')!;
    expect([...sheet.lo].map((v) => +v.toFixed(2))).toEqual([5, 0, -1]);
    expect([...sheet.hi].map((v) => +v.toFixed(2))).toEqual([5.1, 2, 1]);
  });
  it('gives the same answer as a slow search, on boxes thrown at random', () => {
    let s = 7; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296) * 2 - 1;
    const near = (a: Solid, b: Solid) => {
      // Alternating projections would be slow: many directions give the widest gap from below.
      let gap = -Infinity;
      for (let i = 0; i < 4000; i++) {
        const d = new T.Vector3(r(), r(), r()).normalize(); let lo = Infinity, hi = -Infinity;
        for (let k = 0; k < a.points.length; k += 3) lo = Math.min(lo, a.points[k]! * d.x + a.points[k + 1]! * d.y + a.points[k + 2]! * d.z);
        for (let k = 0; k < b.points.length; k += 3) hi = Math.max(hi, b.points[k]! * d.x + b.points[k + 1]! * d.y + b.points[k + 2]! * d.z);
        gap = Math.max(gap, lo - hi);
      }
      return gap;
    };
    for (let i = 0; i < 60; i++) {
      const a = box([r(), r(), r()], [0.5, 0.8, 0.3], [r(), r(), r()]), b = box([r(), r(), r()], [0.9, 0.2, 0.6], [r(), r(), r()]);
      const gap = near(a, b), d = depth(a, b), skins = a.skin + b.skin;
      if (gap > skins + 0.02) expect(d).toBe(0);
      else if (gap > 0.01) expect(Math.abs(d - Math.max(0, skins - gap))).toBeLessThan(0.02);
      else if (gap < -0.02) expect(d).toBeCloseTo(skins, 5);
    }
  });
  it('finds the neighbours of a place, and only them', () => {
    const all = Array.from({ length: 50 }, (_, i) => box([i, 0, 0], [0.5, 0.5, 0.5])), grid = new Grid(all), found: Solid[] = [];
    grid.around(box([20.4, 0, 0], [0.5, 0.5, 0.5]), (o) => found.push(o));
    expect(found.map((o) => all.indexOf(o)).sort()).toEqual([20]);
  });
});
