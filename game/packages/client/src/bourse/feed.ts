/** @spec docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { useCallback, useEffect, useState } from 'react';
import { Refusal } from './api';

type Read<T> = (signal: AbortSignal) => Promise<T>;
type Reading<T> =
  | { state: 'loading' }
  | { state: 'error'; error: unknown }
  | { state: 'ready'; data: T; received: number; refreshing: boolean };

/** The callback identifies the complete request, including the account.
 * Hide the old data synchronously if the query changes. Retain the current
 * reading only during a refresh of the very same query. */
export function useReading<T>(read: Read<T> | null, revision: number, retain = true): Reading<T> {
  const [last, setLast] = useState<{ read: Read<T>; revision: number; reading: Reading<T> }>();
  useEffect(() => {
    if (!read) {
      setLast(undefined);
      return;
    }
    let disposed = false;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 9000);
    setLast(prior => retain && prior?.read === read && prior.reading.state === 'ready'
      ? { read, revision, reading: { ...prior.reading, refreshing: true } }
      : { read, revision, reading: { state: 'loading' } });
    read(controller.signal).then(data => {
      if (disposed) return;
      if (controller.signal.aborted) throw new Refusal('unavailable');
      setLast({ read, revision, reading: { state: 'ready', data, received: performance.now(), refreshing: false } });
    }).catch((error: unknown) => {
      if (!disposed) setLast({ read, revision, reading: { state: 'error', error } });
    }).finally(() => window.clearTimeout(timeout));
    return () => {
      disposed = true;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [read, revision, retain]);
  return last && last.read === read && (retain || last.revision === revision) ? last.reading : { state: 'loading' };
}

/** One refresh cadence for the desk and its visible book or comparison.
 * A hidden or disconnected station holds no private reading. */
export function useReception() {
  const [revision, tick] = useState(0);
  const refresh = useCallback(() => tick(n => n + 1), []);
  const [awake, setAwake] = useState(() => !document.hidden && navigator.onLine);
  useEffect(() => {
    const wake = () => {
      setAwake(!document.hidden && navigator.onLine);
      refresh();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    window.addEventListener('offline', wake);
    const timer = window.setInterval(() => {
      if (!document.hidden && navigator.onLine) refresh();
    }, 12000);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      window.removeEventListener('offline', wake);
    };
  }, [refresh]);
  return { revision, refresh, awake };
}
