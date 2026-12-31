/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** What works, damage and a repair put in the hall. */
import type { ResearchFacts } from '../../../interior/research';
import type { Kit } from './kit';
import { SCAFFOLDS, TROUBLE } from './researchPlan';
import { PANE } from './researchPyramid';
import { barrier, floodlight, scaffold } from './waterWorks';
import { tone } from './workshopLooks';

const NIGHT = 34, DAY = 7, LONG = PANE.width / 2;
/** The front pane is out of the pyramid in each of the three. */
export const paneGone = ({ state, damaged }: Pick<ResearchFacts, 'state' | 'damaged'>) => damaged || state === 'repair' || state === 'works';

export function siteProps(k: Kit, facts: Pick<ResearchFacts, 'state' | 'damaged'>) {
  if (!paneGone(facts)) return;
  const works = facts.state === 'works', repair = facts.state === 'repair', { x, z, hx, hz } = TROUBLE, y = 0.52;
  barrier(k, x, z, hx, hz, 9);
  // Half of the long pane lies on two trestles. New ones are whole and stacked, the broken one is in pieces.
  k.part('pane trestles', () => { for (const s of [-1, 1]) { k.box('concrete', 0x9a7a4c, [x + s * 0.55, y - 0.03, z], [0.09, 0.06, 0.82], { bevel: 0.01 }); for (const d of [-1, 1]) k.rod('concrete', 0x9a7a4c, [x + s * 0.55, 0, z + d * 0.38], [x + s * 0.55, y - 0.05, z + d * 0.22], 0.03, 0.03, 7); } });
  if (works) k.part('new panes', () => { for (let i = 0; i < 3; i++) { k.box('panel', 0xb9dbe5, [x, y + 0.03 + i * 0.1, z], [LONG - 0.02, 0.04, 0.72], { bevel: 0.008 }); if (i < 2) for (const s of [-1, 1]) k.box('concrete', 0x9a7a4c, [x + s * 0.5, y + 0.08 + i * 0.1, z], [0.08, 0.052, 0.72], { bevel: 0.006 }); } });
  else k.part('broken pane', () => {
    k.box('panel', 0x9fc3ce, [x - 0.36, y + 0.028, z], [0.92, 0.04, 0.72], { rot: [0, 0, 0.018], bevel: 0.006 }); k.box('panel', 0x9fc3ce, [x + 0.52, y + 0.06, z + 0.03], [0.6, 0.04, 0.66], { rot: [0.03, 0.12, -0.05], bevel: 0.006 });
    for (let i = 0; i < 7; i++) k.box('panel', 0xb9dbe5, [x - 0.28 + i * 0.13, 0.025, z + 0.1 + (i % 3) * 0.14], [0.12 - (i % 2) * 0.04, 0.03, 0.08], { rot: [0, i * 1.1, 0], bevel: 0.004 });
    // The crack, dark across the light glass.
    for (const [a, b] of [[-0.7, -0.3], [-0.42, 0.05], [-0.14, 0.3]] as const) k.box('shade', 0x182026, [x + a + 0.1, y + 0.052, z + b], [0.44, 0.008, 0.022], { rot: [0, -0.8, 0.018], bevel: 0 });
    k.box('steel', tone.brass, [x + 0.86, 0.04, z - 0.3], [0.07, 0.07, 0.5], { rot: [0, 0.4, 0] });
  });
  if (!works && !repair) return;
  for (const s of works ? SCAFFOLDS : SCAFFOLDS.slice(0, 1)) scaffold(k, s.x, s.z, 2.2, 1, works ? [1.8, 3.6, 5.4] : [1.8, 3.6], DAY);
  floodlight(k, x - 1.9, z + 0.5, NIGHT, 'beacon');
  if (works) floodlight(k, 18.8, z + 0.3, NIGHT, 'beacon');
}
