/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
import * as T from 'three';
import { lightning, type SkyWorld, type SkyPicture } from '@atg/shared';
import type { lights } from '../atelier';
import { geology } from '../planetRelief';
import type { AirPass } from './airPass';
import type { OpenAir } from './openAir';
import { skyInstant, weatherSeconds } from './skyClock';
import { skyLook, type Palette, type Rig, type SkyLook } from './skyLook';

/** An artificial world has no air: a hard white sun and the cold light of its star field. */
const VACUUM: Palette = { sun: 0xffefd7, ambient: 0x6889cd, haze: 0x030916, airless: true };
/** Colour of what floats in the air of each climate, seen in full day. */
const VEIL = { temperate: 0xb7c3c6, cold: 0xdbe6f0, hot: 0xc08a58, poison: 0x8a9674 } as const;
const FLASH = new T.Color(0xcfe0ff);

/** Puts the hour and the weather of a world on the lamps of a scene. The colony
 * and the battle over it share it, so they cannot disagree. */
export function sceneSky(
  scene: T.Scene,
  world: SkyWorld,
  rig: ReturnType<typeof lights>,
  full: Rig,
  options: { distance?: number; air?: AirPass; frame?: T.Matrix4 } = {},
) {
  const palette = world.artificial ? VACUUM : geology[world.climate];
  const open: OpenAir = { wind: new T.Vector3(), light: 1, seconds: 0, frame: options.frame ?? new T.Matrix4() };
  scene.userData.openAir = open;
  const veil = new T.Color(), haze = new T.Color(), flashTint = new T.Color();
  const sunColour = new T.Color(), rimColour = new T.Color();
  const reach = options.distance ?? 10.4;
  let look: SkyLook | undefined;
  let strike: number | null = null;
  return {
    haze,
    get seconds() { return open.seconds; },
    get strike() { return strike; },
    get look() {
      return look;
    },
    /** `seconds` is the clock of the pictures. Under reduced motion it stands
     * still and there is no flash: the hour and the weather stay. */
    apply(sky: SkyPicture, seconds: number, still: boolean) {
      look = skyLook(sky, palette, full);
      const { light, rim } = look;
      rig.sun.position.set(light.x, light.y, light.z).multiplyScalar(reach);
      rig.sun.color.copy(sunColour.setRGB(...light.colour));
      rig.sun.intensity = light.power;
      rig.rim.color.copy(rimColour.setRGB(...rim.colour));
      rig.rim.intensity = rim.power;
      rig.fill.intensity = look.fill;
      scene.environmentIntensity = look.probe;
      haze.setRGB(...look.haze);
      if (!world.artificial) {
        veil.setHex(VEIL[world.climate]).multiplyScalar(0.62 * look.ambient ** 1.25);
        haze.lerp(veil, Math.min(0.55, 0.5 * look.grit + 0.3 * look.mist));
      }
      const bolt = still ? null : lightning(world.id, skyInstant(), look.storm);
      const flash = bolt?.flash ?? 0;
      strike = bolt && flash > 0 ? bolt.struckAt : null;
      if (flash > 0) {
        // The flash lights the masses from the side of the storm. It never whitens the picture.
        flashTint.copy(FLASH);
        rig.rim.color.lerp(flashTint, 0.7 * flash);
        rig.rim.intensity += 2.1 * flash;
        rig.fill.intensity += 0.85 * flash;
        haze.lerp(flashTint, 0.09 * flash);
      }
      const { speed, heading } = sky.wind;
      open.seconds = weatherSeconds(world.id, still, seconds);
      open.wind.set(Math.cos(heading) * speed, 0, Math.sin(heading) * speed);
      open.light = Math.max(0.16, look.ambient);
      options.air?.set(look, heading, open.seconds, veil);
      return look;
    },
  };
}
