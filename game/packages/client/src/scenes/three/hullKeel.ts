/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
import { isCrusader, occupiesDock } from '@atg/shared';
import { paint as p, type Atelier, type XYZ } from './atelier';
import { travel } from './hullMechanism';
import type { HullFrame } from './hullDrive';

/** The legs grow below the actual bottom of the fitted banks, including
 * through-containers. The hatch and its locks fit between the three feet. */
export function landingSet(a: Atelier, category: string, size: string | null) {
  const cargo = category === 'cargo';
  const tug = cargo && size === 's';
  const heavy = cargo && size === 'l';
  const orbital = isCrusader(category, size);
  const liner = category === 'civil', courier = category === 'personal';
  // Pick up the cabin, clear of the induction rings. In the hold the
  // racks can extend below the floor, so take their actual lower rail.
  const bottom = a.underside();
  const floor = liner ? -0.467 : courier ? -0.299 : bottom;
  const y = floor - 0.045;
  const z = tug ? 0.28 : 0;
  const aft = cargo ? -0.29 : liner ? -1.42 : courier ? -1.15 : -1.02;
  const span = tug ? 0.34 : heavy ? 0.58 : 0.32;
  const length = 0.038;
  const sole = y - length;
  const stroke = sole - (bottom - (heavy ? 0.425 : 0.335));
  const gear = (f: HullFrame) => f.gear;
  if (!orbital) for (const [x, side] of [[aft, -1], [aft, 1], [1.31, 0]] as const) {
    const at = z + span * side;
    const seat: XYZ = [x, y + 0.045, at];
    // Tripod braces pick up the load on both sides of each jack.
    for (const sign of [-1, 1]) {
      const anchor: XYZ = heavy && !side
        ? [x, -0.42, sign * 0.34]
        : [x + sign * 0.15, -0.08, at * 0.74];
      a.beam(p.slate, anchor, seat, 0.064, 0.038, false, 6);
    }
    a.drum(p.steel, seat, 0.083, 0.09, 0.11, 8);
    travel(a, 'jack', [0, -stroke, 0], gear, () => {
      a.drum(p.frost, [x, y - length / 2, at], 0.041, length, 0.041, 8);
    }, { base: y, length });
    travel(a, 'shoe', [0, -stroke, 0], gear, () => {
      a.drum(p.brass, [x, sole - 0.014, at], 0.068, 0.028, 0.064, 8);
      a.box(p.slate, [x, sole - 0.049, at], [0.285, 0.042, 0.162]);
      a.box(p.joint, [x, sole - 0.08, at], [0.257, 0.02, 0.14]);
      a.lamp(p.ice, [x + 0.142, sole - 0.049, at], [0.006, 0.013, 0.078]);
    });
  }

  const x = 0.49;
  // The carrier's spine runs above the gap between its two banks.
  const ceiling = heavy ? 0.15 : 0;
  a.box(p.slate, [x, (ceiling + y) / 2, z], [0.36, ceiling - y, 0.3]);
  a.box(p.joint, [x, y + 0.01, z], [0.55, 0.037, 0.66]);
  a.mark('socket', () => a.lamp(p.ice, [x + 0.275, y + 0.01, z], [0.009, 0.025, 0.11]));
  for (const s of [-1, 1]) {
    const leaf = z + s * 0.078;
    a.box(p.steel, [x + s * 0.238, y - 0.032, z], [0.033, 0.052, 0.648]);
    const cover = () => {
      a.box(p.frost, [x, y - 0.033, leaf], [0.443, 0.041, 0.151]);
      a.box(p.brass, [x, y - 0.058, leaf - s * 0.045], [0.353, 0.012, 0.027]);
      for (const edge of [-1, 1])
        a.box(p.slate, [x + edge * 0.134, y - 0.062, leaf + s * 0.013], [0.04, 0.02, 0.072]);
    };
    if (orbital) a.mark('hatch-fixed', cover);
    else travel(a, 'hatch', [0, 0, s * 0.156], f => tug ? f.passage : Math.max(f.passage, f.freight), cover);
    if (orbital || !occupiesDock(category, size)) continue;
    const outer = z + s * 0.36;
    a.box(p.steel, [x, y + 0.01625, outer], [0.48, 0.0595, 0.078]);
    travel(a, 'lock', [s * 0.13, 0, 0], f => f.lock, () => {
      a.box(p.ochre, [x, y - 0.039, outer], [0.139, 0.051, 0.077]);
      a.box(p.brass, [x + s * 0.037, y - 0.077, outer], [0.076, 0.049, 0.108]);
    });
  }
}
