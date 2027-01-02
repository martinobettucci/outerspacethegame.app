/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.92 */
import * as T from 'three';
import { expect, it } from 'vitest';
import { portService, outletPositions } from './workingPorts';
import type { Site } from './streetTypes';

const furnace = {
  key: 'smelter',
  status: 'active',
  id: 'a',
  level: 3,
  recipe: 'steel',
  tileIndex: 0,
} as const;
const ground: Site = { x: 1, z: 2, id: 0, load: 0.75, use: 'industry' };
it('places outlets on their matching stacks and never on unfunded sites or ore mines', () => {
  const pipes = outletPositions(furnace, ground);
  expect(pipes).toHaveLength(3);
  expect(pipes.at(-1)?.y).toBeCloseTo(0.906);
  expect(pipes[0]?.x).toBeCloseTo(1.26);
  expect(outletPositions(furnace, { ...ground, load: 0 })).toHaveLength(0);
  expect(outletPositions({ ...furnace, status: 'constructing' }, ground)).toHaveLength(0);
  const mine = { ...furnace, key: 'mine', recipe: 'extract:ore' } as const;
  expect(outletPositions(mine, ground)).toHaveLength(0);
  expect(outletPositions({ ...mine, recipe: 'extract:oxygen' }, ground)[0]?.hot).toBe(false);
});
it('leaves the berths of a busy port to real hulls and clears the smoke on closure', () => {
  const g = new T.Group();
  const air = portService(g, 14);
  air.update([ground], [{ ...furnace, key: 'spaceport', level: 2 } as const]);
  air.tick(5, false);
  expect(g.children).toHaveLength(0);
  air.update([ground], [furnace]);
  const smoke = g.children[0];
  expect(smoke).toBeDefined();
  air.update([ground], [furnace]);
  expect(g.children[0]).toBe(smoke);
  air.update([{ ...ground, load: 0 }], [furnace]);
  expect(g.children).toHaveLength(0);
});
