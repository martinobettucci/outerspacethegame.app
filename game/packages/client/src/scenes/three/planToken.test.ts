/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { type BufferGeometry, Group, type Material, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MAX_TIER, PLAN_COUNT, PUNCH_SITES, RELIEF_FIELD, decodePlan, makePlanToken } from './planToken';

import { GENERATOR_KEYS, PLAN_DESIGNS } from '@atg/shared';
import { buildGear } from './props';

const PLANS = Array.from({ length: PLAN_COUNT }, (_, index) => index);

interface Part {
  readonly name: string;
  readonly mesh: Mesh;
  readonly geometry: BufferGeometry;
  readonly material: Material;
}

function partsOf(root: Group): Part[] {
  const parts: Part[] = [];
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const material: Material | Material[] = object.material;
    if (Array.isArray(material)) throw new Error(`${object.name} uses several materials`);
    parts.push({ name: object.name, mesh: object, geometry: object.geometry, material });
  });
  return parts;
}

function partNamed(root: Group, name: string): Part {
  const part = partsOf(root).find((candidate) => candidate.name === name);
  if (!part) throw new Error(`Missing part: ${name}`);
  return part;
}

type Triangle = readonly [number, number, number, number, number, number];

/** Front elevation, in card coordinates, of every triangle of a geometry. */
function elevation(geometry: BufferGeometry): Triangle[] {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  if (!index) throw new Error('Expected indexed geometry');
  const triangles: Triangle[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);
    triangles.push([
      position.getX(a),
      position.getY(a),
      position.getX(b),
      position.getY(b),
      position.getX(c),
      position.getY(c),
    ]);
  }
  return triangles;
}

function covers([ax, ay, bx, by, cx, cy]: Triangle, x: number, y: number): boolean {
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  // Side walls project to segments and cover nothing.
  if (Math.abs(area) < 1e-10) return false;
  const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area;
  const v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area;
  return u >= 0 && v >= 0 && u + v <= 1;
}

interface Field {
  readonly left: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}

/** Rasterised silhouette: one byte per cell, cells about 7 mm of a 1 m unit. */
function silhouette(geometry: BufferGeometry, field: Field): Uint8Array {
  const columns = Math.round(field.width / 0.00725);
  const rows = Math.round(field.height / 0.00725);
  const stepX = field.width / columns;
  const stepY = field.height / rows;
  const mask = new Uint8Array(columns * rows);
  for (const triangle of elevation(geometry)) {
    const [ax, ay, bx, by, cx, cy] = triangle;
    const firstColumn = Math.max(0, Math.floor((Math.min(ax, bx, cx) - field.left) / stepX));
    const lastColumn = Math.min(columns - 1, Math.floor((Math.max(ax, bx, cx) - field.left) / stepX));
    const firstRow = Math.max(0, Math.floor((Math.min(ay, by, cy) - field.bottom) / stepY));
    const lastRow = Math.min(rows - 1, Math.floor((Math.max(ay, by, cy) - field.bottom) / stepY));
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        const x = field.left + (column + 0.5) * stepX;
        const y = field.bottom + (row + 0.5) * stepY;
        if (covers(triangle, x, y)) mask[row * columns + column] = 1;
      }
    }
  }
  return mask;
}

function difference(a: Uint8Array, b: Uint8Array): number {
  let cells = 0;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) cells += 1;
  return cells;
}

/** Pairs of plans whose masks differ by fewer cells than the threshold. */
function lookalikes(masks: readonly Uint8Array[], threshold: number): string[] {
  const pairs: string[] = [];
  masks.forEach((mask, a) => {
    masks.slice(a + 1).forEach((other, offset) => {
      const cells = difference(mask, other);
      if (cells < threshold) pairs.push(`${a}/${a + 1 + offset}: ${cells} cells`);
    });
  });
  return pairs;
}

const positionsOf = (root: Group, name: string): number[] =>
  Array.from(partNamed(root, name).geometry.getAttribute('position').array);

describe('decodePlan', () => {
  it('gives each plan its own punch word with even parity', () => {
    const words = PLANS.map((index) => decodePlan(index, 1).punches);
    expect(new Set(words.map((word) => word.map(Number).join(''))).size).toBe(PLAN_COUNT);
    for (const word of words) {
      expect(word).toHaveLength(PUNCH_SITES.length);
      expect(word.slice(0, 7).filter(Boolean).length % 2).toBe(0);
      expect(word[7]).toBe(true);
    }
  });

  it('spreads the plans over nine families of four', () => {
    const counts = new Map<string, number>();
    for (const index of PLANS) {
      const { family } = decodePlan(index, 1);
      counts.set(family, (counts.get(family) ?? 0) + 1);
    }
    expect(counts.size).toBe(9);
    expect([...counts.values()].every((count) => count === 4)).toBe(true);
  });

  it('rejects plans that do not exist and tiers that are not finite', () => {
    for (const index of [-1, PLAN_COUNT, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => makePlanToken(index, 1)).toThrow(RangeError);
    }
    for (const tier of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(() => makePlanToken(0, tier)).toThrow(RangeError);
    }
  });

  it('rounds and clamps the tier', () => {
    expect(decodePlan(0, -3).tier).toBe(0);
    expect(decodePlan(0, 2.4).tier).toBe(2);
    expect(decodePlan(0, 99).tier).toBe(MAX_TIER);
  });
});

describe('makePlanToken', () => {
  it('returns an untransformed root carrying a serialisable description', () => {
    const root = makePlanToken(7, 2);
    expect(root).toBeInstanceOf(Group);
    expect(root.position.length()).toBe(0);
    expect(root.quaternion.angleTo(new Group().quaternion)).toBe(0);
    expect(JSON.parse(JSON.stringify(root.userData['planToken']))).toEqual(decodePlan(7, 2));
  });

  it.each(PLANS)('plan %i stays within budget and bounds', (index) => {
    const root = makePlanToken(index, index % (MAX_TIER + 1));
    root.updateMatrixWorld(true);
    const parts = partsOf(root);
    expect(parts.length).toBeGreaterThan(0);
    expect(parts.length).toBeLessThanOrEqual(30);

    let vertices = 0;
    let farthest = 0;
    let broken = 0;
    const point = new Vector3();
    for (const { mesh, geometry } of parts) {
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const triangles = geometry.getIndex();
      expect(position.count).toBeGreaterThan(0);
      expect(normal.count).toBe(position.count);
      expect(triangles).not.toBeNull();
      vertices += position.count;
      for (let i = 0; i < position.count; i += 1) {
        point.set(position.getX(i), position.getY(i), position.getZ(i));
        const direction = normal.getX(i) + normal.getY(i) + normal.getZ(i);
        if (!Number.isFinite(point.length()) || !Number.isFinite(direction)) broken += 1;
        farthest = Math.max(farthest, point.applyMatrix4(mesh.matrixWorld).length());
      }
      if (triangles) {
        expect(triangles.count % 3).toBe(0);
        for (let i = 0; i < triangles.count; i += 1) {
          if (triangles.getX(i) >= position.count) broken += 1;
        }
      }
    }
    expect(broken).toBe(0);
    expect(vertices).toBeLessThanOrEqual(24_000);
    expect(farthest).toBeLessThanOrEqual(0.62);
  });

  it('has a 0.87 x 0.63 housing leaning back towards a raised camera', () => {
    const root = makePlanToken(0, 1);
    root.updateMatrixWorld(true);
    const { geometry, mesh } = partNamed(root, 'housing');
    geometry.computeBoundingBox();
    const size = new Vector3();
    geometry.boundingBox?.getSize(size);
    expect(size.x).toBeCloseTo(0.87, 4);
    expect(size.y).toBeCloseTo(0.63, 4);
    const facing = new Vector3(0, 0, 1).transformDirection(mesh.matrixWorld);
    expect(facing.y).toBeGreaterThan(0.1);
    expect(facing.z).toBeGreaterThan(0.9);
  });

  it('keeps every relief inside its field and clearly raised', () => {
    const slack = 0.002;
    for (const index of PLANS) {
      const { geometry } = partNamed(makePlanToken(index, 1), 'relief');
      geometry.computeBoundingBox();
      const box = geometry.boundingBox;
      if (!box) throw new Error('Missing bounding box');
      expect(box.min.x).toBeGreaterThanOrEqual(RELIEF_FIELD.left - slack);
      expect(box.max.x).toBeLessThanOrEqual(RELIEF_FIELD.left + RELIEF_FIELD.width + slack);
      expect(box.min.y).toBeGreaterThanOrEqual(RELIEF_FIELD.bottom - slack);
      expect(box.max.y).toBeLessThanOrEqual(RELIEF_FIELD.bottom + RELIEF_FIELD.height + slack);
      expect(box.min.z).toBeGreaterThan(0);
      expect(box.max.z).toBeGreaterThan(0.1);
    }
  });

  it('gives all 36 reliefs a different silhouette', () => {
    const masks = PLANS.map((index) =>
      silhouette(partNamed(makePlanToken(index, 1), 'relief').geometry, RELIEF_FIELD),
    );
    // 24 of 1,920 cells: more than a mast or an edge, i.e. a visible volume.
    expect(lookalikes(masks, 24)).toEqual([]);
  });

  it('keeps the punched code and gives both generators their own recognisable elevation', () => {
    const masks = PLANS.map(index => silhouette(partNamed(makePlanToken(index, 1), 'relief').geometry, RELIEF_FIELD));
    for (const key of GENERATOR_KEYS) {
      const token = buildGear('plan_' + key);
      expect(token.userData.planToken).toEqual(decodePlan(PLAN_DESIGNS.indexOf(key), 0));
      const { geometry } = partNamed(token, 'relief');
      geometry.computeBoundingBox();
      const bounds = geometry.boundingBox!;
      expect(bounds.min.y).toBeGreaterThanOrEqual(RELIEF_FIELD.bottom - .002);
      expect(bounds.max.y).toBeLessThanOrEqual(RELIEF_FIELD.bottom + RELIEF_FIELD.height + .002);
      expect(bounds.min.x).toBeGreaterThanOrEqual(RELIEF_FIELD.left - .002);
      expect(bounds.max.x).toBeLessThanOrEqual(RELIEF_FIELD.left + RELIEF_FIELD.width + .002);
      masks.push(silhouette(geometry, RELIEF_FIELD));
    }
    expect(lookalikes(masks, 24)).toEqual([]);
  });

  it('gives all 36 plaques a different brass layout', () => {
    const card: Field = { left: -0.435, bottom: -0.315, width: 0.87, height: 0.63 };
    const masks = PLANS.map((index) =>
      silhouette(partNamed(makePlanToken(index, 1), 'brass').geometry, card),
    );
    expect(lookalikes(masks, 16)).toEqual([]);
  });

  it('opens the card exactly where the code is punched', () => {
    for (const index of PLANS) {
      const root = makePlanToken(index, 1);
      const { punches } = decodePlan(index, 1);
      const layers = ['enamel', 'socket', 'brass', 'pins'].map((name) =>
        elevation(partNamed(root, name).geometry),
      );
      const open = PUNCH_SITES.map(
        ([x, y]) => !layers.some((layer) => layer.some((triangle) => covers(triangle, x, y))),
      );
      expect(open).toEqual(punches);
    }
  });

  it('draws each tier differently and saturates at the last one', () => {
    const layouts = Array.from({ length: MAX_TIER + 1 }, (_, tier) =>
      positionsOf(makePlanToken(12, tier), 'brass').join(),
    );
    expect(new Set(layouts).size).toBe(MAX_TIER + 1);
    expect(positionsOf(makePlanToken(12, 99), 'brass').join()).toBe(layouts[MAX_TIER]);
  });

  it('is deterministic', () => {
    for (const name of ['relief', 'relief-accent', 'brass', 'pins']) {
      expect(positionsOf(makePlanToken(21, 3), name)).toEqual(positionsOf(makePlanToken(21, 3), name));
    }
  });

  it('can be disposed by traversal without touching another token', () => {
    const first = partsOf(makePlanToken(4, 1));
    const second = partsOf(makePlanToken(4, 1));
    const resources = (parts: Part[]) => parts.flatMap(({ geometry, material }) => [geometry, material]);
    const survivors = new Set<unknown>(resources(second));
    expect(resources(first).some((resource) => survivors.has(resource))).toBe(false);

    let disposed = 0;
    const count = (): void => {
      disposed += 1;
    };
    for (const { geometry, material } of first) {
      geometry.addEventListener('dispose', count);
      material.addEventListener('dispose', count);
    }
    for (const { geometry, material } of first) {
      geometry.dispose();
      material.dispose();
    }
    expect(disposed).toBe(first.length * 2);
  });
});
