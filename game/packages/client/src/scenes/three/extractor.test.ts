/** @verifies docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { EXTRACTOR_LIMITS, extractorPhase, makeExtractor, type Extractor } from './extractor';

const DRAW_CALL_LIMIT = 26;
const TRIANGLE_LIMIT = 25_000;
const PULL = [0, 0.05, 0.11, 0.18, 0.22, 0.24, 0.35, 0.5, 0.65, 0.76, 0.8, 0.89, 0.95, 1];

const created: Extractor[] = [];

function build(seed = 7): Extractor {
  const extractor = makeExtractor(seed);
  created.push(extractor);
  return extractor;
}

afterEach(() => {
  for (const extractor of created.splice(0)) extractor.dispose();
});

function meshesOf(extractor: Extractor): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  extractor.group.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

function named(extractor: Extractor, name: string): THREE.Object3D {
  const object = extractor.group.getObjectByName(name);
  if (object === undefined) throw new Error(`Missing object: ${name}`);
  return object;
}

function instances(extractor: Extractor, name: string): THREE.InstancedMesh {
  const object = named(extractor, name);
  if (!(object instanceof THREE.InstancedMesh)) throw new Error(`Not instanced: ${name}`);
  return object;
}

function matrixOf(mesh: THREE.InstancedMesh, index: number): THREE.Matrix4 {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(index, matrix);
  return matrix;
}

function originOf(mesh: THREE.InstancedMesh, index: number): THREE.Vector3 {
  return new THREE.Vector3().setFromMatrixPosition(matrixOf(mesh, index));
}

/** Endpoints of every visible cable segment, ordered from the probe to the drum. */
function cableSegments(extractor: Extractor): { from: THREE.Vector3; to: THREE.Vector3 }[] {
  const cable = instances(extractor, 'cable');
  return Array.from({ length: cable.count }, (_, index) => {
    const matrix = matrixOf(cable, index);
    return {
      from: new THREE.Vector3(0, -0.5, 0).applyMatrix4(matrix),
      to: new THREE.Vector3(0, 0.5, 0).applyMatrix4(matrix),
    };
  });
}

/** Exact bounds of all drawn vertices, instances included. */
function drawnBounds(extractor: Extractor): THREE.Box3 {
  extractor.group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const vertex = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  for (const mesh of meshesOf(extractor)) {
    if (!mesh.visible) continue;
    const positions = mesh.geometry.getAttribute('position');
    const count = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
    for (let instance = 0; instance < count; instance += 1) {
      matrix.copy(mesh.matrixWorld);
      if (mesh instanceof THREE.InstancedMesh) matrix.multiply(matrixOf(mesh, instance));
      for (let index = 0; index < positions.count; index += 1) {
        box.expandByPoint(vertex.fromBufferAttribute(positions, index).applyMatrix4(matrix));
      }
    }
  }
  return box;
}

/** Everything that determines the drawn pose, as plain numbers. */
function snapshot(extractor: Extractor): number[] {
  extractor.group.updateMatrixWorld(true);
  const values: number[] = [];
  for (const mesh of meshesOf(extractor)) {
    values.push(...mesh.matrixWorld.elements, Number(mesh.visible));
    if (Number.isFinite(mesh.geometry.drawRange.count)) {
      values.push(mesh.geometry.drawRange.start, mesh.geometry.drawRange.count);
    }
    if (mesh instanceof THREE.InstancedMesh) {
      values.push(mesh.count);
      for (let index = 0; index < mesh.count; index += 1) {
        values.push(...matrixOf(mesh, index).elements);
      }
    }
  }
  return values;
}

function collectedVolume(extractor: Extractor): number {
  const mesh = instances(extractor, 'collected');
  const scale = new THREE.Vector3();
  let volume = 0;
  for (let index = 0; index < mesh.count; index += 1) {
    scale.setFromMatrixScale(matrixOf(mesh, index));
    volume += scale.x * scale.y * scale.z;
  }
  return volume;
}

describe('envelope and budget', () => {
  it('stays inside the ventral envelope throughout the pull', () => {
    const extractor = build();
    for (const progress of PULL) {
      for (const seconds of [0, 3.3, 1_234.5]) {
        extractor.sample(seconds, progress, false);
        const { min, max } = drawnBounds(extractor);
        expect(max.y).toBeLessThanOrEqual(EXTRACTOR_LIMITS.top);
        expect(min.y).toBeGreaterThanOrEqual(-EXTRACTOR_LIMITS.maxDepth - 1e-5);
        expect(min.x).toBeGreaterThan(-0.22);
        expect(max.x).toBeLessThan(0.16);
        expect(min.z).toBeGreaterThan(-0.16);
        expect(max.z).toBeLessThan(0.16);
      }
    }
  }, 30_000);

  it('spans the requested depth range', () => {
    const extractor = build();
    const probe = named(extractor, 'probe');
    extractor.sample(0, 0, false);
    expect(probe.position.y).toBeCloseTo(-EXTRACTOR_LIMITS.stowedDepth, 4);
    extractor.sample(0, 0.5, true);
    expect(drawnBounds(extractor).min.y).toBeCloseTo(-EXTRACTOR_LIMITS.maxDepth, 4);
    extractor.sample(0, 1, false);
    expect(probe.position.y).toBeCloseTo(-EXTRACTOR_LIMITS.stowedDepth, 4);
  });

  it('respects the draw call and triangle budgets at full capacity', () => {
    const meshes = meshesOf(build());
    let triangles = 0;
    for (const mesh of meshes) {
      const { geometry } = mesh;
      const corners = geometry.index?.count ?? geometry.getAttribute('position').count;
      const copies = mesh instanceof THREE.InstancedMesh ? mesh.instanceMatrix.count : 1;
      triangles += (corners / 3) * copies;
    }
    expect(meshes.length).toBeLessThanOrEqual(DRAW_CALL_LIMIT);
    expect(triangles).toBeLessThan(TRIANGLE_LIMIT);
  });

  it('shares crystal geometry and adds no light, camera or texture', () => {
    const extractor = build();
    expect(instances(extractor, 'dust').geometry).toBe(instances(extractor, 'collected').geometry);
    extractor.group.traverse((object) => {
      expect(object).not.toBeInstanceOf(THREE.Light);
      expect(object).not.toBeInstanceOf(THREE.Camera);
      if (object instanceof THREE.Mesh) {
        expect(object.material).toBeInstanceOf(THREE.MeshStandardMaterial);
        expect((object.material as THREE.MeshStandardMaterial).map).toBeNull();
      }
    });
  });
});

describe('linkage and cable', () => {
  it('keeps the cable unbroken from the probe to the drum', () => {
    const extractor = build();
    const drum = named(extractor, 'drum');
    const probe = named(extractor, 'probe');
    const liftOffRadii: number[] = [];
    for (const progress of PULL) {
      extractor.sample(17.25, progress, false);
      const segments = cableSegments(extractor);
      const first = segments[0];
      const last = segments[segments.length - 1];
      if (first === undefined || last === undefined) throw new Error('Empty cable');

      expect(first.from.distanceTo(probe.position)).toBeLessThan(1e-5);
      segments.slice(1).forEach((segment, index) => {
        const previous = segments[index];
        if (previous === undefined) throw new Error('Missing segment');
        expect(segment.from.distanceTo(previous.to)).toBeLessThan(1e-5);
      });
      // Never stretched to make up for an exhausted instance pool.
      const nominal = first.from.distanceTo(first.to);
      expect(last.from.distanceTo(last.to)).toBeLessThan(nominal + 1e-5);
      liftOffRadii.push(Math.hypot(last.to.x - drum.position.x, last.to.y - drum.position.y));
    }
    for (const radius of liftOffRadii) expect(radius).toBeCloseTo(liftOffRadii[0] ?? NaN, 5);
  });

  it('joins three rigid links end to end', () => {
    const extractor = build();
    const links = instances(extractor, 'guide-links');
    const rings = instances(extractor, 'guide-rings');
    expect(links.count).toBe(3);
    expect(rings.count).toBe(3);
    const pivot = originOf(links, 0);
    const linkLength = pivot.distanceTo(originOf(rings, 0));

    for (const progress of PULL) {
      extractor.sample(5, progress, false);
      expect(originOf(links, 0).distanceTo(pivot)).toBeLessThan(1e-6);
      for (let index = 0; index < 3; index += 1) {
        const tip = new THREE.Vector3(linkLength, 0, 0).applyMatrix4(matrixOf(links, index));
        expect(tip.distanceTo(originOf(rings, index))).toBeLessThan(1e-5);
        if (index > 0) {
          expect(originOf(links, index).distanceTo(originOf(rings, index - 1))).toBeLessThan(1e-6);
        }
      }
    }
  });

  it('threads the cable through the centre of every ceramic guide', () => {
    const extractor = build();
    const rings = instances(extractor, 'guide-rings');
    const nearest = new THREE.Vector3();
    for (const progress of PULL) {
      extractor.sample(9, progress, false);
      const lines = cableSegments(extractor).map(({ from, to }) => new THREE.Line3(from, to));
      for (let index = 0; index < 3; index += 1) {
        const centre = originOf(rings, index);
        const gap = Math.min(
          ...lines.map((line) => line.closestPointToPoint(centre, true, nearest).distanceTo(centre)),
        );
        // Clearance between the ring's bore (0.0053) and the cable (0.0042).
        expect(gap).toBeLessThan(0.0011);
      }
    }
  });

  it('turns the drum one way while paying out and back while hauling in', () => {
    const extractor = build();
    const drum = named(extractor, 'drum');
    const angleAt = (progress: number): number => {
      extractor.sample(0, progress, false);
      return drum.rotation.z;
    };
    const outbound = [0, 0.05, 0.1, 0.15, 0.2, 0.22].map(angleAt);
    outbound.slice(1).forEach((angle, index) => {
      expect(angle).toBeLessThan(outbound[index] ?? -Infinity);
    });
    expect(angleAt(1)).toBeCloseTo(angleAt(0), 4);
  });
});

describe('sampling', () => {
  it('does not depend on previous samples', () => {
    const direct = build(42);
    const scrubbed = build(42);
    for (const progress of [0.9, 0.1, 0.5, 1, 0]) scrubbed.sample(progress * 900, progress, false);
    scrubbed.sample(1, 0.3, true);
    direct.sample(12.5, 0.4, false);
    scrubbed.sample(12.5, 0.4, false);
    expect(snapshot(scrubbed)).toEqual(snapshot(direct));
  });

  it('varies with the seed', () => {
    const a = build(1);
    const b = build(2);
    a.sample(4, 0.5, false);
    b.sample(4, 0.5, false);
    expect(snapshot(a)).not.toEqual(snapshot(b));
  });

  it('separates outbound, filtering and retract', () => {
    const phases = [0, 0.1, 0.22, 0.5, 0.78, 1].map((progress) => extractorPhase(progress));
    expect(phases).toEqual([
      'outbound',
      'outbound',
      'filtering',
      'filtering',
      'retract',
      'retract',
    ]);

    const extractor = build();
    const dust = instances(extractor, 'dust');
    const gas = instances(extractor, 'gas');
    const visibility = [0.1, 0.5, 0.9].map((progress) => {
      extractor.sample(2, progress, false);
      return [dust.visible, gas.visible, collectedVolume(extractor) > 1e-9];
    });
    expect(visibility).toEqual([
      [false, false, false],
      [true, true, true],
      [false, false, true],
    ]);
  });

  it('unfolds the drills only at working depth', () => {
    const extractor = build();
    const bits = instances(extractor, 'drill-bits');
    const reachAt = (progress: number): number => {
      extractor.sample(0, progress, false);
      const origin = originOf(bits, 0);
      return Math.hypot(origin.x, origin.z);
    };
    const folded = reachAt(0);
    expect(reachAt(0.21)).toBeCloseTo(folded, 6);
    expect(reachAt(0.5)).toBeGreaterThan(folded + 0.02);
    expect(reachAt(0.79)).toBeCloseTo(folded, 6);
  });

  it('moves with the clock, gently', () => {
    const extractor = build();
    const probe = named(extractor, 'probe');
    const resting = new THREE.Vector3();
    const previous = new THREE.Vector3();
    let travelled = 0;
    for (let frame = 0; frame <= 600; frame += 1) {
      extractor.sample(frame / 60, 0.5, false);
      if (frame === 0) {
        resting.copy(probe.position);
      } else {
        const move = probe.position.distanceTo(previous);
        expect(move).toBeLessThan(0.001);
        travelled += move;
      }
      previous.copy(probe.position);
      expect(probe.position.distanceTo(resting)).toBeLessThan(0.06);
    }
    expect(travelled).toBeGreaterThan(0.005);
  });
});

describe('reduced motion', () => {
  it('holds a still, centred, deployed pose while the sample still fills', () => {
    const extractor = build();
    const probe = named(extractor, 'probe');
    const poseOf = (): number[] =>
      cableSegments(extractor).flatMap(({ from, to }) => [...from.toArray(), ...to.toArray()]);

    extractor.sample(0, 0, true);
    const reference = poseOf();
    const empty = collectedVolume(extractor);
    expect(probe.position.x).toBeCloseTo(0, 6);
    expect(probe.position.z).toBeCloseTo(0, 6);

    for (const [seconds, progress] of [[3, 0.2], [80, 0.5], [9_999, 1]] as const) {
      extractor.sample(seconds, progress, true);
      expect(poseOf()).toEqual(reference);
    }
    expect(collectedVolume(extractor)).toBeGreaterThan(empty);

    extractor.sample(1, 0.6, true);
    const frozen = snapshot(extractor);
    extractor.sample(2, 0.6, true);
    expect(snapshot(extractor)).toEqual(frozen);
  });
});

describe('bad input', () => {
  it.each([
    [NaN, NaN, 0, 0],
    [Infinity, -3, 0, 0],
    [-Infinity, 12, 0, 1],
    [5, Infinity, 5, 1],
    [5, -Infinity, 5, 0],
  ])('treats (%s, %s) as (%s, %s)', (seconds, progress, safeSeconds, safeProgress) => {
    const actual = build();
    const expected = build();
    actual.sample(seconds, progress, false);
    expected.sample(safeSeconds, safeProgress, false);
    const values = snapshot(actual);
    expect(values.every((value) => Number.isFinite(value))).toBe(true);
    expect(values).toEqual(snapshot(expected));
  });

  it('accepts negative and very large clocks', () => {
    const extractor = build();
    for (const seconds of [-1_000.5, 1.8e9]) {
      extractor.sample(seconds, 0.5, false);
      expect(snapshot(extractor).every((value) => Number.isFinite(value))).toBe(true);
    }
  });

  it.each([NaN, Infinity, -1, 1.5, 2 ** 40])('builds with seed %s', (seed) => {
    const extractor = build(seed);
    extractor.sample(1, 0.5, false);
    expect(snapshot(extractor).every((value) => Number.isFinite(value))).toBe(true);
  });

  it('gives phases for out-of-range progress', () => {
    expect(extractorPhase(NaN)).toBe('outbound');
    expect(extractorPhase(9)).toBe('retract');
  });
});

describe('disposal', () => {
  it('releases every resource once, detaches, and ignores later calls', () => {
    const extractor = build();
    const parent = new THREE.Group();
    parent.add(extractor.group);

    const counts = new Map<object, number>();
    const watch = (resource: THREE.BufferGeometry | THREE.Material): void => {
      if (counts.has(resource)) return;
      counts.set(resource, 0);
      const count = (): void => {
        counts.set(resource, (counts.get(resource) ?? 0) + 1);
      };
      if (resource instanceof THREE.BufferGeometry) resource.addEventListener('dispose', count);
      else resource.addEventListener('dispose', count);
    };
    for (const mesh of meshesOf(extractor)) {
      watch(mesh.geometry);
      watch(mesh.material as THREE.Material);
    }

    extractor.dispose();
    extractor.dispose();
    expect(counts.size).toBeGreaterThan(0);
    expect([...counts.values()].every((count) => count === 1)).toBe(true);
    expect(parent.children).toHaveLength(0);

    const before = snapshot(extractor);
    expect(() => extractor.sample(3, 0.7, false)).not.toThrow();
    expect(snapshot(extractor)).toEqual(before);
  });

  it('does not affect other extractors', () => {
    const kept = build(3);
    const removed = build(3);
    let disposed = false;
    for (const mesh of meshesOf(kept)) {
      mesh.geometry.addEventListener('dispose', () => {
        disposed = true;
      });
    }
    removed.dispose();
    expect(disposed).toBe(false);
  });
});
