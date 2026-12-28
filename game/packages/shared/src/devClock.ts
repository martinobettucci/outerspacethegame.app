/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** A reading at an integer UTC millisecond. Dates in the save remain in
 * calendar milliseconds, even when the displayed speed changes. */
export interface DevClockReading {
  base: number;
  speed: number;
  revision: number;
  wallMs: number;
  nowMs: number;
  /** Game milliseconds not yet enough for one calendar millisecond. */
  remainder: number;
}

export function devClockStops(base: number): number[] {
  return [...new Set([0, 1, 4, 60, 240, 600, 1200, 3600, base])].sort((a, b) => a - b);
}

export function advanceClock(from: DevClockReading, wallMs: number): DevClockReading {
  if (wallMs <= from.wallMs) return from;
  const game = BigInt(from.remainder) + BigInt(wallMs - from.wallMs) * BigInt(from.speed);
  const base = BigInt(from.base);
  const nowMs = from.nowMs + Number(game / base);
  if (!Number.isSafeInteger(nowMs) || !Number.isFinite(new Date(nowMs).getTime())) {
    throw new RangeError('Calendar outside supported dates');
  }
  return { ...from, wallMs, nowMs, remainder: Number(game % base) };
}
