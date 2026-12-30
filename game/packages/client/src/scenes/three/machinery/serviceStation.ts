/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { Group } from 'three';
import { Atelier, disposeTree, paint as p, type XYZ } from '../atelier';
import { BuildingDrive } from '../architecture/buildingDrive';
import { machineMotion } from '../architecture/motionPlan';
import { siteLamps } from '../sky/siteLamps';
import { dayShare } from '../sky/skyLook';
import type { Crop } from '../crops';
import type { Actuator } from '../worksite/equipment';

type Section = (kit: Atelier, level: number) => { attach(model: Group): void };

// Only the mount and the connection to the site's motor are common.
// Keep each process in its own loadable module. Coordinates are Y-up.
export const station = (key: 'residential' | 'depot' | 'warehouse', build: Section) =>
  (seed: number, _crops?: readonly Crop[], level = 1, climate = 'temperate'): Actuator => {
    const kit = new Atelier(12, 3.8, climate);
    const line = build(kit, level);
    const base = kit.finish(key + '-section');
    line.attach(base);
    base.userData.evening = key === 'residential';
    const group = new Group();
    group.name = key + '-station';
    group.userData.poweredPlant = true;
    group.rotation.x = Math.PI / 2;
    group.add(base);
    const run = machineMotion(base)!, lamps = siteLamps(base);
    let study: BuildingDrive | undefined, live = true;
    return {
      group,
      tick(seconds, load, held, sky, frame) {
        if (!live) return;
        const reading = frame ?? (study ??= new BuildingDrive(seed / 4294967296)).sample(seconds, load, held, { key });
        run(reading, 0, held);
        lamps(1 - dayShare(sky?.sun.height ?? .4), reading.activity);
      },
      dispose() {
        if (live) disposeTree(group);
        live = false;
      },
    };
  };

// Each section is held above the service deck by two isolation beams,
// cut through at the front. One local unit represents fifteen metres.
export function sleepers(a: Atelier, back: number, front: number, name = 'foundation') {
  a.mark(name, () => {
    for (const x of [-.361,.361]) {
      for (const z of [back+.055,front-.055]) {
        a.box(p.joint, [x,.013,z], [.118,.026,.103]);
        a.box(p.brass, [x,.028,z], [.105,.004,.09]);
      }
      a.box(p.carbon, [x,.049,(back+front)/2], [.058,.038,front-back]);
      for (const side of [-1,1]) {
        a.box(p.steel, [x, .049+side*.015, (back+front)/2], [.084,.008,front-back]);
        a.drum(p.brass, [x+side*.019,.049,front+.002], .005,.004,.005,6,[Math.PI/2,0,0]);
      }
    }
    a.box(p.slate, [0,.0765,(back+front)/2], [.91,.015,front-back]);
    a.box(p.ochre, [0,.076,front+.002], [.91,.005,.004]);
  });
}

/** A 1.74 m resident or operator. Both soles are on the given deck.
 * The resident faces the open side. The two operators face the desk. */
export function person(a: Atelier, [x,y,z]: XYZ, helmet: boolean) {
  const d = helmet ? -1 : 1, coat = helmet ? p.ochre : p.mint;
  const skin = 0xba795a;
  for (const s of [-1,1]) {
    const hip = x+s*.007, foot = x+s*.009, lead = z+s*.004;
    a.box(p.black,[foot,y+.004,lead+d*.003],[.012,.008,.021]);
    a.beam(p.cobalt, [foot,y+.008,lead], [hip,y+.054,z], .005, .007, false, 8);
    const elbow: XYZ = [x+s*.021,y+.068,z+d*.005];
    const wrist: XYZ = [x+s*.016,y+(helmet ? .078 : .051),z+d*(helmet ? .026 : .01)];
    a.beam(coat,[x+s*.013,y+.086,z],elbow,.0057,.0048,false,8);
    a.beam(coat,elbow,wrist,.0048,.004,false,8);
    a.drum(helmet ? p.carbon : skin,wrist,.0047,.008,.004,8);
  }
  a.drum(coat,[x,y+.069,z],.0145,.037,.016,8);
  a.drum(p.black,[x,y+.056,z],.0155,.004,.0155,8);
  a.drum(helmet ? p.ice : p.frost,[x,y+.078,z],.016,.005,.016,8);
  a.drum(skin,[x,y+.091,z],.006,.01,.006,8);
  a.drum(skin,[x,y+.101,z],.009,.017,.01,10);
  a.drum(helmet ? p.amber : p.joint,[x,y+.112,z],helmet ? .012 : .0105,.008,.007,10);
  if (helmet) {
    a.box(p.amber,[x,y+.109,z-.006],[.025,.003,.021]);
    a.box(p.glass,[x,y+.103,z-.01],[.018,.006,.003]);
  } else a.box(p.joint,[x,y+.104,z-.008],[.014,.016,.005]);
}
