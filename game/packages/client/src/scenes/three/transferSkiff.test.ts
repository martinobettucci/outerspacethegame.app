/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { transferSkiff } from './transferSkiff';

type Skiff = ReturnType<typeof transferSkiff>;
const part = (s: Skiff, name: string): T.InstancedMesh => {
  const m = s.group.getObjectByName(name);
  if (!(m instanceof T.InstancedMesh)) throw new Error(`missing ${name}`);
  return m;
};
const pose = (s: Skiff): number[] => Array.from(part(s, 'hull').instanceMatrix.array);
const tint = (s: Skiff, name: string): number[] => Array.from(part(s, name).instanceColor?.array ?? []);
const places = (s: Skiff): T.Vector3[] => {
  const m = new T.Matrix4();
  return Array.from({ length: 6 }, (_, i) => {
    part(s, 'hull').getMatrixAt(i, m);
    return new T.Vector3().setFromMatrixPosition(m);
  });
};
const radius = (p: T.Vector3): number => Math.hypot(p.x, p.z);

describe('transferSkiff', () => {
  it('stays within the draw budget, counting one shadow pass', () => {
    let calls = 0;
    transferSkiff(1).group.traverse((o) => {
      if (o instanceof T.Mesh) calls += o.castShadow ? 2 : 1;
    });
    expect(calls).toBeLessThanOrEqual(14);
  });

  it('keeps every shuttle in its lane, clear of the arm and of each other', () => {
    const s = transferSkiff(7),
      up = new T.Vector3(0, 1, 0);
    for (let t = 0; t < 150; t += 0.25) {
      s.tick(t, 1, false);
      const all = places(s);
      all.forEach((p, i) => {
        expect(radius(p)).toBeGreaterThan(3.085);
        expect(radius(p)).toBeLessThan(3.915);
        expect(p.y).toBeGreaterThan(0.24);
        expect(p.y).toBeLessThan(0.65);
        const local = p.clone().applyAxisAngle(up, (-Math.floor(i / 2) * Math.PI * 2) / 3);
        expect(local.z * (i % 2 ? -1 : 1)).toBeGreaterThan(0.36 + 0.09);
        all.slice(i + 1).forEach((o) => expect(p.distanceTo(o)).toBeGreaterThan(0.2));
      });
    }
  });

  it('never jumps, even when demand switches mid-flight', () => {
    const s = transferSkiff(3);
    s.tick(0, 1, false);
    let last = places(s),
      worst = 0;
    for (let f = 1; f < 7200; f++) {
      s.tick(f / 60, f % 1500 < 700 ? 1 : 0, false);
      const now = places(s);
      now.forEach((p, i) => {
        const o = last[i];
        if (o) worst = Math.max(worst, p.distanceTo(o));
      });
      last = now;
    }
    expect(worst).toBeGreaterThan(0.001);
    expect(worst).toBeLessThan(0.005);
  });

  it('extinguishes the beams before slowing', () => {
    const s = transferSkiff(11);
    const r: number[] = [],
      v: number[] = [];
    let burns = 0,
      brakes = 0;
    for (let f = 0; f < 1200; f++) {
      s.tick(f / 10, 1, false);
      const glow = tint(s, 'beam');
      places(s).forEach((p, i) => {
        const now = radius(p),
          fast = Math.abs(now - (r[i] ?? now)),
          power = glow[i * 6] ?? NaN;
        if (power > 1) burns++;
        if (f > 1 && (v[i] ?? 0) - fast > 2e-5) {
          brakes++;
          expect(power).toBe(0);
        }
        r[i] = now;
        v[i] = fast;
      });
    }
    expect(burns).toBeGreaterThan(0);
    expect(brakes).toBeGreaterThan(0);
  });

  it('is reproducible by seed and after a reload', () => {
    const played = transferSkiff(5),
      fresh = transferSkiff(5),
      other = transferSkiff(6);
    for (let t = 0; t <= 500; t += 0.5) played.tick(t, 0.6, false);
    fresh.tick(500, 0.6, false);
    expect(pose(fresh)).toEqual(pose(played));
    expect(tint(fresh, 'nav')).toEqual(tint(played, 'nav'));
    fresh.tick(20, 1, false);
    other.tick(20, 1, false);
    expect(pose(other)).not.toEqual(pose(fresh));
  });

  it('docks without demand and holds a steady frame when still', () => {
    const s = transferSkiff(9);
    s.tick(40, 0, false);
    places(s).forEach((p) => expect(radius(p)).toBeCloseTo(3.1, 5));
    s.tick(41, 1, true);
    const before = [pose(s), tint(s, 'nav'), tint(s, 'reactor'), tint(s, 'beam')];
    s.tick(97.3, 1, true);
    expect([pose(s), tint(s, 'nav'), tint(s, 'reactor'), tint(s, 'beam')]).toEqual(before);
  });

  it('releases instance buffers through ordinary geometry disposal', () => {
    let meshes = 0,
      freed = 0;
    transferSkiff(2).group.traverse((o) => {
      if (!(o instanceof T.InstancedMesh)) return;
      meshes++;
      o.addEventListener('dispose', () => {
        freed++;
      });
      o.geometry.dispose();
    });
    expect(meshes).toBeGreaterThan(0);
    expect(freed).toBe(meshes);
  });
});
