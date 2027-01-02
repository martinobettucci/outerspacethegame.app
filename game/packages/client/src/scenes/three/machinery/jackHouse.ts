/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/MOVEMENTS.md §32 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
import { Group } from 'three';
import { Atelier, disposeTree, paint as p, TAU, type XYZ } from '../atelier';
import { face, machineMotion } from '../architecture/motionPlan';
import { jackTracks, pileIds, pileX, pumpIds } from '../architecture/civicMotion';
import { ProductionLine, stroke } from '../architecture/stroke';
import { siteLamps } from '../sky/siteLamps';
import type { Actuator } from '../worksite/equipment';
import { towards } from './sectionDetails';

/** The room under the deck, opened from the front. One jack per plot grips
 * its pile and corrects the height; a pump per jack moves the ballast; the
 * cells behind them feed everything. */
const FLOOR = .072, RAIL = .74;

function jack(line: ProductionLine, i: number, x: number) {
  const a = line.kit, z = .06, id = pileIds[i]!;
  line.fixed(id, () => {
    // The pile passes through the floor. Its rack faces the reader.
    a.drum(p.slate, [x, .46, z], .038, .87, .038, 14);
    a.box(p.steel, [x, .47, z + .037], [.021, .79, .013]);
    for (let k = 0; k < 17; k++) a.box(k % 4 ? p.frost : p.ochre, [x, .125 + .043 * k, z + .046], [.031, .015, .013]);
    a.drum(p.carbon, [x, FLOOR + .024, z], .073, .049, .062, 16);
    a.box(p.steel, [x, FLOOR + .018, z], [.226, .036, .139]);
    for (const s of [-1, 1]) {
      a.drum(p.slate, [x + s * .083, .204, z], .027, .232, .027, 12);
      a.drum(p.ochre, [x + s * .083, .325, z], .032, .02, .032, 12);
      a.drum(p.brass, [x + s * .083, .108, z], .031, .016, .031, 12);
    }
  });
  // A correction holds, lifts, holds, then settles. Each pile has its turn.
  const track = jackTracks[i]!;
  // Only the exposed lengths of the pistons rise. The four cheeks
  // surround the pile and leave the full rack clear, even between teeth.
  line.move(id + '/rods', { kind: 'travel', low: [0,0,0], high: [0,.112,0], track },
    (joint, q) => joint.stretch(1, .335, 1 + stroke(track, q.time).y / .117), () => {
      for (const s of [-1, 1]) a.drum(p.pearl, [x + s * .083, .3935, z], .014, .117, .014, 12);
    });
  line.travel(id + '/yoke', track, () => {
    for (const s of [-1, 1]) {
      a.box(p.ochre, [x + s * .0795, .476, z], [.071, .048, .146]);
      a.box(p.brass, [x, .476, z + s * .064], [.088, .048, .018]);
    }
    a.box(p.terra, [x, .476, z + .079], [.09, .034, .012]);
    for (const s of [-1, 1]) a.box(p.steel, [x + s * .058, .522, z], [.026, .046, .074]);
  });
}

function pump(line: ProductionLine, i: number, x: number) {
  const a = line.kit, y = .186, z = .308, id = pumpIds[i]!;
  line.fixed(id, () => {
    a.box(p.slate, [x, FLOOR + .015, .317], [.197, .03, .186]);
    a.drum(p.mint, [x, y, .27], .07, .052, .07, 20, towards);
    a.drum(p.steel, [x, y, .234], .049, .05, .049, 16, towards);
    a.box(p.mint, [x, .118, .27], [.086, .066, .054]);
    a.beam(p.frost, [x + .052, y + .034, .262], [x + .118, y + .034, .262], .019, .019, false, 10);
    a.beam(p.frost, [x + .118, y + .053, .262], [x + .118, .058, .262], .018, .018, false, 10);
    a.box(p.glass, [x, .083, .417], [.176, .028, .009]);
    a.lamp(p.ice, [x - .066, .131, .3], [.021, .012, .008]);
  });
  const hub: XYZ = [x, y, z];
  line.turn(id + '/wheel', hub, face, -Math.PI, Math.PI, q => (i % 2 ? -1 : 1) * q.time * TAU / 3.7, () => {
    a.drum(p.brass, hub, .017, .022, .017, 12, towards);
    a.hoop(p.pearl, hub, .056, .007, [0, 0, 0]);
    for (let k = 0; k < 5; k++) {
      const t = k * TAU / 5;
      a.box(k ? p.frost : p.terra, [x + .032 * Math.cos(t), y + .032 * Math.sin(t), z], [.046, .012, .008], [0, 0, t]);
    }
  });
  line.flow(id, [x - .081, .083, .43], [x + .081, .083, .43], .012, .37 * i);
}

function cells(line: ProductionLine, count: number) {
  const a = line.kit, z = -.31, width = .3 + .2 * count;
  line.fixed('cellBank', () => {
    a.box(p.carbon, [0, FLOOR + .027, z], [width + .036, .054, .19]);
    for (let i = 0; i < 2 * count + 2; i++) {
      const x = (i - (2 * count + 1) / 2) * width / (2 * count + 2);
      a.box(i % 2 ? p.frost : p.pearl, [x, .352, z], [.088, .452, .158]);
      a.box(p.joint, [x, .352, z + .081], [.066, .386, .006]);
      for (let k = 0; k < 4; k++) {
        a.drum(p.cobalt, [x, .207 + .094 * k, z + .085], .024, .017, .024, 12, towards);
        a.lamp(p.blue, [x, .207 + .094 * k, z + .096], [.019, .007, .006]);
      }
    }
    a.box(p.brass, [0, .597, z + .02], [width, .025, .046]);
    for (const s of [-1, 1]) a.beam(p.terra, [s * width * .43, .597, z + .04], [s * width * .43, RAIL, -.13], .012);
    // The dial that tells how full the cells are read.
    a.drum(p.brass, [0, .673, z + .02], .068, .03, .068, 20, towards);
    a.drum(p.white, [0, .673, z + .038], .057, .006, .057, 20, towards);
    a.box(p.steel, [0, .62, z], [.036, .06, .03]);
  });
  const pin: XYZ = [0, .673, z + .048];
  line.turn('cellBank/needle', pin, face, -1.1, 1.1, q => 1.1 - 2.2 * q.pressure, () => {
    a.drum(p.black, pin, .008, .012, .008, 8, towards);
    a.box(p.terra, [0, .698, pin[2]], [.006, .044, .005]);
  });
}

export function createJackHouse(_seed: number, _crops?: unknown, level = 1, climate?: string): Actuator {
  const a = new Atelier(12, 3.8, climate), line = new ProductionLine(a, level);
  const count = Math.max(1, Math.min(3, Math.floor(level)));
  line.fixed('ballastDeck', () => {
    a.box(p.slate, [0, .017, 0], [.92, .034, .9]);
    a.box(p.carbon, [0, .053, -.05], [.9, .038, .76]);
    // The underside of the deck, cut away in front.
    for (const s of [-1, 1]) {
      a.box(p.steel, [s * .438, .41, -.38], [.034, .69, .044]);
      a.box(p.steel, [s * .438, RAIL, -.11], [.034, .052, .584]);
    }
    a.box(p.frost, [0, RAIL + .02, -.38], [.91, .06, .046]);
    a.box(p.frost, [0, RAIL + .02, -.2], [.91, .03, .034]);
    a.box(p.ochre, [0, RAIL - .018, .17], [.91, .03, .026]);
    for (let i = -3; i <= 3; i++) a.lamp(p.amber, [i * .122, RAIL - .038, .17], [.051, .011, .017]);
  });
  cells(line, count);
  for (let i = 0; i < count; i++) {
    jack(line, i, pileX(i, count));
    pump(line, i, pileX(i, count));
  }
  const base = a.finish('jack-house');
  line.attach(base);
  const group = new Group();
  group.name = 'jack-house';
  group.userData.poweredPlant = true;
  group.rotation.x = Math.PI / 2;
  group.add(base);
  const drive = machineMotion(base)!, lights = siteLamps(base);
  let live = true, elapsed = 0, before: number | undefined;
  return {
    group,
    tick(seconds, activity, still, _sky, frame) {
      if (!live) return;
      if (frame) {
        drive(frame, 0, still);
        lights(1, frame.activity);
        return;
      }
      const dt = before === undefined ? 0 : Math.max(0, Math.min(.1, seconds - before));
      before = seconds;
      const on = activity > 0;
      if (on && !still) elapsed += dt;
      // Without power the jacks hold where they are and the dial falls to zero.
      drive({ seconds: elapsed, phase: 0, pressure: on ? activity : 0, activity, engaged: on ? 1 : 0 }, 0, false);
      lights(1, activity);
    },
    dispose() {
      if (live) disposeTree(group);
      live = false;
    },
  };
}
