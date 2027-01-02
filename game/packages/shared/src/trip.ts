/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/12/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/**
 * The one model of a trip that changes speed on its way. A drive lists its
 * successive paces. The trip turns them into a duration and into bends. The
 * recorded leg keeps the bends, and every reader (position, turn, tank
 * in flight, interception, debris, stellar toll, chart) goes through them.
 * A trip at one speed has no bend and stays a straight line between its dates.
 */

/** A stretch flown at one speed. The last one has no end: it lasts until arrival. */
export interface TripPace {
  speed: number;
  /** Length of the stretch in game days. */
  days: number | null;
}

/** Change of speed in game days after departure, with the share of the trip already flown. */
export interface TripBend {
  days: number;
  share: number;
}

/** The same change of speed on the clock of a recorded leg. */
export interface LegBend {
  atMs: number;
  share: number;
}

const fraction = (value: number) => Math.min(1, Math.max(0, value));

/** Duration of a distance flown through successive paces. */
export function planTrip(pc: number, paces: readonly TripPace[]): { days: number; bends: TripBend[] } {
  const bends: TripBend[] = [];
  let days = 0;
  let flown = 0;
  for (const pace of paces) {
    const needed = (pc - flown) / pace.speed;
    if (pace.days === null || needed <= pace.days) return { days: days + needed, bends };
    days += pace.days;
    flown += pace.speed * pace.days;
    bends.push({ days, share: flown / pc });
  }
  return { days: Infinity, bends };
}

/** Distance covered in a given time. */
export function tripReach(paces: readonly TripPace[], days: number): number {
  let left = Math.max(0, days);
  let pc = 0;
  for (const pace of paces) {
    const spent = pace.days === null ? left : Math.min(left, pace.days);
    if (spent > 0) pc += pace.speed * spent;
    left -= spent;
    if (left <= 0) break;
  }
  return pc;
}

/** Combined paces of several hulls, one entry per moment at which any of them changes. */
function together(all: readonly (readonly TripPace[])[]): { speeds: number[]; days: number | null }[] {
  const ends = all.map((paces) => {
    let at = 0;
    return paces.map((pace) => (at = pace.days === null ? Infinity : at + pace.days));
  });
  const edges = [...new Set(ends.flat())].sort((a, b) => a - b);
  let from = 0;
  return edges.map((to) => {
    const speeds = all.map((paces, i) => paces[ends[i]!.findIndex((end) => end >= to)]?.speed ?? 0);
    const days = to === Infinity ? null : to - from;
    from = to;
    return { speeds, days };
  });
}

/** A fleet stays together: at any moment it flies at the speed of its slowest hull. */
export function slowestPaces(all: readonly (readonly TripPace[])[]): TripPace[] {
  const result: TripPace[] = [];
  for (const { speeds, days } of together(all)) {
    const speed = Math.min(...speeds);
    const last = result.at(-1);
    if (last && last.speed === speed && last.days !== null)
      last.days = days === null ? null : last.days + days;
    else result.push({ speed, days });
  }
  return result;
}

/** True if a hull can hold the proposed paces from departure to arrival. */
export function canKeepPace(own: readonly TripPace[], proposed: readonly TripPace[]): boolean {
  return together([own, proposed]).every(({ speeds: [limit, asked] }) => asked! > 0 && asked! <= limit! + 1e-8);
}

/** What is left of the paces for a departure that waited for some game days. */
export function pacesAfter(paces: readonly TripPace[], waited: number): TripPace[] {
  let left = Math.max(0, waited);
  const rest: TripPace[] = [];
  for (const pace of paces) {
    if (pace.days !== null && pace.days <= left) {
      left -= pace.days;
      continue;
    }
    rest.push({ speed: pace.speed, days: pace.days === null ? null : pace.days - left });
    left = 0;
  }
  return rest;
}

type Knot = readonly [atMs: number, share: number];

function knots(startMs: number, arrivalMs: number, bends: readonly LegBend[]): Knot[] {
  return [[startMs, 0], ...bends.map((b) => [b.atMs, b.share] as const), [arrivalMs, 1]];
}

/** Share of the leg flown at an instant. */
export function legProgress(
  startMs: number, arrivalMs: number, nowMs: number, bends: readonly LegBend[] = [],
): number {
  if (!bends.length) return fraction((nowMs - startMs) / Math.max(1, arrivalMs - startMs));
  const line = knots(startMs, arrivalMs, bends);
  const next = line.findIndex(([at]) => at > nowMs);
  if (next < 0) return 1;
  if (next === 0) return 0;
  const [a, from] = line[next - 1]!, [b, to] = line[next]!;
  return fraction(from + ((to - from) * (nowMs - a)) / (b - a));
}

/** Instant at which a share of the leg is flown. Inverse of legProgress. */
export function legInstant(
  startMs: number, arrivalMs: number, share: number, bends: readonly LegBend[] = [],
): number {
  const goal = fraction(share);
  const line = knots(startMs, arrivalMs, bends);
  const next = Math.max(1, line.findIndex(([, flown]) => flown >= goal));
  const [a, from] = line[next - 1]!, [b, to] = line[next]!;
  return to > from ? a + ((b - a) * (goal - from)) / (to - from) : a;
}

/** Share of the leg flown per millisecond at an instant. */
export function legRate(
  startMs: number, arrivalMs: number, nowMs: number, bends: readonly LegBend[] = [],
): number {
  const line = knots(startMs, arrivalMs, bends);
  const after = line.findIndex(([at]) => at > nowMs);
  const next = after < 0 ? line.length - 1 : Math.max(1, after);
  const [a, from] = line[next - 1]!, [b, to] = line[next]!;
  return b > a ? (to - from) / (b - a) : 0;
}

/** Bends of the part of a leg flown between two instants, as shares of that part. */
export function legWindow(
  startMs: number, arrivalMs: number, bends: readonly LegBend[] | undefined, fromMs: number, toMs: number,
): LegBend[] {
  if (!bends?.length) return [];
  const from = legProgress(startMs, arrivalMs, fromMs, bends);
  const flown = legProgress(startMs, arrivalMs, toMs, bends) - from;
  return bends
    .filter((b) => b.atMs > fromMs && b.atMs < toMs)
    .map((b) => ({ atMs: b.atMs, share: (b.share - from) / flown }));
}
