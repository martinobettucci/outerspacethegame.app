/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.144/14.150 | docs/VARIANTS.md */
import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { buildStructure, surveyed } from './colonyModels';
import { cropMark, cropsOf, type Crop } from './crops';
import { disposeTree } from './atelier';

const line = (recipe: Crop['food'], change = {}) => ({ recipe, on: true, readyAt: null, effBatchesPerDay: 5, ...change });
const all: Crop[] = [{ food: 'food_1', works: true }, { food: 'food_2', works: true }, { food: 'food_3', works: true }];
/** Every vertex of a model, by the name of its batch. */
const shape = (level: number, crops?: readonly Crop[]) => {
  const model = buildStructure('farm', level, 'temperate', 'active', crops?.[0]!.food ?? null, undefined, crops);
  const box = new T.Box3().setFromObject(model, true), found: Record<string, number> = {};
  let triangles = 0, lit = 0;
  model.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    const { index, attributes } = node.geometry as T.BufferGeometry;
    const count = (index?.count ?? attributes.position!.count) / 3;
    triangles += count;
    if (node.name === 'lamps') lit += Array.from(attributes.color!.array).reduce((sum, x) => sum + x, 0);
    found[node.name] = (found[node.name] ?? 0) + count;
  });
  disposeTree(model);
  return { box, found, triangles, lit };
};

describe('the foods that a farm shows', () => {
  it('reads the lines of the server, and what works among them', () => {
    expect(cropsOf({ key: 'mine', recipe: 'extract:ore' })).toBeUndefined();
    expect(cropsOf({ key: 'farm', recipe: 'food_2' })).toEqual([{ food: 'food_2', works: true }]);
    const crops = cropsOf({ key: 'farm', recipe: 'food_1', lines: [line('food_1'), line('food_2', { on: false }), line('food_3', { effBatchesPerDay: 0 })] })!;
    expect(crops.map((crop) => crop.works)).toEqual([true, false, false]);
    expect(cropsOf({ key: 'farm', recipe: 'food_1', lines: [line('food_1', { readyAt: '2999-01-01T00:00:00Z' })] })![0]!.works).toBe(false);
    // A battle carries no rate.
    expect(cropsOf({ key: 'farm', recipe: 'food_1', lines: [{ recipe: 'food_1', on: true }] })![0]!.works).toBe(true);
    expect(cropMark(crops)).toBe('food_1+,food_2-,food_3-');
    for (const rate of [null, 0, NaN, Infinity])
      expect(cropsOf({ key: 'farm', recipe: null, lines: [line('food_2', { effBatchesPerDay: rate })] })![0]!.works).toBe(false);
  });

  it('gives each food its own shape on the small model, at every level', () => {
    for (const level of [1, 2, 3]) {
      const seen = all.map((crop) => JSON.stringify(shape(level, [crop]).found));
      expect(new Set(seen).size).toBe(3);
    }
    // One food more is one more thing to see.
    const mixes = [all.slice(0, 1), all.slice(0, 2), all].map((crops) => JSON.stringify(shape(3, crops).found));
    expect(new Set(mixes).size).toBe(3);
  });

  it('shows each food on the open terraces, which no roof covers, at every level', () => {
    // The wing and the long vault close under their glass: a food that grew only there would be hidden.
    const terraces = new T.Box3(new T.Vector3(-0.08, 0.1, 0.02), new T.Vector3(0.5, 0.45, 0.45));
    const open = (level: number, crops: readonly Crop[]) => {
      const model = buildStructure('farm', level, 'temperate', 'active', crops[0]!.food, undefined, crops);
      model.updateMatrixWorld(true);
      const count: Record<string, number> = {}, at = new T.Vector3();
      model.traverse((node) => {
        if (!(node instanceof T.Mesh)) return;
        const { position, color } = (node.geometry as T.BufferGeometry).attributes;
        for (let i = 0; i < position!.count; i++)
          if (terraces.containsPoint(at.fromBufferAttribute(position as T.BufferAttribute, i).applyMatrix4(node.matrixWorld)))
            count[node.name] = (count[node.name] ?? 0) + (node.name === 'lamps' ? color!.getX(i) + color!.getY(i) : 1);
      });
      disposeTree(model);
      return JSON.stringify(count);
    };
    for (const [level, foods] of [[2, 2], [3, 2], [3, 3]] as const)
      for (let i = 0; i < foods; i++) {
        const crops = all.slice(0, foods), other = all.find((crop) => !crops.includes(crop)) ?? all[(i + 1) % 3]!;
        expect(open(level, crops.map((crop, k) => (k === i ? other : crop))), `food ${i + 1} of ${foods}`).not.toBe(open(level, crops));
        expect(open(level, crops.map((crop, k) => (k === i ? { ...crop, works: false } : crop))), `light ${i + 1} of ${foods}`).not.toBe(open(level, crops));
      }
  });

  it('puts out the light of a stopped line and keeps its plants', () => {
    const lit = shape(3, all), dark = shape(3, all.map((crop) => ({ ...crop, works: crop.food !== 'food_3' })));
    // The lamps stay fitted. Only the colours of the switched line go out.
    expect(dark.lit).toBeLessThan(lit.lit);
    expect(dark.lit).toBeGreaterThan(0);
    expect(dark.triangles).toBe(lit.triangles);
  });

  it('keeps every plant inside the plot of the farm', () => {
    const bare = shape(3).box;
    for (const crops of [all, [...all].reverse()]) {
      const { box } = shape(3, crops);
      expect(box.max.y).toBeLessThanOrEqual(bare.max.y + 1e-6);
      for (const axis of ['x', 'z'] as const) {
        expect(box.min[axis]).toBeGreaterThanOrEqual(bare.min[axis] - 1e-6);
        expect(box.max[axis]).toBeLessThanOrEqual(bare.max[axis] + 1e-6);
      }
    }
    expect(surveyed('farm', 2, 'food_1', all.slice(0, 2)).top).toBeGreaterThan(0.4);
  });
});
