/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
import type { Group } from 'three';
import { partsOf, type Part } from './jointSkin';
import { hullBearings, hullSpan } from './hullMechanism';
import { factorySolids } from './factoryCheck';
import { apart, travel } from './flightSweep';

type Body = ReturnType<typeof travel>;

/** The jack and shoe move together. The bottom of the jack remains on
 * the top face of the brass pad, since both add the same displacement.
 * The column's upper end stays bolted. Its full translating envelope is
 * conservative against every other neighbour. */
function onShoe(a: Body, b: Body) {
  const [jack, shoe] = a.name.startsWith('jack') ? [a, b] : [b, a];
  if (!jack.name.startsWith('jack') || !shoe.name.startsWith('shoe')) return false;
  // The difference is affine. Check both endpoints with the same
  // stroke, comparing the pad's *top* and the rod's bottom throughout.
  for (const t of [0, 1]) {
    const bottom = jack.project([0, 1, 0], [t, t])[0];
    const top = shoe.project([0, 1, 0], [t, t])[1];
    if (bottom < top - 1e-6) return false;
  }
  return true;
}

export function hullFaults(m: Group) {
  const sweeps = hullBearings(m);
  const bounds = (p: Part) => hullSpan(p, sweeps.get(p.name));
  const swept = partsOf(m).filter(p => p.mobile).map(bounds);
  const solids = factorySolids(m, p => {
    if (p.mobile) return true;
    const here = bounds(p);
    return swept.some(box => box.intersectsBox(here));
  });
  const cast: Body[] = [], moving: Body[] = [];
  for (const piece of solids) (piece.part.mobile ? moving : cast).push(travel(piece, sweeps.get(piece.part.name)));
  if (!moving.length || new Set(moving.map(p => p.name)).size !== sweeps.size) throw Error('Missing hull parts');
  const faults = new Map<string, string>();
  // Sort on the long axis. Pairs on one rigid mount never change their
  // relative positions. Test all other pairs over independent intervals.
  const sorted = cast.concat(moving).sort((a, b) => a.limits[0]![0] - b.limits[0]![0]);
  for (const a of moving) for (const b of sorted) {
    if (b.limits[0]![0] > a.limits[0]![1]) break;
    if (b.limits[0]![1] < a.limits[0]![0] || a.name === b.name) continue;
    if (b.s.part.mobile && b.name < a.name) continue;
    if (a.limits[1]![1] < b.limits[1]![0] || b.limits[1]![1] < a.limits[1]![0] ||
        a.limits[2]![1] < b.limits[2]![0] || b.limits[2]![1] < a.limits[2]![0]) continue;
    const key = a.name + '/' + b.name;
    if (!faults.has(key) && !onShoe(a, b) && !apart(a, b)) faults.set(key, a.label + ' / ' + b.label);
  }
  return [...faults.values()];
}
