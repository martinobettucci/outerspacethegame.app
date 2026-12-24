/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  Box3,
  BoxGeometry,
  DataTexture,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import type { Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createGroundHandler, type GroundHandler } from './groundHandler';

type Point = readonly [number, number, number];
const CARGO_HOME: Point = [0.183, -0.27, 0.15];
const TRUCK_HOME: Point = [-0.194, -0.27, 0.128];

function node(handler: GroundHandler, name: string): Object3D {
  const found = handler.group.getObjectByName(name);
  if (found === undefined) throw new Error(`Missing node: ${name}`);
  found.updateWorldMatrix(true, false);
  return found;
}
function meshes({ group }: GroundHandler): Mesh[] {
  const found: Mesh[] = [];
  group.traverse((child) => {
    if (child instanceof Mesh) found.push(child);
  });
  return found;
}
const pools = (handler: GroundHandler): InstancedMesh[] =>
  meshes(handler).flatMap((mesh) => (mesh instanceof InstancedMesh ? [mesh] : []));
function material(handler: GroundHandler): MeshStandardMaterial {
  const used = [...new Set(meshes(handler).flatMap((mesh) => mesh.material))];
  if (used.length !== 1 || !(used[0] instanceof MeshStandardMaterial))
    throw new Error('Expected one PBR material');
  return used[0];
}
const at = (handler: GroundHandler, name: string): Vector3 =>
  node(handler, name).getWorldPosition(new Vector3());
const expectAt = (handler: GroundHandler, name: string, expected: Point): void =>
  expect(at(handler, name).distanceTo(new Vector3(...expected)), name).toBeLessThan(1e-4);

interface Drive {
  activity?: number;
  fps?: number;
  reduced?: boolean;
  each?: (time: number) => void;
}
function drive(handler: GroundHandler, from: number, to: number, options: Drive = {}): void {
  const { activity = 1, fps = 60, reduced = false, each } = options;
  for (let frame = 1; frame <= Math.round((to - from) * fps); frame += 1) {
    handler.tick(from + frame / fps, activity, reduced);
    each?.(from + frame / fps);
  }
}
/** At full activity, one second of input is one second of the work cycle. */
function runTo(time: number, options: Drive = {}): GroundHandler {
  const handler = createGroundHandler(7);
  handler.tick(0, options.activity ?? 1, false);
  drive(handler, 0, time, options);
  return handler;
}
/** Exact bounds from every vertex, instances included. */
function bounds(handler: GroundHandler): Box3 {
  const [box, point, world, local] = [new Box3(), new Vector3(), new Matrix4(), new Matrix4()];
  handler.group.updateMatrixWorld(true);
  for (const mesh of meshes(handler)) {
    const position = mesh.geometry.getAttribute('position');
    for (let copy = 0; copy < (mesh instanceof InstancedMesh ? mesh.count : 1); copy += 1) {
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(copy, local);
      world.multiplyMatrices(mesh.matrixWorld, local);
      for (let i = 0; i < position.count; i += 1)
        box.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(world));
    }
    local.identity();
  }
  return box;
}
const colours = (seed: number): number[] =>
  meshes(createGroundHandler(seed)).flatMap((mesh) =>
    Array.from(mesh.geometry.getAttribute('color').array),
  );

describe('ground handler model', () => {
  it('stays within the draw call, triangle and texture budgets', () => {
    const handler = createGroundHandler(7);
    const triangles = meshes(handler).reduce(
      (sum, mesh) =>
        sum +
        ((mesh.geometry.getIndex()?.count ?? 0) / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1),
      0,
    );
    expect(meshes(handler).length).toBeLessThan(11);
    expect(triangles).toBeGreaterThan(3000);
    expect(triangles).toBeLessThanOrEqual(20000);
    for (const texture of [material(handler).roughnessMap, material(handler).emissiveMap]) {
      expect(texture instanceof DataTexture ? texture.image.width : Infinity).toBeLessThanOrEqual(16);
    }
  });

  it('fills its patch without leaving it at any stage of the cycle', () => {
    for (const time of [0, 2.7, 5, 8.5, 11.5, 14.5, 17.9, 21.7, 25, 28.3]) {
      const { min, max } = bounds(runTo(time, { fps: 20 }));
      expect(Math.min(min.x, min.y), `t=${time}`).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(max.x, max.y), `t=${time}`).toBeLessThanOrEqual(0.5);
      expect(min.z, `t=${time}`).toBeGreaterThanOrEqual(-1e-6);
      expect(max.z, `t=${time}`).toBeLessThanOrEqual(1.05);
      expect(Math.min(max.x - min.x, max.y - min.y, max.z), `t=${time}`).toBeGreaterThan(0.9);
    }
  });

  it('has outward geometry, largely off-white with thin amber accents', () => {
    const [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    let [total, light, amber, inverted] = [0, 0, 0, 0];
    for (const { geometry } of meshes(createGroundHandler(7))) {
      const [position, normal] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
      const [color, index] = [geometry.getAttribute('color'), geometry.getIndex()];
      for (let i = 0; index !== null && i < index.count; i += 3) {
        const first = index.getX(i);
        a.fromBufferAttribute(position, first);
        b.fromBufferAttribute(position, index.getX(i + 1)).sub(a);
        c.fromBufferAttribute(position, index.getX(i + 2)).sub(a);
        const area = b.cross(c).length();
        if (!(b.dot(n.fromBufferAttribute(normal, first)) > 0)) inverted += 1; // Also catches NaN.
        total += area;
        if (Math.min(color.getX(first), color.getY(first), color.getZ(first)) > 0.5) light += area;
        if (color.getX(first) > 0.4 && color.getX(first) > color.getZ(first) * 2.5) amber += area;
      }
    }
    expect(inverted).toBe(0);
    expect(light / total).toBeGreaterThan(0.3);
    expect(amber / total).toBeGreaterThan(0.005);
    expect(amber / total).toBeLessThan(0.1);
  });

  it('is deterministic per seed and tolerates unusable seeds', () => {
    expect(colours(3)).toEqual(colours(3));
    expect(colours(3)).not.toEqual(colours(4));
    for (const seed of [Number.NaN, Infinity, -1.5, 1e20])
      expect(colours(seed).every(Number.isFinite)).toBe(true);
  });
});

describe('ground handler work cycle', () => {
  it('collects, lifts, carries, delivers and returns the pallet', () => {
    expectAt(runTo(2.7), 'cargo', CARGO_HOME); // Forks fully in, load untouched.
    expectAt(runTo(2.7), 'forks', [0.096, -0.27, 0.164]);
    expect(at(runTo(4.1), 'cargo').z).toBeGreaterThan(0.18); // Lifted clear of the ramp.
    const crossing = runTo(9.5);
    expect(at(crossing, 'cargo').x).toBeLessThan(0);
    expect(node(crossing, 'ramp').rotation.y).toBeCloseTo(Math.PI / 2, 5);
    const raised = at(runTo(14.5), 'cargo');
    expect(raised.y).toBeCloseTo(0.25, 2);
    expect(raised.z).toBeGreaterThan(0.52);
    expectAt(runTo(19.5), 'cargo', [0.183, 0.25, 0.5]); // Set down, blades free in the pocket.
    expectAt(runTo(19.5), 'forks', [0.096, 0.25, 0.514]);
    expectAt(runTo(21.5), 'cargo', [0.183, 0.25, 0.5]); // Truck withdrawn, load left behind.
    expect(at(runTo(21.5), 'forks').x).toBeCloseTo(-0.104, 3);
    expectAt(runTo(23.6), 'cargo', [0.385, 0.25, 0.5]); // Behind the wall.
    expectAt(runTo(31.2), 'cargo', CARGO_HOME);
    expectAt(runTo(31.2), 'truck', TRUCK_HOME);
  });

  it('never teleports the pallet, and hides it while it changes level on its own', () => {
    const handler = runTo(0);
    const last = at(handler, 'cargo');
    let furthest = 0;
    const each = (time: number): void => {
      const current = at(handler, 'cargo');
      furthest = Math.max(furthest, current.distanceTo(last));
      last.copy(current);
      if (time < 24.4 || time > 27.5) return;
      expect(current.x).toBeCloseTo(0.385, 6);
      expect(node(handler, 'shutter').position.z).toBeCloseTo(0.5, 6);
      expect(node(handler, 'ramp').rotation.y).toBeCloseTo(Math.PI / 2, 6);
    };
    drive(handler, 0, 65, { each });
    expect(furthest).toBeGreaterThan(0);
    expect(furthest).toBeLessThan(0.012);
  });

  it('slides the blades through the pocket and keeps the load seated on them', () => {
    const handler = runTo(0);
    const each = (time: number): void => {
      const forks = node(handler, 'forks');
      const seat = forks.worldToLocal(at(handler, 'cargo'));
      if (time < 2.7)
        expect(Math.abs(forks.localToWorld(new Vector3(0.152, 0, 0)).z - 0.164)).toBeLessThan(0.006);
      if (time > 4.1) expect(seat.distanceTo(new Vector3(0.087, 0, -0.02))).toBeLessThan(1e-6);
    };
    drive(handler, 0, 17.8, { each });
  });

  it('accelerates more gently under load and rocks with it', () => {
    const handler = runTo(0);
    const [xs, ys, pitch]: [number[], number[], number[]] = [[], [], []];
    const each = (): void => {
      const { x, y } = at(handler, 'truck');
      xs.push(x);
      ys.push(y);
      pitch.push(node(handler, 'truck').rotation.y);
    };
    drive(handler, 0, 25, { each });
    const peak = (values: number[], from: number, to: number): number =>
      Math.max(
        ...values
          .slice(from * 60, to * 60)
          .map((v, i, part) => Math.abs((part[i + 2] ?? v) - 2 * (part[i + 1] ?? v) + v))
          .slice(0, -2),
      );
    expect(peak(xs, 4, 7.4)).toBeLessThan(peak(xs, 0.4, 2.8) * 0.6);
    expect(peak(ys, 7, 12)).toBeLessThan(peak(ys, 21, 24.4) * 0.6);
    expect(pitch[290]).toBeGreaterThan(0.012); // Nose down while pulling back,
    expect(pitch[395]).toBeLessThan(0); // nose up while braking.
  });

  it('gives the same pose at 20 and 144 frames per second, and absorbs long stalls', () => {
    const [slow, fast] = [runTo(12, { fps: 20 }), runTo(12, { fps: 144 })];
    for (const name of ['cargo', 'truck', 'forks'])
      expect(at(slow, name).distanceTo(at(fast, name))).toBeLessThan(1e-6);
    const before = at(slow, 'cargo');
    slow.tick(1e9, 1, false);
    expect(at(slow, 'cargo').distanceTo(before)).toBeLessThan(0.08);
  });
});

describe('ground handler inputs and ownership', () => {
  it('parks at zero activity, finishing the cycle first, then stops updating', () => {
    expectAt(runTo(20, { activity: 0 }), 'truck', TRUCK_HOME);
    const handler = runTo(9);
    handler.tick(9.02, 0, false);
    expect(at(handler, 'cargo').x).toBeLessThan(0); // Still on the forks: no jump home.
    drive(handler, 9.02, 45, { activity: 0 });
    expectAt(handler, 'cargo', CARGO_HOME);
    expectAt(handler, 'truck', TRUCK_HOME);
    const uploads = pools(handler).map((pool) => pool.instanceMatrix.version);
    drive(handler, 45, 50, { activity: 0 });
    expect(pools(handler).map((pool) => pool.instanceMatrix.version)).toEqual(uploads);
  });

  it('holds everything still under reduced motion and resumes without a jump', () => {
    const handler = runTo(9);
    handler.tick(9.01, 1, true);
    const state = (): number[] => [
      material(handler).emissiveIntensity,
      ...meshes(handler).flatMap((mesh) => [
        ...mesh.position.toArray(),
        ...mesh.quaternion.toArray().map(Number),
      ]),
    ];
    const [held, cargo] = [state(), at(handler, 'cargo')];
    expect(node(handler, 'truck').rotation.x).toBe(0); // No sway, although the trolley was accelerating.
    drive(handler, 9.01, 40, { reduced: true, fps: 10 });
    expect(state()).toEqual(held);
    handler.tick(40.02, 1, false);
    expect(at(handler, 'cargo').distanceTo(cargo)).toBeLessThan(0.02);
  });

  it('ignores unusable inputs', () => {
    const handler = createGroundHandler(7);
    for (const seconds of [Number.NaN, 5, Infinity, -5, -Infinity]) {
      for (const activity of [Number.NaN, Infinity, -3]) handler.tick(seconds, activity, false);
    }
    expectAt(handler, 'cargo', CARGO_HOME);
    drive(handler, 0, 3.4, { activity: 50 }); // Clamped to full activity: forks in, lifting.
    expect(at(handler, 'truck').x).toBeCloseTo(0.006, 2);
    expect(bounds(handler).getSize(new Vector3()).toArray().every(Number.isFinite)).toBe(true);
  });

  it('creates nothing while running and leaves the host transform alone', () => {
    const handler = createGroundHandler(7);
    handler.group.position.set(3, 4, 5);
    const resources = (): string[] => meshes(handler).flatMap((mesh) => [mesh.uuid, mesh.geometry.uuid]);
    const before = resources();
    drive(handler, 0, 33, { fps: 30 });
    expect(resources()).toEqual(before);
    expect(handler.group.position.toArray()).toEqual([3, 4, 5]);
  });

  it('disposes its own resources exactly once and becomes inert', () => {
    const handler = runTo(5);
    const [released, guestReleased] = [vi.fn(), vi.fn()];
    const { roughnessMap, emissiveMap } = material(handler);
    const [geometries, instanced] = [meshes(handler).map((mesh) => mesh.geometry), pools(handler)];
    for (const geometry of geometries) geometry.addEventListener('dispose', released);
    for (const pool of instanced) pool.addEventListener('dispose', released);
    for (const texture of [roughnessMap, emissiveMap]) texture?.addEventListener('dispose', released);
    material(handler).addEventListener('dispose', released);
    const guest = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    guest.geometry.addEventListener('dispose', guestReleased);
    guest.material.addEventListener('dispose', guestReleased);
    const host = new Mesh().add(handler.group);
    handler.group.add(guest);
    handler.dispose();
    handler.dispose();
    expect(released).toHaveBeenCalledTimes(geometries.length + instanced.length + 3);
    expect(guestReleased).not.toHaveBeenCalled();
    expect(host.children).toHaveLength(0);
    const parked = at(handler, 'cargo');
    handler.tick(5.2, 1, false);
    expect(at(handler, 'cargo').equals(parked)).toBe(true);
  });
});
