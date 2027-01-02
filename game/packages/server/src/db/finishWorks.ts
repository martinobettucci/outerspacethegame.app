/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.143 */
/** The proof careers wait for their sites as a player does: works that miss a
 * good end later than announced. */
import type { planetDetail } from '../services/planets.js';

type World = Pick<Awaited<ReturnType<typeof planetDetail>>, 'buildings'>;

/** End announced at the order. A career that starts works it cannot feed fails. */
export function plannedEnd(site: { completesAt: Date | null }): number {
  if (!site.completesAt) throw new Error('These works wait for a good from their first hour.');
  return site.completesAt.getTime();
}

/** Lets time pass until nothing is under construction. */
export async function finishWorks(read: () => Promise<World>, pass: (untilMs: number) => Promise<void>): Promise<void> {
  for (let round = 0; round < 200; round++) {
    const sites = (await read()).buildings.filter((b) => b.status === 'constructing');
    if (!sites.length) return;
    const stuck = sites.find((b) => !b.works?.endsAt);
    if (stuck) throw new Error(`Works never end: ${stuck.key} waits for ${stuck.works?.stop?.goods.join(', ')}.`);
    await pass(Math.max(...sites.map((b) => Date.parse(b.works!.endsAt!))));
  }
  throw new Error('The works never end.');
}
