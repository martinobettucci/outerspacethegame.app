/** @spec docs/BACKLOG.md#O1-113 | docs/DAT.md §14.195 */
/** @verifies docs/BACKLOG.md#O1-113 | docs/DAT.md §14.195 */
/** A price list as the server serves it, dated from the clock of the test. */
import { ALL_RESOURCE_IDS, POD_DAILY_CAP, POD_MIN_ACCOUNT_AGE_DAYS, type ResourceId } from '@atg/shared';
import type { api } from '../api';

type Served = Omit<Awaited<ReturnType<typeof api.podPrices>>, 'receivedAtMs' | 'receivedWallMs'>;

export interface PodChanges {
  prices?: Partial<Record<ResourceId, number>>;
  /** Time to the next count, from now. */
  countInMs?: number;
  left?: number;
  freeInMs?: number | null;
  /** A young account waits this long still. */
  youngMs?: number;
}

export function podList({ prices = {}, countInMs = 200_000, left = POD_DAILY_CAP, freeInMs = null,
  youngMs = 0 }: PodChanges = {}): Served {
  const now = Date.now();
  return {
    censusTakenAt: new Date(now + countInMs - 360_000).toISOString(),
    nextCensusAt: new Date(now + countInMs).toISOString(),
    serverNowMs: now,
    prices: Object.fromEntries(ALL_RESOURCE_IDS.map((good) => [good, prices[good] ?? 40])) as Served['prices'],
    day: { cap: POD_DAILY_CAP, left, freeInMs },
    eligibility: { eligible: youngMs <= 0, minAccountAgeDays: POD_MIN_ACCOUNT_AGE_DAYS,
      eligibleAt: new Date(now + youngMs).toISOString() },
  };
}
