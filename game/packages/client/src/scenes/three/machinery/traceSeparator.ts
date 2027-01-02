/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/ANIMATION.md §8 */
import { Group } from 'three';
import { BASIC_RESOURCES, GENERIC_MINE, type BasicResource } from '@atg/shared';
import { Atelier, disposeTree, paint as p, TAU, type XYZ } from '../atelier';
import { releaseAngle, sorterAngle } from '../architecture/genericMine';
import { BuildingDrive } from '../architecture/buildingDrive';
import { ease, machineMotion } from '../architecture/motionPlan';
import { ProductionLine } from '../architecture/stroke';
import { siteLamps } from '../sky/siteLamps';
import type { Actuator } from '../worksite/equipment';
import { across } from './sectionDetails';
import { sleepers } from './serviceStation';
import { gasTint, mineral, oreCuts } from './mineMaterials';
import { separatorX, separatorY as y, separatorZ as z } from './sectionBearings';

const count = BASIC_RESOURCES.length, lip = .245, spout = .328, lane = .203;
const axle: XYZ = [1, 0, 0];

/** Open the horizontal drum behind the twelve outlets. The holes in
 * the rotating sleeve form a helix. The next hole reaches the bottom
 * exactly when the distributor outside reaches that receiver. */
function drum(line: ProductionLine) {
  const a = line.kit;
  line.fixed('head/frame', () => {
    for (const s of [-1, 1]) {
      const x = .415 * s;
      a.box(p.carbon, [x, .108, z], [.067, .048, .399]);
      for (const side of [-1, 1]) {
        a.beam(p.pearl, [x, .132, z + side * .158], [x, y, z], .024, .018, false, 8);
        a.beam(p.steel, [x, .338, z + side * .109], [x, .338, z], .009);
      }
      a.box(p.terra, [x, y, z], [.052, .137, .134]);
      a.drum(p.brass, [x, y, z], .058, .064, .058, 16, across);
      a.drum(p.slate, [s * .451, y, z], .039, .008, .039, 12, across);
      a.box(p.steel, [x, .388, .058], [.033, .019, .372]);
      a.box(p.ochre, [x, .243, .21], [.031, .318, .041]);
      a.lamp(p.ice, [x, .388, .247], [.026, .015, .006]);
    }
    // A cut half-shell covers only the back. Its tangent plates
    // leave the complete rotating envelope free.
    for (let k = -5; k <= 5; k++) {
      const t = k * TAU / 24;
      a.box(k % 2 ? p.steel : p.slate, [0, y + .178 * Math.sin(t), z - .178 * Math.cos(t)],
        [.827, .049, .008], [t, 0, 0]);
    }
    for (const x of [-.39, .39]) {
      a.box(p.steel, [x, .414, z - .178], [.029, .652, .029]);
      a.box(p.ochre, [x, .731, z - .123], [.031, .022, .134]);
    }
    a.box(p.carbon, [0, .74, z - .125], [.81, .035, .149]);
    for (let i = 0; i < 8; i++) {
      a.box(p.frost, [-.35 + .1 * i, .774, z - .121], [.085, .033, .128]);
      a.lamp(p.amber, [-.35 + .1 * i, .772, z - .054], [.053, .009, .006]);
    }
    a.box(p.slate, [0, .383, .056], [.813, .019, .364]);
  });
  line.turn('head/rotor', [0, y, z], axle, -Math.PI, Math.PI, sorterAngle, () => {
    a.drum(p.carbon, [0, y, z], .065, .766, .065, 18, across);
    for (let i = 0; i < count; i++) {
      const t = TAU * i / count, x = separatorX(i, count);
      a.drum(p.steel, [x, y, z], .105, .056, .105, 16, across);
      a.drum(i % 2 ? p.terra : p.brass, [x - .027, y, z], .138, .006, .138, 20, across);
      // A radial port at -t about X starts at (-cos t, sin t).
      for (let k = 0; k < 6; k++) {
        const angle = t + k * TAU / 6;
        a.box(k ? p.slate : p.ochre, [x, y - .122 * Math.cos(angle), z + .122 * Math.sin(angle)],
          [.046, .045, .026], [-angle, 0, 0]);
      }
      a.box(p.joint, [x, y - .146 * Math.cos(t), z + .146 * Math.sin(t)], [.031, .005, .021], [-t, 0, 0]);
    }
  });
}

function receiver(line: ProductionLine, item: BasicResource, i: number) {
  const a = line.kit, x = separatorX(i, count), at = TAU * i / count;
  const gas = item === 'hydrogen' || item === 'oxygen' || item === 'deuterium';
  const colour = gas ? gasTint[item] : oreCuts[item][0];
  line.fixed('bins/receiver', () => {
    a.box(p.carbon, [x, .101, lane], [.061, .034, .187]);
    a.drum(p.steel, [x, .129, lane], .03, .024, .026, 10);
    if (gas) {
      a.drum(colour, [x, .184, lane], .025, .086, .025, 12);
      for (const v of [.153, .208]) a.drum(p.brass, [x, v, lane], .028, .01, .028, 10);
      a.drum(p.frost, [x, .229, lane], .024, .013, .012, 10);
    } else {
      a.box(p.slate, [x, .185, lane - .024], [.054, .089, .009]);
      for (const s of [-1, 1]) a.box(p.frost, [x + s * .025, .188, lane], [.006, .095, .044]);
      for (let k = 0; k < 3; k++) mineral(a, oreCuts[item], [x, .141 + .028 * k, lane], .69);
    }
    a.drum(p.brass, [x, .24, lane], .026, .01, .026, 8);
    a.box(colour, [x, .124, .291], [.049, .026, .008]);
    a.box(p.frost, [x, .117, .274], [.057, .011, .036]);
  });
  line.fixed('outlet/mouth', () => {
    a.drum(p.brass, [x, .343, lane], .02, .03, .025, 12);
    a.drum(p.slate, [x, .366, lane], .026, .016, .026, 10);
    a.beam(p.steel, [x, .396, z], [x, .396, lane], .010);
    a.box(p.terra, [x, .396, z], [.042, .016, .04]);
    a.box(p.pearl, [x, .338, .252], [.06, .08, .019]);
    a.lamp(colour, [x, .34, .263], [.034, .052, .004]);
  });
  line.move('bins/stream' + i, { kind: 'column', floor: lip }, (joint, q) => {
    const d = sorterAngle(q) - at;
    const gap = Math.abs(d - TAU * Math.round(d / TAU));
    joint.stretch(1, lip, q.engaged * ease(1 - gap / releaseAngle));
  }, () => a.drum(colour, [x, (spout + lip) / 2, lane], .01, spout - lip, .01, 8, undefined, true));
}

export function createTraceSeparator(seed: number, _crops?: unknown, _level?: number, climate?: string): Actuator {
  const a = new Atelier(12, 3.8, climate), plan = new ProductionLine(a, GENERIC_MINE.level);
  sleepers(a, -.329, .318);
  drum(plan);
  BASIC_RESOURCES.forEach((item, i) => receiver(plan, item, i));
  const group = new Group();
  group.name = 'trace-separator';
  group.rotation.x = Math.PI / 2;
  const base = a.finish('receivers');
  base.userData.poweredPlant = true;
  group.add(base);
  plan.attach(group);
  const step = machineMotion(group)!, lights = siteLamps(group);
  let live = true, study: BuildingDrive | undefined;
  return {
    group,
    tick(seconds, load, still, sky, frame) {
      if (!live) return;
      const reading = frame ?? (study ??= new BuildingDrive(seed / 4294967296)).sample(seconds, load, still);
      step(reading, 0, still);
      lights(Math.max(0, -(sky?.sun.height ?? 0)), reading.activity);
    },
    dispose() {
      if (live) disposeTree(group);
      live = false;
    },
  };
}
