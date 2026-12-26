/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/ASSET_PIPELINE.md §10.1 */
/** The short arithmetic gives the numbers of three.js, to the last digit: no model of the game may change. */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { describe, expect, it, vi } from 'vitest';
import { carried, cornersOf, joined, measured, Moulds, welded } from './corners';

const at = [1.37, -0.21, 4.9] as const;
const turn = new T.Matrix4().compose(new T.Vector3(0.1, 0.2, 0.3), new T.Quaternion().setFromEuler(new T.Euler(0.3, 1.1, -0.7)), new T.Vector3(1, 2.3, 0.4));
const shapes = [new T.BoxGeometry(1, 2, 3), new T.CylinderGeometry(0.4, 0.7, 2, 9), new T.SphereGeometry(1.3, 7, 5)];
const same = (a: T.BufferGeometry, b: T.BufferGeometry) => {
  expect(Object.keys(a.attributes).sort()).toEqual(Object.keys(b.attributes).sort());
  for (const name of Object.keys(b.attributes)) expect([...a.getAttribute(name).array], name).toEqual([...b.getAttribute(name).array]);
  expect(a.index && [...a.index.array]).toEqual(b.index && [...b.index.array]);
};

describe('corners of a model', () => {
  it('carries and welds parts like three.js', () => {
    const theirs = shapes.map((g) => g.toNonIndexed().applyMatrix4(turn).applyMatrix4(new T.Matrix4().makeTranslation(...at)));
    same(welded(shapes.map((g) => carried(cornersOf(g), at, turn))), mergeGeometries(theirs));
    const still = shapes.map((g) => g.toNonIndexed().applyMatrix4(new T.Matrix4().makeTranslation(...at)));
    same(welded(shapes.map((g) => carried(cornersOf(g), at))), mergeGeometries(still));
  });
  it('joins whole geometries and measures them like three.js', () => {
    const mirror = new T.Matrix4().makeScale(-1, 1, 1), ways = [turn, mirror, new T.Matrix4()];
    const ours = measured(joined(shapes.map((geometry, i) => ({ geometry, matrix: ways[i]! })))), theirs = mergeGeometries(shapes.map((g, i) => g.clone().applyMatrix4(ways[i]!)));
    same(ours, theirs);
    theirs.computeBoundingBox();
    theirs.computeBoundingSphere();
    expect(ours.boundingBox).toEqual(theirs.boundingBox);
    expect(ours.boundingSphere).toEqual(theirs.boundingSphere);
  });
  it('makes a solid once, and forgets them all when they weigh too much', () => {
    const make = vi.fn(() => new T.BoxGeometry()), moulds = new Moulds(3000);
    expect(moulds.of('a', make)).toBe(moulds.of('a', make));
    expect(make).toHaveBeenCalledTimes(1);
    moulds.of('b', make); moulds.of('c', make); moulds.of('a', make);
    expect(make).toHaveBeenCalledTimes(4);
  });
});
