/** @spec docs/BACKLOG.md#O6-19 | docs/OVERHAUL.md §O6.19 | docs/BALANCE_LOG.md §18 | docs/GAME_BOOK.md §10/12 | docs/GAME_BIBLE.md §3 | docs/POP_V2_PLAN.md | docs/DESIGN_GUIDE.md §3.2-v2 */
/**
 * Deterministic counterfactual kernel for a silicon blockade. Pure: no clock, randomness or I/O.
 * Each day: the shipment arrives, raw silicon covers today's net needs, any excess is banked,
 * then every lane consumes its own buffer. Amounts are kilograms of silicon-equivalent.
 *
 * Decisions at the edge of capacity:
 * - Today's ration passes through the buffer, so a lane serves at most its capacity per day.
 *   A capacity below demand is a valid bottleneck; what it cannot absorb is free for others.
 * - Banking happens before consumption: a full lane ends the day at capacity minus demand.
 * - When every buffer is full, the surplus stays raw. Nothing is ever discarded.
 * - A lane without demand never receives raw silicon, since conversion cannot be undone.
 * - An opening buffer above its capacity is contradictory: it is refused, never trimmed.
 */
export type Lane = 'parts' | 'meals' | 'fleet';
type Amounts = Record<Lane, number>;
type Store = { raw: number; buffers: Amounts };

/** Canonical lane order. */
export const LANES: readonly Lane[] = ['parts', 'meals', 'fleet'];

/** Input bounds: they keep a run finite and its floating-point arithmetic meaningful. */
export const MAX_DAYS = 36_500;
export const MAX_AMOUNT = 1e12;
export const MIN_POSITIVE_DEMAND = 1e-6;
/** A shortfall up to this share of demand is rounding noise, and the ration counts as full. */
export const SHORTAGE_TOLERANCE = 1e-9;

export interface StressCase {
  readonly days: number;
  /** Raw silicon in stock before the first shipment. */
  readonly initial: number;
  /** Arrivals by zero-based day. Missing days receive nothing; entries past `days` are unused. */
  readonly shipments: readonly number[];
  /** Constant daily need. */
  readonly demand: Readonly<Record<Lane, number>>;
  readonly buffers: Readonly<Record<Lane, number>>;
  /** All three lanes from most to least protected, or max-min fairness. */
  readonly strategy: readonly Lane[] | 'balanced';
  readonly capacities: Readonly<Record<Lane, number>>;
}

/** `raw` and `buffers` are end-of-day stocks, after consumption. */
export interface Day {
  day: number;
  raw: number;
  buffers: Record<Lane, number>;
  served: Record<Lane, number>;
  missed: Record<Lane, number>;
  /** Served share of demand, from 0 to 1. A lane without demand is fully covered: 1. */
  fraction: Record<Lane, number>;
}

export interface StressReport {
  rawEnd: number;
  finalBuffers: Record<Lane, number>;
  timeline: Day[];
  /** First zero-based day with a shortage, or null. */
  firstShort: Record<Lane, number | null>;
  missed: Record<Lane, number>;
  served: Record<Lane, number>;
}

/** Simulates the whole horizon. Throws TypeError or RangeError on malformed input. */
export function runBlockade(s: StressCase): StressReport {
  const plan = readCase(s);
  const { demand, capacities } = plan;
  const today = byLane((lane) => Math.min(demand[lane], capacities[lane]));
  const reserve = byLane((lane) => (demand[lane] > 0 ? capacities[lane] : 0));
  const store: Store = { raw: plan.initial, buffers: { ...plan.buffers } };
  const timeline: Day[] = [];
  const firstShort: StressReport['firstShort'] = { parts: null, meals: null, fleet: null };
  const totalServed = byLane(() => 0);
  const totalMissed = byLane(() => 0);

  for (let day = 0; day < plan.days; day += 1) {
    store.raw += plan.shipments[day] ?? 0;
    // Two passes: nobody banks a reserve while raw silicon could still feed someone today.
    convert(store, today, plan);
    convert(store, reserve, plan);

    const served = byLane((lane) => consume(store, lane, demand[lane]));
    const missed = byLane((lane) => demand[lane] - served[lane]);
    const fraction = byLane((lane) => (demand[lane] === 0 ? 1 : served[lane] / demand[lane]));
    for (const lane of LANES) {
      totalServed[lane] += served[lane];
      totalMissed[lane] += missed[lane];
      if (missed[lane] > 0) firstShort[lane] ??= day;
    }
    timeline.push({ day, raw: store.raw, buffers: { ...store.buffers }, served, missed, fraction });
  }

  const { raw: rawEnd, buffers: finalBuffers } = store;
  return { rawEnd, finalBuffers, timeline, firstShort, missed: totalMissed, served: totalServed };
}

/** Raises buffers towards their targets, as far as raw silicon allows and as the policy orders. */
function convert(store: Store, target: Amounts, { demand, strategy }: StressCase): void {
  const order = strategy === 'balanced' ? LANES : strategy;
  const open = order.filter((lane) => target[lane] > store.buffers[lane]);
  const gap = open.reduce((sum, lane) => sum + target[lane] - store.buffers[lane], 0);
  if (store.raw === 0 || open.length === 0) return;
  if (strategy !== 'balanced' || gap <= store.raw) {
    for (const lane of open) pour(store, lane, target[lane], store.raw);
    return;
  }

  const level = waterLevel(store, open, target, demand);
  const rising = open
    .filter((lane) => level * demand[lane] > store.buffers[lane])
    .sort((a, b) => demand[a] - demand[b]);
  rising.forEach((lane, index) => {
    // The largest demand comes last and absorbs the rounding residue, where it weighs least.
    const isLast = index === rising.length - 1;
    const share = isLast ? store.raw : level * demand[lane] - store.buffers[lane];
    pour(store, lane, target[lane], share);
  });
}

/**
 * Common coverage (buffer / demand) reached by pouring all raw silicon, lowest coverage first.
 * Walks the marks where a lane starts or stops rising; between two marks the cost is linear.
 */
function waterLevel(store: Store, open: Lane[], target: Amounts, demand: Amounts): number {
  const spans = open.map((lane) => ({
    width: demand[lane],
    floor: store.buffers[lane] / demand[lane],
    ceiling: target[lane] / demand[lane],
  }));
  const marks = spans.flatMap((span) => [span.floor, span.ceiling]).sort((a, b) => a - b);
  let level = marks[0] ?? 0;
  let left = store.raw;
  for (const next of marks) {
    const rising = spans.filter((span) => span.floor <= level && span.ceiling >= next);
    const width = rising.reduce((sum, span) => sum + span.width, 0);
    const cost = width * (next - level);
    if (cost >= left) return level + left / width;
    left -= cost;
    level = next;
  }
  return level;
}

/** Moves raw silicon into one buffer, never beyond its target nor beyond the raw stock. */
function pour(store: Store, lane: Lane, target: number, amount: number): void {
  const room = target - store.buffers[lane];
  const poured = Math.min(room, amount, store.raw);
  store.buffers[lane] = poured === room ? target : Math.min(target, store.buffers[lane] + poured);
  store.raw -= poured;
}

/** Draws today's ration from the lane's own buffer and returns the amount served. */
function consume(store: Store, lane: Lane, demand: number): number {
  const held = store.buffers[lane];
  const isShort = held < demand * (1 - SHORTAGE_TOLERANCE);
  store.buffers[lane] = isShort ? 0 : Math.max(0, held - demand);
  return isShort ? held : demand;
}

function byLane(value: (lane: Lane) => number): Amounts {
  return { parts: value('parts'), meals: value('meals'), fleet: value('fleet') };
}

/** Validates untrusted input and copies it, so that the caller's objects are never touched. */
function readCase(source: StressCase): StressCase {
  if (typeof source !== 'object' || source === null) throw new TypeError('case must be an object');
  const { days } = source;
  if (!Number.isInteger(days) || days < 0 || days > MAX_DAYS) {
    throw new RangeError(`days must be an integer from 0 to ${MAX_DAYS}`);
  }
  const initial = readAmount('initial', source.initial);
  const arrivals = readList('shipments', source.shipments);
  const shipments = arrivals.map((value, day) => readAmount(`shipments[${day}]`, value));
  const demand = readAmounts('demand', source.demand);
  const buffers = readAmounts('buffers', source.buffers);
  const capacities = readAmounts('capacities', source.capacities);
  for (const lane of LANES) {
    if (demand[lane] > 0 && demand[lane] < MIN_POSITIVE_DEMAND) {
      throw new RangeError(`demand.${lane} must be zero or at least ${MIN_POSITIVE_DEMAND}`);
    }
    if (buffers[lane] > capacities[lane]) {
      throw new RangeError(`buffers.${lane} must not exceed capacities.${lane}`);
    }
  }
  const strategy = readStrategy(source.strategy);
  return { days, initial, shipments, demand, buffers, strategy, capacities };
}

function readStrategy(source: unknown): StressCase['strategy'] {
  if (source === 'balanced') return source;
  const order = readList('strategy', source);
  if (order.length !== LANES.length || !LANES.every((lane) => order.includes(lane))) {
    throw new RangeError(`strategy must list each lane exactly once: ${LANES.join(', ')}`);
  }
  return order as Lane[];
}

/** Copies a bounded list. Holes become undefined, so they are refused by later checks. */
function readList(name: string, source: unknown): unknown[] {
  if (!Array.isArray(source)) throw new TypeError(`${name} must be a valid list`);
  if (source.length > MAX_DAYS) throw new RangeError(`${name} must not exceed ${MAX_DAYS} entries`);
  return Array.from<unknown>(source);
}

function readAmounts(name: string, source: unknown): Amounts {
  if (typeof source !== 'object' || source === null) throw new TypeError(`${name} must be an object`);
  const record = source as Partial<Record<Lane, unknown>>;
  return byLane((lane) => readAmount(`${name}.${lane}`, record[lane]));
}

function readAmount(name: string, value: unknown): number {
  if (typeof value !== 'number') throw new TypeError(`${name} must be a number`);
  if (!(value >= 0 && value <= MAX_AMOUNT)) {
    throw new RangeError(`${name} must be from 0 to ${MAX_AMOUNT}`);
  }
  return value === 0 ? 0 : value; // Normalises negative zero.
}
