/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
import { expect, it } from 'vitest';
import { Box3, Vector3 } from 'three';
import { disposeTree } from './atelier';
import { buildTracker } from './tracker';
import { probeFaults } from './probeSweep';

it('lifts the folded forearm clear of the pump before the elbow opens', () => {
  const g = buildTracker(3);
  try {
    const shoulder = g.getObjectByName('boom-shoulder')!;
    const elbow = g.getObjectByName('boom-elbow')!;
    g.userData.pose(0, 1, 0.4);
    expect(shoulder.rotation.z).toBeGreaterThan(1);
    expect(elbow.rotation.z).toBeCloseTo(-Math.PI, 7);
    const socket = new Vector3(0.49, 0, 0);
    expect(elbow.localToWorld(socket).y).toBeGreaterThan(0.43);
    g.userData.pose(0, 1, 1);
    expect(elbow.rotation.z).toBeCloseTo(-1.3, 7);
    expect(new Box3().setFromObject(elbow, true).min.y).toBeGreaterThan(0.43);
  } finally { disposeTree(g); }
});

it.each([1, 2, 3] as const)('encloses optical and tracking arcs at grade %i', level => {
  const model = buildTracker(level);
  try {
    expect(probeFaults(model)).toEqual([]);
  } finally { disposeTree(model); }
});

it('catches a misplaced panel, a bent cover, a short axle and a pump set too low', () => {
  const g = buildTracker(3);
  try {
    g.getObjectByName('wing-port')!.position.z = 0.19;
    g.getObjectByName('panel-hinge-1')!.position.y = 0.01;
    g.getObjectByName('aperture-door-hinge')!.position.x -= 0.1;
    g.getObjectByName('boom-shoulder')!.position.y = 0.36;
    g.getObjectByName('boom-elbow')!.position.z = 0.03;
    const errors = probeFaults(g).join(' ');
    for (const fault of ['wing', 'fold', 'cover', 'elbow axle', 'hose']) expect(errors).toContain(fault);
  } finally { disposeTree(g); }
});
