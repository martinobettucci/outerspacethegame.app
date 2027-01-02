/** @verifies docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_SEGMENTS, createChapterPointer, type ChapterPointer } from './chapterPointer';

const TAU = Math.PI * 2;
const live: ChapterPointer[] = [];

function create(): ChapterPointer {
  const pointer = createChapterPointer();
  live.push(pointer);
  return pointer;
}

afterEach(() => {
  for (const pointer of live.splice(0)) pointer.dispose();
});

function meshes(pointer: ChapterPointer): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  pointer.group.traverse((object) => {
    if (object instanceof THREE.Mesh) found.push(object);
  });
  return found;
}

function instanced(pointer: ChapterPointer, name: string): THREE.InstancedMesh {
  const mesh = pointer.group.getObjectByName(name);
  if (!(mesh instanceof THREE.InstancedMesh)) throw new Error(`no instanced mesh "${name}"`);
  return mesh;
}

function needleAngle(pointer: ChapterPointer): number {
  const pivot = pointer.group.getObjectByName('needle-pivot');
  if (!pivot) throw new Error('no needle pivot');
  return pivot.rotation.z;
}

/** Compares directions, so that angles one full turn apart are equal. */
function expectSameDirection(actual: number, expected: number): void {
  expect(Math.cos(actual)).toBeCloseTo(Math.cos(expected), 6);
  expect(Math.sin(actual)).toBeCloseTo(Math.sin(expected), 6);
}

/** World matrices under which a mesh is drawn: one, or one per instance. */
function drawMatrices(mesh: THREE.Mesh): THREE.Matrix4[] {
  if (!(mesh instanceof THREE.InstancedMesh)) return [mesh.matrixWorld.clone()];
  return Array.from({ length: mesh.count }, (_, i) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i, matrix);
    return matrix.premultiply(mesh.matrixWorld);
  });
}

function extent(pointer: ChapterPointer): { radius: number; minZ: number; maxZ: number } {
  pointer.group.updateMatrixWorld(true);
  const vertex = new THREE.Vector3();
  let radius = 0;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const mesh of meshes(pointer)) {
    const position = mesh.geometry.getAttribute('position');
    for (const matrix of drawMatrices(mesh)) {
      for (let i = 0; i < position.count; i += 1) {
        vertex.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(matrix);
        radius = Math.max(radius, Math.hypot(vertex.x, vertex.y));
        minZ = Math.min(minZ, vertex.z);
        maxZ = Math.max(maxZ, vertex.z);
      }
    }
  }
  return { radius, minZ, maxZ };
}

function snapshot(pointer: ChapterPointer): unknown {
  return {
    angle: needleAngle(pointer),
    instances: ['screws', 'phosphor', 'glass', 'ticks'].map((name) => {
      const mesh = instanced(pointer, name);
      return {
        count: mesh.count,
        matrices: Array.from(mesh.instanceMatrix.array),
        colors: Array.from(mesh.instanceColor?.array ?? []),
      };
    }),
  };
}

/** Indices of the amber cells: the only ones with more red than blue. */
function amberSegments(pointer: ChapterPointer): number[] {
  const phosphor = instanced(pointer, 'phosphor');
  const color = new THREE.Color();
  return Array.from({ length: phosphor.count }, (_, i) => i).filter((i) => {
    phosphor.getColorAt(i, color);
    return color.r > color.b;
  });
}

/** Places the needle at rest on a chapter, with the clock at `seconds`. */
function rest(pointer: ChapterPointer, index: number, count: number, seconds = 0): void {
  pointer.setPage(index, count);
  pointer.update(seconds, true);
}

/** Runs the animation and returns every angle displayed before settling. */
function sweep(pointer: ChapterPointer, from: number, duration: number, step = 1 / 120): number[] {
  const angles: number[] = [];
  const frames = Math.round(duration / step);
  for (let i = 0; i <= frames; i += 1) {
    if (!pointer.update(from + i * step, false)) break;
    angles.push(needleAngle(pointer));
  }
  // The settling frame is expressed as the canonical angle, possibly a turn away.
  return angles.slice(0, -1);
}

describe('chapter pointer geometry', () => {
  it.each([1, 2, 3, 12, 13, 24, 500])('stays inside the unit disc with %i chapters', (count) => {
    const pointer = create();
    rest(pointer, count - 1, count);
    const { radius, minZ, maxZ } = extent(pointer);
    expect(radius).toBeLessThanOrEqual(1 + 1e-6);
    expect(radius).toBeGreaterThan(0.999);
    expect(minZ).toBeGreaterThanOrEqual(-0.16 - 1e-6);
    expect(maxZ).toBeLessThanOrEqual(0.14 + 1e-6);
  });

  it.each([1, 5, 24])('has finite vertices and outward winding with %i chapters', (count) => {
    const pointer = create();
    rest(pointer, 0, count);
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const normal = new THREE.Vector3();

    for (const mesh of meshes(pointer)) {
      const { geometry } = mesh;
      const position = geometry.getAttribute('position');
      const normals = geometry.getAttribute('normal');
      const total = geometry.index?.count ?? position.count;
      const vertexAt = (corner: number): number => geometry.index?.getX(corner) ?? corner;
      let inverted = 0;
      let invalid = 0;
      let visible = 0;

      for (let corner = 0; corner < total; corner += 3) {
        const [i, j, k] = [vertexAt(corner), vertexAt(corner + 1), vertexAt(corner + 2)];
        a.set(position.getX(i), position.getY(i), position.getZ(i));
        b.set(position.getX(j), position.getY(j), position.getZ(j)).sub(a);
        c.set(position.getX(k), position.getY(k), position.getZ(k)).sub(a);
        const face = b.cross(c);
        if (![a.x, a.y, a.z, face.x, face.y, face.z].every(Number.isFinite)) invalid += 1;
        if (face.length() < 1e-10) continue;
        visible += 1;
        normal.set(normals.getX(i), normals.getY(i), normals.getZ(i));
        if (face.dot(normal) <= 0) inverted += 1;
      }

      expect({ name: mesh.name, invalid, inverted }).toEqual({ name: mesh.name, invalid: 0, inverted: 0 });
      expect(visible).toBeGreaterThan(0);
    }
  });

  it('keeps a constant number of draw calls and brings no light or camera', () => {
    const pointer = create();
    for (const count of [1, 12, 24, 10_000]) {
      rest(pointer, 0, count);
      expect(meshes(pointer)).toHaveLength(10);
      expect(instanced(pointer, 'glass').count).toBe(Math.min(count, MAX_SEGMENTS));
      expect(instanced(pointer, 'ticks').count).toBeLessThanOrEqual(MAX_SEGMENTS);
    }
    pointer.group.traverse((object) => {
      expect(object instanceof THREE.Light || object instanceof THREE.Camera).toBe(false);
    });
  });
});

describe('chapter pointer selection', () => {
  it('lights only the cell under the needle', () => {
    const pointer = create();
    const matrix = new THREE.Matrix4();
    for (let index = 0; index < 7; index += 1) {
      rest(pointer, index, 7);
      expect(amberSegments(pointer)).toEqual([index]);
      instanced(pointer, 'phosphor').getMatrixAt(index, matrix);
      const direction = new THREE.Vector3(0, 1, 0).applyMatrix4(matrix);
      expect(direction.x).toBeCloseTo(-Math.sin(needleAngle(pointer)), 5);
      expect(direction.y).toBeCloseTo(Math.cos(needleAngle(pointer)), 5);
    }
  });

  it('turns clockwise from twelve o’clock', () => {
    const pointer = create();
    rest(pointer, 1, 4);
    expect(needleAngle(pointer)).toBeCloseTo(-Math.PI / 2, 10);
  });

  it('groups chapters beyond the cell capacity but keeps the exact needle angle', () => {
    const pointer = create();
    rest(pointer, 251, 500);
    expect(amberSegments(pointer)).toEqual([12]);
    expect(needleAngle(pointer)).toBeCloseTo((-251 / 500) * TAU, 10);
    rest(pointer, 499, 500);
    expect(amberSegments(pointer)).toEqual([0]);
  });

  it('shows no selection before the first one, then places it without a sweep', () => {
    const pointer = create();
    expect(amberSegments(pointer)).toEqual([]);
    pointer.setPage(3, 8);
    expect(pointer.update(50, false)).toBe(true);
    expect(needleAngle(pointer)).toBeCloseTo((-3 / 8) * TAU, 10);
    expect(pointer.update(50.1, false)).toBe(false);
  });
});

describe('chapter pointer motion', () => {
  it.each([
    { name: 'forwards', from: 0, to: 3, arc: -TAU / 4 },
    { name: 'backwards', from: 3, to: 1, arc: TAU / 6 },
    { name: 'backwards across the origin', from: 0, to: 11, arc: TAU / 12 },
    { name: 'forwards across the origin', from: 11, to: 1, arc: -TAU / 6 },
    { name: 'clockwise on an exact half turn', from: 0, to: 6, arc: -Math.PI },
    { name: 'clockwise on a half turn across the origin', from: 9, to: 3, arc: -Math.PI },
  ])('takes the shortest arc $name', ({ from, to, arc }) => {
    const pointer = create();
    rest(pointer, from, 12);
    const origin = needleAngle(pointer);
    pointer.setPage(to, 12);
    const progress = sweep(pointer, 10, 3).map((angle) => (angle - origin) / arc);

    expect(progress.length).toBeGreaterThan(10);
    expect(progress[0]).toBeCloseTo(0, 10);
    expect(Math.min(...progress)).toBeGreaterThanOrEqual(-1e-9);
    expect(Math.max(...progress)).toBeGreaterThan(1);
    expect(Math.max(...progress)).toBeLessThan(1.06);
    expectSameDirection(needleAngle(pointer), origin + arc);
  });

  it('is deterministic and independent of the frame rate', () => {
    const smooth = create();
    const coarse = create();
    for (const pointer of [smooth, coarse]) {
      rest(pointer, 0, 8, 10);
      pointer.setPage(3, 8);
      pointer.update(10, false);
    }
    for (let frame = 1; frame < 30; frame += 1) smooth.update(10 + frame / 100, false);
    smooth.update(10.3, false);
    coarse.update(10.3, false);
    expect(needleAngle(smooth)).toBeCloseTo(needleAngle(coarse), 10);
    expect(needleAngle(smooth)).not.toBeCloseTo((-3 / 8) * TAU, 4);
  });

  it('starts from rest even when the previous frame is long gone', () => {
    const pointer = create();
    rest(pointer, 0, 8, 0);
    pointer.setPage(2, 8);
    expect(pointer.update(500, false)).toBe(true);
    expect(needleAngle(pointer)).toBe(0);
  });

  it('keeps position and momentum when the selection changes in flight', () => {
    const pointer = create();
    rest(pointer, 0, 12);
    pointer.setPage(4, 12);
    pointer.update(1, false);
    pointer.update(1.08, false);
    const before = needleAngle(pointer);
    pointer.update(1.0801, false);
    const speed = (needleAngle(pointer) - before) / 0.0001;
    const interrupted = needleAngle(pointer);
    pointer.setPage(1, 12);
    pointer.update(1.0802, false);
    const nextSpeed = (needleAngle(pointer) - interrupted) / 0.0001;
    expect(speed).toBeLessThan(-1);
    expect(Math.abs(nextSpeed - speed)).toBeLessThan(0.1);
    sweep(pointer, 1.0802, 3);
    expectSameDirection(needleAngle(pointer), -TAU / 12);
  });

  it('keeps moving while the selection changes on every frame', () => {
    const pointer = create();
    rest(pointer, 0, 100);
    for (let frame = 1; frame <= 30; frame += 1) {
      pointer.setPage(frame, 100);
      pointer.update(frame / 60, false);
    }
    expect(needleAngle(pointer)).toBeLessThan((-10 / 100) * TAU);
  });

  it('continues without a jump when the host clock restarts', () => {
    const pointer = create();
    rest(pointer, 0, 12, 100);
    pointer.setPage(4, 12);
    pointer.update(100, false);
    pointer.update(100.1, false);
    const before = needleAngle(pointer);
    pointer.update(0, false);
    expect(needleAngle(pointer)).toBeCloseTo(before, 10);
    pointer.update(5, false);
    expectSameDirection(needleAngle(pointer), (-4 / 12) * TAU);
  });
});

describe('chapter pointer stasis', () => {
  it('reports no further change once settled', () => {
    const pointer = create();
    rest(pointer, 0, 9);
    pointer.setPage(4, 9);
    sweep(pointer, 0, 3);
    const settled = snapshot(pointer);
    for (let frame = 0; frame < 120; frame += 1) {
      expect(pointer.update(3 + frame / 60, false)).toBe(false);
    }
    expect(snapshot(pointer)).toEqual(settled);
  });

  it('settles in under a second and a half on the longest arc', () => {
    const pointer = create();
    rest(pointer, 0, 2);
    pointer.setPage(1, 2);
    sweep(pointer, 0, 1.5);
    expect(pointer.update(1.6, false)).toBe(false);
  });

  it('snaps under reduced motion, then stays fully static', () => {
    const pointer = create();
    rest(pointer, 0, 12);
    pointer.setPage(5, 12);
    expect(pointer.update(1, true)).toBe(true);
    expect(needleAngle(pointer)).toBeCloseTo((-5 / 12) * TAU, 10);
    const settled = snapshot(pointer);
    for (let frame = 1; frame < 60; frame += 1) expect(pointer.update(1 + frame, true)).toBe(false);
    expect(pointer.update(90, false)).toBe(false);
    expect(snapshot(pointer)).toEqual(settled);
  });

  it('interrupts a running motion when reduced motion is turned on', () => {
    const pointer = create();
    rest(pointer, 0, 12);
    pointer.setPage(5, 12);
    pointer.update(1, false);
    pointer.update(1.05, false);
    expect(pointer.update(1.1, true)).toBe(true);
    expect(needleAngle(pointer)).toBeCloseTo((-5 / 12) * TAU, 10);
    expect(pointer.update(1.2, false)).toBe(false);
  });

  it('ignores a repeated selection', () => {
    const pointer = create();
    rest(pointer, 2, 6);
    pointer.setPage(2, 6);
    expect(pointer.update(1, false)).toBe(false);
  });
});

describe('chapter pointer invalid input', () => {
  it.each([
    [Number.NaN, 5],
    [1, Number.NaN],
    [Number.POSITIVE_INFINITY, 5],
    [1, Number.POSITIVE_INFINITY],
    [1, 0],
    [1, 0.5],
    [1, -3],
  ])('ignores setPage(%d, %d)', (index, count) => {
    const pointer = create();
    rest(pointer, 2, 6);
    const before = snapshot(pointer);
    pointer.setPage(index, count);
    expect(pointer.update(1, false)).toBe(false);
    expect(snapshot(pointer)).toEqual(before);
  });

  it.each([
    [99, 7],
    [-4, 0],
    [2.9, 2],
  ])('brings index %d back to chapter %d of eight', (index, expected) => {
    const pointer = create();
    rest(pointer, index, 8);
    expect(amberSegments(pointer)).toEqual([expected]);
  });

  it('holds its pose on a non-finite time and recovers afterwards', () => {
    const pointer = create();
    rest(pointer, 0, 8);
    pointer.setPage(2, 8);
    pointer.update(1, false);
    pointer.update(1.05, false);
    const before = needleAngle(pointer);
    expect(pointer.update(Number.NaN, false)).toBe(false);
    expect(needleAngle(pointer)).toBe(before);
    expect(pointer.update(1.1, false)).toBe(true);
    expect(needleAngle(pointer)).toBeLessThan(before);
  });
});

describe('chapter pointer disposal', () => {
  it('releases each resource exactly once and detaches the group', () => {
    const pointer = create();
    new THREE.Scene().add(pointer.group);
    rest(pointer, 1, 5);

    const released = vi.fn();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    for (const mesh of meshes(pointer)) {
      geometries.add(mesh.geometry);
      for (const material of [mesh.material].flat()) materials.add(material);
    }
    for (const geometry of geometries) geometry.addEventListener('dispose', () => released());
    for (const material of materials) material.addEventListener('dispose', () => released());
    const instanceDisposals = ['screws', 'phosphor', 'glass', 'ticks'].map((name) =>
      vi.spyOn(instanced(pointer, name), 'dispose'),
    );

    pointer.dispose();
    pointer.dispose();

    expect(released).toHaveBeenCalledTimes(geometries.size + materials.size);
    for (const spy of instanceDisposals) expect(spy).toHaveBeenCalledTimes(1);
    expect(pointer.group.parent).toBeNull();
  });

  it('releases the cell geometry replaced by a new chapter count only', () => {
    const pointer = create();
    rest(pointer, 0, 6);
    const released = vi.fn();
    instanced(pointer, 'glass').geometry.addEventListener('dispose', () => released());
    rest(pointer, 1, 6);
    expect(released).not.toHaveBeenCalled();
    rest(pointer, 1, 7);
    expect(released).toHaveBeenCalledTimes(1);

    rest(pointer, 0, 30);
    const shared = instanced(pointer, 'glass').geometry;
    rest(pointer, 0, 40);
    expect(instanced(pointer, 'glass').geometry).toBe(shared);
  });

  it('is inert afterwards', () => {
    const pointer = create();
    rest(pointer, 1, 5);
    pointer.dispose();
    const before = snapshot(pointer);
    pointer.setPage(3, 9);
    expect(pointer.update(1, false)).toBe(false);
    expect(pointer.update(2, true)).toBe(false);
    expect(snapshot(pointer)).toEqual(before);
  });
});
