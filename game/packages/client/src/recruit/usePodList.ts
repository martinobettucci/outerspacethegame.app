/** @spec docs/BACKLOG.md#O1-113 | docs/DAT.md §14.195 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/**
 * The price list of the pods. It reads itself again when something it counts
 * down to is reached: the next count, the end of the new-account wait, the first
 * pod of the day to come back. It remembers which prices moved since the reading
 * before, until the next press.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_RESOURCE_IDS, type ResourceId } from '@atg/shared';
import { api } from '../api';
import { gameNow, useClockSetting, wallDelay, wallNow } from '../hooks/devClock';
import { ReadingOrder } from '../hooks/readingOrder';

export type PodList = Awaited<ReturnType<typeof api.podPrices>>;
export type PriceMoves = Partial<Record<ResourceId, 'up' | 'down'>>;

/** Shortest pause between two readings, while an awaited count has not come. */
const RETRY_MS = 1_500;
/** Pause after a reading that failed, or with no count queued. */
const IDLE_MS = 10_000;

/** The calendar of the server, carried from the reading to now. */
export const listNow = (list: PodList, clock: number) =>
  list.serverNowMs + Math.max(0, clock - list.receivedAtMs);

export function usePodList() {
  const [list, setList] = useState<PodList | null>(null);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  const [moves, setMoves] = useState<PriceMoves>({});
  const [order] = useState(() => new ReadingOrder());
  const shown = useRef<PodList | null>(null);
  const setting = useClockSetting();

  const read = useCallback(async () => {
    const turn = order.begin();
    try {
      const next = await api.podPrices();
      if (!order.settle(turn)) return;
      const before = shown.current;
      shown.current = next;
      setList(next);
      setFailure(null);
      if (before && before.censusTakenAt !== next.censusTakenAt)
        setMoves(Object.fromEntries(ALL_RESOURCE_IDS
          .filter((good) => next.prices[good] !== before.prices[good])
          .map((good) => [good, next.prices[good] > before.prices[good] ? 'up' : 'down'])));
    } catch (error) {
      if (order.settle(turn)) setFailure({ error });
    }
  }, [order]);

  useEffect(() => {
    void read();
    return () => order.supersede();
  }, [read, order]);

  useEffect(() => {
    if (!list && !failure) return;
    const waits: number[] = [];
    if (failure) waits.push(IDLE_MS);
    else if (list) {
      const now = listNow(list, gameNow());
      // A stopped clock has no date for a calendar deadline.
      const calendar = (at: string) => {
        const wait = wallDelay(Math.max(0, Date.parse(at) - now));
        if (wait != null) waits.push(wait);
      };
      if (list.nextCensusAt) calendar(list.nextCensusAt);
      else waits.push(IDLE_MS);
      if (!list.eligibility.eligible) calendar(list.eligibility.eligibleAt);
      if (list.day.left === 0 && list.day.freeInMs != null)
        waits.push(list.day.freeInMs - (wallNow() - list.receivedWallMs));
    }
    if (!waits.length) return;
    const timer = setTimeout(() => void read(),
      Math.min(2_147_000_000, Math.max(RETRY_MS, Math.min(...waits) + 400)));
    return () => clearTimeout(timer);
  }, [list, failure, setting, read]);

  return { list, failure, moves, read, seen: useCallback(() => setMoves({}), []) };
}
