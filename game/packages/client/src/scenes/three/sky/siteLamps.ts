/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.145 | docs/DAT.md §14.146 */
import * as T from 'three';
import { machineMotion } from '../architecture/motionPlan';

/** [TUNE] Light of a lamp from the level its model gives it. What works shines
 * more at night, and more with its output. What is stopped is out at every
 * hour: only the faint marks of the ground stay. */
export function lampLevel(base: number, night: number, activity: number) {
  if (activity <= 0) return base * 0.3;
  const full = 0.85 + 0.45 * Math.min(1, activity);
  return base * (0.62 + (full - 0.62) * night);
}
/** The lamps, windows and beacons of one model. */
export function siteLamps(root: T.Object3D, powered = !!root.userData.poweredPlant) {
  const lit: { colour: T.Color; base: number }[] = [];
  const ownDrive = root.userData.poweredPlant && machineMotion(root);
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshBasicMaterial)) return;
    // Low-detail docked hulls keep their lamp batch but omit the finish tags.
    if (o.userData.skin !== 'lamp' && !((root.userData.skyMachine || powered) && o.name === 'lamps')) return;
    // Keep a linked pivot on this circuit. A nested rig with its own
    // motor, like a repair crew on the same plot, supplies its own lamps.
    if (root.userData.poweredPlant && !o.parent?.userData.poweredPlant) return;
    if (ownDrive) for (let host = o.parent; host && host !== root; host = host.parent)
      if (machineMotion(host)) return;
    lit.push({ colour: o.material.color, base: o.userData.workingLevel ?? o.material.color.r });
  });
  let shown = -1, lastActivity = -1;
  return (night: number, activity: number) => {
    const level = night * 2 + activity;
    if (Math.abs(level - shown) < 0.004 && activity === lastActivity) return;
    lastActivity = activity;
    shown = level;
    for (const { colour, base } of lit) {
      if (root.userData.evening) colour.setScalar(activity * base * (.09 + 1.24 * night));
      else if (powered) colour.setScalar(activity * lampLevel(base, night, 1));
      else colour.setScalar(root.userData.skyMachine && activity <= 0 ? 0 : lampLevel(base, night, activity));
    }
  };
}
