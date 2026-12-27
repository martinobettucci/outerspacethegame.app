/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/DESIGN_SYSTEM_APP.md §§14.138, 14.143–14.145 | docs/MOVEMENTS.md §§30–31 | docs/VARIANTS.md */
import { Group } from 'three';
import { worldSky } from '@atg/shared';
import { Atelier, disposeTree, paint as p } from '../atelier';
import * as solar from '../architecture/solarField';
import * as wind from '../architecture/windTurbine';
import { skyDrive } from '../architecture/skyDrive';
import { siteLamps } from '../sky/siteLamps';
import type { Actuator } from '../worksite/equipment';

/** The exposed machine on the inspection bench has the actual level's
 * bearings and foils. The docking adapter expects Z up. */
function machine(design: typeof wind | typeof solar, level: number, climate?: string): Actuator {
  const a = new Atelier(10, 3.55, climate);
  a.drum(p.slate, [0, .04, 0], .352, .08, .339, 12);
  a.drum(p.ochre, [0, .08, 0], .335, .012, .335, 12);
  design.build(level, a);
  const base = a.finish('generator-bench', true);
  base.add(design.assembly(level, new Atelier(10, 3.55, climate), true));
  const group = new Group();
  group.userData.skyMachine = true;
  group.name = 'sky-machine';
  group.rotation.x = Math.PI / 2;
  group.add(base);
  const drive = skyDrive(base)!;
  const lights = siteLamps(group);
  return {
    group,
    tick(seconds, activity, still, picture) {
      // The isolated yard study has no world. Its light never reaches a
      // player's reading. Both live machines receive the colony's picture.
      const sky = picture ?? worldSky({ id: 'yard', seed: 'yard', artificial: false, climate: 'temperate' }, seconds * 1000, 3600);
      drive(seconds, sky, activity, still);
      lights(Math.max(0, -sky.sun.height), activity);
    },
    dispose() { disposeTree(group); },
  };
}

export const createTracker = (_seed: number, _crops?: unknown, level = 1, climate?: string) =>
  machine(solar, level, climate);
export const createRotor = (_seed: number, _crops?: unknown, level = 1, climate?: string) =>
  machine(wind, level, climate);
