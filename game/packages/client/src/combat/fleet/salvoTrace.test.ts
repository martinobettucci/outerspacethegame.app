/** @verifies docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/DAT.md §14.34 | docs/DESIGN_SYSTEM_APP.md §14.58 | docs/MANUAL_PLAN.md §10.35 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  createSalvoTrace,
  SALVO_DURATION,
  SALVO_HULL_OFFSET,
  SALVO_IMPACT,
  SALVO_MUZZLE_OFFSET,
  type SalvoSide,
  type SalvoTrace,
} from './salvoTrace';

const FROM = new THREE.Vector3(0, 0, 0);
const TO = new THREE.Vector3(10, 0, 0);
const POOLS = ['cores', 'mantles', 'sparks'] as const;

const meshesOf = (trace: SalvoTrace): THREE.Mesh[] =>
  trace.group.children.filter((child): child is THREE.Mesh => child instanceof THREE.Mesh);

function part(trace: SalvoTrace, name: string): THREE.Mesh {
  const found = meshesOf(trace).find((mesh) => mesh.name === `salvo-${name}`);
  if (!found) throw new Error(`missing part ${name}`);
  return found;
}

function pool(trace: SalvoTrace, name: (typeof POOLS)[number]): THREE.InstancedMesh {
  const found = part(trace, name);
  if (!(found instanceof THREE.InstancedMesh)) throw new Error(`${name} is not instanced`);
  return found;
}

function materialOf(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  if (!(mesh.material instanceof THREE.MeshStandardMaterial)) throw new Error('not PBR');
  return mesh.material;
}

const visibleParts = (trace: SalvoTrace): string[] =>
  meshesOf(trace)
    .filter((mesh) => trace.group.visible && mesh.visible)
    .map((mesh) => mesh.name.replace('salvo-', ''));

/** Points at local z on each live bolt: 0.5 is the nose and -0.5 the tail. */
function boltPoints(trace: SalvoTrace, z: number): THREE.Vector3[] {
  const cores = pool(trace, 'cores');
  const matrix = new THREE.Matrix4();
  return Array.from({ length: cores.count }, (_, i) => {
    cores.getMatrixAt(i, matrix);
    return new THREE.Vector3(0, 0, z).applyMatrix4(matrix);
  });
}

const snapshot = (trace: SalvoTrace): unknown[] =>
  meshesOf(trace)
    .filter((mesh) => mesh.visible)
    .map((mesh) => [
      mesh.name,
      mesh.position.toArray(),
      mesh.quaternion.toArray(),
      mesh.scale.toArray(),
      materialOf(mesh).opacity,
      materialOf(mesh).emissiveIntensity,
      mesh instanceof THREE.InstancedMesh
        ? Array.from(mesh.instanceMatrix.array).slice(0, mesh.count * 16)
        : [],
    ]);

const fire = (trace: SalvoTrace, elapsed: number, lethal = false, side: SalvoSide = -1): void =>
  trace.tick(elapsed, FROM, TO, side, lethal, false);

describe('salvo sequence', () => {
  it('starts hidden, then shows only the warm muzzle glint at zero', () => {
    const trace = createSalvoTrace(7);
    expect(visibleParts(trace)).toEqual([]);
    fire(trace, 0);
    expect(visibleParts(trace)).toEqual(['glint']);
    const glint = part(trace, 'glint');
    expect(glint.position.x).toBeCloseTo(SALVO_MUZZLE_OFFSET);
    expect(materialOf(glint).emissive.r).toBeGreaterThan(materialOf(glint).emissive.b);
  });

  it('launches three bolts one after another', () => {
    const trace = createSalvoTrace(7);
    const counts = [0.04, 0.08, 0.13, 0.2].map((elapsed) => {
      fire(trace, elapsed);
      return pool(trace, 'cores').count;
    });
    expect(counts).toEqual([0, 1, 2, 3]);
    expect(pool(trace, 'mantles').count).toBe(3);
  });

  it.each([3, 7, 19])('keeps bolts between the hulls and converges at range %d', (range) => {
    const trace = createSalvoTrace(11);
    const target = new THREE.Vector3(range, 0, 0);
    const hull = new THREE.Vector3(range - SALVO_HULL_OFFSET, 0, 0);
    let previous = [0, 0, 0];
    for (const elapsed of [0.18, 0.25, 0.32, 0.39]) {
      trace.tick(elapsed, FROM, target, 1, false, false);
      const noses = boltPoints(trace, 0.5).map((point) => point.x);
      noses.forEach((x, i) => {
        expect(x).toBeGreaterThan(previous[i] ?? 0);
        expect(x).toBeLessThan(hull.x);
      });
      for (const tail of boltPoints(trace, -0.5)) {
        expect(tail.x).toBeGreaterThan(SALVO_MUZZLE_OFFSET - 1e-5);
      }
      previous = noses;
    }
    trace.tick(SALVO_IMPACT - 1e-4, FROM, target, 1, false, false);
    const noses = boltPoints(trace, 0.5);
    expect(noses).toHaveLength(3);
    for (const nose of noses) expect(nose.distanceTo(hull)).toBeLessThan(0.02);
  });

  it('replaces the bolts with a pulse and sparks at impact', () => {
    const trace = createSalvoTrace(7);
    fire(trace, SALVO_IMPACT);
    expect(visibleParts(trace)).toEqual(['contact', 'pulse', 'sparks']);
    const pulse = part(trace, 'pulse');
    expect(pulse.position.x).toBeCloseTo(TO.x - SALVO_HULL_OFFSET);
    const [radius, opacity] = [pulse.scale.x, materialOf(pulse).opacity];
    fire(trace, 0.55);
    expect(pulse.scale.x).toBeGreaterThan(radius);
    expect(materialOf(pulse).opacity).toBeLessThan(opacity);
    fire(trace, 0.65);
    expect(part(trace, 'contact').visible).toBe(false);
  });

  it('adds a flash on the target only when lethal, then fades it out', () => {
    const trace = createSalvoTrace(7);
    fire(trace, 0.6);
    expect(visibleParts(trace)).not.toContain('burst');
    fire(trace, 0.6, true);
    expect(visibleParts(trace)).toEqual(expect.arrayContaining(['burst', 'shock']));
    expect(part(trace, 'burst').position.x).toBeCloseTo(TO.x);
    fire(trace, SALVO_DURATION - 0.01, true);
    expect(materialOf(part(trace, 'burst')).opacity).toBeLessThan(0.05);
    expect(materialOf(part(trace, 'shock')).opacity).toBeLessThan(0.05);
    fire(trace, SALVO_DURATION, true);
    expect(visibleParts(trace)).toEqual([]);
  });

  it('separates the two teams by hue', () => {
    const trace = createSalvoTrace(7);
    const { emissive } = materialOf(part(trace, 'mantles'));
    fire(trace, 0.3, false, -1);
    expect(emissive.b).toBeGreaterThan(emissive.r);
    fire(trace, 0.3, false, 1);
    expect(emissive.r).toBeGreaterThan(emissive.b);
  });
});

describe('salvo safety', () => {
  it('hides every part for reduced motion and unusable input', () => {
    const trace = createSalvoTrace(7);
    const broken = new THREE.Vector3(Number.NaN, 0, 0);
    const endless = new THREE.Vector3(Number.POSITIVE_INFINITY, 0, 0);
    const cases: Array<() => void> = [
      () => trace.tick(0.5, FROM, TO, 1, true, true),
      () => trace.tick(0.5, FROM, FROM, 1, true, false),
      () => trace.tick(0.5, broken, TO, 1, true, false),
      () => trace.tick(0.5, FROM, endless, 1, true, false),
      ...[-0.001, 40, Number.NaN, Infinity].map((elapsed) => () => fire(trace, elapsed)),
    ];
    for (const run of cases) {
      fire(trace, 0.5, true);
      expect(trace.group.visible).toBe(true);
      run();
      expect(trace.group.visible).toBe(false);
      expect(meshesOf(trace).some((mesh) => mesh.visible)).toBe(false);
      expect(POOLS.map((name) => pool(trace, name).count)).toEqual([0, 0, 0]);
    }
  });

  it('gives the same frame after a replay as on a fresh instance', () => {
    const used = createSalvoTrace(42);
    for (let elapsed = 0; elapsed < 1.2; elapsed += 1 / 240) fire(used, elapsed, true, 1);
    for (const elapsed of [0, 0.12, 0.3, 0.5, 0.9]) {
      const fresh = createSalvoTrace(42);
      fire(used, elapsed);
      fire(fresh, elapsed);
      expect(snapshot(used)).toEqual(snapshot(fresh));
    }
  });

  it('varies with the seed and accepts a non-finite one', () => {
    const [a, b, c] = [createSalvoTrace(1), createSalvoTrace(2), createSalvoTrace(Number.NaN)];
    for (const trace of [a, b, c]) fire(trace, 0.5);
    expect(snapshot(a)).not.toEqual(snapshot(b));
    expect(visibleParts(c)).toContain('sparks');
  });

  it('keeps resources, inputs and draw calls stable in any direction', () => {
    const trace = createSalvoTrace(5);
    const resources = (): unknown[] =>
      meshesOf(trace).map((mesh) => [
        mesh.uuid,
        mesh.geometry.uuid,
        materialOf(mesh).uuid,
        materialOf(mesh).version,
      ]);
    const before = resources();
    const buffers = POOLS.map((name) => pool(trace, name).instanceMatrix);
    const from = new THREE.Vector3(-4, 1, 6);
    for (const target of [
      [-4, 9, 6],
      [-4, -8, 6],
      [-4, 1, -3],
      [5, 0, 9],
    ] as const) {
      const to = new THREE.Vector3(...target);
      for (let elapsed = 0; elapsed < SALVO_DURATION; elapsed += 0.01) {
        trace.tick(elapsed, from, to, 1, true, false);
        expect(visibleParts(trace).length).toBeLessThanOrEqual(5);
        // JSON writes NaN and infinities as null.
        expect(JSON.stringify(snapshot(trace))).not.toContain('null');
      }
      expect(to.toArray()).toEqual([...target]);
    }
    expect(from.toArray()).toEqual([-4, 1, 6]);
    expect(resources()).toEqual(before);
    POOLS.forEach((name, i) => expect(pool(trace, name).instanceMatrix).toBe(buffers[i]));
  });

  it('never intercepts picking', () => {
    const trace = createSalvoTrace(5);
    fire(trace, 0.6, true);
    trace.group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(10, 5, 0), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(trace.group, true)).toEqual([]);
  });

  it('disposes owned resources exactly once and leaves the host alone', () => {
    const scene = new THREE.Scene();
    const ship = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    const trace = createSalvoTrace(5);
    scene.add(ship, trace.group);
    const owned = new Set<{ dispose(): void }>(POOLS.map((name) => pool(trace, name)));
    for (const mesh of meshesOf(trace)) owned.add(mesh.geometry).add(materialOf(mesh));
    const spies = [...owned].map((resource) => vi.spyOn(resource, 'dispose'));
    const hostSpies = [vi.spyOn(ship.geometry, 'dispose'), vi.spyOn(ship.material, 'dispose')];
    trace.dispose();
    trace.dispose();
    fire(trace, 0.5, true);
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    for (const spy of hostSpies) expect(spy).not.toHaveBeenCalled();
    expect(scene.children).toEqual([ship]);
    expect(trace.group.visible).toBe(false);
  });
});
