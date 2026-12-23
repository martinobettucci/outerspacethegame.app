/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { driftWreckage } from './driftWreckage';

const FRAME = 1 / 60;

function meshesOf(root: T.Object3D): T.InstancedMesh[] {
  const found: T.InstancedMesh[] = [];
  root.traverse((o) => {
    if (o instanceof T.InstancedMesh) found.push(o);
  });
  return found;
}
const countOf = (root: T.Object3D): number => meshesOf(root).reduce((sum, mesh) => sum + mesh.count, 0);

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
  ])('%d tonnes gives %d pieces in four single-material meshes', (tonnes, pieces) => {
    const { root } = driftWreckage(7, tonnes);
    const meshes = meshesOf(root);
    expect(meshes).toHaveLength(4);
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
      const other = large[kind];
      if (!other) throw new Error('missing mesh');
      const matrices = Array.from(mesh.instanceMatrix.array);
      expect(Array.from(other.instanceMatrix.array).slice(0, matrices.length)).toEqual(matrices);
      for (let i = 0; i < mesh.count; i++) {
        expect(other.geometry.getAttribute('loss').getX(i)).toBe(
          mesh.geometry.getAttribute('loss').getX(i),
        );
      }
    });
  });

  it.each([0, 41.3, 900])('fills but never leaves the 5.96 unit radius at t=%d', (seconds) => {
    const cloud = driftWreckage(5, 5000);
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
});
