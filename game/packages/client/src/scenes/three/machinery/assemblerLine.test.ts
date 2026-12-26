/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  Box3,
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Light,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SkinnedMesh,
  Vector3,
} from 'three';
import type { BufferGeometry, Material, Object3D, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import {
  ASSEMBLER_BEATS as BEATS,
  ASSEMBLER_CYCLE_SECONDS as CYCLE,
  createAssemblerLine,
} from './assemblerLine';
import type { AssemblerLine } from './assemblerLine';

const POOLS = ['carts', 'wheels', 'components', 'cowls', 'glow'] as const;
type Pool = (typeof POOLS)[number];
const DECK = 0.245,
  STATION_A = -0.215,
  STATION_C = 0.215;

/** Moves a line to an absolute number of cycles. Cart 0 is then on leg floor(cycles) % 4. */
const seek = (line: AssemblerLine, cycles: number): void => line.tick(cycles * CYCLE, 1, false);
function lineAt(cycles: number, seed = 7): AssemblerLine {
  const line = createAssemblerLine(seed);
  seek(line, 0);
  seek(line, cycles);
  return line;
}
function node(line: AssemblerLine, name: string): Object3D {
  const found = line.group.getObjectByName(name);
  if (!found) throw new Error(`missing ${name}`);
  return found;
}
const pool = (line: AssemblerLine, name: Pool): InstancedMesh => node(line, name) as InstancedMesh;
function read(line: AssemblerLine, name: Pool, index = 0): { at: Vector3; scale: number } {
  const matrix = new Matrix4();
  pool(line, name).getMatrixAt(index, matrix);
  return { at: new Vector3().setFromMatrixPosition(matrix), scale: matrix.getMaxScaleOnAxis() };
}
/** Forward kinematics through the real pivots, independent from the module's own targets. */
function tip(line: AssemblerLine, tool: 'tool-a' | 'tool-b'): Vector3 {
  line.group.updateMatrixWorld(true);
  return node(line, tool).localToWorld(new Vector3(tool === 'tool-a' ? 0.11 : 0.12, 0, 0));
}
function meshes(line: AssemblerLine): Mesh[] {
  const found: Mesh[] = [];
  line.group.traverse((child) => {
    if (child instanceof Mesh) found.push(child);
  });
  return found;
}
/** Exact bounds from transformed vertices, not from the declared culling envelope. */
function trueBounds(line: AssemblerLine): Box3 {
  line.group.updateMatrixWorld(true);
  const bounds = new Box3(),
    point = new Vector3(),
    matrix = new Matrix4(),
    identity = new Matrix4();
  for (const mesh of meshes(line)) {
    const position = mesh.geometry.getAttribute('position'),
      skin = mesh.geometry.getAttribute('skinIndex');
    for (let copy = 0; copy < (mesh instanceof InstancedMesh ? mesh.count : 1); copy++) {
      matrix.identity();
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(copy, matrix);
      for (let i = 0; i < position.count; i++) {
        const bone =
          mesh instanceof SkinnedMesh
            ? (mesh.skeleton.bones[skin.getX(i)]?.matrixWorld ?? identity)
            : matrix;
        bounds.expandByPoint(
          point.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(bone),
        );
      }
    }
  }
  return bounds;
}
const snapshot = (line: AssemblerLine): number[] =>
  POOLS.flatMap((name) => Array.from(pool(line, name).instanceMatrix.array));

describe('appearance budget', () => {
  it('stays within draw-call and triangle limits, with no light or downloaded texture', () => {
    const line = createAssemblerLine(1),
      all = meshes(line);
    const triangles = all.reduce((sum, mesh) => {
      const vertices = mesh.geometry.getIndex()?.count ?? mesh.geometry.getAttribute('position').count;
      return sum + (vertices / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
    }, 0);
    expect(all.length).toBeLessThanOrEqual(10);
    expect(all.some((mesh) => Array.isArray(mesh.material))).toBe(false);
    expect(triangles).toBeGreaterThan(8_000);
    expect(triangles).toBeLessThanOrEqual(20_000);
    line.group.traverse((child) => expect(child instanceof Light).toBe(false));
    for (const { material } of all) {
      if (material instanceof MeshStandardMaterial)
        expect(material.roughnessMap).toHaveProperty('isDataTexture', true);
    }
  });

  it('fills its patch without leaving it, at every stage of the process', () => {
    for (const seed of [0, 42]) {
      const line = lineAt(0, seed);
      for (let step = 0; step < 12; step++) {
        seek(line, step / 12);
        const { min, max } = trueBounds(line);
        expect(Math.min(min.x, min.y)).toBeGreaterThanOrEqual(-0.5001);
        expect(Math.max(max.x, max.y)).toBeLessThanOrEqual(0.5001);
        expect(min.z).toBeGreaterThanOrEqual(-0.0001);
        expect(max.z).toBeLessThanOrEqual(1.05);
        expect(Math.min(max.x - min.x, max.y - min.y, max.z)).toBeGreaterThan(0.9);
      }
    }
  });

  it('is deterministic per seed and varies between seeds', () => {
    const colors = (seed: number) =>
      Array.from(
        (node(createAssemblerLine(seed), 'structure') as Mesh).geometry.getAttribute('color').array,
      ).join();
    expect(colors(5) === colors(5)).toBe(true);
    expect(colors(5) === colors(6)).toBe(false);
  });
});

describe('physical sequence', () => {
  it('picks from the feeder, carries in the jaws and places on the waiting cart', () => {
    const line = lineAt(0.05);
    expect(read(line, 'components').at.y).toBeGreaterThan(0.2);
    for (const u of [BEATS.grip + 0.001, 0.2, 0.3, 0.4, 0.5, BEATS.release - 0.001]) {
      seek(line, u);
      const held = read(line, 'components').at;
      expect(tip(line, 'tool-a').distanceTo(held.setZ(held.z + 0.03))).toBeLessThan(1e-5);
      expect(node(line, 'jaw-right').position.y).toBeCloseTo(0.028, 6);
    }
    seek(line, 0.75);
    expect(read(line, 'components').at.distanceTo(new Vector3(STATION_A, -0.2, DECK))).toBeLessThan(1e-5);
    expect(read(line, 'carts').at.x).toBeCloseTo(STATION_A, 6);
    expect(node(line, 'jaw-right').position.y).toBeCloseTo(0.042, 6);
  });

  it('strikes one arc, only while the torch touches the seam, and leaves a bead', () => {
    const line = lineAt(1);
    let bead = 0;
    for (let step = 0; step < 100; step++) {
      const u = (step + 0.5) / 100;
      seek(line, 1 + u);
      const arc = read(line, 'glow', 0),
        torch = tip(line, 'tool-b');
      const welding = u > BEATS.weldStart && u < BEATS.weldEnd;
      expect(torch.distanceTo(arc.at)).toBeLessThan(1e-5);
      expect(arc.scale > 0).toBe(welding);
      if (welding) expect(Math.hypot(torch.y + 0.172, torch.z - DECK)).toBeLessThan(0.005);
      const { scale } = read(line, 'glow', 1); // Bead of cart 0: absent, growing, then permanent.
      if (u < BEATS.weldStart) expect(scale).toBe(0);
      expect(scale).toBeGreaterThanOrEqual(bead);
      bead = scale;
    }
    expect(bead).toBeCloseTo(0.02, 6);
  });

  it('lowers the cowl onto the welded part and sends the finished product out', () => {
    const line = lineAt(1.5);
    expect(read(line, 'cowls').scale).toBe(0);
    seek(line, 2.2);
    expect(read(line, 'cowls').at.z).toBeCloseTo(0.49, 6);
    seek(line, 2.7);
    expect(read(line, 'cowls').scale).toBeCloseTo(1, 6);
    expect(read(line, 'cowls').at.distanceTo(new Vector3(STATION_C, -0.2, DECK))).toBeLessThan(1e-5);
    seek(line, 3.15);
    const { x } = read(line, 'carts').at;
    expect(x).toBeGreaterThan(STATION_C + 0.05);
    for (const load of ['cowls', 'components'] as const) expect(read(line, load).at.x).toBeCloseTo(x, 6);
  });

  it.each(['carts', 'components'] as const)(
    'moves %s continuously, relocating them only while concealed',
    (name) => {
      const line = lineAt(0.501);
      let before = read(line, name).at,
        jumps = 0;
      for (let step = 1; step <= 1200; step++) {
        seek(line, 0.501 + step / 300);
        const after = read(line, name).at;
        if (after.distanceTo(before) > 0.02) {
          jumps++;
          expect(before.x).toBeGreaterThan(0.42); // Inside the exit housing.
          expect(after.x < -0.42 || after.y > 0.33).toBe(true); // Entry housing, or hopper.
        }
        before = after;
      }
      expect(jumps).toBe(1);
    },
  );

  it('keeps arms clear of moving carts, housings and their own links', () => {
    const line = lineAt(0);
    for (let step = 0; step < 100; step++) {
      const u = (step + 0.5) / 100;
      seek(line, u);
      const gripper = tip(line, 'tool-a');
      if (u < BEATS.transferEnd) {
        expect(gripper.y).toBeGreaterThan(0.1);
        expect(tip(line, 'tool-b').z).toBeGreaterThan(0.33);
        expect(node(line, 'press-head').position.z).toBeCloseTo(0.49, 6);
      }
      if (u > 0.22 && u < 0.46) expect(gripper.z - 0.03).toBeGreaterThan(0.385);
      // Beyond this fold the forearm bridge would reach the upper arm.
      for (const elbow of ['forearm-a', 'forearm-b'])
        expect(node(line, elbow).rotation.y).toBeLessThan(2.47);
    }
  });
});

describe('clock and inputs', () => {
  it('reaches the same state in one slow frame or many fast ones, and scales with activity', () => {
    const fast = lineAt(0);
    for (let i = 1; i <= 1296; i++) fast.tick(i / 144, 0.5, false);
    const expected = snapshot(lineAt(0.5));
    expect(
      Math.max(...snapshot(fast).map((value, i) => Math.abs(value - (expected[i] ?? NaN)))),
    ).toBeLessThan(1e-5);
  });

  it('finishes the cycle, then parks without further uploads', () => {
    const line = lineAt(0.5),
      start = 0.5 * CYCLE;
    line.tick(start + 1, 0, false);
    expect(read(line, 'glow', 0).scale).toBeGreaterThan(0);
    line.tick(start + 20, 0, false);
    expect(read(line, 'carts').at.x).toBeCloseTo(STATION_A, 6);
    expect(read(line, 'glow', 0).scale).toBe(0);
    const { version } = pool(line, 'carts').instanceMatrix;
    line.tick(start + 500, 0, false);
    expect(pool(line, 'carts').instanceMatrix.version).toBe(version);
  });

  it('halts only secondary motion when reduced, and parks at once when also idle', () => {
    const line = lineAt(0.25),
      color = new Color();
    const lamp = () => {
      pool(line, 'glow').getColorAt(5, color);
      return color.r;
    };
    line.tick(0.3 * CYCLE, 1, true);
    const before = {
      fan: node(line, 'fan').rotation.y,
      lamp: lamp(),
      yaw: node(line, 'turret-a').rotation.z,
    };
    line.tick(0.37 * CYCLE, 1, true);
    expect(node(line, 'fan').rotation.y).toBe(before.fan);
    expect(lamp()).toBe(before.lamp);
    expect(node(line, 'turret-a').rotation.z).toBeGreaterThan(before.yaw);
    line.tick(0.37 * CYCLE, 0, true);
    expect(read(line, 'carts').at.x).toBeCloseTo(STATION_A, 6);
    const parked = snapshot(line);
    line.tick(9 * CYCLE, 0, true);
    expect(snapshot(line)).toEqual(parked);
    line.tick(9 * CYCLE + 0.4, 1, false);
    expect(node(line, 'fan').rotation.y).not.toBe(before.fan);
  });

  it('survives invalid input and reuses its buffers', () => {
    const line = createAssemblerLine(Number.NaN);
    const buffers = POOLS.map((name) => pool(line, name).instanceMatrix.array);
    line.tick(5, 1, false);
    const initial = snapshot(line);
    for (const seconds of [Number.NaN, Infinity, -Infinity, 4, -1e308]) line.tick(seconds, 1, false);
    expect(snapshot(line)).toEqual(initial);
    line.tick(1e308, 7, false);
    line.tick(1e308, Number.NaN, false);
    line.tick(1e308, -3, true);
    expect(snapshot(line).every((value) => Number.isFinite(value))).toBe(true);
    expect(POOLS.every((name, i) => pool(line, name).instanceMatrix.array === buffers[i])).toBe(true);
  });
});

describe('disposal', () => {
  it('releases each owned resource once, spares foreign ones and goes inert', () => {
    const line = lineAt(0.3),
      parent = new Group().add(line.group);
    const owned = new Set<BufferGeometry | Material | Texture | InstancedMesh>();
    for (const mesh of meshes(line)) {
      owned.add(mesh.geometry).add(mesh.material as Material);
      if (mesh instanceof InstancedMesh) owned.add(mesh);
      if (mesh.material instanceof MeshStandardMaterial && mesh.material.roughnessMap)
        owned.add(mesh.material.roughnessMap);
    }
    const foreign = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    line.group.add(foreign);
    let released = 0,
      trespassed = 0;
    for (const resource of owned)
      (resource as Material).addEventListener('dispose', () => {
        released++;
      });
    foreign.geometry.addEventListener('dispose', () => {
      trespassed++;
    });
    foreign.material.addEventListener('dispose', () => {
      trespassed++;
    });
    line.dispose();
    line.dispose();
    expect([released, trespassed, parent.children.length]).toEqual([owned.size, 0, 0]);
    const frozen = snapshot(line);
    line.tick(1000, 1, false);
    expect(snapshot(line)).toEqual(frozen);
  });
});
