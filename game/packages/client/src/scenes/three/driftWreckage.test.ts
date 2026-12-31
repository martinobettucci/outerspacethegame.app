/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/ANIMATION.md §17 */
/** @verifies docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/ANIMATION.md §17 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { debrisFamilies, sameDebrisPicture } from '../debrisField';
import { driftWreckage as field, FIELD_REACH } from './driftWreckage';

const driftWreckage = (seed: number, tonnes: number, family = debrisFamilies[0] as (typeof debrisFamilies)[number]) =>
  field(seed, tonnes, family);

const FRAME = 1 / 60;

function meshesOf(root: T.Object3D): T.InstancedMesh[] {
  const found: T.InstancedMesh[] = [];
  root.traverse((o) => {
    if (o instanceof T.InstancedMesh) found.push(o);
  });
  return found;
}
/** The centrepiece has one mesh per surface and counts once. */
const countOf = (root: T.Object3D): number => {
  const meshes = meshesOf(root),
    centre = meshes.filter((mesh) => mesh.name === 'centre');
  return meshes.reduce((sum, mesh) => sum + (mesh.name === 'centre' ? 0 : mesh.count), centre[0]?.count ?? 0);
};

function snapshot(root: T.Object3D): number[] {
  const out: number[] = [],
    m = new T.Matrix4();
  root.updateMatrixWorld(true);
  for (const mesh of meshesOf(root)) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      out.push(...m.premultiply(mesh.matrixWorld).elements);
    }
  }
  return out;
}
function largestStep(a: readonly number[], b: readonly number[]): number {
  expect(a.length).toBe(b.length);
  return a.reduce((max, value, i) => Math.max(max, Math.abs(value - (b[i] ?? NaN))), 0);
}
function extent(root: T.Object3D): number {
  const m = new T.Matrix4(),
    v = new T.Vector3();
  let max = 0;
  root.updateMatrixWorld(true);
  for (const mesh of meshesOf(root)) {
    const position = mesh.geometry.getAttribute('position');
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      m.premultiply(mesh.matrixWorld);
      for (let j = 0; j < position.count; j++)
        max = Math.max(max, v.fromBufferAttribute(position, j).applyMatrix4(m).length());
    }
  }
  return max;
}

describe('driftWreckage', () => {
  it.each([
    [0, 0],
    [6, 8],
    [200, 42],
    [5000, 60],
  ])('%d tonnes gives %d pieces, one draw for each kind', (tonnes, pieces) => {
    const { root } = driftWreckage(7, tonnes);
    const meshes = meshesOf(root);
    expect(meshes.filter((mesh) => mesh.name.startsWith('piece-'))).toHaveLength(3);
    expect(meshes.length).toBeLessThanOrEqual(7);
    expect(meshes.every((mesh) => !Array.isArray(mesh.material))).toBe(true);
    expect(countOf(root)).toBe(pieces);
  });

  it('adds pieces one at a time as tonnage rises', () => {
    let previous = countOf(driftWreckage(3, 100).root);
    for (let tonnes = 101; tonnes <= 130; tonnes++) {
      const next = countOf(driftWreckage(3, tonnes).root);
      expect(next - previous).toBeGreaterThanOrEqual(0);
      expect(next - previous).toBeLessThanOrEqual(1);
      previous = next;
    }
  });

  it('keeps every existing piece unchanged when tonnage grows', () => {
    const small = meshesOf(driftWreckage(11, 200).root),
      large = meshesOf(driftWreckage(11, 230).root);
    small.forEach((mesh, kind) => {
      if (mesh.name === 'centre') return; // the heavy wreck grows with the field
      const other = large[kind];
      if (!other) throw new Error('missing mesh');
      const matrices = Array.from(mesh.instanceMatrix.array);
      expect(Array.from(other.instanceMatrix.array).slice(0, matrices.length)).toEqual(matrices);
    });
  });

  it.each(debrisFamilies.flatMap((family) => [0, 41.3, 900].map((t) => [family, t] as const)))('%s fills but never leaves the 5.96 unit radius at t=%d', (family, seconds) => {
    const cloud = driftWreckage(5, 5000, family);
    cloud.tick(seconds, false);
    const reach = extent(cloud.root);
    expect(reach).toBeLessThanOrEqual(5.96 + 1e-3);
    expect(reach).toBeGreaterThan(4.8);
  });

  it('reproduces the same pose after a reload and varies by seed', () => {
    const running = driftWreckage(21, 80),
      reloaded = driftWreckage(21, 80),
      other = driftWreckage(22, 80);
    for (const t of [0, 5, 20, 37.25]) running.tick(t, false);
    reloaded.tick(37.25, false);
    other.tick(37.25, false);
    expect(snapshot(running.root)).toEqual(snapshot(reloaded.root));
    expect(largestStep(snapshot(running.root), snapshot(other.root))).toBeGreaterThan(0.1);
  });

  it('moves continuously from frame to frame', () => {
    const cloud = driftWreckage(9, 200);
    cloud.tick(1000, false);
    let previous = snapshot(cloud.root);
    for (let i = 1; i <= 120; i++) {
      cloud.tick(1000 + i * FRAME, false);
      const next = snapshot(cloud.root),
        step = largestStep(previous, next);
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(0.02);
      previous = next;
    }
  });

  it('holds its pose while still and resumes without a jump', () => {
    const paused = driftWreckage(9, 200),
      reference = driftWreckage(9, 200);
    paused.tick(10, false);
    const before = snapshot(paused.root);
    paused.tick(10.5, true);
    paused.tick(90, true);
    expect(snapshot(paused.root)).toEqual(before);
    paused.tick(90 + FRAME, false);
    reference.tick(10 + FRAME, false);
    expect(largestStep(snapshot(paused.root), snapshot(reference.root))).toBeLessThan(1e-5);
  });

  it.each(debrisFamilies)('%s has a dominant centrepiece, shipped surfaces and stays in the triangle budget', (family) => {
    const { root } = driftWreckage(3, 5000, family);
    const meshes = meshesOf(root),
      size = (mesh: T.InstancedMesh) => {
        mesh.geometry.computeBoundingSphere();
        return mesh.geometry.boundingSphere!.radius;
      };
    const faces = (mesh: T.InstancedMesh) =>
      ((mesh.geometry.index ?? mesh.geometry.getAttribute('position')).count / 3) * mesh.count;
    expect(meshes.reduce((sum, mesh) => sum + faces(mesh), 0)).toBeLessThanOrEqual(23_520);
    const centre = meshes.filter((mesh) => mesh.name === 'centre'),
      small = meshes.filter((mesh) => mesh.name !== 'centre');
    expect(Math.max(...centre.map(size))).toBeGreaterThan(1.8 * Math.max(...small.map(size)));
    for (const mesh of meshes) {
      expect(mesh.userData.skin).toBeTruthy();
      for (const name of ['uv', 'normal', 'color']) {
        const data = mesh.geometry.getAttribute(name);
        expect(data, name).toBeTruthy();
        expect(Array.from(data.array).every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('gives each family its own shapes', () => {
    const shapes = debrisFamilies.map((family) =>
      meshesOf(driftWreckage(3, 60, family).root).map((mesh) => mesh.geometry.getAttribute('position').count).join(),
    );
    expect(new Set(shapes).size).toBe(debrisFamilies.length);
  });

  it('spreads along an orbit inside its band and returns to its cloud', () => {
    const cloud = driftWreckage(5, 5000, 'cargo');
    cloud.tick(12, false);
    const drifting = snapshot(cloud.root);
    const reach = 30,
      half = 0.4,
      band = FIELD_REACH / 2;
    cloud.settle({
      half,
      band,
      place: (turn, across, height) =>
        new T.Vector3((reach + across) * Math.sin(turn), height, (reach + across) * Math.cos(turn) - reach),
    });
    const m = new T.Matrix4(),
      at = new T.Vector3();
    let widest = 0;
    for (const mesh of meshesOf(cloud.root))
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        at.setFromMatrixPosition(m).z += reach;
        const turn = Math.atan2(at.x, at.z);
        expect(Math.abs(Math.hypot(at.x, at.z) - reach)).toBeLessThan(band + 0.05);
        expect(Math.abs(turn)).toBeLessThan(half + 0.01);
        widest = Math.max(widest, Math.abs(turn));
      }
    expect(widest).toBeGreaterThan(0.8 * half);
    cloud.settle();
    expect(largestStep(drifting, snapshot(cloud.root))).toBeLessThan(1e-6);
  });
});

describe('intact cargo at the centre of one field', () => {
  it('keeps an anonymous debris mark for a distant field with zero dangerous mass', () => {
    const ordinary = field(7, 8, 'hull');
    const remote = field(7, 0, 'hull', 'debris');
    expect(countOf(remote.root)).toBe(1);
    expect(meshesOf(remote.root)[0]!.geometry === meshesOf(ordinary.root)[0]!.geometry).toBe(true);
  });

  it('keeps the boxes alone after the fragments have gone and uses the same steel in every family', () => {
    const boxes = field(7, 0, 'hull', 'containers');
    expect(countOf(boxes.root)).toBe(1);
    expect(extent(boxes.root)).toBeGreaterThan(2);
    const centre = (root: T.Object3D) => meshesOf(root).filter(m => m.name === 'centre').map(m => m.geometry);
    const shape = centre(boxes.root);
    expect(shape.length).toBeLessThanOrEqual(4);
    for (const family of debrisFamilies) {
      const loaded = field(9, 8, family, 'containers');
      expect(countOf(loaded.root)).toBe(countOf(field(9, 8, family).root));
      expect(centre(loaded.root)[0]).toBe(shape[0]);
      expect(centre(field(9, 8, family).root)[0]).not.toBe(shape[0]);
      expect(extent(loaded.root)).toBeLessThanOrEqual(FIELD_REACH);
    }
  });

  it('keeps closed doors readable at every heading and pauses without a jump', () => {
    const scene = field(31, 0, 'cargo', 'containers');
    const eye = new T.Quaternion().setFromEuler(new T.Euler(1.2, 0.6, -1.7));
    scene.settle(undefined, eye);
    scene.tick(3, false);
    const atRest = snapshot(scene.root);
    scene.tick(600, true);
    expect(snapshot(scene.root)).toEqual(atRest);
    scene.tick(600 + FRAME, false);
    expect(largestStep(atRest, snapshot(scene.root))).toBeLessThan(0.01);
    const m = new T.Matrix4(), normal = new T.Vector3(0, 0, 1);
    const box = meshesOf(scene.root)[0]!;
    for (const t of [621, 2840, 8204]) {
      scene.tick(t, false);
      scene.root.updateMatrixWorld(true);
      box.getMatrixAt(0, m);
      normal.set(0, 0, 1).transformDirection(m.premultiply(box.matrixWorld)).applyQuaternion(eye.clone().invert());
      expect(normal.z).toBeGreaterThan(0.7);
    }
  });
});

it('keeps the chart models while amounts in the crates change and replaces them on a change of shape', () => {
  const ordinary = { id: 'field', amountT: 8, x: -0.25, y: 1.25 };
  const full = { ...ordinary, floating: { ore: 1.5 } };
  expect(sameDebrisPicture([full], [{ ...full, floating: { water: 0.4 } }])).toBe(true);
  for (const other of [ordinary, { ...full, amountT: 0 }, { ...full, x: 1 }, { ...full, id: 'next' }]) {
    expect(sameDebrisPicture([full], [other])).toBe(false);
  }
  expect(sameDebrisPicture([full], [])).toBe(false);
});
