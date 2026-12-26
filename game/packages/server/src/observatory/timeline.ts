/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import type { Details, Evidence, Observation, Stream } from './journal.js';
export const DAY = 86_400_000;
type State = {
  active?: boolean;
  empire?: string;
  world?: string;
  allied?: boolean;
  asset?: string;
  kind?: string;
  sites?: string[];
  display?: string[];
  outcome?: string;
  beforePlunder?: boolean;
  deployed?: boolean;
  initial?: boolean;
};
export interface Span {
  id: string;
  subject: string;
  start: number;
  end: number | null;
  state: State;
  close: State | null;
}
export interface Timeline {
  universe: string;
  facts: Observation[];
  start: number;
  end: number;
  scale: number;
  origin: number;
  from: number;
  until: number;
  installedAt: number;
  partial: boolean;
}
export function normalize(data: Evidence, from: number, until: number, fallbackScale: number): Timeline {
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(until) || from < 0 || until <= from)
    throw Error('Use an increasing millisecond window');
  const facts = data.facts.filter((e) => e.at <= until);
  const scale = facts[0]?.scale ?? fallbackScale;
  if (!Number.isFinite(scale) || scale <= 0 || facts.some((e) => e.scale !== scale))
    throw Error('A campaign requires one global clock speed');
  const origin = facts.reduce((v, e) => Math.min(v, e.at), from);
  const time = (ms: number) => {
    const value = Math.round((ms - origin) * scale);
    if (!Number.isSafeInteger(value) || value < 0) throw Error('Measurement outside the clock range');
    return value;
  };
  const start = time(from),
    end = time(until);
  if (start === end) throw Error('Window shorter than one game millisecond');
  return {
    universe: data.universe,
    origin,
    scale,
    from,
    until,
    start,
    end,
    installedAt: data.installedAt,
    partial: from < data.installedAt,
    facts: facts
      .map((f) => ({ ...f, at: time(f.at) }))
      .sort(
        (a, b) =>
          a.at - b.at ||
          (BigInt(a.sequence) < BigInt(b.sequence) ? -1 : BigInt(a.sequence) > BigInt(b.sequence) ? 1 : 0),
      ),
  };
}

export function records(t: Timeline, stream: Stream, all = false) {
  return t.facts.filter((e) => e.stream === stream && (all || (e.at >= t.start && e.at < t.end)));
}

/** Last change at a timestamp wins. Close changes at the exclusive
 * upper bound may delimit a prior span but never count as a new event. */
export function chronology(t: Timeline, stream: Stream) {
  const spans: Span[] = [],
    open = new Map<string, Span>();
  let missing = 0,
    late = 0;
  const observed = new Set<string>();
  for (const e of records(t, stream, true)) {
    const subject = String(e.data.subject);
    const prev = open.get(subject);
    const state = e.data.state as State;
    const inside = e.at >= t.start && e.at < t.end;
    if (inside && e.data.late) late++;
    if (prev) {
      prev.end = e.at;
      prev.close = state;
      open.delete(subject);
    } else if (!observed.has(subject) && !state.active && !state.display && inside) missing++;
    observed.add(subject);
    if (!state.active || e.at >= t.end) continue;
    const record: Span = { id: e.sequence, subject, start: e.at, end: null, state, close: null };
    open.set(subject, record);
    spans.push(record);
  }
  return { spans, missing, late, open: open.size };
}

export type Goods = Readonly<Record<string, number>>;
export function asGoods(d: Details, key: string) {
  return (d[key] as Goods | null | undefined) ?? null;
}
export const minor = (v: number | null) =>
  v == null || !Number.isFinite(v) || !Number.isSafeInteger(Math.round(v * 1e6))
    ? null
    : Math.round(v * 1e6);
export const big = (v: number | null) => {
  const a = minor(v);
  return a === null ? null : BigInt(a);
};
