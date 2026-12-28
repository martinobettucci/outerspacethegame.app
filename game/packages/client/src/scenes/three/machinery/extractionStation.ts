/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { Group } from 'three';
import { Atelier, disposeTree, paint as p } from '../atelier';
import { BuildingDrive, type LineSupply } from '../architecture/buildingDrive';
import { machineMotion } from '../architecture/motionPlan';
import { build as buildPit } from '../architecture/mine';
import { build as buildWell } from '../architecture/gasworks';
import { build as buildFarm } from '../architecture/farm';
import { siteLamps } from '../sky/siteLamps';
import { cropsOf, type Crop } from '../crops';
import type { Actuator } from '../worksite/equipment';

/** Open the equipment on the second pad. The same paths, clearances,
 * labels and casting roles survive the change to the deck's Z-up frame. */
const station = (plan: 'pit' | 'well' | 'farm') =>
  (seed: number, crops?: readonly Crop[], level = 1, climate = 'temperate', recipe?: string | null): Actuator => {
    if (plan === 'farm') crops ??= cropsOf({ key: 'farm', recipe: recipe ?? null });
    const kit = new Atelier(16, 3.8, climate);
    kit.mark('foundation', () => {
      kit.box(p.carbon, [0, .032, 0], [.905, .064, .884]);
      kit.box(p.slate, [0, .074, 0], [.92, .02, .91]);
      for (const x of [-.446, .446]) {
        kit.box(p.ochre, [x, .083, 0], [.01, .002, .88]);
        for (let i = 0; i < 13; i++)
          kit.box(p.joint, [x, .084, -.412 + .068 * i], [.011, .001, .026]);
      }
    });
    const line = plan === 'pit' ? buildPit(level, kit, recipe?.slice(8), true)
      : plan === 'well' ? buildWell(level, kit, recipe?.slice(8) ?? 'hydrogen', true)
        : buildFarm(level, kit, crops, true);
    const base = kit.finish(plan + '-cutaway');
    line.attach(base, crops);
    const group = new Group();
    group.name = plan + '-station';
    group.userData.poweredPlant = true;
    group.rotation.x = Math.PI / 2;
    group.add(base);
    const run = machineMotion(base)!, lamps = siteLamps(group);
    let study: BuildingDrive | undefined, local: LineSupply | undefined, live = true;
    // The catalogue can supply a list without rates. Give the working
    // lines equal shares of its demonstration load on the same drive.
    function serve(rows: readonly Crop[]) {
      local = { key: 'farm', lines: rows.map(({ food, works }) =>
        ({ recipe: food, on: works })) };
    }
    return {
      group,
      serve: plan === 'farm' ? serve : undefined,
      tick(seconds, load, held, sky, frame) {
        if (!live) return;
        if (!frame && !local && crops) serve(crops);
        const reading = frame ?? (study ??= new BuildingDrive(seed / 4294967296)).sample(seconds, load, held, local);
        run(reading, 0, held);
        lamps(Math.max(0, -(sky?.sun.height ?? 0)), reading.activity);
      },
      dispose() {
        if (live) disposeTree(group);
        live = false;
      },
    };
  };

export const createPit = station('pit');
export const createWell = station('well');
export const createFarm = station('farm');
