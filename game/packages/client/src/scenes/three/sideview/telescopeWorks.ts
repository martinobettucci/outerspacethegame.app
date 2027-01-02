/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.224, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
import type { TelescopeFacts } from '../../../interior/telescope';
import type { Kit } from './kit';
import { pallet } from './machines';
import { loosePetal } from './telescopeMount';
import { TROUBLE } from './telescopePlan';
import { tone } from './telescopeShell';
import { barrier, floodlight, scaffold } from './waterWorks';

/** The lamps of a site keep their light when the hall sleeps, as in the other buildings. */
const NIGHT = 34;
/** A petal is missing from the dish as long as it lies behind the barrier. */
export const petalGone = ({ state, damaged }: Pick<TelescopeFacts, 'state' | 'damaged'>) => damaged || state === 'repair' || state === 'works';

/** What tells a state at first sight, in the first view and off the ways of everybody. */
export function siteProps(k: Kit, { state, damaged }: Pick<TelescopeFacts, 'state' | 'damaged'>, lit: boolean) {
  const { x, z, hx, hz } = TROUBLE, open = state === 'works' || state === 'repair';
  if (petalGone({ state, damaged })) {
    k.part('loose petal', () => {
      loosePetal(k, x, z, state !== 'works');
      // A new one still has its frame round it.
      if (state === 'works') for (const s of [-1, 1]) { k.box('concrete', 0x8a6a45, [x + s * 0.94, 1.05, z + 0.06], [0.07, 1.62, 0.07], { bevel: 0.008 }); k.box('concrete', 0x8a6a45, [x, 1.05 + s * 0.78, z + 0.06], [1.81, 0.07, 0.07], { bevel: 0.008 }); }
    });
    barrier(k, x, z, hx, hz, lit ? 7 : NIGHT);
  }
  if (state === 'works') k.part('building stores', () => k.at([x + 2.9, 0, z + 1.6], 0, (a) => { pallet(a, 1.5, 1.05); for (let i = 0; i < 3; i++) for (const s of [-0.34, 0.34]) a.box('panel', i % 2 ? tone.frost : tone.pearl, [s, 0.3 + i * 0.3, 0], [0.62, 0.28, 0.86]); }));
  if (open) { scaffold(k, x + 2.55, z - 0.35, 1.5, 0.8, [1.5, 3], NIGHT); floodlight(k, x + 1.4, z + 1.05, NIGHT); }
}
