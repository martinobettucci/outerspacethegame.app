/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
import * as T from 'three';
import { sunRotation, type SkyWorld } from '@atg/shared';
import { seedOf } from '../atelier';
import { motionSignal } from '../../../access/motionSignal';
import { latestSky, skyInstant, skyNow } from './skyClock';
import { AIRS } from './skyLook';

type Body = { id: string; climate?: string | null; artificial?: boolean };
const TAU = Math.PI * 2;
/** The globe moves by a hundredth of a degree in this many game milliseconds. */
const REFRESH_MS = 2400;

/** Where the inhabited place of a world stands on its globe. Fixed by its identifier. */
export function homePlace(id: string) {
  const seed = seedOf(id), longitude = ((seed % 3600) / 3600) * TAU;
  const latitude = 0.16 + 0.42 * (((seed >>> 12) % 1000) / 1000);
  return { longitude, latitude };
}

/** Turns a globe under its star so that its inhabited place has the hour shown
 * in the colony, with the clouds of its weather above that place. */
export function globeHour(body: Body, speed: () => number) {
  const known = body.climate === 'temperate' || body.climate === 'cold' || body.climate === 'hot' || body.climate === 'poison';
  const world: SkyWorld = { id: body.id, climate: known ? (body.climate as SkyWorld['climate']) : 'temperate', artificial: !!body.artificial };
  const { longitude, latitude } = homePlace(body.id);
  const flat = Math.cos(latitude), calm = motionSignal();
  const home = new T.Vector4(flat * Math.sin(longitude), Math.sin(latitude), flat * Math.cos(longitude), 0);
  const ground = new T.Vector4(0, 0, 0, 0);
  return {
    home, ground,
    /** `key` points to the star. Gives the turn of the globe about its own axis. */
    noon(key: T.Vector3, globe: T.Object3D) {
      // In the globe's ZXY order, put the star on its equator. Otherwise
      // the axial tilt adds a second sunrise offset at the town's latitude.
      const along = key.clone().applyAxisAngle(new T.Vector3(0, 0, 1), -globe.rotation.z);
      globe.rotation.x = Math.atan2(-along.y, along.z);
      if (globe.rotation.x > Math.PI / 2) globe.rotation.x -= Math.PI;
      if (globe.rotation.x < -Math.PI / 2) globe.rotation.x += Math.PI;
      const axis = new T.Quaternion().setFromEuler(new T.Euler(globe.rotation.x, 0, globe.rotation.z, globe.rotation.order)).invert();
      const star = key.clone().applyQuaternion(axis), under = Math.atan2(star.x, star.z);
      let read = NaN, turn = 0, visible = false;
      return () => {
        const rate = Math.max(1e-6, speed()), at = skyInstant(calm.matches);
        const inSight = latestSky(world.id) !== undefined;
        if (visible !== inSight || !(Math.abs(at - read) * rate < REFRESH_MS)) {
          visible = inSight;
          read = at;
          const sky = skyNow(world, calm.matches);
          turn = under - longitude + sunRotation(sky.sun);
          // A climate nobody has read yet shows no weather of its own.
          const cover = known ? sky.parts.reduce((sum, p) => sum + AIRS[p.weather].cover * p.strength, 0) : 0.26;
          home.w = 1.35 * cover - 0.35;
          if (known && inSight && !world.artificial) {
            const { wet, snow, sand, ice } = sky.ground;
            ground.set(wet, snow, sand ?? 0, ice ?? 0);
          } else ground.set(0, 0, 0, 0);
        }
        return ((turn % TAU) + TAU) % TAU;
      };
    },
  };
}
