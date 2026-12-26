/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import * as racks from './isotopeRack';
import type { IsotopeRack, IsotopeVariant } from './isotopeRack';

const { isotopeRack, ISOTOPE_BLEED_SECONDS: PERIOD, ISOTOPE_SLEEVE_TRAVEL: TRAVEL } = racks;
const VARIANTS: readonly IsotopeVariant[] = ['hydrogen', 'deuterium', 'heavy_water'];
const POOLS = ['flags', 'vanes', 'sleeves', 'wheels', 'rods'] as const;
const DIGITS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];

const meshesOf = (rack: IsotopeRack): THREE.Mesh[] =>
  rack.group.children.filter((child) => child instanceof THREE.Mesh);

function part(rack: IsotopeRack, name: string): THREE.Mesh {
  const found = meshesOf(rack).find((mesh) => mesh.name === `isotope:${name}`);
  if (!found) throw new Error(`missing part ${name}`);
  return found;
}

const pooled = (rack: IsotopeRack, name: string): THREE.InstancedMesh =>
  part(rack, name) as THREE.InstancedMesh;
const materialOf = (mesh: THREE.Mesh): THREE.MeshStandardMaterial =>
  mesh.material as THREE.MeshStandardMaterial;
const attribute = (mesh: THREE.Mesh, name: string): number[] =>
  Array.from(mesh.geometry.getAttribute(name).array);
const instancesOf = (mesh: THREE.Mesh): number =>
  mesh instanceof THREE.InstancedMesh ? mesh.count : 1;

/** One element of one instance matrix, column-major. */
const element = (rack: IsotopeRack, name: string, instance: number, index: number): number =>
  pooled(rack, name).instanceMatrix.array[instance * 16 + index] ?? Number.NaN;
const sleeveY = (rack: IsotopeRack, index: number): number => element(rack, 'sleeves', index, 13);
const rodY = (rack: IsotopeRack, index: number): number => element(rack, 'rods', index, 13);
const needleOf = (rack: IsotopeRack): number => part(rack, 'needle').rotation.z;
const versions = (rack: IsotopeRack): number[] =>
  POOLS.map((name) => pooled(rack, name).instanceMatrix.version);

/** Applies a state, then returns every value which `tick` may change. */
function poseAt(rack: IsotopeRack, ...state: Parameters<IsotopeRack['tick']>): number[] {
  rack.tick(...state);
  const { emissive, emissiveIntensity } = materialOf(part(rack, 'lamp'));
  const matrices = POOLS.flatMap((name) => Array.from(pooled(rack, name).instanceMatrix.array));
  return [...matrices, needleOf(rack), emissiveIntensity, emissive.r, emissive.g, emissive.b];
}

/** Exact bounds over every vertex of every instance. */
function boundsOf(rack: IsotopeRack): THREE.Box3 {
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  rack.group.updateMatrixWorld(true);
  for (const mesh of meshesOf(rack)) {
    const position = mesh.geometry.getAttribute('position');
    for (let instance = 0; instance < instancesOf(mesh); instance += 1) {
      matrix.identity();
      if (mesh instanceof THREE.InstancedMesh) mesh.getMatrixAt(instance, matrix);
      matrix.premultiply(mesh.matrixWorld);
      for (let i = 0; i < position.count; i += 1) {
        point.set(position.getX(i), position.getY(i), position.getZ(i));
        box.expandByPoint(point.applyMatrix4(matrix));
      }
    }
  }
  return box;
}

/** Normalised opening of the first handwheel, read back from its rotation. */
function wheelTurn(rack: IsotopeRack): number {
  const angle = Math.atan2(element(rack, 'wheels', 0, 1), element(rack, 'wheels', 0, 0));
  return (angle < -1e-6 ? angle + Math.PI * 2 : angle) / racks.ISOTOPE_WHEEL_TURN;
}

/** Reads the vane display as a viewer would: face-on vanes are lit. */
function readout(rack: IsotopeRack): string {
  const masks = [0, 0, 0].map((_, digit) =>
    DIGITS.reduce((mask, __, vane) => {
      const lit = vane < 7 && element(rack, 'vanes', digit * 7 + vane, 10) > 0.5;
      return lit ? mask | (1 << vane) : mask;
    }, 0),
  );
  return masks.map((mask) => (mask === 0 ? '' : String(DIGITS.indexOf(mask)))).join('');
}

/** Counts dispose events per geometry and material. */
function watch(meshes: THREE.Mesh[]): Map<string, number> {
  const freed = new Map<string, number>();
  const count = ({ uuid }: { uuid: string }) => {
    freed.set(uuid, 0);
    return () => freed.set(uuid, (freed.get(uuid) ?? 0) + 1);
  };
  for (const item of new Set(meshes.map((mesh) => mesh.geometry))) {
    item.addEventListener('dispose', count(item));
  }
  for (const item of new Set(meshes.map((mesh) => materialOf(mesh)))) {
    item.addEventListener('dispose', count(item));
  }
  return freed;
}

describe.each(VARIANTS)('isotopeRack %s', (variant) => {
  it('stays within its draw call and triangle budgets', () => {
    const meshes = meshesOf(isotopeRack(7, variant));
    expect(meshes).toHaveLength(13);
    expect(13 + meshes.filter((mesh) => mesh.castShadow).length).toBeLessThanOrEqual(18);
    const triangles = meshes.reduce(
      (sum, mesh) => sum + ((mesh.geometry.index?.count ?? Infinity) / 3) * instancesOf(mesh),
      0,
    );
    expect(triangles).toBeGreaterThan(5_000);
    expect(triangles).toBeLessThan(80_000);
  });

  it('uses opaque untextured PBR surfaces with sound attributes', () => {
    for (const mesh of meshesOf(isotopeRack(7, variant))) {
      const { type, transparent, map, roughness, vertexColors } = materialOf(mesh);
      expect({ type, transparent, map }).toEqual({
        type: 'MeshStandardMaterial',
        transparent: false,
        map: null,
      });
      expect(roughness).toBeGreaterThan(0.15);
      expect(attribute(mesh, 'position').every(Number.isFinite)).toBe(true);
      expect(attribute(mesh, 'normal').every(Number.isFinite)).toBe(true);
      // A material reading vertex colours needs them, or it renders black.
      expect(mesh.geometry.hasAttribute('color')).toBe(vertexColors);
      if (!vertexColors) continue;
      expect(attribute(mesh, 'color').every((value) => value >= 0 && value <= 1)).toBe(true);
    }
  });

  it('stands on the ground and keeps every pose inside its envelope', () => {
    const rack = isotopeRack(7, variant);
    for (let second = -1; second < PERIOD; second += 1) {
      rack.tick(second, second / 7, second < 0 ? 0 : 1, false);
      const { min, max } = boundsOf(rack);
      expect(Math.abs(min.y)).toBeLessThan(1e-3);
      expect(max.y).toBeLessThanOrEqual(1.29);
      expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(0.58);
      expect(Math.max(-min.z, max.z)).toBeLessThanOrEqual(0.47);
      const sphere = pooled(rack, 'rods').boundingSphere;
      expect(sphere?.containsPoint(min) && sphere.containsPoint(max)).toBe(true);
    }
  });

  it('is deterministic per seed, varies between seeds, and accepts any number', () => {
    const colours = (seed: number) => attribute(part(isotopeRack(seed, variant), 'steel'), 'color');
    const reference = colours(11);
    expect(colours(11)).toEqual(reference);
    expect(colours(12)).not.toEqual(reference);
    expect(colours(0.25)).not.toEqual(colours(0.75));
    for (const seed of [Number.NaN, Infinity, -5, 1e300]) {
      expect(colours(seed).every(Number.isFinite)).toBe(true);
    }
  });

  it('turns the level flags over one at a time from the bottom up', () => {
    const rack = isotopeRack(5, variant);
    const facing = (fill: number): number[] => {
      rack.tick(0, fill, 0, false);
      return Array.from({ length: 12 }, (_, i) => element(rack, 'flags', i, 10));
    };
    expect(facing(0)).toEqual(Array(12).fill(1));
    expect(facing(0.5).map(Math.sign)).toEqual([-1, -1, -1, -1, -1, -1, 1, 1, 1, 1, 1, 1]);
    expect(facing(1)).toEqual(Array(12).fill(-1));
    let previous = Infinity;
    for (let step = 0; step <= 240; step += 1) {
      const values = facing(step / 240);
      const total = values.reduce((sum, value) => sum + value, 0);
      expect(total).toBeLessThanOrEqual(previous + 1e-6);
      expect(values.filter((value) => Math.abs(value) < 0.999).length).toBeLessThanOrEqual(1);
      previous = total;
    }
  });

  it('shows power in percent and swings the needle clockwise with stock', () => {
    const rack = isotopeRack(5, variant);
    for (const reduced of [false, true]) {
      for (const percent of [0, 7, 42, 60, 98, 100]) {
        rack.tick(3, 0.5, percent / 100, reduced);
        expect(readout(rack)).toBe(String(percent));
      }
    }
    for (const fill of [0, 0.5, 1]) {
      rack.tick(0, fill, 0, false);
      expect(needleOf(rack)).toBeCloseTo(((1 - 2 * fill) * Math.PI * 2) / 3);
    }
  });

  it('bleeds in order: unlock, lift, hold, seat, lock', () => {
    const rack = isotopeRack(21, variant);
    const rest = sleeveY(rack, 0);
    const step = PERIOD / 400;
    const turnAt = (index: number): number => {
      rack.tick(index * step, 1, 1, false);
      return wheelTurn(rack);
    };
    let first = 0;
    while (first < 400 && !(turnAt(first) < 1e-6 && turnAt(first + 1) > 1e-6)) first += 1;
    expect(first).toBeLessThan(400);

    const turned: number[] = [];
    const lifted: number[] = [];
    for (let i = 0; i < 400; i += 1) {
      const turn = turnAt(first + i);
      const lift = (sleeveY(rack, 0) - rest) / TRAVEL;
      expect(turn).toBeGreaterThanOrEqual(lift - 1e-4);
      if (turn > 1e-3) turned.push(i);
      if (lift > 1e-3) lifted.push(i);
    }
    expect(turned[0]).toBeGreaterThan(0);
    expect(lifted[0]).toBeGreaterThan(turned[0] ?? Infinity);
    expect(turned.at(-1)).toBeGreaterThan(lifted.at(-1) ?? Infinity);

    // Both couplings are seated 4.4 s after the wheel starts to turn.
    const lamp = materialOf(part(rack, 'lamp'));
    rack.tick(first * step + 4.4, 0.8, 1, false);
    expect(sleeveY(rack, 0)).toBeCloseTo(rest, 6);
    expect(wheelTurn(rack)).toBeCloseTo(0, 5);
    const seated = { needle: needleOf(rack), glow: lamp.emissiveIntensity, red: lamp.emissive.r };

    // The first is held open at 1.9 s: pressure sags and the lamp warms.
    rack.tick(first * step + 1.9, 0.8, 1, false);
    expect(sleeveY(rack, 0) - rest).toBeCloseTo(TRAVEL, 5);
    expect(wheelTurn(rack)).toBeCloseTo(1, 5);
    expect(needleOf(rack)).toBeGreaterThan(seated.needle + 0.1);
    expect(lamp.emissiveIntensity).toBeGreaterThan(seated.glow);
    expect(lamp.emissive.r).toBeGreaterThan(seated.red);

    // Travel is proportional to activity.
    rack.tick(first * step + 1.9, 0.8, 0.5, false);
    expect(sleeveY(rack, 0) - rest).toBeCloseTo(TRAVEL / 2, 5);
  });

  it('alternates the couplings, smoothly at 240 Hz, with the lamp below bloom', () => {
    const rack = isotopeRack(21, variant);
    const rest = sleeveY(rack, 0);
    const lamp = materialOf(part(rack, 'lamp'));
    const peaks = [0, 0];
    let last: number[] | undefined;
    for (let frame = 0; frame <= PERIOD * 240; frame += 1) {
      rack.tick(frame / 240, 1, 1, false);
      const lifts = [sleeveY(rack, 0) - rest, sleeveY(rack, 1) - rest];
      const now = [...lifts, lamp.emissiveIntensity * 0.05];
      expect(Math.min(...lifts)).toBeLessThan(1e-6);
      expect(lamp.emissiveIntensity).toBeLessThan(1);
      const steps = now.map((value, i) => Math.abs(value - (last?.[i] ?? value)));
      expect(Math.max(...steps)).toBeLessThan(0.0005);
      lifts.forEach((lift, i) => (peaks[i] = Math.max(peaks[i] ?? 0, lift)));
      last = now;
    }
    for (const peak of peaks) expect(peak).toBeCloseTo(TRAVEL, 5);
  });

  it('is a pure function of its arguments under repeated seeks', () => {
    const rack = isotopeRack(33, variant);
    const times = [0, 1.3, 3.7, -2.5, 90_000.25];
    const expected = times.map((seconds) => poseAt(rack, seconds, 0.63, 0.8, false));
    for (let i = 0; i < 500; i += 1) rack.tick(i * 0.37, (i % 11) / 10, (i % 7) / 6, i % 5 === 0);
    const fresh = isotopeRack(33, variant);
    for (const seconds of [...times].reverse()) {
      const reference = expected[times.indexOf(seconds)];
      expect(poseAt(rack, seconds, 0.63, 0.8, false)).toEqual(reference);
      expect(poseAt(fresh, seconds, 0.63, 0.8, false)).toEqual(reference);
    }
  });

  it('keeps its resources while running and uploads only real changes', () => {
    const rack = isotopeRack(33, variant);
    const resources = (): unknown[] => [
      ...meshesOf(rack).flatMap((mesh) => [mesh, mesh.geometry, mesh.material]),
      ...meshesOf(rack).map((mesh) => {
        const position = mesh.geometry.getAttribute('position');
        return 'version' in position ? position.version : position.data.version;
      }),
      ...POOLS.map((name) => pooled(rack, name).instanceMatrix.array),
    ];
    const before = resources();
    for (let i = 0; i < 1000; i += 1) rack.tick(i / 144, (i % 100) / 99, (i % 37) / 36, false);
    const after = resources();
    expect(after).toHaveLength(before.length);
    expect(after.every((item, index) => item === before[index])).toBe(true);

    // With no activity nothing moves, whatever the time.
    rack.tick(0, 0.4, 0, false);
    const idle = versions(rack);
    for (let i = 0; i < 100; i += 1) rack.tick(i * 0.21, 0.4, 0, false);
    expect(versions(rack)).toEqual(idle);
  });

  it('holds one steady pose in reduced motion, and still reports status', () => {
    const rack = isotopeRack(33, variant);
    const steady = poseAt(rack, 0, 0.4, 0.8, true);
    const uploads = versions(rack);
    for (const seconds of [0.1, 1.7, 4, 7.9, 1e6, -3]) {
      expect(poseAt(rack, seconds, 0.4, 0.8, true)).toEqual(steady);
    }
    expect(versions(rack)).toEqual(uploads);
    expect(poseAt(rack, 0, 0.9, 0.8, true)).not.toEqual(steady);
    expect(poseAt(rack, 0, 0.4, 0.3, true)).not.toEqual(steady);
  });

  it('clamps out-of-range inputs and reads non-finite ones as zero', () => {
    const rack = isotopeRack(33, variant);
    const at = (...state: [number, number, number]) => poseAt(rack, ...state, false);
    expect(at(2, 9, 40)).toEqual(at(2, 1, 1));
    expect(at(2, -3, -0.1)).toEqual(at(2, 0, 0));
    for (const bad of [Number.NaN, Infinity, -Infinity]) {
      expect(at(bad, 0.5, 0.5)).toEqual(at(0, 0.5, 0.5));
      expect(at(2, bad, bad)).toEqual(at(2, 0, 0));
    }
    expect(at(Number.MAX_VALUE, 0.5, 0.5).every(Number.isFinite)).toBe(true);
  });

  it('frees each owned resource once and leaves everything else alone', () => {
    const parent = new THREE.Group();
    const rack = isotopeRack(2, variant);
    const sibling = isotopeRack(2, variant);
    const foreign = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    const freed = watch(meshesOf(rack));
    const untouched = watch([foreign, ...meshesOf(sibling)]);
    parent.add(rack.group, sibling.group);
    rack.group.add(foreign);

    rack.dispose();
    rack.dispose();
    rack.tick(1, 0.5, 0.5, false);
    // Thirteen geometries; six shared finishes plus the lamp.
    expect([...freed.values()]).toEqual(Array(20).fill(1));
    expect([...untouched.values()].every((times) => times === 0)).toBe(true);
    expect(rack.group.parent).toBe(parent);
    expect(rack.group.children).toEqual([foreign]);
    expect(sibling.group.children).toHaveLength(13);
  });
});

describe('isotopeRack: differences between stocks', () => {
  it('gives each its own proportions, moving rods and paint', () => {
    const all = VARIANTS.map((variant) => isotopeRack(3, variant));
    const sizes = all.map((rack) =>
      part(rack, 'paint').geometry.boundingBox?.getSize(new THREE.Vector3()),
    );
    const [, tank = new THREE.Vector3(), sphere = new THREE.Vector3()] = sizes;
    expect(tank.x).toBeGreaterThan(tank.y * 1.3);
    expect(sphere.x).toBeGreaterThan(0.6);
    expect(sphere.x).toBeCloseTo(sphere.z, 1);
    expect(all.map((rack) => pooled(rack, 'rods').count)).toEqual([4, 1, 1]);
    const paints = all.map((rack) => materialOf(part(rack, 'paint')).color.getHex());
    expect(new Set(paints).size).toBe(3);
  });

  it('raises the hydrogen pins one bottle at a time', () => {
    const rack = isotopeRack(9, 'hydrogen');
    const rest = rodY(rack, 0);
    for (const full of [0, 1, 2, 3, 4]) {
      rack.tick(0, full / 4, 0, false);
      const raised = [0, 1, 2, 3].map((index) => rodY(rack, index) - rest > 0.049);
      expect(raised).toEqual([0, 1, 2, 3].map((index) => index < full));
    }
  });

  it('floats the heavy water rod in proportion to stock, at any time', () => {
    const rack = isotopeRack(9, 'heavy_water');
    const rest = rodY(rack, 0);
    const height = (seconds: number, fill: number): number => {
      rack.tick(seconds, fill, 1, false);
      return rodY(rack, 0) - rest;
    };
    const full = height(0, 1);
    expect(full).toBeGreaterThan(0.08);
    expect(height(5, 0.5)).toBeCloseTo(full / 2, 5);
    expect(height(123.4, 1)).toBeCloseTo(full, 6);
  });

  it('strokes the deuterium cryocooler with activity, not with stock', () => {
    const rack = isotopeRack(9, 'deuterium');
    const stroke = (fill: number, activity: number): number => {
      const heights = Array.from({ length: 240 }, (_, i) => {
        rack.tick(i / 100, fill, activity, false);
        return rodY(rack, 0);
      });
      return Math.max(...heights) - Math.min(...heights);
    };
    const full = stroke(0.2, 1);
    expect(full).toBeGreaterThan(0.06);
    expect(stroke(0.9, 1)).toBeCloseTo(full, 6);
    expect(stroke(0.2, 0.5)).toBeCloseTo(full / 2, 5);
    expect(stroke(0.2, 0)).toBe(0);
  });

  it('rejects an unknown variant', () => {
    expect(() => isotopeRack(1, 'tritium' as IsotopeVariant)).toThrow(RangeError);
    expect(() => isotopeRack(1, 'toString' as IsotopeVariant)).toThrow(RangeError);
  });
});
