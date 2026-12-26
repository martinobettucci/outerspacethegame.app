/** @spec docs/BACKLOG.md#O6-45 | docs/OBSERVATORY.md §§1, 2, 4.1, 5 | docs/BOURSE.md §2 | docs/BALANCE_LOG.md M8 | docs/SCHEMA.md §079 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import type { Evidence } from './journal.js';
import { normalize, DAY, records } from './timeline.js';
import { income, sold, supply, trades } from './volume.js';
import { durations } from './durations.js';
import { fields } from './field.js';
import { passages } from './corridors.js';

/** One pass over a single consistent database snapshot. The reporting
 * boundary deliberately does not spread raw facts, subjects or keys. */
export function measure(data: Evidence, from: number, until: number, fallbackScale: number) {
  const t = normalize(data, from, until, fallbackScale);
  const { M3, M5, M10 } = durations(t);
  const { M6, M7, M9, M12 } = fields(t);
  return {
    revision: '079.2',
    window: {
      start: new Date(from).toISOString(),
      exclusiveEnd: new Date(until).toISOString(),
      gameMs: t.end - t.start,
      gameDays: (t.end - t.start) / DAY,
      speed: t.scale,
      coverage: t.partial ? 'partial' : 'since installation',
      installed: new Date(t.installedAt).toISOString(),
      seen: t.facts.filter((e) => e.at >= t.start && e.at < t.end).length,
      earlier: t.facts.filter((e) => e.at < t.start).length,
      censuses: records(t, 'census', true).filter((e) => e.at >= t.start).length,
    },
    M1: supply(t),
    M2: passages(t),
    M3,
    M4: sold(t),
    M5,
    M6,
    M7,
    M8: income(t),
    M9,
    M10,
    M11: trades(t),
    M12,
  };
}
export function boundary(data: Evidence, now: number, mode: string) {
  const first = data.facts.reduce((n, f) => Math.min(n, f.at), Math.min(now - 1, data.installedAt));
  if (mode === 'census') {
    const times = data.facts.filter((f) => f.stream === 'census' && f.at <= now).map((f) => f.at);
    const from = times.reduce((a, b) => Math.min(a, b), Infinity),
      until = times.reduce((a, b) => Math.max(a, b), -Infinity);
    if (until <= from) throw Error('Two distinct completed censuses are required');
    return { from, until };
  }
  if (mode === 'all') return { from: first, until: now };
  throw Error('Expected all, census or two UTC millisecond bounds');
}
export const encodeReport = (r: ReturnType<typeof measure>) =>
  JSON.stringify(r, (_, v: unknown) => (typeof v === 'bigint' ? v.toString() : v), 2);
