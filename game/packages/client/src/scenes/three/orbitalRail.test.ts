/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';
import { expect, it } from 'vitest';
import { orbitalRail } from './orbitalRail';

const part = (g: T.Group, name: string): T.InstancedMesh => {
  const m = g.getObjectByName(name);
  if (!(m instanceof T.InstancedMesh)) throw new Error(`missing ${name}`);
  return m;
};
const point = (m: T.InstancedMesh, i: number, v: T.Vector3): T.Vector3 => {
  const e = new T.Matrix4();
  m.getMatrixAt(i, e);
  return v.applyMatrix4(e);
};
const angle = (m: T.InstancedMesh, i: number): number => {
  const v = point(m, i, new T.Vector3(0, 0, 1));
  return Math.atan2(v.x, v.z);
};
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const extent = (m: T.InstancedMesh) => {
  const p = m.geometry.getAttribute('position'),
    out = { r0: Infinity, r1: 0, y0: Infinity };
  for (let i = 0; i < m.count; i++)
    for (let j = 0; j < p.count; j++) {
      const v = point(m, i, new T.Vector3(p.getX(j), p.getY(j), p.getZ(j))),
        r = Math.hypot(v.x, v.z);
      out.r0 = Math.min(out.r0, r);
      out.r1 = Math.max(out.r1, r);
      out.y0 = Math.min(out.y0, v.y);
    }
  return out;
};
const pose = (g: T.Group): number[] =>
  ['cars', 'bellows'].flatMap((n) => Array.from(part(g, n).instanceMatrix.array));

it('places 24 trusses on the deck and keeps carriages on the rail', () => {
  const { group, tick } = orbitalRail(7);
  tick(21, 1, false);
  const bays = part(group, 'bays'),
    b = extent(bays),
    c = extent(part(group, 'cars')),
    w = extent(part(group, 'cabins'));
  expect(bays.count).toBe(24);
  for (let i = 0; i < 24; i++) expect(wrap(angle(bays, i) - (i * Math.PI) / 12)).toBeCloseTo(0, 5);
  expect(b.r0).toBeCloseTo(2.76, 5);
  expect(b.y0).toBeCloseTo(0, 6);
  expect(Math.min(c.r0, w.r0)).toBeGreaterThan(2.88);
  expect(Math.max(c.r1, w.r1)).toBeLessThan(2.966);
  expect(c.y0).toBeGreaterThan(0.1);
  const a = Array.from({ length: 12 }, (_, i) => angle(part(group, 'cars'), i));
  a.forEach((x, i) =>
    a.slice(i + 1).forEach((y) => expect(Math.abs(wrap(x - y))).toBeGreaterThan(0.0759)),
  );
});

it('stays within draw, material and triangle budgets', () => {
  const { group, tick } = orbitalRail(1);
  tick(0, 1, false);
  const meshes = group.children.filter((o): o is T.InstancedMesh => o instanceof T.InstancedMesh);
  expect(meshes.length).toBe(group.children.length);
  expect(meshes.length).toBeLessThanOrEqual(16);
  expect(new Set(meshes.map((m) => m.material)).size).toBe(2);
  expect(
    meshes.reduce((s, m) => s + (m.count * m.geometry.getAttribute('position').count) / 3, 0),
  ).toBeLessThan(36000);
});

it('maps demand to carriages and is vacant at zero', () => {
  const { group, tick } = orbitalRail(3),
    cars = part(group, 'cars');
  for (const [d, n] of [
    [0, 0],
    [0.5, 6],
    [1, 12],
    [-1, 0],
    [4, 12],
    [NaN, 0],
  ] as const) {
    tick(5, d, false);
    expect(cars.count).toBe(n);
    expect(cars.visible).toBe(n > 0);
  }
});

it('is a pure function of seed and time, continuous across the lap', () => {
  const a = orbitalRail(9),
    b = orbitalRail(9),
    c = orbitalRail(10);
  for (let t = 0; t < 40; t++) a.tick(t, 1, false);
  a.tick(12.5, 1, false);
  b.tick(12.5, 1, false);
  c.tick(12.5, 1, false);
  expect(pose(a.group)).toEqual(pose(b.group));
  expect(pose(a.group)).not.toEqual(pose(c.group));
  const cars = part(a.group, 'cars');
  a.tick(0, 1, false);
  for (let i = 1, last = angle(cars, 0); i <= 6600; i++) {
    a.tick(i / 100, 1, false);
    const now = angle(cars, 0);
    expect(Math.abs(wrap(now - last))).toBeLessThan(0.002);
    last = now;
  }
});

it('docks and holds every light steady in reduced motion', () => {
  const { group, tick } = orbitalRail(5),
    lamps = part(group, 'lamps'),
    cars = part(group, 'cars');
  const glow = (): number[] => Array.from(lamps.instanceColor?.array ?? []);
  tick(2, 1, true);
  const p = pose(group),
    l = glow();
  tick(999, 1, true);
  expect(pose(group)).toEqual(p);
  expect(glow()).toEqual(l);
  expect(new Set(l).size).toBe(1);
  for (let i = 0; i < 4; i++) expect(Math.cos(2 * angle(cars, i))).toBeCloseTo(0, 5);
});

it('never rebuilds resources while ticking', () => {
  const { group, tick } = orbitalRail(2);
  const refs = () =>
    group.children.flatMap((o) =>
      o instanceof T.InstancedMesh
        ? [o, o.geometry, o.material, o.instanceMatrix, o.instanceMatrix.array, o.instanceColor]
        : [o],
    );
  const before = refs();
  for (let i = 0; i < 200; i++) tick(i * 0.37, (i % 11) / 10, i % 7 === 0);
  const after = refs();
  expect(after.length).toBe(before.length);
  after.forEach((x, i) => expect(x).toBe(before[i]));
});
