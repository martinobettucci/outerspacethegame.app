/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §§14.107, 14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
import * as T from 'three';
import type { lights } from '../scenes/three/atelier';
import { seedOf } from '../scenes/three/atelier';
import { airPass } from '../scenes/three/sky/airPass';
import { sceneSky } from '../scenes/three/sky/sceneSky';
import { skyNow } from '../scenes/three/sky/skyClock';
import { weathering } from '../scenes/three/sky/weathering';
import { downpour } from '../scenes/three/weather';
import { fieldClimate, fieldGrid, type BattleField } from './battleField';

/** [TUNE] Full daylight of each field. The hour and the weather take their part from it. */
const DAYLIGHT = {
  hover: { sun: 4.6, rim: 1.7, fill: 1.35, probe: 0.62 },
  landing: { sun: 4.9, rim: 1.5, fill: 1.05, probe: 0.62 },
} as const;

/** The sky of the colony over a fight on its ground: same function, same hour,
 * same weather. A field without a known climate has none, and keeps its studio light. */
export function fieldSky(field: BattleField, range: 'hover' | 'landing') {
  const climate = fieldClimate(field.terrain), artificial = !!field.terrain?.artificial;
  if (!climate) return undefined;
  const grid = fieldGrid(field.terrain), world = { id: field.id, climate, artificial };
  const frame = new T.Matrix4();
  const air = artificial ? undefined : airPass(Math.max(grid.cols, grid.rows) / 2, frame);
  const fall = artificial ? undefined : downpour(grid.cols, grid.rows, seedOf(field.id), climate);
  const ground = weathering(air?.uniforms.airNoise, frame);
  return {
    air,
    dress: ground.dress,
    /** Starts over a colony that stands in `plots`, a group with its own scale. */
    over(scene: T.Scene, rig: ReturnType<typeof lights>, plots: T.Object3D) {
      const sky = sceneSky(scene, world, rig, DAYLIGHT[range], { distance: 15, air, frame });
      if (fall) plots.add(fall.root);
      return (seconds: number, still: boolean) => {
        const now = skyNow(world, still);
        plots.updateWorldMatrix(true, false);
        frame.copy(plots.matrixWorld).invert();
        const look = sky.apply(now, seconds, still);
        ground.apply(look, sky.seconds);
        fall?.set(still ? 0 : look.fall, now.wind.heading, look.ambient, look.gale);
        fall?.tick(seconds, still, sky.seconds);
        if (scene.background instanceof T.Color) scene.background.copy(sky.haze);
        return { look, heading: now.wind.heading, seconds: sky.seconds };
      };
    },
  };
}
