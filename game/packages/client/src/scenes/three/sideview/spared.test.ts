/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-78 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-78 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { sparks } from './machines';
import { openRoom } from './roomCheck';
import type { RoomPlan } from '../../../interior/roomPlan';
import { roomOf } from './rooms';
import { sampleRoom, sampleSite } from './sampleRoom';

/** How many places are worked out again for one picture. */
function placed(root: T.Object3D) {
  const spy = vi.spyOn(T.Object3D.prototype, 'updateMatrix');
  try { root.updateMatrixWorld(); return spy.mock.calls.length; } finally { spy.mockRestore(); }
}

const places: [string, RoomPlan][] = [
  ...(['spaceport', 'warehouse', 'depot', 'waterworks', 'fuelcell_plant', 'crystal_extractor', 'refinery', 'residential', 'farm', 'obs_station', 'research_center', 'telescope', 'solar_field', 'probe_pad', 'shipyard', 'weapon_foundry', 'lab', 'clinic', 'market'] as const).map((key) => [key, sampleRoom(key, 3, 1)] as [string, RoomPlan]),
  ...(['grounds', 'structure', 'semi'] as const).map((stage) => ['site, ' + stage, sampleSite('casino', stage)] as [string, RoomPlan]),
];
describe.each(places)('%s: only what moves is placed again', (_, plan) => {
  const scene = openRoom(roomOf(plan).build, plan), { root } = scene;
  root.updateMatrixWorld(true);
  scene.tick(0.1, () => true);
  const all = placed(root);

  it('leaves alone the building, and the limbs of whoever is out of the picture', () => {
    scene.tick(0.1, () => false);
    expect(placed(root)).toBeLessThan(all / 4);
  });
  it('finds everybody in their place when they come back', () => {
    for (let i = 0; i < 40; i++) scene.tick(0.1, () => false);
    root.updateMatrixWorld();
    scene.tick(0.1, () => true);
    root.updateMatrixWorld();
    const drawn: T.Matrix4[] = [], right: T.Matrix4[] = [];
    root.traverse((o) => drawn.push(o.matrixWorld.clone()));
    // Everything, also what is said never to move. The check gives each wheel its place itself.
    root.traverse((o) => { if (o.parent?.name !== 'Wheels') o.updateMatrix(); });
    root.updateMatrixWorld(true);
    root.traverse((o) => right.push(o.matrixWorld));
    expect(Math.max(...drawn.map((d, i) => Math.max(...d.elements.map((v, k) => Math.abs(v - right[i]!.elements[k]!)))))).toBeLessThan(1e-9);
    // Whoever is seen has their limbs worked out again.
    expect(placed(root)).toBeGreaterThan(all * 0.9);
  });
});

describe('the sparks of the torch', () => {
  it('are worked out while it burns, put out once, then left alone', () => {
    const arc = sparks(6), sent = () => arc.mesh.instanceMatrix.version;
    const lit = () => { const m = new T.Matrix4(); return Array.from({ length: 6 }, (_, i) => { arc.mesh.getMatrixAt(i, m); return m.getMaxScaleOnAxis(); }).some((s) => s > 0); };
    arc.tick(1, 1);
    expect(lit()).toBe(true);
    arc.tick(1.1, 0);
    expect(lit()).toBe(false);
    const quiet = sent();
    for (let i = 0; i < 9; i++) arc.tick(1.2 + i / 60, 0);
    expect(sent()).toBe(quiet);
    arc.tick(2, 1);
    expect(lit()).toBe(true);
  });
});
