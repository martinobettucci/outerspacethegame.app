/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { serviceBelt } from './serviceBelt';

function meshes(root: T.Object3D): T.Mesh[] {
  const found: T.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof T.Mesh) found.push(o);
  });
  return found;
}

function instanced(root: T.Object3D, name: string): T.InstancedMesh {
  const o = root.getObjectByName(name);
  if (!(o instanceof T.InstancedMesh)) throw new Error(`missing batch: ${name}`);
  return o;
}

function matrices(root: T.Object3D): number[] {
  return meshes(root).flatMap((m) =>
    m instanceof T.InstancedMesh ? Array.from(m.instanceMatrix.array) : [],
  );
}

function colors(root: T.Object3D, name: string): number[] {
  return Array.from(instanced(root, name).instanceColor?.array ?? []);
}

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

/** Distance from the world Y axis to a segment, projected to XZ. */
function axisDistance(a: T.Vector3, b: T.Vector3): number {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const u = Math.min(1, Math.max(0, -(a.x * dx + a.z * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a.x + dx * u, a.z + dz * u);
}

/** Exact mesh extents: edges for the inner radius, vertices for everything else. */
function measure(root: T.Object3D): { rMin: number; rMax: number; yMin: number; yMax: number } {
  root.updateMatrixWorld(true);
  const out = { rMin: Infinity, rMax: 0, yMin: Infinity, yMax: -Infinity };
  const m = new T.Matrix4();
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  for (const mesh of meshes(root)) {
    const pos = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.getIndex();
    const corners = index ? index.count : pos.count;
    const copies = mesh instanceof T.InstancedMesh ? mesh.count : 1;
    const load = (v: T.Vector3, k: number): void => {
      const i = index ? index.getX(k) : k;
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(m);
      out.rMax = Math.max(out.rMax, Math.hypot(v.x, v.z));
      out.yMin = Math.min(out.yMin, v.y);
      out.yMax = Math.max(out.yMax, v.y);
    };
    for (let i = 0; i < copies; i++) {
      if (mesh instanceof T.InstancedMesh) mesh.getMatrixAt(i, m);
      else m.identity();
      m.premultiply(mesh.matrixWorld);
      for (let k = 0; k < corners; k += 3) {
        load(a, k);
        load(b, k + 1);
        load(c, k + 2);
        out.rMin = Math.min(out.rMin, axisDistance(a, b), axisDistance(b, c), axisDistance(c, a));
      }
    }
  }
  return out;
}

describe('serviceBelt', () => {
  it('keeps every triangle inside the envelope throughout its motion', () => {
    for (const seed of [0, 7, 0xffffffff]) {
      const belt = serviceBelt(seed);
      for (const [t, duty] of [
        [0, 0],
        [3.1, 1],
        [7.4, 0.5],
        [13.09, 1],
        [39.27, 1],
        [1e5, 1],
      ] as const) {
        belt.tick(t, duty, false);
        const e = measure(belt.root);
        expect(e.rMin).toBeGreaterThanOrEqual(1.99);
        expect(e.rMax).toBeLessThanOrEqual(2.91);
        expect(e.yMin).toBeGreaterThanOrEqual(0.01);
        expect(e.yMax).toBeLessThanOrEqual(0.36);
      }
    }
  }, 30_000);

  it('fits 19 draw calls with plain, texture-free materials', () => {
    const all = meshes(serviceBelt(1).root);
    expect(all.length).toBeLessThanOrEqual(19);
    expect(all.filter((m) => !(m instanceof T.InstancedMesh)).map((m) => m.name)).toEqual(['deck']);
    for (const { material } of all) {
      if (Array.isArray(material)) throw new Error('multi-material meshes add draw calls');
      const plain = material instanceof T.MeshStandardMaterial || material instanceof T.MeshBasicMaterial;
      if (!plain) throw new Error(`unexpected material: ${material.type}`);
      expect(material.map).toBeNull();
      expect(material.side).toBe(T.FrontSide); // transparent DoubleSide would draw twice
    }
  });

  it('is reproducible per seed and varied between seeds', () => {
    const a = serviceBelt(42),
      b = serviceBelt(42),
      c = serviceBelt(43);
    for (const s of [a, b, c]) s.tick(5, 1, false);
    expect(matrices(a.root)).toEqual(matrices(b.root));
    expect(colors(a.root, 'freight')).toEqual(colors(b.root, 'freight'));
    expect(matrices(a.root)).not.toEqual(matrices(c.root));
  });

  it('ignores time in reduced motion while still following duty', () => {
    const { root, tick } = serviceBelt(3);
    tick(1, 0.8, true);
    const pose = matrices(root),
      lamps = colors(root, 'beacons');
    tick(987.6, 0.8, true);
    expect(matrices(root)).toEqual(pose);
    expect(colors(root, 'beacons')).toEqual(lamps);
    tick(987.6, 0.2, true);
    expect(matrices(root)).toEqual(pose);
    expect(sum(colors(root, 'beacons'))).toBeLessThan(sum(lamps));
  });

  it('moves machinery under load and parks it at zero duty', () => {
    const { root, tick } = serviceBelt(9);
    for (const name of ['capstans', 'moving-boxes', 'moving-cylinders']) {
      const read = (): number[] => Array.from(instanced(root, name).instanceMatrix.array);
      tick(2, 1, false);
      const working = read();
      tick(4, 1, false);
      expect(read()).not.toEqual(working);
      tick(2, 0, false);
      const parked = read();
      tick(4, 0, false);
      expect(read()).toEqual(parked);
    }
  });

  it('goes dark at zero duty and brightens with duty', () => {
    const { root, tick } = serviceBelt(5);
    const levels = [0, 0.25, 0.5, 1].map((duty) => {
      tick(1.3, duty, false);
      return {
        pool: sum(colors(root, 'pools')),
        beacon: sum(colors(root, 'beacons')),
        strip: sum(colors(root, 'strips')),
      };
    });
    expect(levels[0]?.pool).toBe(0);
    levels.slice(1).forEach((now, i) => {
      const before = levels[i];
      if (!before) throw new Error('missing level');
      expect(now.pool).toBeGreaterThan(before.pool);
      expect(now.beacon).toBeGreaterThan(before.beacon);
      expect(now.strip).toBeGreaterThan(before.strip);
    });
  });

  it('is scrub-safe and has no frame-to-frame jumps', () => {
    const { root, tick } = serviceBelt(11);
    tick(20, 1, false);
    const before = matrices(root);
    tick(20 + 1 / 60, 1, false);
    const after = matrices(root);
    let largest = 0;
    before.forEach((v, i) => {
      if (i % 16 >= 12) largest = Math.max(largest, Math.abs((after[i] ?? NaN) - v));
    });
    expect(largest).toBeGreaterThan(0);
    expect(largest).toBeLessThan(0.004);
    tick(400, 0.3, false);
    tick(20, 1, false);
    expect(matrices(root)).toEqual(before);
  });

  it('clamps duty and contains non-finite input', () => {
    const { root, tick } = serviceBelt(Number.NaN);
    tick(6, 1, false);
    const full = matrices(root);
    tick(6, 9, false);
    expect(matrices(root)).toEqual(full);
    tick(Number.NaN, Number.NaN, false);
    expect(matrices(root).every(Number.isFinite)).toBe(true);
    expect(sum(colors(root, 'pools'))).toBe(0);
  });
});
