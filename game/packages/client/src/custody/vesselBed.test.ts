/** @verifies docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { Box3, Group, InstancedMesh, Matrix4, Mesh, Object3D, Vector3 } from 'three';
import type { Material } from 'three';
import { describe, expect, it } from 'vitest';

import { makeVesselBed } from './vesselBed';
import type { VesselBed, VesselBedPhase } from './vesselBed';

const PHASES: readonly VesselBedPhase[] = ['ready', 'packing', 'sealed', 'lost'];
const LOOP = 24;

function instancedMeshes(root: Object3D): InstancedMesh[] {
  const found: InstancedMesh[] = [];
  root.traverse((object) => {
    if (object instanceof InstancedMesh) found.push(object);
  });
  return found;
}

function meshNamed(bed: VesselBed, name: string): InstancedMesh {
  const mesh = instancedMeshes(bed.root).find((candidate) => candidate.name === name);
  if (mesh === undefined) throw new Error(`Missing mesh ${name}`);
  return mesh;
}

function materialsOf(mesh: Mesh): Material[] {
  const material = mesh.material as Material | Material[];
  return Array.isArray(material) ? material : [material];
}

/** World box of every instance, conservative for rotated members. */
function eachInstance(root: Object3D, visit: (box: Box3, mesh: InstancedMesh, index: number) => void): void {
  root.updateMatrixWorld(true);
  const local = new Matrix4();
  const world = new Matrix4();
  const box = new Box3();
  for (const mesh of instancedMeshes(root)) {
    if (mesh.geometry.boundingBox === null) mesh.geometry.computeBoundingBox();
    const source = mesh.geometry.boundingBox;
    if (source === null) throw new Error(`No bounds for ${mesh.name}`);
    for (let index = 0; index < mesh.count; index += 1) {
      mesh.getMatrixAt(index, local);
      world.multiplyMatrices(mesh.matrixWorld, local);
      visit(box.copy(source).applyMatrix4(world), mesh, index);
    }
  }
}

/** Everything a pose can change: placements, lamp colours and beam strengths. */
function snapshot(bed: VesselBed): number[] {
  bed.root.updateMatrixWorld(true);
  const values: number[] = [];
  const append = (source: ArrayLike<number>): void => {
    for (let i = 0; i < source.length; i += 1) values.push(source[i] ?? Number.NaN);
  };
  for (const mesh of instancedMeshes(bed.root)) {
    append(mesh.matrixWorld.elements);
    append(mesh.instanceMatrix.array);
    if (mesh.instanceColor !== null) append(mesh.instanceColor.array);
    if (mesh.geometry.hasAttribute('aGlow')) append(mesh.geometry.getAttribute('aGlow').array);
  }
  return values;
}

function largestGap(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY;
  let gap = 0;
  for (let i = 0; i < a.length; i += 1) {
    const delta = Math.abs((a[i] ?? Number.NaN) - (b[i] ?? Number.NaN));
    if (Number.isNaN(delta)) return Number.POSITIVE_INFINITY;
    gap = Math.max(gap, delta);
  }
  return gap;
}

function snapshotAt(
  bed: VesselBed,
  phase: VesselBedPhase,
  amount: number,
  seconds: number,
  reduced = false,
): number[] {
  bed.pose(phase, amount, seconds, reduced);
  return snapshot(bed);
}

function positionOf(mesh: InstancedMesh, index: number): Vector3 {
  const matrix = new Matrix4();
  mesh.getMatrixAt(index, matrix);
  return new Vector3().setFromMatrixPosition(matrix);
}

describe('reserved hull envelope', () => {
  const sizes: readonly (readonly [number, number])[] = [
    [12, 6],
    [80, 14],
    [5, 9],
    [200, 2],
    [1, 100],
  ];

  it.each(sizes)('stays clear in every pose for a %d by %d hull', (length, width) => {
    const bed = makeVesselBed(length, width, 7);
    const offenders = new Set<string>();
    const x = length / 2;
    const y = width / 4;
    const z = width / 2;
    for (const phase of PHASES) {
      for (let step = 0; step <= 16; step += 1) {
        for (const seconds of [0, 4.6, 13.3]) {
          bed.pose(phase, step / 16, seconds, false);
          eachInstance(bed.root, (box, mesh, index) => {
            const inside =
              box.min.x < x && box.max.x > -x &&
              box.min.y < y && box.max.y > -y &&
              box.min.z < z && box.max.z > -z;
            if (inside) offenders.add(`${mesh.name}#${index} ${phase} ${step / 16}`);
          });
        }
      }
    }
    expect([...offenders].slice(0, 10)).toEqual([]);
    bed.dispose();
  });

  it('keeps moving parts inside their declared culling bounds, all finite', () => {
    const bed = makeVesselBed(12, 6, 3);
    const outside = new Set<string>();
    for (const phase of PHASES) {
      for (let step = 0; step <= 20; step += 1) {
        bed.pose(phase, step / 20, step * 1.17, false);
        eachInstance(bed.root, (box, mesh, index) => {
          const finite = [...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite);
          const declared = mesh.boundingBox;
          if (!finite || (declared !== null && !declared.containsBox(box))) {
            outside.add(`${mesh.name}#${index} ${phase}`);
          }
        });
      }
    }
    expect([...outside].slice(0, 10)).toEqual([]);
    bed.dispose();
  });
});

describe('rendering budget', () => {
  it('stays under 75 draw calls, with no light and no texture', () => {
    const bed = makeVesselBed(80, 14, 5);
    let draws = 0;
    let lights = 0;
    let textures = 0;
    bed.root.traverse((object) => {
      if ('isLight' in object) lights += 1;
      if (!(object instanceof Mesh)) return;
      const materials = materialsOf(object);
      draws += materials.length;
      for (const material of materials) {
        for (const value of Object.values(material)) {
          if (typeof value === 'object' && value !== null && 'isTexture' in value) textures += 1;
        }
      }
    });
    expect(draws).toBeGreaterThan(0);
    expect(draws).toBeLessThan(75);
    expect(lights).toBe(0);
    expect(textures).toBe(0);
    bed.dispose();
  });

  it('reuses its objects and buffers from one pose to the next', () => {
    const bed = makeVesselBed(12, 6, 5);
    const before = instancedMeshes(bed.root);
    const buffers = before.map((mesh) => mesh.instanceMatrix.array);
    const counts = before.map((mesh) => mesh.count);
    for (const phase of PHASES) bed.pose(phase, 0.4, 9, false);
    const after = instancedMeshes(bed.root);
    expect(after.length).toBe(before.length);
    after.forEach((mesh, index) => {
      expect(mesh).toBe(before[index]);
      expect(mesh.instanceMatrix.array).toBe(buffers[index]);
      expect(mesh.count).toBe(counts[index]);
      // Each moving batch is sized exactly: no stray unplaced instance.
      expect(mesh.count).toBe(mesh.instanceMatrix.count);
    });
    bed.dispose();
  });
});

describe('motion', () => {
  it('chains phases without a jump', () => {
    const bed = makeVesselBed(12, 6, 11);
    const joints: readonly (readonly [VesselBedPhase, VesselBedPhase])[] = [
      ['ready', 'packing'],
      ['packing', 'sealed'],
      ['sealed', 'lost'],
    ];
    for (const [from, to] of joints) {
      const end = snapshotAt(bed, from, 1, 5.5);
      const start = snapshotAt(bed, to, 0, 5.5);
      expect(largestGap(end, start), `${from} to ${to}`).toBeLessThan(1e-5);
    }
    bed.dispose();
  });

  it('docks the gantries symmetrically and joins the webs on the centreline', () => {
    const bed = makeVesselBed(12, 6, 11);
    const starboard = bed.root.getObjectByName('gantry-starboard');
    const port = bed.root.getObjectByName('gantry-port');
    const bars = meshNamed(bed, 'web-lead-bars');
    bed.pose('ready', 0, 0, false);
    const openGantry = starboard?.position.z ?? Number.NaN;
    expect(openGantry).toBeGreaterThan(0);
    expect(port?.position.z).toBeCloseTo(-openGantry, 9);
    for (let i = 0; i < bars.count; i += 1) {
      expect(Math.abs(positionOf(bars, i).z)).toBeGreaterThan(3);
    }
    bed.pose('sealed', 0, 0, false);
    expect(starboard?.position.z).toBeCloseTo(0, 9);
    expect(port?.position.z).toBeCloseTo(0, 9);
    for (let i = 0; i < bars.count; i += 1) {
      const position = positionOf(bars, i);
      expect(Math.abs(position.z)).toBeLessThan(0.1);
      expect(Math.abs(position.x)).toBeGreaterThan(6);
    }
    bed.dispose();
  });

  it('never drags a planted foot while the gantries walk', () => {
    const bed = makeVesselBed(12, 6, 11);
    const pads = meshNamed(bed, 'pads');
    const feet = 8;
    bed.pose('packing', 0, 0, false);
    const ground = Math.min(...Array.from({ length: feet }, (_, i) => positionOf(pads, i).y));
    const previous: (number | null)[] = Array.from({ length: feet }, () => null);
    let planted = 0;
    let lifted = 0;
    let worstSlip = 0;
    for (let step = 0; step <= 500; step += 1) {
      bed.pose('packing', (step / 500) * 0.45, 0, false);
      for (let foot = 0; foot < feet; foot += 1) {
        const position = positionOf(pads, foot);
        if (position.y > ground + 1e-6) {
          lifted += 1;
          previous[foot] = null;
          continue;
        }
        const last = previous[foot] ?? null;
        if (last !== null) {
          planted += 1;
          worstSlip = Math.max(worstSlip, Math.abs(position.z - last));
        }
        previous[foot] = position.z;
      }
    }
    expect(planted).toBeGreaterThan(500);
    expect(lifted).toBeGreaterThan(500);
    expect(worstSlip).toBeLessThan(1e-3);
    bed.dispose();
  });

  it('sends the forklifts in one after another and leaves the anchors at the webs', () => {
    const bed = makeVesselBed(12, 6, 11);
    const bodies = meshNamed(bed, 'forklift-chassis');
    const anchors = meshNamed(bed, 'web-anchors');
    const closest = [Infinity, Infinity, Infinity, Infinity];
    const arrival = [-1, -1, -1, -1];
    bed.pose('packing', 0, 0, false);
    const parked = closest.map((_, k) => Math.abs(positionOf(bodies, k).x));
    const loaded = closest.map((_, k) => Math.abs(positionOf(anchors, k).x));
    for (let step = 0; step <= 200; step += 1) {
      bed.pose('packing', step / 200, 0, false);
      for (let k = 0; k < closest.length; k += 1) {
        const distance = Math.abs(positionOf(bodies, k).x);
        if (distance < (closest[k] ?? 0) - 1e-6) {
          closest[k] = distance;
          arrival[k] = step;
        }
      }
    }
    expect([...arrival].sort((a, b) => a - b)).toEqual(arrival);
    expect(new Set(arrival).size).toBe(arrival.length);
    for (let k = 0; k < closest.length; k += 1) {
      expect(closest[k]).toBeLessThan(parked[k] ?? 0);
      expect(Math.abs(positionOf(bodies, k).x)).toBeCloseTo(parked[k] ?? 0, 4);
      expect(Math.abs(positionOf(anchors, k).x)).toBeLessThan((loaded[k] ?? 0) - 0.5);
    }
    bed.dispose();
  });

  it('animates standby, maintenance and loss over time', () => {
    const bed = makeVesselBed(12, 6, 11);
    for (const phase of ['ready', 'sealed', 'lost'] as const) {
      const early = snapshotAt(bed, phase, 0.7, 1);
      const late = snapshotAt(bed, phase, 0.7, 4.4);
      expect(largestGap(early, late), phase).toBeGreaterThan(1e-3);
    }
    const trolleys = meshNamed(bed, 'inspection-trolleys');
    bed.pose('sealed', 1, 6, false);
    const there = positionOf(trolleys, 0).x;
    bed.pose('sealed', 1, 18, false);
    expect(Math.abs(positionOf(trolleys, 0).x - there)).toBeGreaterThan(5);
    bed.dispose();
  });

  it('repeats exactly after each loop, before and after zero', () => {
    const bed = makeVesselBed(12, 6, 11);
    expect(bed.root.userData['vesselBed']).toMatchObject({ loopSeconds: LOOP });
    for (const phase of PHASES) {
      const reference = snapshotAt(bed, phase, 0.6, 3.25);
      for (const loops of [1, 10, -1]) {
        bed.pose(phase, 0.6, 9, false);
        const repeated = snapshotAt(bed, phase, 0.6, 3.25 + loops * LOOP);
        expect(largestGap(reference, repeated), `${phase} ${loops}`).toBe(0);
      }
      // No visible seam either.
      const beforeSeam = snapshotAt(bed, phase, 0.6, LOOP - 1e-4);
      const afterSeam = snapshotAt(bed, phase, 0.6, 0);
      expect(largestGap(beforeSeam, afterSeam), `${phase} seam`).toBeLessThan(5e-3);
    }
    bed.dispose();
  });
});

describe('reduced motion', () => {
  it('ignores time but still shows the state', () => {
    const bed = makeVesselBed(12, 6, 11);
    for (const phase of PHASES) {
      const first = snapshotAt(bed, phase, 0.5, 0, true);
      bed.pose(phase, 0.1, 2, false);
      const second = snapshotAt(bed, phase, 0.5, 7.7, true);
      expect(largestGap(first, second), phase).toBe(0);
    }
    const open = snapshotAt(bed, 'packing', 0, 0, true);
    const closed = snapshotAt(bed, 'packing', 1, 0, true);
    expect(largestGap(open, closed)).toBeGreaterThan(1);
    bed.dispose();
  });

  it('keeps the forklifts parked and the feet on the deck', () => {
    const bed = makeVesselBed(12, 6, 11);
    const bodies = meshNamed(bed, 'forklift-chassis');
    const pads = meshNamed(bed, 'pads');
    bed.pose('packing', 0, 0, true);
    const parked = positionOf(bodies, 0).x;
    const ground = positionOf(pads, 0).y;
    for (let step = 0; step <= 20; step += 1) {
      bed.pose('packing', step / 20, step, true);
      expect(positionOf(bodies, 0).x).toBe(parked);
      expect(positionOf(pads, 0).y).toBe(ground);
    }
    bed.dispose();
  });
});

describe('determinism and malformed input', () => {
  it('depends on the seed and on nothing else', () => {
    const first = makeVesselBed(12, 6, 42);
    const twin = makeVesselBed(12, 6, 42);
    const other = makeVesselBed(12, 6, 43);
    twin.pose('lost', 0.9, 17, false);
    const reference = snapshotAt(first, 'sealed', 0.8, 5);
    expect(largestGap(reference, snapshotAt(twin, 'sealed', 0.8, 5))).toBe(0);
    expect(largestGap(reference, snapshotAt(other, 'sealed', 0.8, 5))).toBeGreaterThan(0);
    for (const bed of [first, twin, other]) bed.dispose();
  });

  it.each([
    [Number.NaN, 6, 1],
    [12, -3, 1],
    [Number.POSITIVE_INFINITY, 0, Number.NaN],
    [0, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY],
    [Number.MIN_VALUE, Number.MAX_VALUE, -7.25],
  ])('builds a finite cradle from (%d, %d, %d)', (length, width, seed) => {
    const bed = makeVesselBed(length, width, seed);
    for (const phase of PHASES) {
      expect(snapshotAt(bed, phase, 0.5, 2).every(Number.isFinite)).toBe(true);
    }
    bed.dispose();
  });

  it('falls back to the documented default size', () => {
    const bed = makeVesselBed(Number.NaN, -1, Number.NaN);
    expect(bed.root.userData['vesselBed']).toMatchObject({ length: 12, width: 6, seed: 1 });
    bed.dispose();
  });

  it('normalises malformed pose arguments', () => {
    const bed = makeVesselBed(12, 6, 11);
    const rest = snapshotAt(bed, 'ready', 0, 0);
    bed.pose('sealed', 1, 8, false);
    const bogus = snapshotAt(bed, 'docked' as VesselBedPhase, Number.NaN, Number.POSITIVE_INFINITY);
    expect(largestGap(rest, bogus)).toBe(0);

    const full = snapshotAt(bed, 'packing', 1, 4);
    expect(largestGap(full, snapshotAt(bed, 'packing', 25, 4))).toBe(0);
    const empty = snapshotAt(bed, 'packing', 0, 4);
    expect(largestGap(empty, snapshotAt(bed, 'packing', -25, 4))).toBe(0);
    bed.dispose();
  });
});

describe('disposal', () => {
  it('releases each resource once and leaves the caller ship alone', () => {
    const bed = makeVesselBed(12, 6, 11);
    const ship = new Group();
    bed.root.add(ship);

    const released = new Map<object, number>();
    const count = (resource: object): void => {
      released.set(resource, (released.get(resource) ?? 0) + 1);
    };
    const resources = new Set<object>();
    for (const mesh of instancedMeshes(bed.root)) {
      if (!resources.has(mesh.geometry)) {
        const { geometry } = mesh;
        resources.add(geometry);
        geometry.addEventListener('dispose', () => count(geometry));
      }
      for (const material of materialsOf(mesh)) {
        if (resources.has(material)) continue;
        resources.add(material);
        material.addEventListener('dispose', () => count(material));
      }
    }

    bed.dispose();
    bed.dispose();
    expect(released.size).toBe(resources.size);
    expect([...released.values()].every((times) => times === 1)).toBe(true);
    expect(bed.root.children).toEqual([ship]);
    expect(() => bed.pose('sealed', 1, 3, false)).not.toThrow();
    expect(bed.root.children).toEqual([ship]);
  });
});
