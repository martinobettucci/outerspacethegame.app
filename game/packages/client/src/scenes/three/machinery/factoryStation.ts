/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import { Group } from 'three';
import type { BuildingKey } from '@atg/shared';
import { Atelier, disposeTree } from '../atelier';
import { BuildingDrive } from '../architecture/buildingDrive';
import { machineMotion } from '../architecture/motionPlan';
import type { ProductionLine } from '../architecture/stroke';
import { siteLamps } from '../sky/siteLamps';
import type { Crop } from '../crops';
import type { Actuator } from '../worksite/equipment';
import { sleepers } from './serviceStation';

type Section = (level: number, kit: Atelier, recipe?: string | null) => ProductionLine;

/** The deck, the mount and the motor of an opened factory. The process itself
 * stays in the module of its building. Coordinates are Y-up, fifteen metres
 * to the unit, like the other sections. */
export const factory = (key: BuildingKey, build: Section, deckPart?: string) =>
  (seed: number, _crops?: readonly Crop[], level = 1, climate = 'temperate', recipe?: string | null): Actuator => {
    const kit = new Atelier(12, 3.8, climate);
    sleepers(kit, -.44, .455);
    const line = build(level, kit, recipe);
    const base = kit.finish(key + '-cutaway');
    if (deckPart) base.userData.deckPart = deckPart;
    line.attach(base);
    const group = new Group();
    group.name = key + '-station';
    group.userData.poweredPlant = true;
    group.rotation.x = Math.PI / 2;
    group.add(base);
    const run = machineMotion(base)!, lamps = siteLamps(group);
    let study: BuildingDrive | undefined, live = true;
    return {
      group,
      tick(seconds, load, held, sky, frame) {
        if (!live) return;
        const reading = frame ?? (study ??= new BuildingDrive(seed / 4294967296)).sample(seconds, load, held);
        run(reading, 0, held);
        lamps(Math.max(0, -(sky?.sun.height ?? 0)), reading.activity);
      },
      dispose() {
        if (live) disposeTree(group);
        live = false;
      },
    };
  };
