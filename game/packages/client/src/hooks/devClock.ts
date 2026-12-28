/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
import { useSyncExternalStore } from 'react';
import type { DevClockReading } from '@atg/shared';

interface Receipts {
  origin?: number;
  protections: Map<string, { at: number; wall: number }>;
}

interface Clock {
  receipts: Receipts;
  player: string;
  /** Stable for the life of a revision. The account need not redraw on each reading. */
  setting: DevClockReading;
  sample: DevClockReading;
  received: number;
}
let clock: Clock | undefined;
const listeners = new Set<() => void>();

export function onClockChange(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function clockSetting() {
  return import.meta.env.DEV ? clock?.setting : undefined;
}
export const useClockSetting = import.meta.env.DEV
  ? () => useSyncExternalStore(onClockChange, clockSetting, clockSetting)
  : () => undefined;

export function clockReceipts(viewer?: string) {
  return import.meta.env.DEV && (!viewer || viewer === clock?.player) ? clock?.receipts : undefined;
}

export function forgetClock() {
  if (!clock) return;
  clock = undefined;
  listeners.forEach(notify => notify());
}

/** The account installs a setting. A reply to a turn can only update the
 * session and revision it came from. Poll and order replies may cross. */
export function acceptReading(player: string, sample?: DevClockReading, expected?: DevClockReading) {
  if (!import.meta.env.DEV) return;
  if (expected && (expected !== clock?.setting || player !== clock.player)) return clockSetting();
  if (!sample) {
    forgetClock();
    return;
  }
  const prior = clock?.player === player ? clock.sample : undefined;
  if (prior && (prior.revision > sample.revision ||
    (prior.revision === sample.revision && prior.wallMs >= sample.wallMs))) return clockSetting();
  const changed = !prior || prior.revision !== sample.revision;
  const setting = changed ? sample : clock!.setting;
  const receipts = prior ? clock!.receipts : { protections: new Map() };
  clock = { player, setting, sample, received: performance.now(), receipts };
  if (changed) listeners.forEach(notify => notify());
  return setting;
}

const elapsed = (anchor: Clock) => Math.max(0, Math.floor(performance.now() - anchor.received));

/** Estimate from the last reading, independently of the device's UTC offset.
 * This only moves displays. A server response alone can complete an order. */
export function gameNow() {
  if (!import.meta.env.DEV || !clock) return Date.now();
  const { nowMs, base, speed, remainder } = clock.sample;
  return nowMs + Math.floor((elapsed(clock) * speed + remainder) / base);
}

export function wallNow() {
  return import.meta.env.DEV && clock ? clock.sample.wallMs + elapsed(clock) : Date.now();
}

/** Screens with an existing server offset keep it on a fixed calendar. */
export function humanTime(fixedNow: number) {
  return clockSetting() ? wallNow() : fixedNow;
}

/** Convert a calendar interval to a real wait. Pause has no promised end. */
export function wallDelay(ms: number): number | null {
  const reading = clockSetting();
  if (!reading || ms <= 0) return ms;
  return reading.speed ? ms * reading.base / reading.speed : null;
}

export function wallDeadline(target: number): number | null {
  const source = clockSetting();
  if (!source) return target;
  if (!source.speed) return null;
  // Invert the segment once. Recomputing from "now" rounded to a whole
  // calendar tick would move a deadline by up to a tick on every render.
  const due = source.wallMs + Math.ceil(((target - source.nowMs) * source.base - source.remainder) / source.speed);
  return Number.isFinite(due) && Math.abs(due) <= 8.64e15 ? due : null;
}

/** Keep an unchanged wire value on the fixed path. */
export function deadlineIso(iso: string): string | undefined {
  if (!clockSetting()) return iso;
  const due = wallDeadline(Date.parse(iso));
  return due == null ? undefined : new Date(due).toISOString();
}

/** A wake-up for a deadline, never a game action. Each turn supersedes the
 * previous timeout. A completed or unmounted watch cannot wake up again. */
export function scheduleCalendar(at: number, wake: () => void, after = 0, minimum = 0) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = import.meta.env.DEV && clock ? onClockChange(arm) : undefined;
  function cancel() {
    clearTimeout(timer);
    stop?.();
  }
  function arm() {
    clearTimeout(timer);
    const due = wallDeadline(at);
    if (due === null && at > gameNow()) return;
    const left = due === null ? 0 : due - wallNow();
    if (!Number.isFinite(left)) return;
    const wait = Math.max(minimum, Math.max(0, left) + after);
    const longest = 2147483000;
    timer = setTimeout(() => {
      if (wait > longest) return arm();
      cancel();
      wake();
    }, Math.min(longest, wait));
  }
  arm();
  return cancel;
}
