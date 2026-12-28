/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import { paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { beat, biting, passage, repair, slide, wound } from '../architecture/factoryCycles';
import { face } from '../architecture/motionPlan';
import { ProductionLine, type ProcessPose } from '../architecture/stroke';
import type { WorkshopJob } from '../architecture/workshopJob';
import { factory } from './factoryStation';
import { pieces } from './repairPieces';
import { across, desk, towards } from './sectionDetails';
import { hoistY, hoistZ, jigY, jigZ, pressX, reelX, seams } from './factoryBearings';

const sides = [-1, 1], along: XYZ = [1, 0, 0], k = Math.SQRT1_2;
/** Without a reading the catalogue shows a hull repair. With no order the
 * fixture is empty and the tools stay back. */
const jobOf = (q: ProcessPose): WorkshopJob => q.job ?? 'hull';
const busy = (q: ProcessPose) => q.job !== null;

function fixture(line: ProductionLine) {
  const a = line.kit;
  line.fixed('jig', () => {
    a.box(p.carbon, [0, .098, jigZ], [.74, .028, .13]);
    for (const s of sides) {
      a.box(p.slate, [s * .3, .25, jigZ], [.07, .276, .1]);
      a.box(p.ochre, [s * .3, .25, jigZ + .0515], [.05, .24, .003]);
      a.box(p.cobalt, [s * .296, jigY, jigZ], [.1, .13, .13]);
      a.box(p.slate, [s * .296, jigY + .07, jigZ], [.08, .012, .1]);
      for (let n = 0; n < 4; n++) a.box(p.steel, [s * .296 - .03 + n * .02, jigY, jigZ + .0665], [.008, .09, .003]);
    }
    a.drum(p.steel, [.368, jigY, jigZ], .042, .044, .038, 16, across);
  });
  const pivot: XYZ = [0, jigY, jigZ], turn = (q: ProcessPose) => TAU * wound(q, repair.turn);
  line.turn('jig/plates', pivot, along, -Math.PI, Math.PI, turn, () => {
    for (const s of sides) {
      a.drum(p.steel, [s * .222, jigY, jigZ], .066, .032, .066, 20, across);
      a.drum(p.ochre, [s * .2415, jigY, jigZ], .03, .007, .03, 12, across);
      for (let n = 0; n < 4; n++) {
        const t = n * TAU / 4;
        a.box(p.carbon, [s * .209, jigY + .052 * Math.cos(t), jigZ + .052 * Math.sin(t)], [.01, .02, .016], [t, 0, 0]);
      }
    }
  });
  // Only the part of the order in hand has a size.
  for (const job of Object.keys(pieces) as WorkshopJob[])
    line.move('piece/' + job, { kind: 'turn', pivot, axis: along, low: -Math.PI, high: Math.PI }, (joint, q) => {
      if (busy(q) && jobOf(q) === job) joint.carry(pivot, along, turn(q), 0, 0, 0);
      else joint.transform(0, jigY, jigZ, 0);
    }, () => pieces[job](a));
}

const back = .07, rest = .032;
type Tool = { name: string; turn: number; way: 1 | -1; seam: 'rim' | 'top'; sleeve: number; long: number };
/** One welding tool. It slides along the seam and its rod holds the distance. */
function welder(line: ProductionLine, { name, turn, way, seam, sleeve, long }: Tool) {
  const a = line.kit, c = Math.cos(turn), s = Math.sin(turn), rot: XYZ = [turn, 0, 0], retract = seam === 'top' ? .055 : back;
  const on = (x: number, r: number, side = 0): XYZ => [x, jigY + r * c - side * s, jigZ + r * s + side * c];
  const x = (q: ProcessPose) => way * seams[jobOf(q)].run * repair.along(beat(q));
  const reach = (q: ProcessPose) => seams[jobOf(q)][seam] - rest + retract * (1 - (busy(q) ? repair.contact(beat(q)) : 0));
  const at = (q: ProcessPose): XYZ => [x(q), reach(q) * c, reach(q) * s];
  const far = seams.hull[seam] - rest + retract, span = seams.hull.run;
  slide(line, name + '/carriage', [-span, 0, 0], [span, 0, 0], q => [x(q), 0, 0], () => {
    // A split clamp leaves the rod free.
    for (const u of sides) a.box(p.slate, on(u * .019, sleeve), [.016, .024, .03], rot);
    for (const u of sides) a.box(p.slate, on(0, sleeve, u * .0195), [.054, .024, .009], rot);
    a.box(p.ochre, on(0, sleeve + .015, .02), [.03, .006, .012], rot);
    if (seam === 'top') a.box(p.brass, on(-.02, sleeve + .022), [.014, .022, .012], rot);
  });
  slide(line, name + '/torch', [-span, Math.min(0, far * c), Math.min(0, far * s)], [span, Math.max(0, far * c), Math.max(0, far * s)], at, () => {
    a.drum(p.brass, on(0, rest + .0115), .0025, .011, .0075, 10, rot);
    a.drum(p.steel, on(0, rest + .029), .0125, .024, .0125, 12, rot);
    a.drum(p.terra, on(0, rest + .05), .0165, .018, .0165, 12, rot);
    a.drum(p.frost, on(0, rest + .059 + (long - .059) / 2), .007, long - .059, .007, 10, rot);
  });
  line.move(name + '/spark', { kind: 'travel', low: [-span, -.2, -.2], high: [span, .2, .2] }, (joint, q) => {
    const lit = q.engaged * Number(busy(q)) * biting(repair.contact(beat(q))) * (.75 + .25 * Math.sin(17 * q.time));
    const [u, v, w] = at(q), h = on(0, rest + .0004);
    joint.transform(u, v + h[1] * (1 - lit), w + h[2] * (1 - lit), lit);
  }, () => {
    for (let n = 0; n < 5; n++) {
      const t = n * TAU / 5;
      a.beam(p.ice, on(0, rest + .0016), on(.024 * Math.sin(t), rest + .0016, .016 * Math.cos(t)), .0018, .0005, true, 4);
    }
  });
}

/** Two bars guide a carriage. Their ends rest on what the caller draws. */
function guides(a: Atelier, turn: number, sleeve: number, half: number) {
  const c = Math.cos(turn), s = Math.sin(turn);
  for (const u of sides) {
    const y = jigY + sleeve * c - u * .0285 * s, z = jigZ + sleeve * s + u * .0285 * c;
    a.beam(p.frost, [-half, y, z], [half, y, z], .004, .004, false, 8);
  }
}
const upper = -TAU / 8, lower = 3 * TAU / 8, clamp = .3;
function rails(line: ProductionLine) {
  const a = line.kit, high = { y: jigY + clamp * k, z: jigZ - clamp * k }, low = { y: jigY - clamp * k, z: jigZ + clamp * k };
  line.fixed('welderOne', () => {
    guides(a, upper, clamp, .246);
    for (const s of sides) {
      a.box(p.slate, [s * .24, .356, high.z], [.022, .544, .022]);
      a.box(p.carbon, [s * .24, .093, high.z], [.05, .018, .05]);
      a.box(p.slate, [s * .24, high.y, high.z], [.014, .024, .074], [-TAU / 8, 0, 0]);
    }
  });
  line.fixed('welderTwo', () => {
    guides(a, lower, clamp, .246);
    for (const s of sides) {
      a.box(p.slate, [s * .24, .15, low.z], [.022, .132, .022]);
      a.box(p.slate, [s * .24, low.y, low.z], [.014, .024, .074], [-TAU / 8, 0, 0]);
    }
    a.box(p.cobalt, [0, .096, low.z + .05], [.5, .024, .05]);
    for (let n = 0; n < 6; n++) a.box(p.slate, [-.2 + n * .08, .109, low.z + .05], [.05, .003, .03]);
  });
}

function tools(line: ProductionLine) {
  const a = line.kit, x = -.35, z = .3;
  line.fixed('toolRack', () => {
    a.box(p.carbon, [x, .098, z], [.17, .028, .07]);
    for (const s of sides) a.box(p.slate, [x + s * .078, .2, z - .02], [.012, .2, .016]);
    a.box(p.cobalt, [x, .235, z - .02], [.15, .12, .008]);
    a.box(p.ochre, [x, .301, z - .02], [.168, .01, .02]);
    // Spanners, a grinder and two spare nozzles at the height of a hand.
    for (let n = 0; n < 3; n++) {
      const u = x - .055 + n * .022, h = .05 + n * .012;
      a.box(p.frost, [u, .28 - h / 2, z - .013], [.006, h, .004]);
      a.box(p.frost, [u, .282 - h, z - .013], [.014, .01, .005]);
    }
    a.drum(p.terra, [x + .022, .25, z - .008], .015, .03, .015, 12, towards);
    a.drum(p.frost, [x + .022, .25, z + .009], .019, .003, .019, 16, towards);
    for (const n of [0, 1]) {
      a.drum(p.steel, [x + .05 + n * .016, .26, z - .01], .006, .034, .006, 10);
      a.drum(p.brass, [x + .05 + n * .016, .237, z - .01], .002, .012, .006, 8);
    }
    a.box(p.terra, [x - .035, .128, z + .005], [.07, .032, .045]);
    a.box(p.ochre, [x - .035, .1455, z + .005], [.03, .004, .008]);
    a.box(p.mint, [x + .042, .124, z + .005], [.06, .024, .045]);
  });
}

/** A flat plate folds along its length, then slides out in the same groove. */
const bend = .34, bed = .222, sheet = .0035, edge = .026, waiting = .2, bin = -.36, high = .7, probe = .012;
const fold = (t: number) => bend * passage(t, 1.9, 2.4);
/** The fold sinks between the shoulders while the plate still rests on them. */
const sunk = (angle: number) => edge * Math.tan(angle) + sheet / 2 * (1 / Math.cos(angle) - 1);
const middle = bed + sheet / 2 + .0004, inBin = .13;
const held = (angle: number) => middle - sunk(angle) + (sheet / 2 + probe) / Math.cos(angle) + .0004;
const head = (t: number) => high - (high - held(bend)) * (passage(t, 5, 5.8) - passage(t, 6, 7))
  - (high - held(bend) + middle - inBin) * (passage(t, 9.6, 10.6) - passage(t, 10.9, 11.8));
const trolley = (t: number) => waiting + (bin - waiting) * repair.carry(t);

function press(line: ProductionLine) {
  const a = line.kit, x = pressX, z = hoistZ;
  line.fixed('partPress', () => {
    a.box(p.carbon, [x, .1, z], [.17, .032, .124]);
    for (const s of sides) for (const v of sides) a.box(p.terra, [x + s * .066, .34, z + v * .055], [.022, .45, .014]);
    a.box(p.terra, [x, .575, z], [.17, .036, .124]);
    for (const s of sides) a.drum(p.steel, [x + s * .045, .618, z], .022, .05, .022, 14);
    // The groove runs on under the hoist.
    for (const v of sides) a.box(p.steel, [(x + .056 + waiting - .06) / 2, bed - .013, z + v * (edge + .006)], [x + .116 - waiting, .026, .012]);
    a.box(p.slate, [(x + .056 + waiting - .06) / 2, bed - .029, z], [x + .116 - waiting, .008, .076]);
    a.box(p.carbon, [x, .154, z], [.1, .076, .07]);
    a.box(p.carbon, [waiting - .03, .139, z], [.03, .11, .06]);
    a.lamp(p.amber, [x + .066, .52, z + .0635], [.01, .01, .003]);
  });
  const press = .11, crown = .557;
  const at = (q: ProcessPose): XYZ => {
    const t = beat(q);
    return [0, press * (1 - passage(t, .8, 1.9) + passage(t, 2.9, 3.6)) - sunk(fold(t)), 0];
  };
  const tip = middle + sheet / 2 + .0006;
  slide(line, 'partPress/ram', [0, -.02, 0], [0, press, 0], at, () => {
    for (const v of sides) a.box(p.ochre, [x, tip + .01 / Math.cos(bend) + .0162 * Math.sin(bend), z + v * .0162 * Math.cos(bend)], [.09, .02, .0322], [-v * bend, 0, 0]);
    a.box(p.ochre, [x, tip + .042, z], [.1, .036, .06]);
  });
  const foot = tip + .0605;
  line.move('partPress/rod', { kind: 'column', floor: foot }, (joint, q) => joint.stretch(1, crown, (crown - foot - at(q)[1]) / (crown - foot)),
    () => a.drum(p.frost, [x, (foot + crown) / 2, z], .016, crown - foot, .016, 12));
  for (const v of sides) {
    const pivot: XYZ = [x, middle, z], id = 'partPress/plate' + (v > 0 ? 'Front' : 'Back');
    line.move(id, { kind: 'turn', pivot, axis: along, low: -bend, high: bend, slide: { low: [bin - x, -.12, 0], high: [0, high, 0] } }, (joint, q) => {
      const t = beat(q), size = t < 13 ? 1 : t < 14 ? 1 - passage(t, 13, 13.6) : passage(t, 14.2, 15.2);
      const out = t < 14 ? waiting - x + (t > 5 ? trolley(Math.min(t, 11)) - waiting : 0) : 0;
      if (size < 1) return joint.transform((x + (t < 14 ? bin - x : 0)) * (1 - size) + (t < 14 ? (bin - x) * size : 0), (t < 14 ? inBin : middle) * (1 - size) + (t < 14 ? (inBin - middle) * size : 0), z * (1 - size), size);
      const angle = t < 14 ? fold(t) : 0, lift = t > 6 && t < 14 ? head(Math.min(t, 10.8)) - held(bend) : 0;
      joint.carry(pivot, along, -v * angle, t < 14 ? out * (t < 5 ? repair.out(t) : 1) : 0, lift - sunk(angle), 0);
    }, () => {
      a.box(p.pearl, [x, middle, z + v * .0195], [.09, sheet, .037]);
      a.box(p.ochre, [x + .03, middle + sheet / 2 + .0002, z + v * .0345], [.02, .0006, .006]);
    });
  }
}

function hoist(line: ProductionLine) {
  const a = line.kit, z = hoistZ, x = waiting;
  line.fixed('railHoist', () => {
    // One post stands on the deck, the other on the head of the press.
    a.box(p.terra, [-.445, .464, z], [.026, .76, .026]);
    a.box(p.carbon, [-.445, .093, z], [.044, .018, .06]);
    a.box(p.terra, [pressX, .718, z], [.026, .25, .026]);
    for (const v of sides) a.box(p.terra, [-.045, hoistY, z + v * .017], [.826, .034, .008]);
    for (const u of [-.445, pressX]) a.box(p.terra, [u, hoistY + .02, z], [.026, .008, .05]);
    // Formed plates wait here for the fixture.
    a.box(p.carbon, [bin, .09, z], [.13, .012, .1]);
    for (const v of sides) a.box(p.mint, [bin, .15, z + v * .045], [.13, .112, .006]);
    for (const s of sides) a.box(p.mint, [bin + s * .062, .15, z], [.006, .112, .084]);
    for (const v of sides) a.box(p.ochre, [bin, .209, z + v * .045], [.134, .006, .01]);
  });
  const reach = { low: [bin - x, 0, 0] as XYZ, high: [0, 0, 0] as XYZ }, at = (q: ProcessPose) => trolley(beat(q)) - x;
  slide(line, 'railHoist/trolley', reach.low, reach.high, q => [at(q), 0, 0], () => {
    a.box(p.ochre, [x, hoistY + .03, z], [.07, .02, .05]);
    a.box(p.slate, [x, hoistY - .004, z], [.05, .04, .02]);
    a.drum(p.steel, [x, hoistY - .036, z], .013, .024, .013, 12, across);
  });
  const top = hoistY - .0505;
  line.move('railHoist/cable', { kind: 'column', floor: .1 }, (joint, q) => {
    const low = head(beat(q)) + probe + .012, scale = (top - low) / (top - high);
    joint.cable(at(q), top, scale);
  }, () => a.beam(p.joint, [x, high, z], [x, top, z], .002, .002, false, 6));
  slide(line, 'railHoist/magnet', [bin - x, -.62, 0], [0, 0, 0], q => [at(q), head(beat(q)) - high, 0], () => {
    a.drum(p.terra, [x, high, z], probe, .07, probe, 14, across);
    a.box(p.slate, [x, high + probe + .003, z], [.03, .016, .014]);
  });
}

const third = { sleeve: .31, long: .29 }, reelR = .042, wireUp = .775;
function overhead(line: ProductionLine) {
  const a = line.kit, y = jigY + third.sleeve, wireX = reelX;
  line.fixed('welderThree', () => {
    guides(a, 0, third.sleeve, .246);
    a.box(p.terra, [0, y + .002, jigZ - .075], [.86, .036, .03]);
    for (const s of sides) {
      a.box(p.slate, [s * .24, y, jigZ - .024], [.014, .024, .088]);
      a.box(p.terra, [s * .42, .417, jigZ - .075], [.028, .666, .028]);
      a.box(p.carbon, [s * .42, .094, jigZ - .075], [.06, .02, .06]);
    }
  });
  welder(line, { name: 'welderThree', turn: 0, way: -1, seam: 'top', ...third });
  const axis: XYZ = [wireX, wireUp + reelR, jigZ], run = (q: ProcessPose) => -seams[jobOf(q)].run * repair.along(beat(q));
  line.fixed('wireFeed', () => {
    a.box(p.slate, [wireX, wireUp + .02, jigZ - .056], [.03, .07, .02]);
    a.drum(p.frost, [wireX, wireUp + reelR, jigZ - .0315], .008, .029, .008, 10, towards);
    a.drum(p.brass, [wireX, wireUp + reelR, jigZ + .0205], .012, .008, .012, 10, towards);
  });
  line.turn('wireFeed/reel', axis, face, -Math.PI, Math.PI, q => run(q) / (reelR - .002), () => {
    for (const v of sides) a.drum(p.ochre, [axis[0], axis[1], jigZ + v * .0125], reelR + .006, .004, reelR + .006, 18, towards);
    a.drum(p.brass, axis, reelR - .002, .02, reelR - .002, 18, towards);
    for (let n = 0; n < 3; n++) a.box(p.carbon, [axis[0] + .026 * Math.cos(n * TAU / 3), axis[1] + .026 * Math.sin(n * TAU / 3), jigZ + .0149], [.022, .008, .001], [0, 0, n * TAU / 3]);
  });
  line.move('wireFeed/wire', { kind: 'travel', low: [-.15, 0, 0], high: [.15, 0, 0] }, (joint, q) =>
    joint.stretch(0, wireX, 1 + run(q) / (-.029 - wireX)), () => a.beam(p.brass, [wireX, wireUp, jigZ], [-.029, wireUp, jigZ], .0016, .0016, false, 6));
}

export function buildRepairBay(level: number, a: Atelier) {
  const line = new ProductionLine(a, level);
  fixture(line);
  rails(line);
  welder(line, { name: 'welderOne', turn: upper, way: 1, seam: 'rim', sleeve: clamp, long: .285 });
  welder(line, { name: 'welderTwo', turn: lower, way: -1, seam: 'rim', sleeve: clamp, long: .285 });
  tools(line);
  if (level >= 2) {
    press(line);
    hoist(line);
  }
  if (level >= 3) overhead(line);
  desk(line, 'jig', [.33, .084, .33]);
  return line;
}
export const createRepairBay = factory('workshop', buildRepairBay);
