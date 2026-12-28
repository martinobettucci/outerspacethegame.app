/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §06 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import type { CrystalResource } from '@atg/shared';
import { paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { beat, biting, crystalOf, cuts, dig, grow, passage, slide, spin, wound } from '../architecture/factoryCycles';
import { ProductionLine, type ProcessPose } from '../architecture/stroke';
import { crystal, shard } from './crystalShape';
import { factory } from './factoryStation';
import { across, desk, towards } from './sectionDetails';
import { cutY, gemX, gemZ, shakeY, shakeZ } from './factoryBearings';

const sides = [-1, 1], x = gemX, z = gemZ, deck = .3;
const along: XYZ = [1, 0, 0], facing: XYZ = [0, 0, 1];
const lift = .19, amplitude = .0035, shakes = 1.5;
/** The bed, the jaws and the crystal move as one while the motor turns. */
const tremble = (q: ProcessPose) => amplitude * dig.shake(beat(q)) * Math.sin(TAU * shakes * q.time);

const well = .15, side = .21, girth = .08;
function bed(line: ProductionLine) {
  const a = line.kit;
  line.fixed('shaker', () => {
    // Two plinths carry the springs. The well comes up between them.
    for (const s of sides) {
      a.box(p.carbon, [x + s * side, .105, z - .02], [.08, .042, .34]);
      a.box(p.ochre, [x + s * side, .118, z + .1515], [.08, .012, .003]);
    }
    const step = TAU / 24;
    for (let k = 0; k < 24; k++) {
      const t = k * step;
      for (const [c, r, y, h, w] of [[p.slate, well, .186, .204, .008], [p.brass, well + .006, .11, .012, .006], [p.brass, well + .006, .272, .012, .006]] as const)
        a.box(c, [x + r * Math.sin(t), y, z + r * Math.cos(t)], [2 * r * Math.tan(step / 2), h, w], [0, t, 0]);
    }
    a.drum(p.black, [x, .088, z], .146, .008, .146, 18);
    a.box(p.cobalt, [x, .118, shakeZ], [.1, .062, .07]);
    for (let k = 0; k < 4; k++) a.box(p.slate, [x - .036 + k * .024, .118, shakeZ + .0355], [.008, .046, .003]);
    for (const s of sides) a.box(p.carbon, [x + s * .006, .163, shakeZ], [.004, .029, .006]);
  });
  // Coils shorten and stretch between the plinths and the bed.
  line.move('shaker/springs', { kind: 'column', floor: .126 }, (j, q) => j.stretch(1, .126, 1 + tremble(q) / (deck - .024 - .126)), () => {
    for (const s of sides) for (const v of [-.14, -.03, .08])
      for (let k = 0; k < 6; k++) a.drum(k % 2 ? p.steel : p.ochre, [x + s * side, .1385 + k * .025, z + v], k % 2 ? .015 : .023, .025, k % 2 ? .015 : .023, 10);
  });
  slide(line, 'shaker/bed', [0, -amplitude, 0], [0, amplitude, 0], q => [0, tremble(q), 0], () => {
    for (const s of sides) {
      a.box(p.pearl, [x + s * side, deck - .012, z + .02], [.1, .022, .42]);
      a.box(p.ochre, [x + s * side, deck - .012, z + .2315], [.1, .022, .003]);
      for (const u of sides) a.box(p.slate, [x + s * side + u * .034, .2475, shakeZ], [.008, .061, .034]);
      for (const v of [-.17, .02, .21]) a.drum(p.brass, [x + s * (side + .036), deck + .002, z + v], .007, .006, .007, 6);
    }
    for (const s of sides) a.box(p.slate, [x, deck - .012, z + s * .176], [.32, .022, .026]);
  });
  const pivot: XYZ = [x, shakeY, shakeZ];
  line.turn('shaker/shaft', pivot, along, -Math.PI, Math.PI, q => TAU * shakes * q.time, () => {
    a.drum(p.frost, pivot, .012, .48, .012, 12, across);
    a.drum(p.brass, pivot, .02, .022, .02, 14, across);
    for (const u of [-side, side]) for (let k = -2; k <= 2; k++) {
      const t = k * .42;
      a.box(k ? p.terra : p.ochre, [x + u, shakeY - .034 * Math.cos(t), shakeZ + .034 * Math.sin(t)], [.05, .032, .017], [-t, 0, 0]);
    }
    for (const u of [-.1, .1]) a.drum(p.ochre, [x + u, shakeY, shakeZ], .018, .02, .018, 10, across);
  });
}

function holding(line: ProductionLine, kind: CrystalResource) {
  const a = line.kit, foot = .294, r = girth * cuts[kind].slim, open = .141 - r;
  const raise = (q: ProcessPose): XYZ => [0, tremble(q) + lift * (dig.lift(beat(q)) - 1), 0];
  const reach = { low: [0, -lift - amplitude, 0] as XYZ, high: [0, amplitude, 0] as XYZ };
  slide(line, 'shaker/lift', reach.low, reach.high, raise, () => a.drum(p.steel, [x, foot - .0055, z], .062, .01, .062, 16));
  slide(line, 'sample', reach.low, reach.high, raise, () => {
    crystal(a, kind, [x, foot, z], girth, .34);
    // Each cut leaves a bright scar on its stump.
    const near = r * Math.cos(Math.PI / cuts[kind].sides) * .8, far = kerf - .0035;
    for (const [on, u, v, rot] of [[true, 1, 0, across], [line.level >= 2, -1, 0, across], [line.level >= 3, 0, 1, towards]] as const) if (on) {
      const m = (near + far) / 2;
      a.drum(cuts[kind].body, [x + u * m, cutY, z + v * m], .024, far - near, .024, cuts[kind].sides, rot);
    }
  });
  for (const s of sides) {
    const v = z + s * (r + .002);
    slide(line, 'softJaw/' + (s < 0 ? 'back' : 'front'), [0, -amplitude, s < 0 ? -open : 0], [0, amplitude, s < 0 ? 0 : open],
      q => [0, tremble(q), s * open * (1 - dig.jaws(beat(q)))], () => {
        a.box(p.carbon, [x, .336, v + s * .006], [.07, .042, .012]);
        a.box(p.terra, [x, .336, v + s * .017], [.08, .046, .01]);
        a.box(p.steel, [x, .3245, v + s * .072], [.03, .009, .1]);
        for (const u of sides) a.box(p.brass, [x + u * .03, .336, v + s * .024], [.008, .03, .004]);
      });
    slide(line, 'softJaw/guide' + s, [0, -amplitude, 0], [0, amplitude, 0], q => [0, tremble(q), 0], () => {
      a.box(p.cobalt, [x, .3095, z + s * .182], [.06, .018, .02]);
      for (const u of sides) a.box(p.cobalt, [x + u * .024, .326, z + s * .182], [.012, .014, .02]);
    });
  }
}

type Cutter = { name: string; axis: 'x' | 'z'; side: 1 | -1; stroke: (t: number) => number; free: number };
const kerf = .0925, blade = .075;
/** Place a point of a cutter given along the cut and away from the crystal. */
const seat = kerf + .025;
const place = ({ axis, side }: Cutter, out: number, y: number, lane: number): XYZ =>
  axis === 'x' ? [x + side * out, y, z + lane] : [x + lane, y, z + side * out];

function spur(line: ProductionLine, cutter: Cutter, kind: CrystalResource, at: (t: number) => XYZ, end: number) {
  const a = line.kit, { body, tip, sides: facets, slim } = cuts[kind], { side, axis, free } = cutter;
  const r = .0225 * Math.min(1, slim), home = place(cutter, seat, cutY, 0);
  const rot: XYZ = axis === 'x' ? [0, 0, -side * Math.PI / 2] : [side * Math.PI / 2, 0, 0];
  const low: XYZ = [-.3, -.4, -.3], high: XYZ = [.3, .02, .5];
  grow(line, 'sample/' + cutter.name, home, q => {
    const t = beat(q);
    return t < end ? 1 : 0;
  }, () => {
    a.drum(body, place(cutter, kerf + .0165, cutY, 0), r, .026, r * .95, facets, rot);
    a.drum(tip, place(cutter, kerf + .0385, cutY, 0), r * .95, .018, r * .12, facets, rot);
  }, { low, high, at: q => {
    const t = beat(q);
    if (t < free) return [0, tremble(q) + lift * (dig.lift(t) - 1), 0];
    return at(t);
  } });
}

function disc(line: ProductionLine, cutter: Cutter, back: number) {
  const a = line.kit, { name, axis, side, stroke } = cutter, vertical = axis === 'z';
  const lane = vertical ? 0 : -.052, y = vertical ? cutY + .052 : cutY;
  const hub = place(cutter, kerf, y, lane), away: XYZ = vertical ? [0, back, 0] : [0, 0, -back];
  const low = away.map(v => Math.min(0, v)) as XYZ, high = away.map(v => Math.max(0, v)) as XYZ;
  const at = (q: ProcessPose) => away.map(v => v * (1 - stroke(beat(q)))) as XYZ;
  const wheel: XYZ = vertical ? towards : across;
  spin(line, name + '/blade', hub, vertical ? facing : along, q => TAU * q.time / .8, { low, high, at }, () => {
    a.drum(p.frost, hub, blade, .003, blade, 24, wheel);
    for (let k = 0; k < 12; k++) {
      const t = k * TAU / 12, u = blade - .006;
      const c: XYZ = vertical ? [hub[0] + u * Math.cos(t), hub[1] + u * Math.sin(t), hub[2]] : [hub[0], hub[1] + u * Math.cos(t), hub[2] + u * Math.sin(t)];
      a.box(k ? p.carbon : p.ochre, c, vertical ? [.004, .012, .0036] : [.0036, .012, .004], vertical ? [0, 0, t] : [t, 0, 0]);
    }
    const out = place(cutter, kerf + .008, y, lane);
    a.drum(p.brass, out, .016, .013, .016, 12, wheel);
  });
  slide(line, name, low, high, at, () => {
    const body = place(cutter, kerf + .032, y, lane);
    a.drum(p.terra, body, .018, .034, .018, 14, wheel);
    a.drum(p.carbon, place(cutter, kerf + .053, y, lane), .02, .008, .02, 14, wheel);
    if (vertical) {
      a.beam(p.slate, [body[0], y + .016, body[2] + .008], [body[0], y + .19, body[2] + .008], .008, .008, false, 8);
      a.box(p.slate, [body[0], y + .19, body[2] + .008], [.05, .02, .03]);
      a.box(p.steel, [body[0], y + blade + .012, hub[2]], [.09, .012, .014]);
    } else {
      a.box(p.slate, [body[0], y - .022, body[2] - .03], [.03, .014, .1]);
      a.box(p.steel, [hub[0], y + .03, hub[2] - blade - .009], [.014, .07, .008]);
      a.box(p.steel, [hub[0] + side * .03, y - .022, hub[2] - blade - .009], [.05, .014, .012]);
    }
  });
  // Sparks belong to the bite. They go out before the disc backs away.
  const contact: XYZ = vertical ? [x, y - blade - .003, z + side * kerf] : [x + side * kerf, y, z + lane + blade + .003];
  grow(line, name + '/spark', contact, q => q.engaged * biting(stroke(beat(q))) * (.75 + .25 * Math.sin(17 * q.time)), () => {
    for (let k = 0; k < 5; k++) {
      const t = -1.2 + k * .6, u = .026 * Math.sin(t), v = .026 * Math.cos(t);
      a.beam(p.amber, contact, vertical ? [contact[0] + u, contact[1] - v, contact[2]] : [contact[0], contact[1] + u, contact[2] + v], .0024, .0006, true, 4);
    }
  });
}

/** A flat chute that falls away from the crystal. */
const from = .098, home = .056;
const falling = (top: number, fall: number) => ({ at: (out: number) => top - (out - from) * fall, tilt: Math.atan(fall), long: Math.hypot(1, fall) });

/** A sliding tongue catches the piece inside the reach of the lift. */
function sideRoute(line: ProductionLine, cutter: Cutter, kind: CrystalResource, chute: string, belt: string) {
  const a = line.kit, { side: s, free } = cutter, { at: surface, tilt, long } = falling(cutY - .032, .44);
  const rail = .318, rowY = .262, r = .014, tray = .41, lean: XYZ = [0, 0, -s * tilt];
  const strip = (c: number, start: number, end: number, y: number, h: number, v: number, w: number) => {
    const m = (start + end) / 2;
    a.box(c, [x + s * m, surface(m) + y, z + v], [(end - start) * long, h, w], lean);
  };
  line.fixed(chute, () => {
    strip(p.frost, .166, .266, -.012, .004, 0, .07);
    for (const u of sides) {
      strip(p.slate, .166, .266, -.001, .026, u * .037, .004);
      a.box(p.slate, [x + s * .264, .19, z + u * .043], [.006, .212, .008]);
      a.box(p.slate, [x + s * .2655, .3, z + u * .041], [.007, .02, .006]);
    }
  });
  slide(line, chute + '/tongue', [Math.min(0, s * home), -home * .44, 0], [Math.max(0, s * home), 0, 0], q => {
    const back = home * (1 - dig.tongue(beat(q)));
    return [s * back, -.44 * back, 0];
  }, () => {
    strip(p.steel, from, .172, -.004, .004, 0, .056);
    for (const u of sides) strip(p.ochre, from, .172, .005, .016, u * .029, .003);
  });
  const rows = 11, first = z - .02, pitch = .046, last = first + (rows - 1) * pitch;
  line.fixed(belt, () => {
    for (const u of sides) {
      a.box(p.slate, [x + s * rail + u * .046, rowY - .018, (first + last) / 2], [.008, .03, last - first + .04]);
      for (const v of [first + .02, last - .02]) a.box(p.carbon, [x + s * rail + u * .046, .1565, v], [.014, .145, .02]);
    }
    a.box(p.cobalt, [x + s * rail, .15, tray], [.1, .132, .07]);
    a.box(p.carbon, [x + s * rail, .2175, tray], [.086, .003, .056]);
    for (const u of sides) {
      a.box(p.ochre, [x + s * rail + u * .0475, .223, tray], [.005, .014, .07]);
      a.box(p.ochre, [x + s * rail, .223, tray + u * .0325], [.1, .014, .005]);
    }
    for (let k = 0; k < 5; k++) shard(a, kind, [x + s * rail - .024 + .012 * k, .2215, tray + (k % 2 ? .012 : -.014)], .012, .3 * k);
  });
  const shift = (t: number) => passage(t, free + 1.6, free + 4.4), run = tray - z;
  for (let k = 0; k < rows; k++) {
    const pivot: XYZ = [x + s * rail, rowY - r, first + k * pitch];
    line.turn(belt + '/roller' + k, pivot, along, -Math.PI, Math.PI, q => wound(q, shift) * run / r, () => {
      a.drum(p.frost, pivot, r, .08, r, 10, across);
      a.box(p.ochre, [pivot[0] + s * .034, pivot[1], pivot[2] + r - .0012], [.008, .006, .003]);
    });
  }
  // Down on the tongue, along the slope, then across the rollers to the tray.
  const lay = .0285, foot = rowY + .0245, over = rail - .01;
  spur(line, cutter, kind, t => {
    const drop = passage(t, free, free + .5), down = passage(t, free + .5, free + 1.1), onto = passage(t, free + 1.1, free + 1.5), low = passage(t, free + 1.3, free + 1.7), end = passage(t, free + 4.4, free + 4.8);
    const out = seat + (.232 - seat) * down + (over - .232) * onto;
    const y = (cutY * (1 - drop) + (surface(seat) + lay) * drop) * (1 - down) + (surface(.232) + lay + .003) * down;
    return [s * (out - seat), y * (1 - low) + foot * low - .02 * end - cutY, run * shift(t)];
  }, 13.9);
}

function comb(line: ProductionLine, cutter: Cutter, kind: CrystalResource) {
  const a = line.kit, { free } = cutter, fall = .3, { at: surface, tilt, long } = falling(cutY - .032, fall), lean: XYZ = [tilt, 0, 0];
  line.fixed('sortComb', () => {
    for (const s of sides) {
      a.box(p.slate, [x + s * .043, surface(.255) - .002, z + .255], [.006, .028, .19 * long], lean);
      a.box(p.slate, [x + s * .052, .2, z + .34], [.012, .232, .014]);
    }
    a.box(p.terra, [x, .132, z + .305], [.086, .096, .04]);
    a.box(p.mint, [x, .132, z + .388], [.09, .096, .07]);
    a.box(p.carbon, [x, .1815, z + .388], [.076, .003, .056]);
    a.box(p.carbon, [x, .1815, z + .305], [.074, .003, .03]);
    for (const s of sides) a.box(p.ochre, [x, .187, z + .388 + s * .0325], [.09, .014, .005]);
    for (const s of sides) a.box(p.ochre, [x + s * .0425, .187, z + .388], [.005, .014, .07]);
    for (let k = 0; k < 6; k++) a.rock(cuts[kind].tip, [x - .028 + k * .011, .1855, z + .305 + .006 * (k % 2 ? 1 : -1)], [.006, .004, .006], [0, k, 0]);
  });
  // Alternate teeth rise together, so the pieces walk down the slope.
  for (const [k, u] of [-.032, -.016, 0, .016, .032].entries())
    slide(line, 'sortComb/tooth' + k, [0, -.003, 0], [0, 0, 0], q => [0, -.0015 * (1 + Math.sin(TAU * q.time * 1.5 + k * Math.PI)), 0], () =>
      a.beam(k % 2 ? p.frost : p.brass, [x + u, surface(.18) - .008, z + .18], [x + u, surface(.35) - .008, z + .35], .0032, .0032, false, 6));
  slide(line, 'sortComb/tongue', [0, -home * fall, 0], [0, 0, home], q => {
    const back = home * (1 - dig.tongue(beat(q)));
    return [0, -fall * back, back];
  }, () => {
    const m = (from + .176) / 2;
    a.box(p.steel, [x, surface(m) - .002, z + m], [.056, .003, (.176 - from) * long], lean);
  });
  spur(line, cutter, kind, t => {
    const drop = passage(t, free, free + .4), down = passage(t, free + .4, free + 1.4), off = passage(t, free + 1.4, free + 1.75), end = passage(t, free + 1.65, free + 1.95);
    const out = seat + (.33 - seat) * down + .058 * off, y = cutY * (1 - drop) + (surface(out) + .0285) * drop;
    return [0, y * (1 - end) + .21 * end - cutY, out - seat];
  }, 13.85);
  for (let k = 0; k < 3; k++) {
    const u = x - .024 + k * .016, y0 = surface(.215) + .001, at: XYZ = [u, y0, z + .215];
    grow(line, 'sortComb/chip' + k, at, q => {
      const t = beat(q);
      return passage(t, 5 + k, 5.2 + k) - passage(t, 6.7 + k, 6.9 + k);
    }, () => a.rock(cuts[kind].tip, at, [.0036, .0032, .0036], [0, k, 0]), {
      low: [0, -.2, 0], high: [0, 0, .1], at: q => {
        const t = beat(q), roll = passage(t, 5.2 + k, 6.2 + k), sink = passage(t, 6.2 + k, 6.7 + k);
        return [0, -.09 * roll * fall - .145 * sink, .09 * roll];
      },
    });
  }
}

export function buildGemBench(level: number, a: Atelier, recipe?: string | null) {
  const line = new ProductionLine(a, level), kind = crystalOf(recipe);
  const right: Cutter = { name: 'cutterOne', axis: 'x', side: 1, stroke: dig.one, free: 6 };
  const left: Cutter = { name: 'cutterTwo', axis: 'x', side: -1, stroke: dig.two, free: 8.8 };
  const above: Cutter = { name: 'cutterThree', axis: 'z', side: 1, stroke: dig.three, free: 11.8 };
  bed(line);
  holding(line, kind);
  for (const cutter of level >= 2 ? [right, left] : [right]) {
    const { side, name } = cutter;
    disc(line, cutter, .08);
    line.fixed(name, () => {
      const u = x + side * (kerf + .032);
      a.box(p.slate, [u, cutY - .042, z - .19], [.05, .012, .24]);
      for (const s of sides) a.box(p.frost, [u + s * .019, cutY - .0325, z - .19], [.005, .006, .23]);
      a.box(p.slate, [u, .235, z - .28], [.04, .302, .034]);
      a.box(p.cobalt, [u, cutY - .018, z - .295], [.04, .036, .026]);
    });
  }
  sideRoute(line, right, kind, 'gemChute', 'gemBelt');
  if (level >= 2) sideRoute(line, left, kind, 'cutterTwo/chute', 'cutterTwo/belt');
  if (level >= 3) {
    disc(line, above, .13);
    line.fixed('cutterThree', () => {
      const v = z + kerf + .04, y = .875;
      for (const s of sides) {
        a.box(p.terra, [x + s * .37, .48, v - .42], [.03, .792, .03]);
        a.box(p.carbon, [x + s * .37, .094, v - .42], [.06, .02, .06]);
      }
      a.box(p.terra, [x, y, v - .42], [.77, .036, .036]);
      for (const s of sides) a.box(p.slate, [x + s * .034, y, v - .2], [.018, .03, .43]);
      a.box(p.slate, [x, y, v + .03], [.1, .034, .03]);
      for (const s of sides) a.box(p.frost, [x + s * .034, .77, v + .03], [.01, .18, .01]);
    });
    comb(line, above, kind);
  }
  desk(line, 'shaker', [x + .15, .084, .39]);
  return line;
}
export const createGemBench = factory('crystal_extractor', buildGemBench);
