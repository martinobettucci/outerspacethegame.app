/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §07 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import type { CrystalResource } from '@atg/shared';
import { paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { beat, cellsOf, crystalOf, cuts, grow, hold, pile, slide, spin, wound } from '../architecture/factoryCycles';
import { face, up } from '../architecture/motionPlan';
import { ProductionLine, type ProcessPose } from '../architecture/stroke';
import { crystal } from './crystalShape';
import { factory } from './factoryStation';
import { cell, desk, towards } from './sectionDetails';
import { coilX, coilZ, coreLean, coreXs, coreY, coreZ, turretX, turretY, turretZ } from './factoryBearings';

const sides = [-1, 1], sin = Math.sin(coreLean), cos = Math.cos(coreLean);
const plates = 8, thick = .022, closed = .038, opened = .046, first = .034, radius = .068;
/** A place in a leaning core: out from its axis, then along the axis. */
const inCore = (x: number, u: number, h: number, w: number): XYZ => [x + u, coreY + h * cos + w * sin, coreZ - h * sin + w * cos];
const lean: XYZ = [-coreLean, 0, 0];
const alongCore = (h: number): XYZ => [0, h * cos, -h * sin];

function core(line: ProductionLine, index: number, x: number, kind: CrystalResource) {
  const a = line.kit, { body, tip } = cuts[kind], shell = .087, step = TAU / 20, id = '/' + index;
  line.fixed('coreBank' + id, () => {
    a.box(p.carbon, [x, .102, coreZ - .01], [.19, .036, .2]);
    for (const s of sides) {
      a.box(p.slate, [x + s * .078, .145, coreZ + .01], [.02, .06, .1]);
      a.box(p.slate, [x + s * .078, .24, coreZ - .1], [.02, .25, .024], [-.32, 0, 0]);
    }
    a.drum(p.steel, inCore(x, 0, .006, 0), .06, .024, .09, 18, lean);
    for (let i = -6; i <= 6; i++) {
      const t = i * step;
      a.box(Math.abs(i) === 6 ? p.ochre : p.pearl, inCore(x, shell * Math.sin(t), .222, -shell * Math.cos(t)), [2 * shell * Math.tan(step / 2), .4, .008], [-coreLean, -t, 0]);
      for (const h of [.06, .384]) a.box(p.brass, inCore(x, (shell + .007) * Math.sin(t), h, -(shell + .007) * Math.cos(t)), [2 * (shell + .007) * Math.tan(step / 2), .012, .008], [-coreLean, -t, 0]);
    }
    a.drum(body, inCore(x, 0, first, 0), radius, thick, radius, 18, lean);
    a.drum(p.frost, inCore(x, 0, first - thick / 2 + .002, 0), radius + .004, .004, radius + .004, 18, lean);
    // Crown over the pile. Its ram pushes along the axis.
    a.drum(p.slate, inCore(x, 0, .436, 0), shell + .012, .022, shell + .012, 18, lean);
    a.drum(p.cobalt, inCore(x, 0, .47, 0), .036, .05, .032, 14, lean);
    a.lamp(p.amber, inCore(x, 0, .438, shell + .013), [.03, .006, .003], lean);
  });
  // Alternate faces of crystal and silicon come together under the head.
  const gap = opened - closed;
  for (let k = 1; k < plates; k++) {
    const back = alongCore(gap * k);
    slide(line, 'coreBank' + id + '/plate' + k, [0, 0, Math.min(0, back[2])], [0, back[1], 0], q => {
      const s = 1 - pile.press(beat(q), index);
      return [0, back[1] * s, back[2] * s];
    }, () => {
      const h = first + closed * k;
      a.drum(k % 2 ? 0xcbc8fc : body, inCore(x, 0, h, 0), radius, thick, radius, 18, lean);
      a.drum(k % 2 ? 0x6357a8 : tip, inCore(x, 0, h, 0), radius + .003, .005, radius + .003, 18, lean);
    });
  }
  for (let k = 0; k < plates - 1; k++) {
    const at = inCore(x, 0, first + closed * (k + .5), 0);
    grow(line, 'coreBank' + id + '/charge' + k, at, q => q.engaged * pile.climb(beat(q), index, k / (plates - 2)),
      () => a.drum(tip, at, radius - .004, .011, radius - .004, 16, lean, true));
  }
  const run = alongCore(gap * plates), top = first + closed * (plates - 1) + thick / 2 + .001;
  slide(line, 'contactPress' + id, [0, 0, run[2]], [0, run[1], 0], q => {
    const s = 1 - pile.press(beat(q), index);
    return [0, run[1] * s, run[2] * s];
  }, () => {
    a.drum(p.brass, inCore(x, 0, top + .004, 0), .06, .008, .06, 18, lean);
    a.drum(p.terra, inCore(x, 0, top + .015, 0), .074, .014, .06, 18, lean);
    a.drum(p.frost, inCore(x, 0, top + .034, 0), .014, .026, .014, 12, lean);
  });
}

function feed(line: ProductionLine, kind: CrystalResource) {
  const a = line.kit, y = .113, z = .005, west = -.415;
  line.fixed('feedLoop', () => {
    // Crystal and silicon enter together, one hopper each.
    for (const [k, v] of [-.14, -.035].entries()) {
      a.box(k ? 0x6357a8 : cuts[kind].body, [west, .19, v], [.08, .05, .08]);
      a.box(p.carbon, [west, .1255, v], [.05, .081, .05]);
      a.box(p.steel, [west - .043, .25, v], [.005, .17, .09]);
      for (const s of sides) a.box(p.steel, [west, .25, v + s * .0445], [.086, .17, .005]);
      a.box(p.glass, [west + .043, .19, v], [.005, .05, .084]);
      if (k) for (let n = 0; n < 5; n++) a.rock(n % 2 ? 0xcbc8fc : 0x6357a8, [west - .02 + .02 * (n % 3), .229, v - .022 + .022 * Math.floor(n / 2)], [.018, .016, .018], [n, .4, 0]);
      else for (const [u, w, h] of [[-.018, -.016, .085], [.018, .014, .07], [-.014, .024, .055]] as const) crystal(a, kind, [west + u, .213, v + w], .016, h);
      a.beam(p.steel, [west + .02, .15, v], [-.335, y, z], .01, .01, false, 8);
    }
    a.ball(p.brass, [-.335, y, z], [.018, .018, .018]);
    a.beam(p.mint, [-.335, y, z], [coreXs[2], y, z], .012, .012, false, 8);
    for (const x of coreXs) {
      a.ball(p.brass, [x, y, z], [.018, .018, .018]);
      a.beam(p.mint, [x, y, z], inCore(x, 0, .0, .058), .011, .011, false, 8);
    }
  });
  for (const [k, x] of coreXs.entries()) {
    const end = inCore(x, 0, .0, .058);
    line.flow('feedLoop-' + k, [x, y + .015, z + .008], [end[0], end[1] + .0135, end[2] + .0095], .008, k / 3, q => hold(beat(q), 4 * k + .2, 4 * k + .6, 4 * k + 3, 4 * k + 3.6));
  }
}

const reach = .1, seatY = turretY + .0005, west = -.248, thirdTurn = TAU / 3;
/** Seats of one batch about the middle of the table, before it turns. */
function seats(count: number): [number, number][] {
  const load: [number, number] = [-reach * Math.sin(Math.PI / 3), reach * Math.cos(Math.PI / 3)], w = .032;
  return (count === 4 ? [[-w, -w], [w, -w], [-w, w], [w, w]] : [[0, -w], [0, w]]).map(([u, v]) => [load[0] + u!, load[1] + v!]);
}
/** The table turns the way that takes the loading place to the contacts. */
const turned = ([u, v]: [number, number], steps: number): [number, number] => {
  const t = -thirdTurn * steps, c = Math.cos(t), s = Math.sin(t);
  return [c * u + s * v, -s * u + c * v];
};

function turntable(line: ProductionLine, kind: CrystalResource) {
  const a = line.kit, count = cellsOf(kind), pivot: XYZ = [turretX, turretY, turretZ], places = seats(count), { body } = cuts[kind];
  line.fixed('cellTurret', () => {
    a.drum(p.carbon, [turretX, .1, turretZ], .11, .032, .1, 18);
    a.drum(p.slate, [turretX, .13, turretZ], .05, .03, .05, 16);
  });
  const swing = (q: ProcessPose) => -thirdTurn * wound(q, pile.turn);
  line.turn('cellTurret/table', pivot, up, -Math.PI, Math.PI, swing, () => {
    a.drum(p.steel, [turretX, turretY - .008, turretZ], .172, .014, .172, 28);
    a.drum(p.cobalt, [turretX, turretY - .02, turretZ], .15, .01, .16, 24);
    a.drum(p.brass, [turretX, turretY + .01, turretZ], .022, .022, .018, 12);
    for (let k = 0; k < 3; k++) {
      const t = k * thirdTurn;
      a.box(p.ochre, [turretX + .05 * Math.sin(t), turretY - .0014, turretZ - .05 * Math.cos(t)], [.006, .003, .04], [0, -t, 0]);
    }
  });
  // Empty cells ride in, take their charge, then ride out through the far hood.
  for (const [group, steps] of [['in', 0], ['at', 1], ['out', 2]] as const) for (const [k, seat] of places.entries()) {
    const [u, v] = turned(seat, steps), at: XYZ = [turretX + u, seatY, turretZ + v];
    const from: XYZ = [group === 'in' ? west : 0, 0, 0], to: XYZ = [group === 'out' ? -west : 0, 0, 0];
    const angle = (q: ProcessPose) => group === 'out' ? 0 : -thirdTurn * pile.turn(beat(q));
    const along = (q: ProcessPose): XYZ => [group === 'in' ? west * (1 - pile.belt(beat(q))) : group === 'out' ? -west * pile.belt(beat(q)) : 0, 0, 0];
    const middle: XYZ = [turretX, turretY, turretZ];
    if (group === 'out') slide(line, 'cellTray/out' + k, from, to, along, () => cell(a, at));
    else spin(line, 'cellTray/' + group + k, middle, up, angle, { low: from, high: to, at: along }, () => cell(a, at));
    if (group === 'in') continue;
    // The gauge stays in front of its cell while the table turns.
    const glow: XYZ = [at[0], seatY + .065, at[2] + .0322];
    const draw = () => a.lamp(body, glow, [.02, .062, .003]);
    if (group === 'out') slide(line, 'cellTray/full' + k, from, to, along, draw);
    else line.move('cellTray/charge' + k, { kind: 'travel', low: [0, 0, -.25], high: [.25, 0, .25] }, (j, q) => {
      const t = beat(q), s = q.engaged * pile.charge(t), [x, z] = turned([u, v], pile.turn(t));
      j.transform(turretX + x - s * at[0], (seatY + .034) * (1 - s), turretZ + z + .0322 - s * glow[2], s);
    }, draw);
  }
  const lane = turretZ + reach / 2, r = .009;
  line.fixed('cellTray', () => {
    for (const s of sides) {
      const near = turretX + s * .178, far = turretX + s * .41, m = (near + far) / 2;
      for (const w of sides) {
        a.box(p.slate, [m, turretY - .012, lane + w * .082], [.232, .03, .006]);
        for (const u of [near + s * .02, far - s * .02]) a.box(p.carbon, [u, .1135, lane + w * .076], [.014, .059, .012]);
      }
      // A hood at each end hides the hand-over to the plant.
      const hood = turretX + s * .335;
      for (const w of sides) {
        a.box(p.pearl, [hood, .205, lane + w * .0905], [.16, .24, .01]);
        for (let k = 0; k < 4; k++) a.box(p.slate, [hood, .15 + k * .036, lane + w * .0965], [.12, .01, .003]);
      }
      a.box(p.ochre, [hood, .33, lane], [.166, .01, .196]);
      a.box(p.slate, [hood + s * .081, .205, lane], [.004, .24, .19]);
      a.box(p.terra, [hood - s * .081, .318, lane], [.004, .014, .18]);
    }
  });
  for (const s of sides) for (let k = 0; k < 6; k++) {
    const at: XYZ = [turretX + s * (.194 + k * .04), turretY - r, lane];
    line.turn('cellTray/roller' + (s > 0 ? 'E' : 'W') + k, at, face, -Math.PI, Math.PI, q => wound(q, pile.belt) * west / r, () => {
      a.drum(p.frost, at, r, .152, r, 8, towards);
    });
  }
  // The contacts answer the seats that the table brings under them.
  const lift = .045, head = seatY + .1245, back = turretZ - reach;
  line.fixed('contactPress', () => {
    for (const s of sides) {
      a.box(p.slate, [turretX + s * .2, .29, back - .045], [.016, .412, .02]);
      a.box(p.carbon, [turretX + s * .2, .092, back - .045], [.04, .016, .044]);
    }
    a.box(p.slate, [turretX, .487, back - .045], [.416, .018, .024]);
    a.box(p.terra, [turretX, .47, back - .02], [.05, .02, .056]);
    a.drum(p.steel, [turretX, .468, back], .02, .05, .02, 14);
  });
  slide(line, 'contactPress/contacts', [0, 0, 0], [0, lift, 0], q => [0, lift * (1 - pile.contact(beat(q))), 0], () => {
    a.drum(p.ochre, [turretX, head + .034, back], .062, .014, .062, 18);
    a.drum(p.frost, [turretX, head + .064, back], .009, .05, .009, 10);
    for (const seat of places) {
      const [u, v] = turned(seat, 1);
      a.drum(p.steel, [turretX + u, head + .018, turretZ + v], .012, .022, .012, 10);
      a.drum(p.brass, [turretX + u, head + .004, turretZ + v], .008, .008, .011, 10);
    }
  });
}

function bridge(line: ProductionLine) {
  const a = line.kit, y = .735, z = -.405;
  line.fixed('busBridge', () => {
    for (const x of [-.42, .29]) {
      a.box(p.terra, [x, .4, z], [.03, .632, .03]);
      a.box(p.carbon, [x, .094, z], [.066, .02, .066]);
    }
    a.box(p.terra, [-.065, y - .01, z], [.76, .03, .05]);
    for (const x of coreXs) {
      a.box(p.cobalt, [x, y + .055, z], [.12, .1, .08]);
      for (let k = 0; k < 5; k++) a.box(p.slate, [x - .044 + k * .022, y + .055, z + .043], [.008, .084, .008]);
      for (const s of sides) {
        for (let k = 0; k < 3; k++) a.drum(k % 2 ? p.steel : p.terra, [x + s * .034, y + .113 + k * .014, z], .013, .014, .009, 10);
        a.ball(p.brass, [x + s * .034, y + .158, z], [.009, .009, .009]);
      }
      a.lamp(p.amber, [x + .05, y + .09, z + .0415], [.01, .01, .003]);
      // Each busbar ends on the crown of its core.
      const crown = inCore(x, 0, .49, 0);
      a.beam(p.brass, [x, y - .03, z + .02], [crown[0], crown[1] + .01, crown[2]], .009, .009, false, 8);
    }
    a.beam(p.brass, [coreXs[0] + .034, y + .158, z], [coreXs[1] - .034, y + .158, z], .005, .005, false, 6);
    a.beam(p.brass, [coreXs[1] + .034, y + .158, z], [coreXs[2] - .034, y + .158, z], .005, .005, false, 6);
    // Fixed jaw of the isolator, then the post of its hinge.
    a.box(p.slate, [-.41, y + .03, z + .03], [.03, .05, .02]);
    for (const s of sides) a.box(p.brass, [-.41, y + .08, z + .04 + s * .008], [.022, .05, .005]);
    a.drum(p.terra, [coreXs[0] - .078, y + .03, z + .036], .016, .05, .012, 10);
    for (const s of sides) a.box(p.brass, [coreXs[0] - .078, y + .072, z + .04 + s * .008], [.022, .034, .005]);
  });
  const hinge: XYZ = [coreXs[0] - .078, y + .08, z + .04];
  line.turn('busBridge/blade', hinge, face, -.6, 0, q => -.6 * (1 - pile.blade(beat(q))), () => {
    a.box(p.ochre, [hinge[0] - .034, hinge[1], hinge[2]], [.088, .014, .007]);
    a.box(p.terra, [hinge[0] - .086, hinge[1], hinge[2]], [.018, .024, .009]);
  });
}

function coil(line: ProductionLine, kind: CrystalResource) {
  const a = line.kit, x = coilX, z = coilZ, top = .79;
  line.fixed('highCoil', () => {
    a.drum(p.carbon, [x, .1, z], .088, .032, .08, 18);
    a.drum(p.cobalt, [x, .17, z], .064, .108, .056, 18);
    for (let k = 0; k < 3; k++) a.drum(p.brass, [x, .14 + k * .03, z], .068 - .002 * k, .008, .068 - .002 * k, 18);
    a.drum(p.pearl, [x, .47, z], .03, .5, .03, 12);
    for (let k = 0; k < 11; k++) a.drum(k % 2 ? p.brass : p.ochre, [x, .255 + k * .044, z], .042, .034, .042, 14);
    a.drum(p.slate, [x, .735, z], .05, .02, .05, 16);
    a.drum(p.frost, [x, top - .014, z], .05, .028, .072, 20);
    a.drum(p.frost, [x, top + .014, z], .072, .028, .05, 20);
    a.ball(p.steel, [x, top + .03, z], [.03, .02, .03], false, true);
    for (let k = 0; k < 4; k++) {
      const t = Math.PI / 4 + k * Math.PI / 2, u = .083 * Math.cos(t), v = .083 * Math.sin(t);
      a.beam(p.slate, [x + u, .1, z + v], [x + u, .6, z + v], .007, .007, false, 6);
      a.box(p.steel, [x + .066 * Math.cos(t), .36, z + .066 * Math.sin(t)], [.044, .01, .01], [0, -t, 0]);
      for (let n = 0; n < 3; n++) a.drum(n % 2 ? p.steel : p.terra, [x + u, .607 + n * .014, z + v], .013, .014, .009, 10);
      a.ball(p.brass, [x + u, .656, z + v], [.012, .014, .012]);
    }
  });
  for (let k = 0; k < 4; k++) {
    const t = Math.PI / 4 + k * Math.PI / 2, near: XYZ = [x + .083 * Math.cos(t), .671, z + .083 * Math.sin(t)];
    grow(line, 'highCoil/arc' + k, near, q => q.engaged * hold((q.time + 4 - k) % 4, .1, .2, .7, .85) * (.8 + .2 * Math.sin(17 * q.time)), () => {
      let from = near;
      for (let n = 1; n <= 4; n++) {
        const s = n / 4, bend = n < 4 ? .006 * (n % 2 ? 1 : -1) : 0;
        const to: XYZ = [x + (.083 - .016 * s) * Math.cos(t) - bend * Math.sin(t), .671 + (top - .02 - .672) * s, z + (.083 - .016 * s) * Math.sin(t) + bend * Math.cos(t)];
        a.beam(cuts[kind].tip, from, to, .0035, .0035, true, 5);
        from = to;
      }
    });
  }
}

export function buildCores(level: number, a: Atelier, recipe?: string | null) {
  const line = new ProductionLine(a, level), kind = crystalOf(recipe);
  coreXs.forEach((x, k) => core(line, k, x, kind));
  feed(line, kind);
  turntable(line, kind);
  if (level >= 2) bridge(line);
  if (level >= 3) coil(line, kind);
  desk(line, 'feedLoop', [.36, .084, .08]);
  return line;
}
export const createCores = factory('fuelcell_plant', buildCores);
