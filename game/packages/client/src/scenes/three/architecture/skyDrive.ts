/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/DESIGN_SYSTEM_APP.md §§14.138, 14.143–14.145 | docs/MOVEMENTS.md §§30–31 | docs/VARIANTS.md */
import { Quaternion, Vector3, type Group, type Object3D } from 'three';
import { SOLAR_SKY, worldSky, type SkyPicture } from '@atg/shared';
import { VisibleClock } from './buildingDrive';
import { rad } from '../atelier';
import { solarParked } from '../sky/skyLook';

/** Only the development yard has no colony observation. Supply the
 * same demonstration to both pads, including the first visible frame. */
export const studySky = (seconds: number) => worldSky({
  id: 'yard', seed: 'yard', artificial: false, climate: 'temperate',
}, seconds * 1000, 3600);

export type SkyDrive = (seconds: number, sky: SkyPicture, activity: number, still: boolean) => void;
const up = new Vector3(0, 1, 0), rest = new Quaternion();
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** The same joint angle at either distance, including the passage through
 * the horizon. Keep the receiver horizontal under storm cover. */
const direction = new Vector3();
export function solarBearing(to: Quaternion, sky: SkyPicture) {
  if (solarParked(sky)) return to.identity();
  const { sun } = sky;
  to.setFromUnitVectors(up, direction.set(sun.x, sun.y, sun.z).normalize());
  const h = Math.min(1, sun.height / .1);
  return to.slerp(rest, 1 - h * h * (3 - 2 * h));
}

/** Keep the phase across polls and direction changes. A hidden tab, a brake
 * or a reduced-motion frame must not accumulate turns to play on return. */
export function skyDrive(model: Object3D): SkyDrive | undefined {
  const table = model.getObjectByName('sun-table');
  const head = model.getObjectByName('yaw-head');
  if (!table && !head) return;
  const wheel = head?.getObjectByName('wheel') as Group | undefined;
  const blades = wheel?.children.filter(arm => arm.name.startsWith('spar-')).map(arm => arm.children[0]!) ?? [];
  return skyAxes({
    table: table?.quaternion, yaw: head?.rotation, shaft: wheel?.rotation,
    pitches: blades.map(blade => blade.rotation)
  });
}

type Bearings = {
  table?: Quaternion;
  yaw?: { y: number };
  shaft?: { z: number };
  pitches: { x: number }[];
};

/** The exposed drives take exactly the same steering and initial speed
 * as the exterior. Return the visible interval for the conversion line. */
export function skyAxes({ table, yaw, shaft, pitches }: Bearings) {
  const normal = new Quaternion();
  const clock = new VisibleClock();
  let first = true;
  return (time: number, sky: SkyPicture, activity: number, still: boolean) => {
    const dt = clock.step(time, still || activity <= 0);
    if (activity <= 0 || still) return 0;
    const ease = first ? 1 : 1 - Math.exp(-4 * dt);
    first = false;
    const storm = SOLAR_SKY[sky.weather] === SOLAR_SKY.thunderstorm;
    if (table) {
      if (sky.sun.height <= 0) { table.identity(); return dt; }
      solarBearing(normal, sky);
      table.slerp(normal, ease);
      if (table.angleTo(normal) < .0001) table.copy(normal);
    }
    if (yaw && shaft) {
      // +Z points into the wind. Heading is measured from +X towards +Z.
      const heading = -Math.PI / 2 - sky.wind.heading;
      yaw.y += ease * turn(heading - yaw.y);
      shaft.z += 4.4 * dt * sky.wind.speed;
      const pitch = rad(storm ? 72 : 9);
      for (const blade of pitches) blade.x += (pitch - blade.x) * ease;
    }
    return dt;
  };
}
