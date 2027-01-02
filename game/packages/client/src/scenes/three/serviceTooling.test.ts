/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { Group, Mesh, BoxGeometry, MeshStandardMaterial, InstancedMesh } from 'three';
import { expect, describe, it } from 'vitest';
import { serviceTooling, serviceKey, serviceJob } from './serviceTooling';
import { disposeTree } from './atelier';

const due = new Date(480000).toISOString();
const ship = { status: 'docked', id: 'A', morphingShield: 'hot', morphCompletesAt: due };
describe('The workshop above the ship', () => {
  it('attaches only to a hull with an active job and a usable timestamp', () => {
    for (const state of [
      { status: 'transit' },
      { custody: 'sealed' as const },
      { morphingShield: null },
      { morphCompletesAt: '??' },
    ]) {
      expect(serviceKey({ ...ship, ...state })).toBe('');
    }
    const fitting = {
      status: 'warehoused',
      id: 'ship',
      installingItem: 'scanner',
      installCompletesAt: due,
    };
    expect(serviceJob(fitting)).toEqual({ category: 'fitting', eta: 480000, job: 'scanner' });
    expect(serviceKey(fitting)).not.toBe(serviceKey(ship));
    expect(serviceKey({ ...ship, id: 'B' })).not.toBe(serviceKey(ship));
  });
  it('clears a raised superstructure when the model is rotated and retires before delivery', () => {
    const base = new Group();
    base.scale.setScalar(0.85);
    base.rotation.set(0.3, 0.1, 0.4);
    const turret = new Mesh(new BoxGeometry(2, 0.3, 0.2), new MeshStandardMaterial());
    turret.position.y = 0.6;
    base.add(turret);
    const stage = serviceTooling(base, ship)!;
    expect(base.children).toHaveLength(2);
    const tools = base.children[1]!;
    expect(tools.position.y + 0.357 * tools.scale.y).toBeGreaterThan(0.75);
    stage.tick(4, 110000, true);
    expect(tools.visible).toBe(true);
    const pose = () => {
      const a: number[] = [];
      tools.traverse((o) => {
        if (o instanceof InstancedMesh) a.push(...o.instanceMatrix.array.slice(0, 16));
      });
      return a;
    };
    const first = pose();
    expect(first.length).toBeGreaterThan(0);
    stage.tick(7, 220000, true);
    expect(pose()).toEqual(first);
    stage.tick(28, 479999, false);
    expect(pose()).not.toEqual(first);
    stage.tick(33, 480000, false);
    expect(tools.visible).toBe(false);
    stage.dispose();
    stage.dispose();
    expect(base.children).toEqual([turret]);
    disposeTree(base);
  });
});
