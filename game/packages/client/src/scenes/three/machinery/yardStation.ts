/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import { Group } from 'three';
import { recipeEngine } from '@atg/shared';
import { Atelier, disposeTree } from '../atelier';
import { BuildingDrive } from '../architecture/buildingDrive';
import { machineMotion } from '../architecture/motionPlan';
import { YardLine } from '../architecture/yardLine';
import type { YardFit, YardKey } from '../architecture/yardOrders';
import type { Crop } from '../crops';
import { siteLamps } from '../sky/siteLamps';
import type { Actuator } from '../worksite/equipment';
import { sleepers } from './serviceStation';

type Floor = (line: YardLine, fit: YardFit) => void;

/** Without an order even a study of a staffed building has bare seats.
 * Only fitted stock changes the solids. The live motor keeps its clock. */
export const assemblyFloor = (key: YardKey, layout: Floor) =>
  (seed: number, _crops?: readonly Crop[], level = 1, climate = 'temperate', recipe?: string | null,
    fit: YardFit = {}): Actuator => {
    const kit = new Atelier(12, 3.8, climate), line = new YardLine(kit, level);
    sleepers(kit, -.445, .455, 'yardDeck');
    layout(line, { ...fit, engine: recipeEngine(recipe) ?? fit.engine });
    const base = kit.finish(key + '-floor'), group = new Group();
    line.attach(base);
    group.name = key + '-station';
    group.userData.poweredPlant = true;
    group.rotation.x = Math.PI / 2;
    group.add(base);
    const run = machineMotion(base)!, lamps = siteLamps(base);
    const study = new BuildingDrive(seed / 4294967296);
    let live = true;
    lamps(0, 0);
    return {
      group,
      tick(seconds, load, held, sky, frame) {
        if (!live) return;
        const reading = frame ?? study.sample(seconds, load, held, { key }, undefined, {
          fit, load: fit.part || fit.article ? load : 0,
          main: fit.part && { speed: load }, bench: fit.article ? { speed: load } : undefined,
        });
        run(reading, 0, held);
        lamps(Math.max(0, -(sky?.sun.height ?? 0)), reading.activity);
      },
      dispose() {
        if (live) disposeTree(group);
        live = false;
      },
    };
  };
