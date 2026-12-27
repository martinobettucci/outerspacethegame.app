/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
import { builtShare, nextStageAt, worksStage, type WorksStage } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../../../api';

export interface SiteProgress {
  stage: WorksStage;
  /** Level under construction over a standing one. */
  goal: number | null;
  share: number | null;
  /** Instant of the next change of stage on the site. Null when a payment decides
   * it, when time stands still, or when only the server can end the works. */
  turnsAt: number | null;
}
type World = Pick<PlanetDetail, 'machining' | 'hibernation'>;

/** Time as the works of a world count it. A sealed world stands still. */
export function worksNow({ hibernation: lock }: World, nowMs: number) {
  return lock?.mode === 'sealed' ? (lock.sealedMs ?? lock.dueMs) : nowMs;
}
/** The one reading of the works, for the planet, the inspection and the words. */
export function siteProgress(b: PlanetBuilding, world: World, nowMs: number): SiteProgress {
  const now = worksNow(world, nowMs), order = world.machining?.find((o) => o.kind === 'building' && o.targetId === b.id);
  const next = now === nowMs ? nextStageAt(b, now, order) : null;
  return {
    stage: worksStage(b, now, order),
    goal: b.status === 'constructing' ? (b.upgradeTo ?? null) : null,
    share: b.status === 'constructing' || b.status === 'demolishing' ? builtShare(b, now, order) : null,
    turnsAt: next !== null && next < Date.parse(b.completesAt!) ? next : null,
  };
}
