/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
import { describe, it, expect } from 'vitest';
import * as T from 'three';
import { clearBank, portResponse } from './portResponse';
import { colonyGrid } from './planetRelief';
const grid = colonyGrid(12);
describe('The military causeway belongs to one free bank', () => {
  it('changes sides before encroaching on a post or a probe pier', () => {
    const occupied = [{ x: 0, z: 1.75 }];
    expect(clearBank(grid, occupied, [])!.z).toBeLessThan(0);
    const docks = [{ x: 0, z: -2.2 }];
    expect(clearBank(grid, occupied, docks)!.x).toBeGreaterThan(0);
    expect(clearBank(grid, [...occupied, { x: 2.22, z: 0 }, { x: -2.22, z: 0 }], docks)).toBeNull();
    expect(clearBank(colonyGrid(4), [], [])).toBeNull();
  });
  it('never draws a team on an unobserved, unstaffed or sealed world', () => {
    const root = new T.Group();
    const yard = portResponse(root, grid, 8117);
    yard.reconcile(false, [], []);
    expect(root.children).toHaveLength(0);
    yard.reconcile(true, [], []);
    const first = root.children[0]!;
    yard.tick(0, 0.61, false, false);
    yard.tick(1, 0.83, true, false);
    yard.reconcile(true, [{ x: 0, z: 1.7 }], []);
    expect(root.children[0]).toBe(first);
    expect(first.position.z).toBeLessThan(0);
    yard.tick(0, 0, false, true);
    yard.reconcile(false, [], []);
    expect(root.children).toHaveLength(0);
    yard.dispose();
    yard.dispose();
  });
});
