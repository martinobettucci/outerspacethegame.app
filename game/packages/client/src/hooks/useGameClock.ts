/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.2 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Deterministic sim core”; docs/GAME_BOOK.md §15; docs/DESIGN_GUIDE.md §1. */
import { clockReceipts, clockSetting, gameNow, onClockChange, useClockSetting, wallDeadline, wallNow } from './devClock';
import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';

const Relative = createContext(false);
export const ReceiptClock = Relative.Provider;

const TICK_MS = 1_000;

// A slow or stopped calendar can keep the same whole millisecond across
// ticks. Real deadlines (e.g. the life of a signature) must still count down.
const read = () => clockSetting() ? { now: gameNow() } : gameNow();
let snapshot = read();
let ticker: number | null = null;
let leaveClock: (() => void) | undefined;
const listeners = new Set<() => void>();

function publishNow() {
  snapshot = read();
  listeners.forEach((listener) => listener());
}

function stopTicker() {
  if (ticker === null || typeof window === 'undefined') return;
  window.clearInterval(ticker);
  ticker = null;
}

function startTicker() {
  if (
    ticker !== null ||
    typeof window === 'undefined' ||
    (typeof document !== 'undefined' && document.visibilityState === 'hidden')
  ) {
    return;
  }
  ticker = window.setInterval(publishNow, TICK_MS);
}

function handleVisibilityChange() {
  if (document.visibilityState === 'hidden') {
    stopTicker();
    return;
  }
  publishNow();
  startTicker();
}

/** Calls back at each tick of the shared clock, for a reader that keeps its own snapshot. */
export function watchGameClock(listener: () => void) {
  listeners.add(listener);

  if (listeners.size === 1 && typeof document !== 'undefined') {
    snapshot = read();
    if (import.meta.env.DEV) leaveClock = onClockChange(publishNow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    startTicker();
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof document !== 'undefined') {
      stopTicker();
      leaveClock?.();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  };
}

function getSnapshot() {
  return snapshot;
}

/**
 * A single shared client clock for presentation-only countdowns. The ticker
 * sleeps while the page is hidden and immediately catches up on return.
 */
export function useCalendarClock(): number {
  useClockSetting();
  const value = useSyncExternalStore(watchGameClock, getSnapshot, gameNow);
  return typeof value === 'number' ? value : value.now;
}

// Some readouts subtract the device time at receipt from the ticker.
// Give them elapsed calendar time from that receipt, even across a pause.
// Absolute deadlines in the same window stay on useCalendarClock.
function useReportClock() {
  const now = useCalendarClock();
  const origin = useContext(Relative) ? clockReceipts()?.origin : undefined;
  const device = useMemo(() => origin == null ? 0 : Date.now(), [origin]);
  return origin == null ? now : device + Math.max(0, now - origin);
}

export const useGameClock = import.meta.env.DEV ? useReportClock : useCalendarClock;

export interface RemainingDuration {
  milliseconds: number;
  overdue: boolean;
  display: string;
  accessible: string;
}

const pad = (value: number) => String(value).padStart(2, '0');

const unit = (value: number, singular: string) =>
  `${value} ${singular}${value === 1 ? '' : 's'}`;

/** Pure formatter kept separate from the hook for deterministic tests. */
export function describeRemaining(
  completesAt: string | number | Date,
  nowMs: number,
): RemainingDuration | null {
  const targetMs =
    completesAt instanceof Date
      ? completesAt.getTime()
      : typeof completesAt === 'number'
        ? completesAt
        : Date.parse(completesAt);

  if (!Number.isFinite(targetMs)) return null;

  const milliseconds = Math.max(0, targetMs - nowMs);
  if (milliseconds <= 0) {
    return {
      milliseconds: 0,
      overdue: true,
      display: 'FINALIZING',
      accessible: 'Finalizing with the simulation',
    };
  }

  // Ceil prevents a misleading 00:00:00 before the authoritative deadline.
  const totalSeconds = Math.ceil(milliseconds / 1_000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  const display = days > 0
    ? `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  const accessibleParts = [
    days > 0 ? unit(days, 'day') : null,
    hours > 0 ? unit(hours, 'hour') : null,
    minutes > 0 ? unit(minutes, 'minute') : null,
    unit(seconds, 'second'),
  ].filter((part): part is string => part !== null);

  return {
    milliseconds,
    overdue: false,
    display,
    accessible: `${accessibleParts.join(', ')} remaining`,
  };
}

/** The calendar remainder is the input to the game counter. The other
 * display follows the wall deadline, including the fractional tick. */
export function readDeadline(target: Date, now: number) {
  const countdown = describeRemaining(target, now);
  const at = target.getTime();
  if (!countdown) return { countdown, due: null, real: null };
  if (!clockSetting()) return { countdown, due: at, real: countdown };
  const due = wallDeadline(at);
  return { countdown, due, real: due == null ? null : describeRemaining(due, wallNow()) };
}

/** Concise physical duration of an order once the server scale is applied. */
export function formatWallTime(ms: number): string {
  if (!Number.isFinite(ms)) return '—';
  if (ms <= 0) return '0 s';
  if (ms < 1000) return Math.ceil(ms) + ' ms';
  const s = Math.ceil(ms / 1000);
  if (s < 60) return s + ' s';
  const m = Math.floor(s / 60);
  if (m < 60) return m + ' min' + (s % 60 ? ' ' + s % 60 + ' s' : '');
  const h = Math.floor(m / 60);
  if (h < 24) return h + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '');
  return Math.floor(h / 24) + ' d' + (h % 24 ? ' ' + h % 24 + ' h' : '');
}
