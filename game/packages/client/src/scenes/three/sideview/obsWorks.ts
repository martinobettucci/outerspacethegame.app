/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 */
import type { ObsFacts } from '../../../interior/obs';
import type { Kit } from './kit';
import { TROUBLE } from './obsPlan';
import { petal } from './obsShell';
import { barrier, floodlight, scaffold } from './waterWorks';
import { tone } from './workshopLooks';

/** Light of a site: it has the hall for itself while nothing else burns. [TUNE] */
const NIGHT = 34, DAY = 7;
/** What says works, damage or repair before a word is read. */
export function siteProps(k: Kit, { state, damaged }: Pick<ObsFacts, 'state' | 'damaged'>) {
  const works = state === 'works', repair = state === 'repair', { x, z, hx, hz } = TROUBLE;
  if (!works && !repair && !damaged) return;
  barrier(k, x, z, hx, hz, 9);
  if (works) k.part('new petals', () => {
    // The petals that will go up, flat on two beams.
    for (const s of [-1, 1]) k.box('concrete', 0x9a7a4c, [x + s * 0.5, 0.06, z], [0.12, 0.12, 0.8], { bevel: 0.01 });
    for (let i = 0; i < 4; i++) { k.box('panel', tone.pearl, [x, 0.17 + i * 0.11, z], [1.5 - i * 0.04, 0.1, 0.78], { bevel: 0.02 }); }
  });
  else k.part('broken petal', () => {
    petal(k, [x - 0.3, 0.33, z], [-1.15, 0.35, 0.12], [0, 0.7, 0.4], 0.86, 0.72); k.box('panel', tone.pearl, [x + 0.45, 0.1, z + 0.12], [0.5, 0.1, 0.4], { rot: [0.1, 0.6, 0.12], bevel: 0.02 });
    k.box('steel', tone.brass, [x + 0.5, 0.05, z - 0.28], [0.5, 0.05, 0.05], { rot: [0, 0.4, 0] }); for (let i = 0; i < 5; i++) k.box('panel', 0xc8c3ba, [x - 0.1 + i * 0.17, 0.03, z + 0.36 - (i % 2) * 0.12], [0.1, 0.05, 0.08], { rot: [0, i, 0], bevel: 0.01 });
  });
  if (!works && !repair) return;
  scaffold(k, 10.4, -10.5, 2.2, 1, works ? [1.7, 3.3, 4.9] : [1.7, 3.3], DAY);
  if (works) scaffold(k, 17.6, -10.5, 2.2, 1, [1.7, 3.3, 4.9], DAY);
  floodlight(k, 7.4, -3.4, NIGHT, 'beacon');
  if (works) floodlight(k, 20.6, -3.4, NIGHT, 'beacon');
}
