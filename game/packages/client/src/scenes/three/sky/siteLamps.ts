/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.145 | docs/DAT.md §14.146 */
import * as T from 'three';

/** [TUNE] Light of a lamp from the level its model gives it. What works shines
 * more at night, and more with its output. What is stopped is out at every
 * hour: only the faint marks of the ground stay. */
export function lampLevel(base: number, night: number, activity: number) {
  if (activity <= 0) return base * 0.3;
  const full = 0.85 + 0.45 * Math.min(1, activity);
  return base * (0.62 + (full - 0.62) * night);
}
/** The lamps, windows and beacons of one model. */
export function siteLamps(root: T.Object3D) {
  const lit: { colour: T.Color; base: number }[] = [];
  root.traverse((o) => {
    if (o instanceof T.Mesh && (o.userData.skin === 'lamp' || (root.userData.skyMachine && o.name === 'lamps')) && o.material instanceof T.MeshBasicMaterial)
      lit.push({ colour: o.material.color, base: o.material.color.r });
  });
  let shown = -1, lastActivity = -1;
  return (night: number, activity: number) => {
    const level = night * 2 + activity;
    if (Math.abs(level - shown) < 0.004 && activity === lastActivity) return;
    lastActivity = activity;
    shown = level;
    for (const { colour, base } of lit) colour.setScalar(root.userData.skyMachine && activity <= 0 ? 0 : lampLevel(base, night, activity));
  };
}
