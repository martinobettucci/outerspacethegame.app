/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/DESIGN_SYSTEM_APP.md §§14.138, 14.143–14.145 | docs/MOVEMENTS.md §§30–31 | docs/VARIANTS.md */
import { Quaternion, Vector3, type Group, type Object3D } from 'three';
import { SOLAR_SKY, type SkyPicture } from '@atg/shared';
import { VisibleClock } from './buildingDrive';
import { rad } from '../atelier';

export type SkyDrive = (seconds: number, sky: SkyPicture, activity: number, still: boolean) => void;
const up = new Vector3(0, 1, 0), rest = new Quaternion();
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Keep the phase across polls and direction changes. A hidden tab, a brake
 * or a reduced-motion frame must not accumulate turns to play on return. */
export function skyDrive(model: Object3D): SkyDrive | undefined {
  const table = model.getObjectByName('sun-table');
  const head = model.getObjectByName('yaw-head');
  if (!table && !head) return;
  const wheel = head?.getObjectByName('wheel') as Group | undefined;
  const blades = wheel?.children.filter(arm => arm.name.startsWith('spar-')).map(arm => arm.children[0]!) ?? [];
  const aim = new Vector3(), normal = new Quaternion();
  const clock = new VisibleClock();
  let first = true;
  return (time, sky, activity, still) => {
    const dt = clock.step(time, still || activity <= 0);
    if (activity <= 0 || still) return;
    const ease = first ? 1 : 1 - Math.exp(-4 * dt);
    first = false;
    const storm = SOLAR_SKY[sky.weather] === SOLAR_SKY.thunderstorm;
    if (table) {
      if (sky.sun.height <= 0) { table.quaternion.identity(); return; }
      if (storm) normal.identity();
      else {
        normal.setFromUnitVectors(up, aim.set(sky.sun.x, sky.sun.y, sky.sun.z).normalize());
        // Ease the last few degrees of daylight into the overnight berth.
        const h = Math.min(1, sky.sun.height / .1);
        normal.slerp(rest, 1 - h * h * (3 - 2 * h));
      }
      table.quaternion.slerp(normal, ease);
      if (table.quaternion.angleTo(normal) < .0001) table.quaternion.copy(normal);
    }
    if (head && wheel) {
      // +Z points into the wind. Heading is measured from +X towards +Z.
      const yaw = -Math.PI / 2 - sky.wind.heading;
      head.rotation.y += ease * turn(yaw - head.rotation.y);
      wheel.rotation.z += 4.4 * dt * sky.wind.speed;
      const pitch = rad(storm ? 72 : 9);
      for (const blade of blades) blade.rotation.x += (pitch - blade.rotation.x) * ease;
    }
  };
}
