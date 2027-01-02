/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
import { builtShare, newWork, nextStageAt, usedGrams, worksStage, type ResourceId, type WorksStage } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, WorkReading } from '../../../api';

export interface SiteProgress {
  stage: WorksStage;
  /** Level under construction over a standing one. */
  goal: number | null;
  share: number | null;
  /** Instant of the next change of stage on the site. Null when the works
   * wait for a good, when time stands still, or when only the server can end the works. */
  turnsAt: number | null;
}
type World = Pick<PlanetDetail, 'hibernation'>;

/** Time as the works of a world count it. A sealed world stands still. */
export function worksNow({ hibernation: lock }: World, nowMs: number) {
  return lock?.mode === 'sealed' ? (lock.sealedMs ?? lock.dueMs) : nowMs;
}
/** The one reading of the works, for the planet, the inspection and the words. */
export function siteProgress(b: PlanetBuilding, world: World, nowMs: number): SiteProgress {
  const now = worksNow(world, nowMs);
  const next = now === nowMs ? nextStageAt(b, now) : null;
  return {
    stage: worksStage(b, now),
    goal: b.status === 'constructing' ? (b.upgradeTo ?? null) : null,
    share: b.status === 'constructing' || b.status === 'demolishing' ? builtShare(b, now) : null,
    turnsAt: next !== null && b.completesAt && next < Date.parse(b.completesAt) ? next : null,
  };
}
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O1-123 | docs/DAT.md §§14.154, 14.227 */
/** What a work has taken now, from the progress of the instant. */
export function takenNow(w: WorkReading, good: ResourceId, doneMs: number) {
  const price = w.price[good] ?? 0;
  if (w.prepaid) return price;
  if (w.steel) {
    const clock = { ...newWork({}, w.totalMs), ...w.steel };
    return (usedGrams(clock, Math.floor(doneMs))[good] ?? 0) / 1e6;
  }
  const prior = w.subject?.prior?.[good] ?? 0;
  // Order clocks have whole milliseconds. Use the same integer products
  // as the store even for the full cost of an orbital structure. A building
  // with a changed crew can have an equivalent fractional clock.
  const grams = w.subject && Number.isSafeInteger(w.totalMs) && Number.isFinite(doneMs)
    ? usedGrams(newWork({ [good]: price - prior }, w.totalMs), Math.floor(doneMs))[good] ?? 0
    : Math.floor((price - prior) * (doneMs / w.totalMs) * 1e6 + 1e-6);
  const now = (Math.round(prior * 1e6) + grams) / 1e6;
  return Math.min(price, Math.max(w.taken[good] ?? 0, now));
}
