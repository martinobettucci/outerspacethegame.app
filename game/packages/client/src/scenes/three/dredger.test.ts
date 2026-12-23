/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { dredger } from './dredger';

const FROM = new T.Vector3(3, 2, -6); // exactly 7 units from the origin
const TO = new T.Vector3(0, 0, 0);

function visibleMeshes(root: T.Group): T.Mesh[] {
  const found: T.Mesh[] = [];
  root.traverseVisible((o) => {
    if (o instanceof T.Mesh) found.push(o);
  });
  return found;
}

function instancedByName(root: T.Group, name: string): T.InstancedMesh {
  const mesh = root.getObjectByName(name);
  if (!(mesh instanceof T.InstancedMesh)) throw new Error(`missing ${name}`);
  return mesh;
}

function matrices(mesh: T.InstancedMesh): T.Matrix4[] {
  return Array.from({ length: mesh.count }, (_, i) => {
    const m = new T.Matrix4();
    mesh.getMatrixAt(i, m);
    return m;
  });
}

function snapshot(root: T.Group): number[] {
  return visibleMeshes(root).flatMap((m) =>
    m instanceof T.InstancedMesh ? Array.from(m.instanceMatrix.array) : [],
  );
}

function lampColors(root: T.Group): number[] {
  return Array.from(instancedByName(root, 'lamps').instanceColor?.array ?? []);
}

function lightIntensity(root: T.Group): number {
  const light = root.getObjectByName('intake-light');
  if (!(light instanceof T.PointLight)) throw new Error('missing light');
  return light.intensity;
}

describe('dredger', () => {
  it('draws nothing before the first tick and at most 10 meshes during the run', () => {
    const d = dredger(1);
    expect(visibleMeshes(d.root)).toHaveLength(0);
    for (let p = 0.01; p < 1; p += 0.01) {
      d.tick(p * 3, FROM, TO, p, false);
      const drawn = visibleMeshes(d.root);
      expect(drawn.length).toBeGreaterThan(0);
      expect(drawn.length).toBeLessThanOrEqual(10);
    }
  });

  it('is repeatable per seed, varies between seeds and can be scrubbed', () => {
    const a = dredger(42);
    const b = dredger(42);
    const c = dredger(43);
    a.tick(9, FROM, TO, 0.9, false);
    for (const d of [a, b, c]) d.tick(1.2, FROM, TO, 0.4, false);
    expect(snapshot(a.root)).toEqual(snapshot(b.root));
    expect(snapshot(a.root)).not.toEqual(snapshot(c.root));
  });

  it('carries cargo from the target to the intake', () => {
    const d = dredger(7);
    const meanDistance = (p: number): number => {
      d.tick(0, FROM, TO, p, true);
      const all = ['cargo-shards', 'cargo-struts', 'cargo-canisters'].flatMap((name) =>
        matrices(instancedByName(d.root, name)),
      );
      const at = new T.Vector3();
      return all.reduce((sum, m) => sum + at.setFromMatrixPosition(m).length(), 0) / all.length;
    };
    const path = [0.08, 0.3, 0.5, 0.7, 0.9].map(meanDistance);
    expect(path[0] ?? 0).toBeGreaterThan(6.5);
    expect(path[4] ?? Infinity).toBeLessThan(0.7);
    expect(path).toEqual([...path].sort((x, y) => y - x));
  });

  it('aligns the rig with the target, including straight up and down', () => {
    const d = dredger(3);
    for (const target of [FROM, new T.Vector3(0, 5, 0), new T.Vector3(0, -5, 0)]) {
      d.tick(0, target, TO, 0.5, false);
      d.root.updateMatrixWorld(true);
      const funnel = d.root.getObjectByName('funnel');
      if (!funnel) throw new Error('missing funnel');
      const tip = funnel.localToWorld(new T.Vector3(0, target.length(), 0));
      expect(tip.distanceTo(target)).toBeLessThan(1e-4);
    }
  });

  it.each([2, 7, 12])('stays within 3 units of the beam axis at distance %d', (distance) => {
    const d = dredger(11);
    const axis = new T.Vector3(1, -2, 0.5).normalize();
    const to = new T.Vector3(4, 1, -2);
    const from = to.clone().addScaledVector(axis, distance);
    const v = new T.Vector3();
    let widest = 0;
    for (const p of [0.03, 0.1, 0.2, 0.3, 0.5, 0.75, 0.92]) {
      d.tick(p * 4, from, to, p, false);
      d.root.updateMatrixWorld(true);
      for (const mesh of visibleMeshes(d.root)) {
        if (!(mesh instanceof T.InstancedMesh)) continue;
        const points = mesh.geometry.getAttribute('position');
        for (const m of matrices(mesh)) {
          for (let i = 0; i < points.count; i++) {
            v.fromBufferAttribute(points, i).applyMatrix4(m).applyMatrix4(mesh.matrixWorld).sub(to);
            widest = Math.max(widest, v.addScaledVector(axis, -v.dot(axis)).length());
          }
        }
      }
    }
    expect(widest).toBeLessThanOrEqual(3);
  });

  it('turns fragments as they move', () => {
    const d = dredger(5);
    const mesh = instancedByName(d.root, 'cargo-shards');
    d.tick(1, FROM, TO, 0.45, false);
    const before = matrices(mesh);
    d.tick(1, FROM, TO, 0.55, false);
    const after = matrices(mesh);
    const turned = before.filter((m, i) => {
      const n = after[i];
      if (!n || m.determinant() < 1e-6 || n.determinant() < 1e-6) return false;
      const qa = new T.Quaternion();
      const qb = new T.Quaternion();
      m.decompose(new T.Vector3(), qa, new T.Vector3());
      n.decompose(new T.Vector3(), qb, new T.Vector3());
      return qa.angleTo(qb) > 0.1;
    });
    expect(turned.length).toBeGreaterThan(5);
  });

  it('shows the targeting bands only briefly', () => {
    const d = dredger(2);
    const bands = instancedByName(d.root, 'bands');
    d.tick(0, FROM, TO, 0.15, false);
    expect(bands.visible).toBe(true);
    d.tick(0, FROM, TO, 0.4, false);
    expect(bands.visible).toBe(false);
  });

  it('flickers the collector over time, but not in still mode', () => {
    const d = dredger(8);
    const sample = (t: number, still: boolean): number[] => {
      d.tick(t, FROM, TO, 0.7, still);
      return [...lampColors(d.root), ...snapshot(d.root), lightIntensity(d.root)];
    };
    expect(sample(1, true)).toEqual(sample(5, true));
    d.tick(1, FROM, TO, 0.7, false);
    const first = lampColors(d.root);
    d.tick(1.1, FROM, TO, 0.7, false);
    expect(lampColors(d.root)).not.toEqual(first);
    expect(Math.max(...first)).toBeLessThanOrEqual(1);
  });

  it('shows no cargo or light at 1, beyond 1, or for invalid input', () => {
    const d = dredger(4);
    for (const p of [1, 1.5, Infinity, NaN, 0, -1]) {
      d.tick(1, FROM, TO, 0.5, false);
      expect(visibleMeshes(d.root).length).toBeGreaterThan(0);
      d.tick(1, FROM, TO, p, false);
      expect(visibleMeshes(d.root)).toHaveLength(0);
      expect(lightIntensity(d.root)).toBe(0);
    }
    d.tick(1, TO, TO, 0.5, false);
    expect(visibleMeshes(d.root)).toHaveLength(0);
  });

  it('does not mutate its inputs', () => {
    const from = FROM.clone();
    const to = new T.Vector3(1, 1, 1);
    dredger(6).tick(2, from, to, 0.5, false);
    expect(from.equals(FROM)).toBe(true);
    expect(to.equals(new T.Vector3(1, 1, 1))).toBe(true);
  });
});
