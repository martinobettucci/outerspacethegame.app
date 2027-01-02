/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §05 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import type { CrystalResource } from '@atg/shared';
import { paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { batch, beat, cellsOf, crystalOf, cuts, cycle, grow, hold, length, slide } from '../architecture/factoryCycles';
import { face, up } from '../architecture/motionPlan';
import { ProductionLine, type ProcessPose } from '../architecture/stroke';
import { crystal } from './crystalShape';
import { factory } from './factoryStation';
import { across, cell, desk, towards } from './sectionDetails';
import { fillX, fillY, fillZ, flareX, flareZ, stillAX, stillAZ, stillBX, stillBZ, vatX, vatZ } from './factoryBearings';

const sides = [-1, 1];
type Pipe = readonly XYZ[];
const pipe = (a: Atelier, c: number, points: Pipe, r: number) => {
  for (let i = 1; i < points.length; i++) a.beam(c, points[i - 1]!, points[i]!, r, r, false, 8);
  for (const at of points.slice(1, -1)) a.ball(c, at, [r * 1.12, r * 1.12, r * 1.12]);
};
/** Plates of an open shell. The working side stays free. */
function shell(a: Atelier, [x, y, z]: XYZ, r: number, h: number, colour: (i: number) => number, thick = .009, half = 6, step = TAU / 20) {
  for (let i = -half; i <= half; i++) {
    const t = i * step;
    a.box(colour(i), [x + r * Math.sin(t), y, z - r * Math.cos(t)], [2 * r * Math.tan(step / 2), h, thick], [0, -t, 0]);
  }
}

const floor = .17, vatR = .112, vatTop = .42;
function dissolver(line: ProductionLine, kind: CrystalResource) {
  const a = line.kit, { body, tip } = cuts[kind], x = vatX, z = vatZ;
  line.fixed('dissolver', () => {
    a.drum(p.carbon, [x, .1, z], .125, .032, .118, 16);
    for (let k = 0; k < 4; k++) {
      const t = TAU * (k + .5) / 4;
      a.beam(p.slate, [x + .1 * Math.sin(t), .11, z + .1 * Math.cos(t)], [x + .098 * Math.sin(t), floor, z + .098 * Math.cos(t)], .009, .009, false, 6);
    }
    a.drum(p.steel, [x, floor - .012, z], .06, .024, .116, 18);
    shell(a, [x, (floor + vatTop) / 2, z], vatR + .005, vatTop - floor, i => Math.abs(i) === 6 ? p.ochre : p.pearl);
    shell(a, [x, vatTop, z], vatR + .008, .014, () => p.brass, .016);
    shell(a, [x, .25, z], vatR + .015, .034, () => p.cobalt, .012, 5);
    // Drive bridge over the open vessel.
    for (const s of sides) a.box(p.slate, [x + s * .122, .37, z - .04], [.014, .52, .018]);
    a.box(p.slate, [x, .634, z - .04], [.258, .02, .03]);
    a.box(p.terra, [x, .622, z - .012], [.05, .036, .05]);
    a.drum(p.steel, [x, .668, z - .012], .024, .05, .024, 14);
    a.lamp(p.amber, [x + .05, .634, z - .024], [.016, .008, .004]);
    a.box(p.glass, [x + .0, floor + .012, z + .1], [.09, .024, .006]);
  });
  // Broth in the back half. The crystal and the stirrer stay in plain sight.
  line.fixed('dissolver/broth', () => {
    a.drum(body, [x, floor + .02, z], .104, .04, .104, 18);
    a.drum(tip, [x, floor + .0405, z], .1, .003, .1, 18);
  });
  const shaft: XYZ = [x, .4, z - .012];
  line.turn('dissolver/stirrer', shaft, up, -Math.PI, Math.PI, q => TAU * q.time / 3.2, () => {
    a.drum(p.frost, [x, .415, shaft[2]], .006, .37, .006, 10);
    for (const y of [.242, .3]) for (let k = 0; k < 2; k++) {
      const t = k * Math.PI + (y > .27 ? Math.PI / 2 : 0);
      a.box(p.frost, [x + .028 * Math.cos(t), y, shaft[2] + .028 * Math.sin(t)], [.048, .02, .005], [0, -t, .3]);
    }
    a.drum(p.ochre, [x, .588, shaft[2]], .012, .02, .012, 8);
  });
  const lift = .13, cx = x, cz = z + .072, foot = .222;
  line.fixed('crystalCup', () => {
    a.box(p.slate, [x - .09, .3305, z + .118], [.014, .493, .014]);
    a.box(p.ochre, [x - .09, .572, z + .111], [.018, .014, .03]);
    a.drum(p.brass, [x - .09, .092, z + .118], .02, .016, .02, 10);
  });
  slide(line, 'crystalCup', [0, 0, 0], [0, lift, 0], q => [0, lift * (1 - batch.dip(beat(q))), 0], () => {
    a.box(p.terra, [x - .09, foot + .16, cz + .05], [.026, .034, .034]);
    a.box(p.steel, [cx - .045, foot + .17, cz + .03], [.084, .008, .01]);
    for (const s of sides) {
      a.beam(p.steel, [cx + s * .03, foot + .166, cz + .004], [cx + s * .03, foot - .002, cz + .004], .0028, .0028, false, 6);
    }
    a.box(p.steel, [cx, foot + .167, cz + .01], [.068, .006, .02]);
    a.box(p.brass, [cx, foot - .003, cz], [.068, .005, .05]);
  });
  // A fresh crystal takes the place of the one that has gone into the liquid.
  const seat: XYZ = [cx, foot, cz];
  grow(line, 'crystalCup/crystal', seat, q => 1 - .72 * batch.dissolved(beat(q)), () => crystal(a, kind, seat, .027, .135), {
    low: [0, 0, 0], high: [0, lift, 0], at: q => [0, lift * (1 - batch.dip(beat(q))), 0],
  });
}

/** One open column. Vapour climbs through the plates, liquid steps down. */
function still(line: ProductionLine, name: 'stillA' | 'stillB', [x, z]: readonly [number, number], r: number, top: number, count: number, kind: CrystalResource) {
  const a = line.kit, { body, tip } = cuts[kind], base = .18, gap = (top - base - .05) / count;
  line.fixed(name, () => {
    a.drum(p.carbon, [x, .098, z], r + .024, .028, r + .02, 16);
    for (let k = 0; k < 4; k++) {
      const t = TAU * (k + .5) / 4;
      a.box(p.slate, [x + r * .86 * Math.sin(t), .134, z + r * .86 * Math.cos(t)], [.014, .046, .014]);
    }
    a.drum(p.steel, [x, base - .012, z], r * .7, .024, r + .004, 18);
    shell(a, [x, (base + top) / 2, z], r + .0045, top - base, i => Math.abs(i) === 6 ? p.ochre : p.pearl);
    for (let k = 0; k < 3; k++) shell(a, [x, base + .03 + k * (top - base - .06) / 2, z], r + .011, .012, () => p.brass, .012);
    a.ball(p.pearl, [x, top, z], [r + .008, r * .62, r + .008], false, true);
    a.drum(p.brass, [x, top + r * .6, z], .02, .02, .02, 10);
    a.drum(body, [x, base + .012, z], r - .002, .024, r - .002, 18);
    a.drum(tip, [x, base + .0255, z], r - .004, .003, r - .004, 18);
    for (let k = 0; k < count; k++) {
      const y = base + .06 + k * gap, s = k % 2 ? 1 : -1;
      a.drum(p.frost, [x, y, z], r - .001, .005, r - .001, 18);
      a.drum(tip, [x, y + .005, z], r - .006, .005, r - .006, 18, undefined, false);
      a.box(p.steel, [x + s * (r - .012), y + .011, z + .014], [.004, .02, r * .9]);
      // The downcomer of this plate ends above the next one.
      if (k) a.box(body, [x - s * (r - .0045), y - gap / 2 + .004, z + .012], [.004, gap - .014, r * .5]);
      for (let n = 0; n < 5; n++) {
        const t = -.9 + n * .45, d = r * .58;
        a.drum(p.brass, [x + d * Math.sin(t), y + .01, z + d * Math.cos(t)], .0055, .007, .004, 8);
      }
    }
  });
  // Bubbles leave a plate, rise to the one above, then begin again.
  for (let k = 0; k < count - 1; k++) {
    const y = base + .06 + k * gap + .016, rise = gap - .027;
    line.move(name + '/bubble' + k, { kind: 'travel', low: [0, 0, 0], high: [0, rise, 0] }, (j, q) => {
      const u = (q.time / 2 + k * .37) % 1, s = q.engaged * Math.min(1, 5 * u, 5 * (1 - u));
      j.transform(x * (1 - s), y * (1 - s) + rise * u, z * (1 - s), s);
    }, () => {
      for (let n = 0; n < 4; n++) {
        const t = -.68 + n * .45, d = r * .58, w = .0062 - .0009 * (n % 2);
        a.ball(p.frost, [x + d * Math.sin(t), y + .004 * (n % 2), z + d * Math.cos(t)], [w, w, w]);
      }
    });
  }
}

function piping(line: ProductionLine, tops: readonly [number, number]) {
  const a = line.kit;
  line.fixed('stillA/lines', () => {
    pipe(a, p.brass, [[vatX + .04, vatTop + .03, vatZ - .15], [vatX + .04, .47, stillAZ], [stillAX - .09, .47, stillAZ]], .011);
    pipe(a, p.brass, [[vatX + .04, vatTop - .04, vatZ - .108], [vatX + .04, vatTop + .03, vatZ - .15]], .011);
    // The head of the first column feeds the foot of the second one.
    const lane = -.385;
    pipe(a, p.terra, [[stillAX, tops[0] + .065, stillAZ], [stillAX, tops[0] + .085, stillAZ - .03], [stillAX, tops[0] + .02, lane], [stillAX, .24, lane],
      [stillBX, .24, lane], [stillBX, .24, stillBZ - .07]], .011);
  });
}

/** A tall vessel with a window. Its level is a volume that is really drawn. */
function tank(line: ProductionLine, name: string, [x, z]: readonly [number, number], r: number, h: number, colour: number, level: (q: ProcessPose) => number) {
  const a = line.kit, base = .13;
  line.fixed(name, () => {
    a.drum(p.carbon, [x, .1, z], r + .01, .032, r + .006, 14);
    a.drum(p.steel, [x, base - .008, z], r + .005, .016, r + .005, 18);
    shell(a, [x, base + h / 2, z], r + .004, h, i => Math.abs(i) === 6 ? p.steel : p.frost, .007);
    a.drum(p.pearl, [x, base + h + .011, z], r + .007, .022, r * .5, 18);
    a.drum(p.brass, [x, base + h + .03, z], .015, .018, .015, 10);
    for (let k = 1; k < 5; k++) a.box(p.carbon, [x + (r + .0105) * .81, base + k * h / 5, z + (r + .0105) * .586], [.004, .003, .012], [0, .6, 0]);
  });
  length(line, name + '/level', 1, base, h - .02, q => [base, base + (h - .02) * level(q)], { low: [0, 0, 0], high: [0, 0, 0] },
    () => a.drum(colour, [x, base + (h - .02) / 2, z], r - .001, h - .02, r - .001, 18));
}

const drop = .066, away = .2;
function filling(line: ProductionLine, kind: CrystalResource) {
  const a = line.kit, count = cellsOf(kind), { body } = cuts[kind], pitch = .068;
  const xs = Array.from({ length: count }, (_, i) => fillX + (i - (count - 1) / 2) * pitch), wide = pitch * 4 + .03;
  const headY = fillY + .13;
  line.fixed('cellTray', () => {
    for (const s of sides) {
      a.box(p.slate, [fillX + s * .1, fillY - .028, fillZ + away / 2], [.018, .014, .27]);
      for (const v of [fillZ - .02, fillZ + .22]) a.box(p.carbon, [fillX + s * .1, .118, v], [.024, .068, .024]);
    }
    for (const v of [fillZ - .02, fillZ + .22]) a.box(p.slate, [fillX, .128, v], [.18, .012, .012]);
  });
  const run = { low: [0, 0, 0] as XYZ, high: [0, 0, away] as XYZ };
  const at = (q: ProcessPose): XYZ => [0, 0, away * batch.tray(beat(q))];
  slide(line, 'cellTray', run.low, run.high, at, () => {
    a.box(p.cobalt, [fillX, fillY - .013, fillZ], [wide, .014, .1]);
    for (const s of sides) a.box(p.ochre, [fillX, fillY, fillZ + s * .048], [wide, .012, .004]);
    a.box(p.frost, [fillX, fillY - .013, fillZ + .055], [.07, .008, .01]);
    for (const x of xs) cell(a, [x, fillY - .006, fillZ]);
  });
  // The green collar lights once a cell is full.
  for (const [k, x] of xs.entries()) {
    const c: XYZ = [x, fillY + .058, fillZ + .0292];
    line.move('cellTray/charge' + k, { kind: 'travel', ...run }, (j, q) => {
      const s = beat(q) < 15.2 ? batch.charge(beat(q)) * q.engaged : 0, [, , w] = at(q), low = fillY + .012;
      j.transform(c[0] * (1 - s), low * (1 - s), w + c[2] * (1 - s), s);
    }, () => a.lamp(body, c, [.02, .066, .003]));
  }
  line.fixed('cellFiller', () => {
    for (const s of sides) {
      a.box(p.slate, [fillX + s * (wide / 2 + .022), .3, fillZ - .055], [.014, .432, .016]);
      a.box(p.carbon, [fillX + s * (wide / 2 + .022), .092, fillZ - .055], [.034, .016, .036]);
    }
    a.box(p.slate, [fillX, .518, fillZ - .055], [wide + .058, .018, .02]);
    a.box(p.terra, [fillX, .5, fillZ - .022], [.06, .02, .05]);
    a.drum(p.steel, [fillX, .5, fillZ], .02, .05, .02, 14);
    for (const s of sides) a.beam(p.mint, [fillX + s * .09, .51, fillZ - .055], [fillX + s * .09, .47, fillZ - .11], .007, .007, false, 8);
  });
  slide(line, 'cellFiller', [0, 0, 0], [0, drop, 0], q => [0, drop * (1 - batch.fill(beat(q))), 0], () => {
    a.box(p.ochre, [fillX, headY + .03, fillZ - .016], [wide, .02, .034]);
    a.drum(p.frost, [fillX, headY + .062, fillZ], .009, .044, .009, 10);
    a.box(p.steel, [fillX, headY + .042, fillZ - .006], [.03, .006, .04]);
    for (const x of xs) {
      a.drum(p.steel, [x, headY + .03, fillZ], .017, .034, .017, 12);
      a.drum(p.carbon, [x, headY + .006, fillZ], .011, .014, .015, 10);
    }
  });
}

function condenser(line: ProductionLine, tops: readonly [number, number], kind: CrystalResource) {
  const a = line.kit, y = .815, z = -.245, from = -.1, to = .27, mid = (from + to) / 2, long = to - from, r = .05;
  line.fixed('crossCondenser', () => {
    for (let i = -5; i <= 5; i++) {
      const t = i * TAU / 20;
      a.box(Math.abs(i) === 5 ? p.ochre : p.ice, [mid, y + r * Math.sin(t), z - r * Math.cos(t)], [long, 2 * r * Math.tan(TAU / 40), .007], [t, 0, 0]);
    }
    for (const x of [from, to]) {
      a.drum(p.cobalt, [x, y, z], r + .01, .016, r + .01, 18, across);
      a.box(p.slate, [x, y - .06, z], [.016, .03, .05]);
    }
    for (let k = 0; k < 6; k++) {
      const t = TAU * k / 6;
      a.beam(k % 2 ? p.brass : p.frost, [from, y + .022 * Math.cos(t), z + .022 * Math.sin(t)], [to, y + .022 * Math.cos(t), z + .022 * Math.sin(t)], .006, .006, false, 8);
    }
    for (let k = 1; k < 4; k++) a.box(p.steel, [from + k * long / 4, y - .002, z], [.004, .07, .07]);
    a.beam(p.brass, [stillBX, tops[1] + .055, stillBZ], [stillBX, y - .05, z], .012, .012, false, 8);
    for (const x of [from + .02, to - .02]) a.box(p.slate, [x, .44, -.425], [.016, .712, .016]);
    for (const x of [from + .02, to - .02]) a.box(p.slate, [x, y - .03, -.36], [.016, .016, .14]);
    // Condensate runs down to the second receiver.
    pipe(a, p.mint, [[to + .012, y - .02, z], [.31, y - .05, z], [.31, .4, z], [.31, .37, -.2]], .009);
    a.box(p.carbon, [mid - .035, y + .0, z + .072], [.09, .09, .014]);
    a.drum(p.steel, [mid - .035, y, z + .0805], .037, .004, .037, 14, towards);
    a.box(p.slate, [mid - .035, y - .056, z + .05], [.02, .02, .05]);
  });
  const hub: XYZ = [mid - .035, y, z + .091];
  line.turn('crossCondenser/fan', hub, face, -Math.PI, Math.PI, q => TAU * q.time / 1.1, () => {
    a.drum(p.ochre, hub, .01, .014, .01, 10, towards);
    for (let k = 0; k < 5; k++) {
      const t = k * TAU / 5;
      a.box(k ? p.frost : p.amber, [hub[0] + .021 * Math.cos(t), hub[1] + .021 * Math.sin(t), hub[2]], [.023, .012, .004], [.4, 0, t]);
    }
  });
  // Drops fall from the cold tubes to the drain.
  for (let k = 0; k < 3; k++) {
    const at: XYZ = [from + (k + 1.5) * long / 4, y - .0345, z];
    grow(line, 'crossCondenser/drop' + k, at, q => { const u = (q.time / 1.6 + k / 3) % 1; return q.engaged * Math.min(1, 6 * u, 6 * (1 - u)); },
      () => a.ball(cuts[kind].tip, at, [.005, .0065, .005]), { low: [0, -.005, 0], high: [0, 0, 0], at: q => [0, -.005 * ((q.time / 1.6 + k / 3) % 1), 0] });
  }
  tank(line, 'secondReceiver', [.31, -.17], .05, .2, cuts[kind].body, q => .35 + .55 * hold(beat(q), 1, 11, 12, 16));
}

function flare(line: ProductionLine) {
  const a = line.kit, x = flareX, z = flareZ, top = .8;
  tank(line, 'thirdReceiver', [.4, -.2], .032, .3, p.amber, q => .9 - .6 * hold(q.time % (cycle / 2), 3, 5.4, 6.6, 8));
  line.fixed('flareReturn', () => {
    a.drum(p.carbon, [x, .1, z], .046, .032, .04, 12);
    a.drum(p.pearl, [x, .45, z], .024, .67, .019, 14);
    for (const y of [.25, .45, .65]) a.drum(p.brass, [x, y, z], .029, .012, .029, 14);
    a.drum(p.terra, [x, top, z], .021, .04, .034, 14);
    for (let k = 0; k < 6; k++) {
      const t = TAU * k / 6;
      a.box(p.steel, [x + .032 * Math.sin(t), top + .026, z + .032 * Math.cos(t)], [.006, .022, .006]);
    }
    pipe(a, p.terra, [[.4, .5, -.2], [.4, .53, -.24], [x, .53, z + .022]], .009);
    a.box(p.slate, [x, .16, z + .055], [.056, .152, .02]);
    a.drum(p.steel, [x, .2, z + .0665], .025, .004, .025, 14, towards);
    a.beam(p.steel, [x, .2, z + .045], [x, .24, z + .018], .012, .01, false, 8);
  });
  const hub: XYZ = [x, .2, z + .076];
  line.turn('flareReturn/blower', hub, face, -Math.PI, Math.PI, q => -TAU * q.time / .95, () => {
    a.drum(p.ochre, hub, .007, .012, .007, 8, towards);
    for (let k = 0; k < 4; k++) {
      const t = k * TAU / 4;
      a.box(k ? p.carbon : p.amber, [hub[0] + .014 * Math.cos(t), hub[1] + .014 * Math.sin(t), hub[2]], [.015, .01, .003], [.4, 0, t]);
    }
  });
  const root: XYZ = [x, top + .021, z];
  const burn = (q: ProcessPose) => q.engaged * hold(q.time % (cycle / 2), 3, 3.8, 6.4, 7.4);
  grow(line, 'flareReturn/flame', root, burn, () => {
    a.beam(p.ochre, root, [x, top + .06, z], .013, .018, true, 8);
    a.beam(p.amber, [x, top + .06, z], [x, top + .115, z], .018, .002, true, 8);
  });
}

export function buildStills(level: number, a: Atelier, recipe?: string | null) {
  const line = new ProductionLine(a, level), kind = crystalOf(recipe), tops = [.7, .62] as const;
  dissolver(line, kind);
  still(line, 'stillA', [stillAX, stillAZ], .082, tops[0], 5, kind);
  still(line, 'stillB', [stillBX, stillBZ], .066, tops[1], 6, kind);
  piping(line, tops);
  tank(line, 'receiver', [-.12, .06], .056, .2, cuts[kind].body, q => .92 * batch.stock(beat(q)));
  line.fixed('receiver/line', () => {
    pipe(a, p.mint, [[-.066, .16, .06], [-.03, .16, .06], [-.03, .47, .06], [fillX - .09, .47, .08]], .008);
    pipe(a, p.mint, [[fillX - .09, .47, .08], [fillX + .09, .47, .08]], .008);
    pipe(a, p.brass, [[stillAX, .19, stillAZ + .078], [stillAX - .02, .2, -.08], [-.12, .345, -.02], [-.12, .36, .06]], .009);
  });
  filling(line, kind);
  if (level >= 2) condenser(line, tops, kind);
  if (level >= 3) flare(line);
  desk(line, 'receiver', [-.12, .084, .3]);
  return line;
}
export const createStills = factory('refinery', buildStills);
