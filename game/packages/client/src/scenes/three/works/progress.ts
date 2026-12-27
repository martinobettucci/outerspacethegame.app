/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
import { builtShare, nextStageAt, worksStage, type WorksStage } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../../../api';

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
