/** @verifies docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
// microFleet.test.ts
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { microFleet } from './microFleet';
import type { Traveler, VehicleType } from './streetTypes';

const TYPES: readonly VehicleType[] = ['cab', 'truck', 'bus'];
const NAMES = ['body', 'wheel', 'lamp', 'shade', 'beam'] as const;
const trip = (over: Partial<Traveler> = {}): Traveler => ({
  x: 2,
  z: -3,
  yaw: 0,
  type: 'cab',
  lights: 1,
  stop: 0,
  ...over,
});
const layerOf = (root: T.Group, name: string): T.InstancedMesh => {
  const found = root.getObjectByName(name);
  if (!(found instanceof T.InstancedMesh)) throw new Error(`missing layer ${name}`);
  return found;
};
const placed = (m: T.InstancedMesh): number[] => Array.from(m.instanceMatrix.array).slice(0, m.count * 16);

describe('microFleet', () => {
  it('uses five uncropped draws, caps at 56 and keeps its buffers', () => {
    const { root, tick } = microFleet();
    expect(root.children.map((c) => c.name)).toEqual([...NAMES]);
    const before = NAMES.map((n) => layerOf(root, n).instanceMatrix.array);
    for (const type of TYPES) {
      tick(
        Array.from({ length: 70 }, (_, i) => trip({ x: i, type })),
        1,
      );
      expect(layerOf(root, 'shade').count).toBe(56);
      for (const n of NAMES) {
        const m = layerOf(root, n);
        expect(m.frustumCulled).toBe(false);
        expect(m.count).toBeLessThanOrEqual(m.instanceMatrix.count);
      }
    }
    NAMES.forEach((n, i) => expect(layerOf(root, n).instanceMatrix.array).toBe(before[i]));
  });

  it('places local +X along yaw', () => {
    const { root, tick } = microFleet();
    tick([trip({ yaw: Math.PI / 2 })], 0);
    const m = new T.Matrix4(),
      p = new T.Vector3();
    layerOf(root, 'shade').getMatrixAt(0, m);
    p.setFromMatrixPosition(m);
    expect(p.x).toBeCloseTo(2, 5);
    expect(p.y).toBeCloseTo(0.0245, 5);
    expect(p.z).toBeCloseTo(-3, 5);
    layerOf(root, 'lamp').getMatrixAt(0, m); // first headlight faces -Z at yaw = PI/2
    expect(p.setFromMatrixPosition(m).z).toBeCloseTo(-3.0279, 5);
  });

  it('stays inside the vehicle envelope while moving, turning and braking', () => {
    const m = new T.Matrix4(),
      inverse = new T.Matrix4(),
      p = new T.Vector3();
    for (const type of TYPES) {
      const { root, tick } = microFleet();
      let x = 0,
        z = 0;
      for (let f = 0; f < 120; f++) {
        const yaw = f < 40 ? 0 : Math.min((f - 40) * 0.06, Math.PI / 2);
        x += Math.cos(yaw) * 0.005;
        z -= Math.sin(yaw) * 0.005;
        tick([trip({ x, z, yaw, type, stop: f > 80 ? 1 : 0 })], f / 60);
        inverse.makeRotationY(yaw).setPosition(x, 0.024, z).invert();
        const mesh = layerOf(root, 'body');
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m);
          for (let c = 0; c < 8; c++) {
            p.set(c & 1 ? 0.5 : -0.5, c & 2 ? 0.5 : -0.5, c & 4 ? 0.5 : -0.5)
              .applyMatrix4(m)
              .applyMatrix4(inverse);
            expect(Math.abs(p.x)).toBeLessThan(0.0293);
            expect(Math.abs(p.z)).toBeLessThan(0.0116);
            expect(p.y).toBeGreaterThan(0.0006);
            expect(p.y).toBeLessThan(0.0203);
          }
        }
      }
    }
  });

  it('dims tails, brightens them under braking and removes unlit beams', () => {
    const tail = (stop: number, lights: number): { red: number; beams: number } => {
      const { root, tick } = microFleet(),
        c = new T.Color();
      tick([trip({ stop, lights })], 0);
      layerOf(root, 'lamp').getColorAt(2, c);
      return { red: c.r, beams: layerOf(root, 'beam').count };
    };
    expect(tail(0, 0).red).toBeGreaterThan(0);
    expect(tail(0.01, 1).red).toBeGreaterThan(tail(0, 1).red);
    expect(tail(1, 1).red).toBeCloseTo(1, 5);
    expect(tail(0, 0).beams).toBe(0);
    expect(tail(0, 1).beams).toBe(2);
  });

  it('resets on empty input and on a rewound clock', () => {
    const fresh = microFleet(),
      used = microFleet();
    fresh.tick([trip()], 0);
    const drive = (from: number): void => {
      for (let f = 0; f < 30; f++)
        used.tick([trip({ x: 2 + f * 0.004, stop: f > 15 ? 1 : 0 })], from + f / 60);
    };
    drive(5);
    used.tick([], 6);
    for (const n of NAMES) expect(layerOf(used.root, n).count).toBe(0);
    used.tick([trip()], 6.1);
    for (const n of NAMES) expect(placed(layerOf(used.root, n))).toEqual(placed(layerOf(fresh.root, n)));
    drive(7);
    used.tick([trip()], 1);
    for (const n of NAMES) expect(placed(layerOf(used.root, n))).toEqual(placed(layerOf(fresh.root, n)));
  });
});
