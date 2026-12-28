/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §§05, 06, 07 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 */
import type { CrystalResource } from '@atg/shared';
import { type Atelier, type XYZ } from '../atelier';
import { cuts } from '../architecture/factoryCycles';

/** One crystal standing on `foot`. The facets, proportions and colours belong
 * to its kind, so it is told apart without its colour. */
export function crystal(a: Atelier, kind: CrystalResource, [x, y, z]: XYZ, r: number, height: number) {
  const { body, tip, sides, cap, slim, twist } = cuts[kind], w = r * slim, shaft = height * (1 - cap);
  const turn: XYZ = [0, twist, 0];
  a.drum(body, [x, y + shaft * .1, z], w * .8, shaft * .2, w, sides, turn);
  a.drum(body, [x, y + shaft * .6, z], w, shaft * .8, w * .94, sides, turn);
  a.drum(tip, [x, y + shaft + height * cap / 2, z], w * .94, height * cap, kind === 'crystal_nox' ? w * .3 : w * .06, sides, turn);
}
/** A cut piece, with the same facets, lying down. */
export function shard(a: Atelier, kind: CrystalResource, [x, y, z]: XYZ, size: number, lean = 0) {
  const { body, tip, sides, slim } = cuts[kind], r = size * .5 * slim;
  a.drum(body, [x - size * .2, y, z], r, size, r * .9, sides, [Math.PI / 2, 0, lean]);
  a.drum(tip, [x - size * .2, y, z + size * .7], r * .9, size * .4, r * .15, sides, [Math.PI / 2, 0, lean]);
}
