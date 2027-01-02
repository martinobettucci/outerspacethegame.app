/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { cityRadiator } from './cityRadiator';

type Part = T.InstancedMesh<T.BufferGeometry, T.MeshStandardMaterial>;
const part = (root: T.Group, name: string): Part => root.getObjectByName(name) as Part;
const glow = (root: T.Group): number => part(root, 'fins').material.emissiveIntensity;
const matrices = (root: T.Group): number[] => Array.from(part(root, 'fins').instanceMatrix.array);
const local = (p: T.Vector3) =>
  [0, 1, 2]
    .map((arm) => {
      const a = (arm * Math.PI * 2) / 3;
      return {
        arm,
        r: p.x * Math.cos(a) + p.z * Math.sin(a),
        side: -p.x * Math.sin(a) + p.z * Math.cos(a),
      };
    })
    .reduce((x, y) => (y.r > x.r ? y : x));
function scan(root: T.Group) {
  const b = { r0: Infinity, r1: -Infinity, side: 0, y0: Infinity, y1: -Infinity },
    m = new T.Matrix4(),
    p = new T.Vector3();
  for (const o of root.children as Part[])
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      const pos = o.geometry.getAttribute('position');
      for (let v = 0; v < pos.count; v++) {
        p.set(pos.getX(v), pos.getY(v), pos.getZ(v)).applyMatrix4(m);
        const q = local(p);
        b.r0 = Math.min(b.r0, q.r);
        b.r1 = Math.max(b.r1, q.r);
        b.side = Math.max(b.side, Math.abs(q.side));
        b.y0 = Math.min(b.y0, p.y);
        b.y1 = Math.max(b.y1, p.y);
      }
    }
  return b;
}

describe('cityRadiator', () => {
  it('stays in budget and fills all six bays equally', () => {
    const { root } = cityRadiator(7),
      bays = new Map<string, number>(),
      m = new T.Matrix4(),
      fins = part(root, 'fins');
    expect(root.children.length).toBeLessThanOrEqual(9);
    expect((root.children as Part[]).every((o) => o.isInstancedMesh && !Array.isArray(o.material))).toBe(
      true,
    );
    for (let i = 0; i < fins.count; i++) {
      fins.getMatrixAt(i, m);
      const q = local(new T.Vector3().setFromMatrixPosition(m)),
        key = `${q.arm}${q.side > 0 ? 's' : 'p'}`;
      bays.set(key, (bays.get(key) ?? 0) + 1);
    }
    expect([...bays.values()]).toEqual(Array<number>(6).fill(fins.count / 6));
  });
  it('keeps every vertex under the arms through the whole swing', () => {
    const { root, tick } = cityRadiator(7),
      depth: number[] = [];
    for (let t = 0; t <= 12; t += 1.5) {
      tick(t, 1, false);
      const b = scan(root);
      expect(b.y1).toBeLessThanOrEqual(-0.06);
      expect(b.side).toBeLessThanOrEqual(0.12);
      expect(b.r0).toBeGreaterThan(0.2999);
      expect(b.r1).toBeLessThan(0.8601);
      depth.push(b.y0);
    }
    expect(depth[0]).toBeGreaterThan(-0.11);
    expect(depth.at(-1)).toBeLessThan(-0.15);
  });
  it('heats gradually, cools gradually, then stows', () => {
    const { root, tick } = cityRadiator(7),
      up: number[] = [],
      down: number[] = [];
    for (let t = 0; t <= 40; t += 0.5) {
      tick(t, 1, false);
      up.push(glow(root));
    }
    for (let t = 40.5; t <= 140; t += 0.5) {
      tick(t, 0, false);
      down.push(glow(root));
    }
    expect(up[0]).toBe(0);
    expect(up[2]).toBeLessThan(0.2);
    expect(up.at(-1)).toBeGreaterThan(1.5);
    expect(up.every((v, i) => i === 0 || v > (up[i - 1] ?? Infinity))).toBe(true);
    expect(down.every((v, i) => i === 0 || v < (down[i - 1] ?? -Infinity))).toBe(true);
    expect(down[0]).toBeGreaterThan(1.3);
    expect(down.at(-1)).toBeLessThan(0.001);
    expect(scan(root).y0).toBeGreaterThan(-0.11);
  });
  it('fades independently of frame rate', () => {
    const a = cityRadiator(1),
      b = cityRadiator(1);
    a.tick(0, 0.8, false);
    a.tick(10, 0.8, false);
    for (let i = 0; i <= 100; i++) b.tick(i / 10, 0.8, false);
    expect(glow(a.root)).toBeCloseTo(glow(b.root), 8);
  });
  it('holds its pose when still and sways otherwise', () => {
    const { root, tick } = cityRadiator(3);
    tick(0, 1, true);
    const held = matrices(root);
    expect(glow(root)).toBeCloseTo(1.6);
    expect(scan(root).y0).toBeLessThan(-0.15);
    tick(5, 1, true);
    expect(matrices(root)).toEqual(held);
    tick(6, 1, false);
    expect(matrices(root)).not.toEqual(held);
  });
  it('is seeded and tolerates bad input', () => {
    expect(matrices(cityRadiator(5).root)).toEqual(matrices(cityRadiator(5).root));
    expect(matrices(cityRadiator(5).root)).not.toEqual(matrices(cityRadiator(6).root));
    const { root, tick } = cityRadiator(5);
    tick(NaN, NaN, false);
    tick(1, 9, false);
    tick(0, -4, false);
    expect(matrices(root).every(Number.isFinite)).toBe(true);
    expect(Number.isFinite(glow(root))).toBe(true);
  });
});
