/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { spireCity, type SpireCity } from './spireCity';

const NAMES = ['towers', 'windows', 'bridges', 'antenna', 'shuttles', 'beacon'] as const;
const get = (city: SpireCity, name: (typeof NAMES)[number]) => {
  const o = city.root.getObjectByName(name);
  if (!(o instanceof T.InstancedMesh)) throw new Error(`missing ${name}`);
  return o;
};
const light = (city: SpireCity) =>
  Array.from(get(city, 'windows').instanceColor?.array ?? []).reduce((a, b) => a + b, 0);
const snapshot = (city: SpireCity) =>
  NAMES.map((n) => {
    const m = get(city, n);
    return [
      m.rotation.y,
      m.material.emissiveIntensity ?? 0,
      ...Array.from(m.instanceMatrix.array),
      ...Array.from(m.instanceColor?.array ?? []),
    ];
  });

describe('spireCity', () => {
  it('meets the building, lighting and draw-call budgets', () => {
    const city = spireCity(7);
    let draws = 0;
    city.root.traverse((o) => {
      if (o instanceof T.Mesh) draws += o.castShadow ? 2 : 1;
    });
    expect(draws).toBeLessThanOrEqual(8);
    expect(city.root.userData.buildings).toBe(56);
    expect(get(city, 'windows').count).toBeGreaterThan(100);
    expect(get(city, 'shuttles').count).toBe(3);
    expect(get(city, 'bridges').count).toBe(9);
  });

  it.each([1, 42, 9001])('stays inside its envelope, seed %i', (seed) => {
    const city = spireCity(seed),
      v = new T.Vector3(),
      m = new T.Matrix4();
    let radius = 0,
      low = Infinity,
      high = -Infinity;
    for (let t = 0; t < 60; t += 7.3) {
      city.tick(t, 1, false);
      city.root.updateMatrixWorld(true);
      for (const name of t === 0 ? NAMES : (['antenna', 'shuttles'] as const)) {
        const mesh = get(city, name),
          p = mesh.geometry.getAttribute('position');
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m);
          m.premultiply(mesh.matrixWorld);
          for (let k = 0; k < p.count; k++) {
            v.fromBufferAttribute(p, k).applyMatrix4(m);
            radius = Math.max(radius, Math.hypot(v.x, v.z));
            low = Math.min(low, v.y);
            high = Math.max(high, v.y);
          }
        }
      }
    }
    expect(radius).toBeLessThanOrEqual(0.285);
    expect(low).toBeCloseTo(0.08, 5);
    expect(high).toBeCloseTo(0.46, 5);
  });

  it('powers down when empty and brightens monotonically', () => {
    const city = spireCity(3),
      levels = [0, 0.25, 0.5, 0.75, 1].map((o) => {
        city.tick(5, o, false);
        return light(city);
      });
    expect(levels[0]).toBe(0);
    levels.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(levels[i] ?? Infinity));
    city.tick(5, 0, false);
    for (const n of ['bridges', 'antenna', 'beacon'] as const)
      expect(get(city, n).material.emissiveIntensity).toBe(0);
    expect(get(city, 'shuttles').material.color.r).toBe(0);
  });

  it('is a pure function of seed, time and occupation', () => {
    const a = spireCity(11),
      b = spireCity(11);
    a.tick(3, 0.2, false);
    a.tick(900, 1, true);
    a.tick(12.5, 0.6, false);
    b.tick(12.5, 0.6, false);
    expect(snapshot(a)).toEqual(snapshot(b));
    expect(snapshot(spireCity(12))).not.toEqual(snapshot(spireCity(11)));
    a.tick(13.5, 0.6, false);
    expect(snapshot(a)).not.toEqual(snapshot(b));
    a.tick(1, 0.6, true);
    b.tick(77, 0.6, true);
    expect(snapshot(a)).toEqual(snapshot(b));
  });

  it('releases instance buffers through geometry disposal', () => {
    const city = spireCity(5);
    let freed = 0;
    for (const n of NAMES)
      get(city, n).addEventListener('dispose', () => {
        freed++;
      });
    city.root.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
    expect(freed).toBe(NAMES.length);
  });
});
