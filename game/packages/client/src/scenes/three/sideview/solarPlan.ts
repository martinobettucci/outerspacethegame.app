/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import * as T from 'three';
import type { SkyPicture } from '@atg/shared';
import { solarBearing } from '../architecture/skyDrive';
import { solarLeaves, solarPivot } from '../architecture/solarField';
import type { Room } from './frame';
import { AXLE_Z, GROUND, STAND, UNIT } from './generatorPlant';
export { GROUND, UNIT } from './generatorPlant';
import type { Place } from './stage';

/** Distance above the foundation and compass of the visitor. The swivel,
 * sun, wind and weather all use this same turn. Look just past the
 * sunrise, with the faces in view through the afternoon. */
export const APPEARANCE = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2 + .37);
export const poseFor = (to: T.Quaternion, sky?: SkyPicture) =>
  sky ? solarBearing(to, sky).premultiply(APPEARANCE) : to.copy(APPEARANCE);

export const GLASS = (.087 + .0185) * UNIT;
export const TABLE = .087 * UNIT;

export function field(level: number) {
  const x = 11.6 + (level - 1) * 2.65;
  const pivot = GROUND + (solarPivot(level) - .1085) * UNIT;
  const leaves = solarLeaves(level).map(l => ({
    x: l.x * UNIT, z: l.z * UNIT, width: l.width * UNIT, depth: l.depth * UNIT,
  }));
  const reach = Math.max(...leaves.map(l => Math.hypot(
    Math.abs(l.x) + l.width / 2, Math.abs(l.z) + l.depth / 2, GLASS,
  )));
  const room: Room = { length: x + 11.6, height: pivot + reach + .25, depth: 23.8, under: .45, homeZ: STAND.z };
  const landing = GROUND + .5 * (pivot - GROUND) + .4;
  return { level, room, x, z: AXLE_Z, pivot, landing, leaves, reach };
}
export type Field = ReturnType<typeof field>;

/** The eye starts at the three instruments. Below the path is a real storey. */
export function solarPlace(level: number): Place {
  const { room, x } = field(level);
  return { room, start: x, narrow: x, deep: GROUND };
}
