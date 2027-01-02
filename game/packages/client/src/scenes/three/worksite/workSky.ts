/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import * as T from 'three';
import type { SkyPicture } from '@atg/shared';
import { type lights, seedOf } from '../atelier';
import { airPass } from '../sky/airPass';
import { sceneSky } from '../sky/sceneSky';
import { latestSky, skyNow, watchSky } from '../sky/skyClock';
import type { SkyLook } from '../sky/skyLook';
import { weathering } from '../sky/weathering';
import { downpour } from '../weather';
import { houseX } from './mount';
import type { SiteReading } from './site';

type SkySite = Pick<SiteReading, 'worldId' | 'plot' | 'climate' | 'orbital'>;
type Reading = { sky: SkyPicture; look: SkyLook; seconds: number };

/** Bring the original plot under the house on the left pad. The enlarged
 * machine has its own pad, but is outdoors under that same light and wind. */
export function workSky(site: SkySite, scene: T.Scene, rig: ReturnType<typeof lights>) {
  if (!site.worldId) return undefined;
  const { worldId: id, climate, orbital: artificial, plot } = site;
  const world = { id, climate, artificial };
  const x = (plot?.x ?? houseX) - houseX, z = plot?.z ?? 0;
  const frame = new T.Matrix4().makeTranslation(x, -.061, z);
  const air = artificial ? undefined : airPass(Math.max(Math.abs(x), Math.abs(z)) + 1, frame);
  const fall = artificial ? undefined : downpour(2, 1, seedOf(id), climate);
  if (fall) scene.add(fall.root);
  const ground = weathering(air?.uniforms.airNoise, frame);
  const over = sceneSky(scene, world, rig, { sun: 3.45, rim: 2.76, fill: .93, probe: .76 },
    { distance: 4.9, air, frame });
  let photo: Reading | undefined;
  return {
    air, x, z, haze: over.haze, dress: ground.dress,
    watchSight(invalidate: () => void) {
      let seen = !!latestSky(id);
      return watchSky(() => {
        if (seen === !!latestSky(id)) return;
        seen = !seen;
        photo = undefined;
        invalidate();
      });
    },
    apply(t: number, reduced: boolean, held: boolean) {
      // Moving the lens cannot advance a held reading. Never keep a reading
      // after a loss of sight or a change of account.
      const visible = !!latestSky(id);
      if (held && photo && visible) return photo;
      const sky = skyNow(world, reduced);
      const look = over.apply(sky, reduced ? 0 : t, reduced);
      ground.apply(look, over.seconds);
      fall?.set(reduced ? 0 : look.fall, look.heading, look.ambient, look.gale);
      fall?.tick(t, reduced, over.seconds);
      if (scene.fog) scene.fog.color.copy(over.haze);
      const reading = { sky, look, seconds: over.seconds };
      photo = visible ? reading : undefined;
      return reading;
    },
  };
}
