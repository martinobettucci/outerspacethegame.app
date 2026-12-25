/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import {
  Box3,
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector3,
  type Material,
} from 'three';
import { describe, expect, it } from 'vitest';
import { CELL_TROLLEY_SLOTS, cellTrolley, type CellTrolley } from './cellTrolley';

const CARTRIDGES = ['cartridgeShells', 'cartridgeSleeves', 'cartridgeHandles'] as const;

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

function meshesOf(trolley: CellTrolley): Mesh[] {
  return trolley.group.children.filter((child): child is Mesh => child instanceof Mesh);
}

function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function part(trolley: CellTrolley, name: string): Mesh {
  const found = trolley.group.getObjectByName(`cellTrolley.${name}`);
  if (!(found instanceof Mesh)) throw new Error(`missing part ${name}`);
  return found;
}

function instances(trolley: CellTrolley, name: string): InstancedMesh {
  const found = part(trolley, name);
  if (!(found instanceof InstancedMesh)) throw new Error(`${name} is not instanced`);
  return found;
}

function matrixOf(trolley: CellTrolley, name: string, index: number): Matrix4 {
  const matrix = new Matrix4();
  instances(trolley, name).getMatrixAt(index, matrix);
  return matrix;
}

function positionOf(trolley: CellTrolley, name: string, index: number): Vector3 {
  return new Vector3().setFromMatrixPosition(matrixOf(trolley, name, index));
}

function installed(trolley: CellTrolley): number {
  const counts = CARTRIDGES.map((name) => {
    const mesh = instances(trolley, name);
    return mesh.visible ? mesh.count : 0;
  });
  expect(new Set(counts).size).toBe(1);
  return counts[0] ?? -1;
}

/** Turn of the pull handle relative to its cartridge: 1 when open, 0 when latched. */
function handleOpening(trolley: CellTrolley, slot: number): number {
  const shell = new Vector3().setFromMatrixColumn(matrixOf(trolley, 'cartridgeShells', slot), 0);
  const handle = new Vector3().setFromMatrixColumn(matrixOf(trolley, 'cartridgeHandles', slot), 0);
  return shell.normalize().dot(handle.normalize());
}

/** Green channel of each lamp, in loop order. */
function lampLevels(trolley: CellTrolley): number[] {
  const attribute = instances(trolley, 'chargeLamps').instanceColor;
  if (!attribute) throw new Error('lamps have no colours');
  return Array.from({ length: attribute.count }, (_, i) => attribute.getY(i));
}

/** Direction of the first harmonic of the light around the busbar loop. */
function pulseAngle(levels: readonly number[]): number {
  let x = 0;
  let y = 0;
  levels.forEach((value, i) => {
    const angle = (2 * Math.PI * 2 * (i + 0.5)) / levels.length;
    x += value * Math.cos(angle);
    y += value * Math.sin(angle);
  });
  return Math.atan2(y, x);
}

/** Bounds of every drawn vertex, instance by instance. Tighter than Box3.setFromObject. */
function drawnBounds(trolley: CellTrolley): Box3 {
  trolley.group.updateMatrixWorld(true);
  const bounds = new Box3();
  const point = new Vector3();
  const matrix = new Matrix4();
  for (const mesh of meshesOf(trolley)) {
    if (!mesh.visible) continue;
    const position = mesh.geometry.getAttribute('position');
    const count = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let instance = 0; instance < count; instance += 1) {
      matrix.identity();
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(instance, matrix);
      matrix.premultiply(mesh.matrixWorld);
      for (let i = 0; i < position.count; i += 1) {
        bounds.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(matrix));
      }
    }
  }
  return bounds;
}

/** Ticks from one time to another in equal steps, both ends of the interval being exact. */
function run(
  trolley: CellTrolley,
  from: number,
  to: number,
  steps: number,
  status: { fill: number; activity: number; reduced?: boolean },
  visit?: (seconds: number) => void,
): void {
  for (let i = 1; i <= steps; i += 1) {
    const seconds = from + ((to - from) * i) / steps;
    trolley.tick(seconds, status.fill, status.activity, status.reduced ?? false);
    visit?.(seconds);
  }
}

function settled(fill: number, activity = 0, seed = 7): CellTrolley {
  const trolley = cellTrolley(seed);
  trolley.tick(0, fill, activity, false);
  return trolley;
}

function snapshot(trolley: CellTrolley): number[] {
  const values: number[] = [installed(trolley), part(trolley, 'valveWheel').rotation.z];
  for (const name of CARTRIDGES) {
    const mesh = instances(trolley, name);
    values.push(...Array.from(mesh.instanceMatrix.array).slice(0, mesh.count * 16));
  }
  values.push(...lampLevels(trolley));
  return values;
}

function expectClose(actual: readonly number[], expected: readonly number[], limit: number): void {
  expect(actual.length).toBe(expected.length);
  const worst = actual.reduce(
    (max, value, i) => Math.max(max, Math.abs(value - (expected[i] ?? Number.NaN))),
    0,
  );
  expect(worst).toBeLessThan(limit);
}

// ---------------------------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------------------------

describe('cellTrolley envelope', () => {
  it.each([
    [0, 0],
    [1, 0.5],
    [42, 1],
    [-3.7, 1],
  ])('fills its specified envelope on the ground (seed %s, fill %s)', (seed, fill) => {
    const bounds = drawnBounds(settled(fill, 1, seed));
    expect(bounds.min.x).toBeCloseTo(-0.49, 5);
    expect(bounds.max.x).toBeCloseTo(0.49, 5);
    expect(bounds.min.y).toBeCloseTo(0, 5);
    expect(bounds.max.y).toBeCloseTo(0.89, 5);
    expect(bounds.min.z).toBeCloseTo(-0.43, 5);
    expect(bounds.max.z).toBeCloseTo(0.43, 5);
  });

  it('stays inside the envelope while every cartridge is loaded', () => {
    const trolley = settled(0);
    const reached = new Box3();
    run(trolley, 0, 6, 45, { fill: 1, activity: 1 }, () => {
      reached.union(drawnBounds(trolley));
    });
    const allowed = new Box3(
      new Vector3(-0.49, 0, -0.43).subScalar(1e-5),
      new Vector3(0.49, 0.89, 0.43).addScalar(1e-5),
    );
    expect(allowed.containsBox(reached)).toBe(true);
  });

  it('gives moving cartridges culling bounds valid in every pose', () => {
    const trolley = settled(0);
    for (const name of CARTRIDGES) {
      const mesh = instances(trolley, name);
      const sphere = mesh.boundingSphere;
      expect(sphere).not.toBeNull();
      for (const x of [-0.49, 0.49]) {
        for (const y of [0, 0.89]) {
          for (const z of [-0.43, 0.43]) {
            expect(sphere?.distanceToPoint(new Vector3(x, y, z))).toBeLessThan(1e-6);
          }
        }
      }
    }
  });
});

describe('cellTrolley resources', () => {
  it('draws sixteen opaque single-material meshes and nothing else', () => {
    const trolley = settled(1, 1);
    const meshes = meshesOf(trolley);
    expect(meshes).toHaveLength(16);
    expect(trolley.group.children).toHaveLength(16);
    expect(meshes.every((mesh) => mesh.visible && mesh.children.length === 0)).toBe(true);
    for (const mesh of meshes) {
      expect(Array.isArray(mesh.material)).toBe(false);
      for (const material of materialsOf(mesh)) {
        expect(material.transparent).toBe(false);
        if (mesh.name === 'cellTrolley.chargeLamps') {
          expect(material).toBeInstanceOf(MeshBasicMaterial);
        } else {
          expect(material).toBeInstanceOf(MeshStandardMaterial);
        }
      }
    }
  });

  it('stays within a bounded triangle budget', () => {
    let triangles = 0;
    for (const mesh of meshesOf(settled(1))) {
      const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
      triangles += ((mesh.geometry.getIndex()?.count ?? 0) / 3) * copies;
    }
    expect(triangles).toBeGreaterThan(5_000);
    expect(triangles).toBeLessThan(30_000);
  });

  it('builds finite, outward-wound, non-degenerate geometry', () => {
    for (const mesh of meshesOf(settled(1))) {
      const { geometry, name } = mesh;
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const index = geometry.getIndex();
      if (!index) throw new Error(`${name} has no index`);
      expect(geometry.getAttribute('color').count, name).toBe(position.count);
      expect(Array.from(position.array).every(Number.isFinite), name).toBe(true);

      let badNormals = 0;
      const n = new Vector3();
      for (let i = 0; i < normal.count; i += 1) {
        if (!(Math.abs(n.fromBufferAttribute(normal, i).length() - 1) < 1e-5)) badNormals += 1;
      }
      expect(badNormals, `${name}: unit normals`).toBe(0);

      let degenerate = 0;
      let reversed = 0;
      let outOfRange = 0;
      const a = new Vector3();
      const b = new Vector3();
      const c = new Vector3();
      const facing = new Vector3();
      for (let i = 0; i < index.count; i += 3) {
        const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)] as const;
        if (corners.some((corner) => corner >= position.count)) outOfRange += 1;
        a.fromBufferAttribute(position, corners[0]);
        b.fromBufferAttribute(position, corners[1]).sub(a);
        c.fromBufferAttribute(position, corners[2]).sub(a);
        const face = b.cross(c);
        if (face.length() < 1e-9) degenerate += 1;
        facing.set(0, 0, 0);
        for (const corner of corners) facing.add(n.fromBufferAttribute(normal, corner));
        if (face.dot(facing) <= 0) reversed += 1;
      }
      expect(outOfRange, `${name}: indices`).toBe(0);
      expect(degenerate, `${name}: degenerate triangles`).toBe(0);
      expect(reversed, `${name}: winding`).toBe(0);
    }
  });

  it('keeps the same objects and buffers however long it runs', () => {
    const trolley = settled(0);
    const inventory = (): unknown[] =>
      meshesOf(trolley).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        mesh.geometry.getAttribute('position').array,
        ...(mesh instanceof InstancedMesh
          ? [mesh.instanceMatrix, mesh.instanceMatrix.array, mesh.instanceColor]
          : []),
      ]);
    const before = inventory();
    run(trolley, 0, 6, 360, { fill: 1, activity: 1 });
    run(trolley, 6, 12, 360, { fill: 0.2, activity: 0 });
    const after = inventory();
    expect(after).toHaveLength(before.length);
    expect(after.every((entry, i) => entry === before[i])).toBe(true);
  });

  it('uploads nothing while idle', () => {
    const trolley = settled(0.5, 0);
    const versions = (): number[] =>
      meshesOf(trolley).flatMap((mesh) =>
        mesh instanceof InstancedMesh
          ? [mesh.instanceMatrix.version, mesh.instanceColor?.version ?? -1]
          : [],
      );
    const before = versions();
    run(trolley, 0, 5, 300, { fill: 0.5, activity: 0 });
    expect(versions()).toEqual(before);
  });

  it('leaves the placement of the group to the caller', () => {
    const trolley = cellTrolley(1);
    trolley.group.position.set(3, 4, 5);
    trolley.group.rotation.y = 0.7;
    trolley.group.scale.setScalar(2);
    run(trolley, 0, 3, 60, { fill: 1, activity: 1 });
    expect(trolley.group.position.toArray()).toEqual([3, 4, 5]);
    expect(trolley.group.rotation.y).toBe(0.7);
    expect(trolley.group.scale.toArray()).toEqual([2, 2, 2]);
  });
});

describe('cellTrolley stock', () => {
  it('shows an empty bay before the first tick', () => {
    expect(installed(cellTrolley(1))).toBe(0);
  });

  it.each([
    [0, 0],
    [0.01, 1],
    [0.25, 2],
    [0.5, 4],
    [0.75, 6],
    [0.99, 7],
    [1, 8],
    [-4, 0],
    [9, 8],
  ])('shows fill %s as %s cartridges', (fill, expected) => {
    expect(installed(settled(fill))).toBe(expected);
  });

  it('keeps all sockets in place behind the cartridges', () => {
    const empty = settled(0);
    const full = settled(1);
    for (const name of ['socketCollars', 'socketContacts']) {
      const sockets = instances(empty, name);
      expect(sockets.visible).toBe(true);
      expect(sockets.count).toBe(CELL_TROLLEY_SLOTS);
      for (let slot = 0; slot < CELL_TROLLEY_SLOTS; slot += 1) {
        const socket = positionOf(empty, name, slot);
        const cartridge = positionOf(full, 'cartridgeShells', slot);
        expect(socket.z).toBeLessThan(cartridge.z);
        expect(socket.distanceTo(cartridge)).toBeCloseTo(0.03, 5);
      }
    }
  });

  it('presents, slides home, then latches one cartridge at a time', () => {
    const seat = settled(1);
    const trolley = settled(0);
    const distance = (slot: number): number =>
      positionOf(trolley, 'cartridgeShells', slot).distanceTo(
        positionOf(seat, 'cartridgeShells', slot),
      );
    const scale = (slot: number): number =>
      matrixOf(trolley, 'cartridgeShells', slot).getMaxScaleOnAxis();

    trolley.tick(0.1, 1, 0, false);
    // The clock had already started at zero, so a tenth of a second has been spent presenting.
    expect(installed(trolley)).toBe(1);
    expect(scale(0)).toBeGreaterThan(0.3);
    expect(scale(0)).toBeLessThan(0.99);
    expect(distance(0)).toBeGreaterThan(0.14);

    trolley.tick(0.35, 1, 0, false);
    expect(installed(trolley)).toBe(1);
    expect(scale(0)).toBeCloseTo(1, 5);
    expect(distance(0)).toBeGreaterThan(0.05);
    expect(distance(0)).toBeLessThan(0.11);
    expect(positionOf(trolley, 'cartridgeShells', 0).z).toBeGreaterThan(
      positionOf(seat, 'cartridgeShells', 0).z,
    );
    expect(handleOpening(trolley, 0)).toBeCloseTo(1, 5);

    trolley.tick(0.65, 1, 0, false);
    expect(distance(0)).toBeCloseTo(0, 5);
    expect(handleOpening(trolley, 0)).toBeGreaterThan(0.05);
    expect(handleOpening(trolley, 0)).toBeLessThan(0.95);

    trolley.tick(1.75, 1, 0, false);
    expect(installed(trolley)).toBe(3);
    expect(distance(0)).toBeCloseTo(0, 5);
    expect(distance(1)).toBeCloseTo(0, 5);
    expect(distance(2)).toBeGreaterThan(0.05);
    expect(handleOpening(trolley, 1)).toBeCloseTo(0, 5);

    trolley.tick(5.7, 1, 0, false);
    expect(installed(trolley)).toBe(CELL_TROLLEY_SLOTS);
    expectClose(snapshot(trolley), snapshot(seat), 1e-5);
  });

  it('moves a cartridge steadily home without recoil or jumps', () => {
    const trolley = settled(0);
    const seat = positionOf(settled(1), 'cartridgeShells', 0);
    let previous = Number.POSITIVE_INFINITY;
    run(trolley, 0, 0.7, 84, { fill: 1, activity: 0 }, () => {
      const distance = positionOf(trolley, 'cartridgeShells', 0).distanceTo(seat);
      expect(distance).toBeLessThanOrEqual(previous + 1e-6);
      if (Number.isFinite(previous)) expect(previous - distance).toBeLessThan(0.02);
      previous = distance;
    });
    expect(previous).toBeCloseTo(0, 4);
  });

  it('unloads from the last cartridge and leaves the others seated', () => {
    const trolley = settled(1);
    const seat = settled(1);
    trolley.tick(0.35, 0.5, 0, false);
    expect(installed(trolley)).toBe(8);
    for (let slot = 0; slot < 7; slot += 1) {
      expect(
        positionOf(trolley, 'cartridgeShells', slot).distanceTo(
          positionOf(seat, 'cartridgeShells', slot),
        ),
      ).toBeCloseTo(0, 5);
    }
    expect(positionOf(trolley, 'cartridgeShells', 7).z).toBeGreaterThan(
      positionOf(seat, 'cartridgeShells', 7).z + 0.04,
    );
    trolley.tick(3, 0.5, 0, false);
    expect(installed(trolley)).toBe(4);
    expectClose(snapshot(trolley), snapshot(settled(0.5)), 1e-5);
  });

  it('turns the equalisation valve with the loading, then leaves it still', () => {
    const trolley = settled(0);
    const wheel = part(trolley, 'valveWheel');
    let previous = wheel.rotation.z;
    const initial = previous;
    run(trolley, 0, 6, 180, { fill: 1, activity: 0 }, () => {
      expect(wheel.rotation.z).toBeLessThanOrEqual(previous + 1e-9);
      previous = wheel.rotation.z;
    });
    expect(previous).toBeLessThan(initial - 1);
    run(trolley, 6, 8, 60, { fill: 1, activity: 1 });
    expect(wheel.rotation.z).toBe(previous);
  });
});

describe('cellTrolley service light', () => {
  it('is dark and still without activity', () => {
    const trolley = settled(1, 0);
    const levels = lampLevels(trolley);
    expect(Math.max(...levels)).toBeLessThan(0.05);
    run(trolley, 0, 4, 40, { fill: 1, activity: 0 });
    expect(lampLevels(trolley)).toEqual(levels);
  });

  it('travels around the busbars in one direction at a constant pace', () => {
    const trolley = settled(1, 1);
    let previous = pulseAngle(lampLevels(trolley));
    const advances: number[] = [];
    run(trolley, 0, 9, 30, { fill: 1, activity: 1 }, () => {
      const angle = pulseAngle(lampLevels(trolley));
      const turn = 2 * Math.PI;
      advances.push((((angle - previous) % turn) + turn) % turn);
      previous = angle;
    });
    expect(Math.min(...advances)).toBeGreaterThan(0.1);
    expect(Math.max(...advances)).toBeLessThan(1.5);
    expect(Math.max(...advances) - Math.min(...advances)).toBeLessThan(0.05);
  });

  it('never flashes: small changes per frame, slow swells, bounded colours', () => {
    const trolley = settled(1, 0);
    let previous = lampLevels(trolley);
    let largestChange = 0;
    let swells = 0;
    let rising = false;
    run(trolley, 0, 20, 1200, { fill: 1, activity: 1 }, () => {
      const levels = lampLevels(trolley);
      levels.forEach((value, i) => {
        largestChange = Math.max(largestChange, Math.abs(value - (previous[i] ?? Number.NaN)));
      });
      const change = (levels[0] ?? 0) - (previous[0] ?? 0);
      if (change > 1e-4) rising = true;
      else if (change < -1e-4 && rising) {
        rising = false;
        swells += 1;
      }
      previous = levels;
    });
    expect(largestChange).toBeGreaterThan(0);
    expect(largestChange).toBeLessThan(0.04);
    expect(swells).toBeGreaterThanOrEqual(4);
    expect(swells).toBeLessThanOrEqual(8);

    const colors = instances(trolley, 'chargeLamps').instanceColor;
    expect(Array.from(colors?.array ?? [-1]).every((v) => v >= 0 && v <= 1)).toBe(true);
  });

  it('scales strength with activity but keeps the pace', () => {
    const low = settled(1, 0.3);
    const high = settled(1, 1);
    run(low, 0, 2, 20, { fill: 1, activity: 0.3 });
    run(high, 0, 2, 20, { fill: 1, activity: 1 });
    expect(Math.max(...lampLevels(low))).toBeLessThan(Math.max(...lampLevels(high)));
    expect(pulseAngle(lampLevels(low))).toBeCloseTo(pulseAngle(lampLevels(high)), 4);
  });

  it('fades out when service ends', () => {
    const trolley = settled(1, 1);
    trolley.tick(0.4, 1, 0, false);
    expect(Math.max(...lampLevels(trolley))).toBeGreaterThan(0.1);
    trolley.tick(12, 1, 0, false);
    expect(lampLevels(trolley)).toEqual(lampLevels(settled(1, 0)));
  });
});

describe('cellTrolley timing', () => {
  it('reaches the same state at 6, 60 and 240 frames per second, or in one step', () => {
    const states = [1, 12, 120, 480].map((steps) => {
      const trolley = settled(0, 0);
      run(trolley, 0, 2, steps, { fill: 1, activity: 1 });
      return snapshot(trolley);
    });
    const [reference, ...others] = states;
    if (!reference) throw new Error('no reference state');
    for (const other of others) expectClose(other, reference, 1e-4);
  });

  it('is unaffected by the origin of the clock', () => {
    const early = cellTrolley(3);
    const late = cellTrolley(3);
    early.tick(0, 0, 1, false);
    late.tick(4096, 0, 1, false);
    run(early, 0, 1.5, 90, { fill: 1, activity: 1 });
    run(late, 4096, 4097.5, 90, { fill: 1, activity: 1 });
    expectClose(snapshot(late), snapshot(early), 1e-4);
  });

  it('holds still when the clock stops or goes backwards, then resumes', () => {
    const trolley = settled(0);
    trolley.tick(1, 1, 1, false);
    const held = snapshot(trolley);
    trolley.tick(1, 1, 1, false);
    expect(snapshot(trolley)).toEqual(held);
    trolley.tick(0.2, 1, 1, false);
    expect(snapshot(trolley)).toEqual(held);
    trolley.tick(0.5, 1, 1, false);
    expect(snapshot(trolley)).not.toEqual(held);
  });

  it('settles after a long suspension', () => {
    const trolley = settled(0);
    trolley.tick(100_000, 1, 0, false);
    expectClose(snapshot(trolley), snapshot(settled(1)), 1e-6);
  });
});

describe('cellTrolley reduced motion', () => {
  it('settles stock at once and never changes with time', () => {
    const trolley = settled(0);
    trolley.tick(0.01, 0.75, 1, true);
    expect(installed(trolley)).toBe(6);
    const still = snapshot(trolley);
    const versions = [
      instances(trolley, 'chargeLamps').instanceColor?.version,
      instances(trolley, 'cartridgeShells').instanceMatrix.version,
    ];
    run(trolley, 0.01, 30, 200, { fill: 0.75, activity: 1, reduced: true });
    expect(snapshot(trolley)).toEqual(still);
    expect([
      instances(trolley, 'chargeLamps').instanceColor?.version,
      instances(trolley, 'cartridgeShells').instanceMatrix.version,
    ]).toEqual(versions);
  });

  it('shows service as an even glow on every lamp', () => {
    const trolley = cellTrolley(1);
    trolley.tick(0, 1, 1, true);
    const levels = lampLevels(trolley);
    expect(new Set(levels).size).toBe(1);
    expect(levels[0]).toBeGreaterThan(0.2);
    trolley.tick(1, 1, 0, true);
    expect(Math.max(...lampLevels(trolley))).toBeLessThan(0.05);
  });

  it('depends on the inputs only, not on what was shown before', () => {
    const veteran = settled(0, 0);
    run(veteran, 0, 2.3, 50, { fill: 1, activity: 0.6 });
    veteran.tick(2.4, 0.5, 0.8, true);
    const fresh = cellTrolley(7);
    fresh.tick(0, 0.5, 0.8, true);
    expect(snapshot(veteran)).toEqual(snapshot(fresh));
  });
});

describe('cellTrolley invalid inputs', () => {
  it('ignores values that are not finite and keeps the last valid state', () => {
    const trolley = settled(0.5, 1);
    const before = snapshot(trolley);
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      trolley.tick(bad, bad, bad, false);
      expect(snapshot(trolley)).toEqual(before);
    }
    trolley.tick(0.5, Number.NaN, Number.NaN, false);
    expect(installed(trolley)).toBe(4);
    expect(snapshot(trolley).every(Number.isFinite)).toBe(true);
  });

  it('survives a first tick made only of invalid values', () => {
    const trolley = cellTrolley(1);
    trolley.tick(Number.NaN, Number.NaN, Number.NaN, false);
    expect(installed(trolley)).toBe(0);
    trolley.tick(5, 1, 1, false);
    trolley.tick(11, 1, 1, false);
    expect(installed(trolley)).toBe(8);
  });

  it('stays finite with extreme clocks', () => {
    const trolley = settled(0, 1);
    trolley.tick(-Number.MAX_VALUE, 1, 1, false);
    trolley.tick(Number.MAX_VALUE, 1, 1, false);
    expect(installed(trolley)).toBe(8);
    expect(snapshot(trolley).every(Number.isFinite)).toBe(true);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, 0.5, 1e300])('accepts seed %s', (seed) => {
    const trolley = settled(1, 1, seed);
    expect(snapshot(trolley).every(Number.isFinite)).toBe(true);
    trolley.dispose();
  });
});

describe('cellTrolley seed', () => {
  const variation = (seed: number): number[] => {
    const trolley = cellTrolley(seed);
    return [
      ...Array.from(instances(trolley, 'louvers').instanceMatrix.array),
      ...Array.from(instances(trolley, 'bolts').instanceMatrix.array),
      ...Array.from(instances(trolley, 'cartridgeSleeves').instanceColor?.array ?? []),
      ...Array.from(part(trolley, 'frame').geometry.getAttribute('color').array),
    ];
  };

  it('is deterministic', () => {
    expect(variation(12)).toEqual(variation(12));
  });

  it('varies details between seeds, fractions included', () => {
    expect(variation(12)).not.toEqual(variation(13));
    expect(variation(0.25)).not.toEqual(variation(0.5));
  });
});

describe('cellTrolley disposal', () => {
  it('releases each owned resource exactly once', () => {
    const trolley = settled(1, 1);
    const released = new Map<unknown, number>();
    const count = (resource: unknown): void => {
      released.set(resource, (released.get(resource) ?? 0) + 1);
    };
    const expected = new Set<unknown>();
    for (const mesh of meshesOf(trolley)) {
      const { geometry } = mesh;
      if (!expected.has(geometry)) {
        geometry.addEventListener('dispose', () => count(geometry));
        expected.add(geometry);
      }
      for (const material of materialsOf(mesh)) {
        if (expected.has(material)) continue;
        material.addEventListener('dispose', () => count(material));
        expected.add(material);
      }
      if (mesh instanceof InstancedMesh) {
        mesh.addEventListener('dispose', () => count(mesh));
        expected.add(mesh);
      }
    }
    trolley.dispose();
    trolley.dispose();
    expect(released.size).toBe(expected.size);
    expect([...released.values()].every((times) => times === 1)).toBe(true);
  });

  it("leaves the caller's objects alone", () => {
    const parent = new Group();
    const trolley = settled(1);
    parent.add(trolley.group);
    const guest = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    let guestReleased = 0;
    guest.geometry.addEventListener('dispose', () => {
      guestReleased += 1;
    });
    guest.material.addEventListener('dispose', () => {
      guestReleased += 1;
    });
    trolley.group.add(guest);

    trolley.dispose();
    expect(guestReleased).toBe(0);
    expect(trolley.group.children).toEqual([guest]);
    expect(trolley.group.parent).toBe(parent);
  });

  it('ignores ticks after disposal', () => {
    const trolley = settled(0);
    const shells = instances(trolley, 'cartridgeShells');
    const version = shells.instanceMatrix.version;
    trolley.dispose();
    expect(() => trolley.tick(5, 1, 1, false)).not.toThrow();
    expect(shells.instanceMatrix.version).toBe(version);
    expect(shells.count).toBe(0);
  });

  it('shares no geometry, material or buffer between trolleys', () => {
    const resources = (trolley: CellTrolley): unknown[] =>
      meshesOf(trolley).flatMap((mesh) => [
        mesh.geometry,
        ...materialsOf(mesh),
        ...(mesh instanceof InstancedMesh ? [mesh.instanceMatrix.array] : []),
      ]);
    const first = new Set(resources(cellTrolley(5)));
    expect(resources(cellTrolley(5)).some((resource) => first.has(resource))).toBe(false);
  });
});
