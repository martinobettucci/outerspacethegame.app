/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 */
import { paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import type { WorkshopJob } from '../architecture/workshopJob';
import { across, towards } from './sectionDetails';
import { jigY as y, jigZ as z } from './factoryBearings';

const sides = [-1, 1], k = Math.SQRT1_2;
/** Radius of the seams about the axis, radius of the top seam, and half of the
 * way that a tool follows. A part keeps its true size. */
export const seams: Record<WorkshopJob, { rim: number; top: number; run: number }> = {
  hull: { rim: .124, top: .124, run: .14 },
  item: { rim: .081, top: .075, run: .07 },
  vehicle: { rim: .099, top: .075, run: .06 },
  frame: { rim: .0325, top: .034, run: .022 },
};
const at = (x: number, r: number, t: number): XYZ => [x, y + r * Math.cos(t), z + r * Math.sin(t)];

/** Two centres close the gap between the plates of the fixture and a shorter part. */
function centres(a: Atelier, half: number) {
  for (const s of sides) {
    a.drum(p.brass, [s * .2, y, z], .034, .009, .034, 14, across);
    a.drum(p.frost, [s * (half + .196) / 2, y, z], .011, .196 - half, .011, 10, across);
  }
}
const weld = (a: Atelier, half: number, r: number, turns: readonly number[]) => {
  for (const t of turns) a.beam(p.brass, at(-half, r - .0045, t), at(half, r - .0045, t), .0045, .0045, false, 8);
};
const diagonal = [-TAU / 8, 3 * TAU / 8], upright = [0, TAU / 2];

function hull(a: Atelier) {
  const r = .116, side = 2 * r * Math.sin(TAU / 16), flat = r * Math.cos(TAU / 16);
  centres(a, .176);
  for (let n = 0; n < 8; n++) {
    const t = (n + .5) * TAU / 8, open = n % 4 === 1;
    if (!open) {
      a.box(n % 2 ? p.pearl : p.frost, at(0, flat - .003, t), [.33, .006, side - .006], [t, 0, 0]);
      a.box(n % 4 === 0 ? p.cobalt : p.ochre, at(n % 2 ? .06 : -.06, flat + .0005, t), [.08, .003, .034], [t, 0, 0]);
    }
    for (const x of [-.166, -.055, .055, .166]) a.box(p.slate, at(x, flat - .012, t), [.012, .012, side - .01], [t, 0, 0]);
    if (n % 2) for (const s of sides) a.beam(p.steel, [s * .172, y, z], at(s * .168, flat - .014, t), .006, .006, false, 6);
  }
  // Frames, a duct and a tank give scale through the two open panels.
  a.drum(p.mint, [.0, y, z], .026, .3, .026, 12, across);
  a.drum(p.terra, [.03, y + .05, z], .02, .16, .02, 12, across);
  weld(a, .168, .122, Array.from({ length: 8 }, (_, n) => n * TAU / 8));
}
function item(a: Atelier) {
  centres(a, .118);
  a.drum(p.steel, [0, y, z], .05, .2, .05, 18, across);
  for (const s of sides) {
    a.drum(p.ochre, [s * .105, y, z], .068, .018, .068, 18, across);
    for (let n = 0; n < 4; n++) a.drum(p.slate, [s * (.038 + n * .014), y, z], .062, .006, .062, 18, across);
  }
  a.drum(p.blue, [0, y, z], .056, .034, .056, 18, across);
  for (const t of diagonal) a.box(p.cobalt, at(0, .066, t), [.2, .016, .03], [t, 0, 0]);
  for (const t of upright) a.box(p.terra, at(0, .061, t), [.2, .014, .022], [t, 0, 0]);
  weld(a, .098, .079, diagonal);
  weld(a, .098, .073, upright);
}
function vehicle(a: Atelier) {
  const c = .097 * k;
  centres(a, .17);
  for (const v of sides) {
    for (const u of sides) a.beam(p.terra, [-.16, y + u * (c - .0045 * k), z + v * (c - .0045 * k)], [.16, y + u * (c - .0045 * k), z + v * (c - .0045 * k)], .006, .006, false, 8);
    for (const x of [-.16, -.02, .16]) a.beam(p.slate, [x, y - c + .004, z + v * (c - .004)], [x, y + c - .004, z + v * (c - .004)], .005, .005, false, 6);
    for (const x of [-.16, -.02, .16]) a.beam(p.slate, [x, y + v * (c - .004), z - c + .004], [x, y + v * (c - .004), z + c - .004], .005, .005, false, 6);
    // Four driven wheels stand outside the reach of the tools.
    for (const x of [-.115, .115]) {
      a.drum(p.joint, [x, y - .05, z + v * .1], .038, .026, .038, 16, towards);
      a.drum(p.ochre, [x, y - .05, z + v * .1145], .018, .004, .018, 10, towards);
      a.beam(p.steel, [x, y - .05, z + v * .087], [x, y - .05, z + v * .02], .007, .007, false, 8);
    }
  }
  a.box(p.cobalt, [.09, y - .012, z], [.09, .062, .07]);
  for (let n = 0; n < 4; n++) a.box(p.slate, [.06 + n * .02, y + .022, z], [.008, .008, .06]);
  a.box(p.steel, [-.03, y - .042, z], [.27, .01, .1]);
  a.box(p.pearl, [-.1, y - .02, z], [.044, .036, .08]);
  a.box(p.pearl, [-.127, y + .012, z], [.01, .05, .08], [0, 0, .2]);
  for (const s of sides) a.beam(p.steel, [s * .172, y, z], [s * .158, y - .04, z], .007, .007, false, 6);
  weld(a, .1, .097, diagonal);
  weld(a, .1, .073, upright);
}
/** A Forged body is a little taller than a human. It lies along the axis. */
function frame(a: Atelier) {
  centres(a, .084);
  a.box(p.steel, [.018, y, z], [.052, .03, .044]);
  a.box(p.ochre, [.03, y + .0155, z], [.018, .005, .02]);
  a.drum(p.blue, [.026, y, z - .022], .007, .004, .007, 10, towards);
  a.box(p.slate, [-.016, y, z], [.02, .022, .03]);
  a.drum(p.steel, [.049, y, z], .008, .012, .008, 8, across);
  a.box(p.pearl, [.066, y, z], [.022, .022, .02]);
  a.box(p.blue, [.066, y + .0115, z], [.008, .002, .014]);
  for (const s of sides) {
    a.ball(p.ochre, [.036, y, z + s * .03], [.011, .011, .011]);
    a.beam(p.steel, [.034, y, z + s * .034], [.0, y - .003, z + s * .037], .006, .005, false, 8);
    a.beam(p.pearl, [.0, y - .003, z + s * .037], [-.032, y, z + s * .035], .006, .004, false, 8);
    a.ball(p.ochre, [-.026, y, z + s * .012], [.008, .008, .008]);
    a.beam(p.steel, [-.028, y, z + s * .012], [-.055, y + .002, z + s * .013], .007, .006, false, 8);
    a.beam(p.pearl, [-.055, y + .002, z + s * .013], [-.082, y, z + s * .012], .007, .005, false, 8);
    a.box(p.carbon, [-.083, y + .004, z + s * .012], [.006, .02, .013]);
  }
  weld(a, .034, .0305, diagonal);
  weld(a, .034, .032, upright);
}
export const pieces: Record<WorkshopJob, (a: Atelier) => void> = { hull, item, vehicle, frame };
