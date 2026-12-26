/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  Box3,
  BufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';
import { createSupplySilo, SUPPLY_LINK, type SupplySilo } from './supplySilo';

type Part = Mesh<BufferGeometry, MeshStandardMaterial>;

const meshes = (silo: SupplySilo): Part[] =>
  silo.group.children.filter((child): child is Part => child instanceof Mesh);
const copies = (mesh: Part): number => (mesh instanceof InstancedMesh ? mesh.count : 1);

function part(silo: SupplySilo, name: string): Part {
  const found = meshes(silo).find((mesh) => mesh.name === `supply-silo:${name}`);
  if (!found) throw new Error(`missing part ${name}`);
  return found;
}

function instance(silo: SupplySilo, name: string, slot: number): Matrix4 {
  const mesh = part(silo, name);
  const matrix = new Matrix4();
  if (mesh instanceof InstancedMesh) mesh.getMatrixAt(slot, matrix);
  return matrix;
}

/** Centre and both ends of a link cylinder, whose local Y axis spans it. */
function link(silo: SupplySilo, slot: number) {
  const matrix = instance(silo, 'links', slot);
  const centre = new Vector3().setFromMatrixPosition(matrix);
  const span = new Vector3().setFromMatrixColumn(matrix, 1);
  return {
    z: centre.z,
    length: span.length(),
    from: centre.clone().addScaledVector(span, -0.5),
    to: centre.clone().addScaledVector(span, 0.5),
  };
}

const beadHeights = (silo: SupplySilo): number[] =>
  Array.from(
    { length: copies(part(silo, 'flow-beads')) },
    (_, i) => new Vector3().setFromMatrixPosition(instance(silo, 'flow-beads', i)).z,
  ).sort((a, b) => a - b);

/** Crank, beam, ladder and links. Angles as sin/cos so whole turns match; `+ 0` folds -0 into 0. */
function pose(silo: SupplySilo): number[] {
  const angles = ['crank', 'beam']
    .map((name) => part(silo, name).rotation.y)
    .concat(part(silo, 'ladder-cage').rotation.x);
  const links = Object.values(SUPPLY_LINK).flatMap((slot) => instance(silo, 'links', slot).toArray());
  return [...angles.flatMap((angle) => [Math.sin(angle), Math.cos(angle)]), ...links].map(
    (value) => value + 0,
  );
}

const gap = (a: number[], b: number[]): number =>
  a.reduce((worst, value, i) => Math.max(worst, Math.abs(value - (b[i] ?? Infinity))), 0);

/** Vertex-exact bounds, including every instance. */
function bounds(silo: SupplySilo): Box3 {
  const box = new Box3();
  const point = new Vector3();
  silo.group.updateMatrixWorld(true);
  for (const mesh of meshes(silo)) {
    const positions = mesh.geometry.getAttribute('position');
    const name = mesh.name.replace('supply-silo:', '');
    for (let copy = 0; copy < copies(mesh); copy += 1) {
      const matrix = instance(silo, name, copy).premultiply(mesh.matrixWorld);
      for (let i = 0; i < positions.count; i += 1)
        box.expandByPoint(point.fromBufferAttribute(positions, i).applyMatrix4(matrix));
    }
  }
  return box;
}

describe('supply silo model', () => {
  it('fills its patch and never leaves it, at rest or in motion', () => {
    const silo = createSupplySilo(7);
    const size = bounds(silo).getSize(new Vector3());
    expect(size.x).toBeGreaterThan(0.85);
    expect(size.y).toBeGreaterThan(0.8);
    expect(size.z).toBeGreaterThan(0.95);
    for (let i = 0; i <= 24; i += 1) {
      silo.tick(i * 0.47, 1, false);
      const { min, max } = bounds(silo);
      expect(Math.min(min.x, min.y)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(max.x, max.y)).toBeLessThanOrEqual(0.5);
      expect(min.z).toBeGreaterThanOrEqual(-1e-6);
      expect(max.z).toBeLessThanOrEqual(1.05);
    }
  });

  it('holds the draw, shadow, triangle and texture budgets', () => {
    const parts = meshes(createSupplySilo(1));
    const triangles = parts.reduce(
      (sum, mesh) => sum + ((mesh.geometry.index?.count ?? 0) / 3) * copies(mesh),
      0,
    );
    expect(parts.length).toBeLessThanOrEqual(10);
    expect(parts.length + parts.filter((mesh) => mesh.castShadow).length).toBeLessThanOrEqual(14);
    expect(triangles).toBeGreaterThan(8000);
    expect(triangles).toBeLessThanOrEqual(20000);
    for (const { material } of parts) {
      expect(material).toBeInstanceOf(MeshStandardMaterial);
      expect([material.map, material.normalMap, material.roughnessMap, material.emissiveMap]).toEqual([
        null,
        null,
        null,
        null,
      ]);
    }
  });

  it('builds finite geometry with unit normals and valid indices', () => {
    for (const { geometry } of meshes(createSupplySilo(3))) {
      const normals = geometry.getAttribute('normal');
      const { array, count } = geometry.getAttribute('position');
      let sound =
        Array.from(array).every(Number.isFinite) &&
        Array.from(geometry.index?.array ?? [-1]).every((i) => i >= 0 && i < count);
      for (let i = 0; i < count; i += 1)
        sound &&= Math.abs(Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i)) - 1) < 1e-3;
      expect(sound).toBe(true);
    }
  });

  it('is deterministic per seed and tolerates unusable seeds', () => {
    const colors = (seed: number) =>
      Array.from(part(createSupplySilo(seed), 'painted').geometry.getAttribute('color').array);
    const reference = colors(42);
    expect(colors(42)).toEqual(reference);
    expect(gap(colors(43), reference)).toBeGreaterThan(0.001);
    for (const seed of [Number.NaN, Infinity, -5, 1.5, 1e300])
      expect(colors(seed).every(Number.isFinite)).toBe(true);
  });
});

describe('supply silo motion', () => {
  it('keeps the pitmans rigid and pinned to crank and beam through whole turns', () => {
    const silo = createSupplySilo(5);
    for (let i = 0; i <= 80; i += 1) {
      silo.tick(i * 0.1, 1, false);
      silo.group.updateMatrixWorld(true);
      for (const [slot, y] of [
        [SUPPLY_LINK.pitmanNear, -0.05],
        [SUPPLY_LINK.pitmanFar, 0.05],
      ] as const) {
        const { from, to, length } = link(silo, slot);
        expect(length).toBeCloseTo(0.25, 5);
        expect(from.distanceTo(part(silo, 'crank').localToWorld(new Vector3(0.045, y, 0)))).toBeLessThan(
          1e-5,
        );
        expect(to.distanceTo(part(silo, 'beam').localToWorld(new Vector3(-0.15, y, 0)))).toBeLessThan(
          1e-5,
        );
      }
    }
  });

  it('draws through the suction check on the upstroke and delivers on the downstroke', () => {
    const silo = createSupplySilo(5);
    silo.tick(0, 0, false);
    const heights = [link(silo, SUPPLY_LINK.carrier).z];
    const seen = { up: 0, down: 0 };
    for (let i = 1; i <= 160; i += 1) {
      silo.tick(i * 0.05, 1, false);
      const height = link(silo, SUPPLY_LINK.carrier).z;
      const rise = height - (heights.at(-1) ?? 0);
      const lead = link(silo, SUPPLY_LINK.suctionWeight).z - link(silo, SUPPLY_LINK.dischargeWeight).z;
      heights.push(height);
      if (Math.abs(rise) < 5e-4) continue; // turning point
      expect(Math.sign(lead)).toBe(Math.sign(rise));
      seen[rise > 0 ? 'up' : 'down'] += 1;
    }
    expect(Math.min(seen.up, seen.down)).toBeGreaterThan(20);
    expect(heights[0]).toBeCloseTo(Math.min(...heights), 4);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.09);
  });

  it('uncovers the sample window once every four strokes', () => {
    const silo = createSupplySilo(9);
    silo.tick(0, 0, false);
    let open = false;
    let samples = 0;
    for (let i = 1; i <= 473; i += 1) {
      // two cycles of four strokes, spool-up included
      silo.tick(i * 0.05, 1, false);
      const now = link(silo, SUPPLY_LINK.shutter).z > 0.2;
      if (now && !open) samples += 1;
      open = now;
    }
    expect(samples).toBe(2);
  });

  it('shows flow but no level: beads stay evenly spread whatever the activity', () => {
    const silo = createSupplySilo(2);
    for (let i = 0; i < 60; i += 1) {
      silo.tick(i * 0.2, (i % 5) / 4, false);
      const heights = beadHeights(silo);
      expect(heights).toHaveLength(5);
      heights.slice(1).forEach((height, k) => expect(height - (heights[k] ?? 0)).toBeCloseTo(0.078, 5));
    }
  });

  it('finishes its turn without reversing, then parks and stays still at activity 0', () => {
    const rest = pose(createSupplySilo(8));
    const silo = createSupplySilo(8);
    silo.tick(0, 0.8, false);
    let angle = part(silo, 'crank').rotation.y;
    for (let i = 1; i <= 1600; i += 1) {
      silo.tick(i * 0.05, i < 230 ? 0.8 : 0, false);
      const next = part(silo, 'crank').rotation.y;
      expect(Math.sin(angle - next)).toBeGreaterThanOrEqual(-1e-6);
      angle = next;
    }
    const parked = pose(silo);
    expect(gap(parked, rest)).toBeLessThan(1e-5);
    silo.tick(500, 0, false);
    expect(pose(silo)).toEqual(parked);
  });

  it('reaches the same state at any frame rate', () => {
    const run = (step: number): number[] => {
      const silo = createSupplySilo(6);
      for (let t = 0; t <= 12; t += step) silo.tick(t, t <= 5 ? 1 : t <= 9 ? 0.3 : 0, false);
      return [...pose(silo), part(silo, 'lane-lamp').material.emissiveIntensity];
    };
    const reference = run(1 / 128);
    for (const step of [1, 1 / 16]) expect(gap(run(step), reference)).toBeLessThan(1e-4);
  });

  it('holds one still pose under reduced motion while the lamp states activity', () => {
    const silo = createSupplySilo(4);
    const state = () => [
      ...pose(silo),
      ...beadHeights(silo),
      part(silo, 'lane-lamp').material.emissiveIntensity,
    ];
    for (let i = 0; i < 50; i += 1) silo.tick(i * 0.1, 1, false);
    silo.tick(5, 1, true);
    const still = state();
    silo.tick(93.7, 1, true);
    expect(state()).toEqual(still);
    expect(pose(silo)).toEqual(pose(createSupplySilo(4)));
    silo.tick(94, 0, true);
    expect(state().at(-1)).toBeLessThan(still.at(-1) ?? 0);
  });

  it('survives invalid, rewound and extreme inputs', () => {
    const silo = createSupplySilo(4);
    for (const [seconds, activity] of [
      [Number.NaN, 1],
      [0, 1],
      [2, 9],
      [Infinity, 1],
      [3, Number.NaN],
      [-1e308, 1],
      [1e308, 1],
      [1, -4],
    ] as const) {
      silo.tick(seconds, activity, false);
      expect([...pose(silo), ...beadHeights(silo)].every(Number.isFinite)).toBe(true);
    }
    const before = part(silo, 'crank').rotation.y;
    silo.tick(-50, 1, false);
    expect(part(silo, 'crank').rotation.y).toBeCloseTo(before, 9);
  });
});

describe('supply silo resources', () => {
  it('reuses every object and buffer across frames', () => {
    const silo = createSupplySilo(1);
    const held = () =>
      meshes(silo).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        mesh instanceof InstancedMesh ? mesh.instanceMatrix.array : null,
      ]);
    const before = held();
    for (let i = 0; i < 300; i += 1) silo.tick(i / 60, 0.7, i % 50 === 0);
    expect(held().every((item, i) => item === before[i])).toBe(true);
  });

  it('disposes what it owns exactly once and leaves the host graph alone', () => {
    const silo = createSupplySilo(1);
    const host = new Object3D().add(silo.group);
    const guest = new Object3D();
    silo.group.add(guest);
    const parts = meshes(silo);
    const crank = part(silo, 'crank');
    const freed = new Map<object, number>();
    const count = (owner: object) => () => {
      freed.set(owner, (freed.get(owner) ?? 0) + 1);
    };
    for (const mesh of parts) {
      mesh.geometry.addEventListener('dispose', count(mesh.geometry));
      if (mesh instanceof InstancedMesh) mesh.addEventListener('dispose', count(mesh));
    }
    for (const material of new Set(parts.map((mesh) => mesh.material)))
      material.addEventListener('dispose', count(material));
    silo.dispose();
    silo.dispose();
    expect(freed.size).toBe(10 + 2 + 5); // geometries, instanced meshes, materials
    expect([...freed.values()].every((times) => times === 1)).toBe(true);
    expect(silo.group.children).toHaveLength(1);
    expect(silo.group.children[0]).toBe(guest);
    expect(silo.group.parent).toBe(host);
    const angle = crank.rotation.y;
    silo.tick(10, 1, false);
    expect(crank.rotation.y).toBe(angle);
  });
});
