/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import * as T from 'three';
import { expect, it } from 'vitest';
import { disposeTree } from './atelier';
import { stormDebris } from './stormDebris';

const storm = { squall: .9, grit: .6, ambient: .5, heading: -.25, gale: .81 };

it.each(['hot', 'temperate', 'cold', 'poison'] as const)('drives one low layer over the %s shore', climate => {
  const { root, tick } = stormDebris(4, 3, 73, climate, false);
  const phone = stormDebris(4, 3, 73, climate, true);
  expect(root.visible).toBe(false);
  tick(0, false, { ...storm, squall: 0, grit: 0 });
  expect(root.visible).toBe(false);
  tick(4, false, storm);
  expect(root.visible).toBe(true);
  const source = root.geometry.getAttribute('aTrack');
  const copy = phone.root.geometry.getAttribute('aTrack');
  expect(copy.count).toBeLessThan(source.count);
  expect(copy.array).toEqual(source.array.slice(0, copy.array.length));
  expect(root.material.uniforms.uTwigs!.value > 0).toBe(climate !== 'hot');
  expect(root.material.uniforms.uDust!.value).toBeGreaterThan(0);
  expect(root.material.uniforms.uLee!.value.x).toBeCloseTo(Math.cos(storm.heading));
  expect(root.material.uniforms.uLee!.value.y).toBeCloseTo(Math.sin(storm.heading));
  const version = (source as T.BufferAttribute).version;
  tick(14, false, { ...storm, squall: .2 });
  expect((source as T.BufferAttribute).version).toBe(version);
  tick(14, true, storm);
  expect(root.visible).toBe(false);
  expect(new T.Raycaster().intersectObject(root)).toEqual([]);
  disposeTree(root);
  disposeTree(phone.root);
});

it('carries grit even in a dry dust spell before the sandstorm arrives', () => {
  const { root, tick } = stormDebris(2, 4, 28, 'hot', false);
  tick(7, false, { ...storm, squall: 0, grit: .27 });
  expect(root.visible).toBe(true);
  expect(root.material.uniforms.uTwigs!.value).toBe(0);
  disposeTree(root);
});
