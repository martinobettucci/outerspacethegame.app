/** @spec docs/BACKLOG.md#O6-19 | docs/OVERHAUL.md §O6.19 | docs/BALANCE_LOG.md §18 | docs/GAME_BOOK.md §10/12 | docs/GAME_BIBLE.md §3 | docs/POP_V2_PLAN.md | docs/DESIGN_GUIDE.md §3.2-v2 */
/**
 * Experimental, pure model of mixed populations and colonist transport. Counts may be
 * fractional (mean-field expectations); only passengers are whole. Invalid input throws
 * a RangeError, and inputs are never mutated.
 */
export type People = 'human' | 'forged' | 'vess';
export type Age = 'child' | 'active' | 'senior';
export type Census = Record<People, Record<Age, number>>;

/** Canonical order. It also breaks ties in `transfer`: people first, then age. */
export const PEOPLES: readonly People[] = ['human', 'forged', 'vess'];
export const AGES: readonly Age[] = ['child', 'active', 'senior'];

/** Mean days spent in each stage; a stage loses 1/duration of its stock per day. */
const STAGE_DAYS = {
  human: { child: 20, active: 60, senior: 30 },
  vess: { child: 40, active: 100, senior: 30 },
} as const;
/** One-off cost per commissioned robot: kg of steel, kg of silicon, units of energy. */
const COMMISSION_COST = { metal: 12, silicon: 4, power: 5 } as const;
/** `settle` is linear in days; this bound turns a runaway horizon into an error. */
export const MAX_DAYS = 1_000_000;
/** Beyond this, a double can no longer tell n people from n + 1. */
const MAX_COUNT = Number.MAX_SAFE_INTEGER;

function check(value: number, max: number, label: string, whole = false): void {
  if (!(value >= 0 && value <= max) || (whole && !Number.isInteger(value))) {
    const kind = whole ? 'a whole number' : 'a number';
    throw new RangeError(`${label} must be ${kind} between 0 and ${max}, got ${value}`);
  }
}

function checkCensus(c: Census, label: string): void {
  for (const people of PEOPLES) {
    for (const age of AGES) check(c[people][age], MAX_COUNT, `${label}.${people}.${age}`);
  }
  if (c.forged.child !== 0 || c.forged.senior !== 0) {
    throw new RangeError(`${label}.forged can only hold active robots`);
  }
}

function buildCensus(cell: (people: People, age: Age) => number): Census {
  const row = (people: People): Record<Age, number> => ({
    child: cell(people, 'child'),
    active: cell(people, 'active'),
    senior: cell(people, 'senior'),
  });
  return { human: row('human'), forged: row('forged'), vess: row('vess') };
}

/** Everyone in the census, idle robots included. */
export function total(c: Census): number {
  checkCensus(c, 'census');
  return PEOPLES.reduce((sum, p) => sum + c[p].child + c[p].active + c[p].senior, 0);
}

/** Available employees: active humans and Vess, plus the serviced share of the robots. */
export function employees(c: Census, serviced: number): number {
  checkCensus(c, 'census');
  check(serviced, 1, 'serviced');
  return c.human.active + c.vess.active + c.forged.active * serviced;
}

/**
 * Moves exactly `n` whole passengers, apportioned by largest remainder over the whole
 * seats (`floor`) of each origin cell. `from` and `to` are snapshots of two distinct
 * places. BigInt keeps shares exact; departures are exact too, while adding passengers
 * to a fractional destination cell is subject to ordinary double precision.
 */
export function transfer(
  from: Census,
  to: Census,
  n: number,
): { origin: Census; arrival: Census; manifest: Census } {
  checkCensus(from, 'from');
  checkCensus(to, 'to');
  check(n, MAX_COUNT, 'n', true);

  const cells = PEOPLES.flatMap((people) =>
    AGES.map((age) => ({ people, age, seats: BigInt(Math.floor(from[people][age])) })),
  );
  const available = cells.reduce((sum, cell) => sum + cell.seats, 0n);
  const requested = BigInt(n);
  if (requested > available) {
    throw new RangeError(`cannot board ${n} passengers: only ${available} whole people available`);
  }

  const manifest = buildCensus(() => 0);
  if (requested > 0n) {
    const shares = cells.map(({ people, age, seats }) => ({
      people,
      age,
      whole: (requested * seats) / available,
      remainder: (requested * seats) % available,
    }));
    let unassigned = shares.reduce((left, share) => left - share.whole, requested);
    // Stable sort: ties keep canonical order. Leftover seats are fewer than the non-zero
    // remainders, so no cell can exceed its own whole people.
    shares.sort((a, b) => (a.remainder === b.remainder ? 0 : a.remainder > b.remainder ? -1 : 1));
    for (const { people, age, whole } of shares) {
      const extra = unassigned > 0n ? 1n : 0n;
      manifest[people][age] = Number(whole + extra);
      unassigned -= extra;
    }
  }

  const origin = buildCensus((people, age) => from[people][age] - manifest[people][age]);
  const arrival = buildCensus((people, age) => to[people][age] + manifest[people][age]);
  checkCensus(arrival, 'arrival');
  return { origin, arrival, manifest };
}

/**
 * Advances a colony by whole days. Each day, outflows are computed from the stock at the
 * start of the day; only then do promotions and `births` (per day, may be fractional)
 * arrive, so nobody crosses two stages in one day.
 *
 * Robots never retire; `births.forged` are commissioned daily. `idle` is the unserviced
 * share of all robots present at the end. `metal`, `silicon` and `power` are commissioning
 * totals over the period, not upkeep.
 */
export function settle(
  c: Census,
  days: number,
  births: Record<People, number>,
  serviced: number,
): {
  population: Census;
  retired: Record<People, number>;
  idle: number;
  metal: number;
  silicon: number;
  power: number;
} {
  checkCensus(c, 'census');
  check(days, MAX_DAYS, 'days', true);
  for (const people of PEOPLES) check(births[people], MAX_COUNT, `births.${people}`);
  check(serviced, 1, 'serviced');

  const population = buildCensus((people, age) => c[people][age]);
  const retired: Record<People, number> = { human: 0, forged: 0, vess: 0 };
  for (const people of ['human', 'vess'] as const) {
    const span = STAGE_DAYS[people];
    const stock = population[people];
    for (let day = 0; day < days; day += 1) {
      const grown = stock.child / span.child;
      const aged = stock.active / span.active;
      const departed = stock.senior / span.senior;
      stock.child = stock.child - grown + births[people];
      stock.active = stock.active - aged + grown;
      stock.senior = stock.senior - departed + aged;
      retired[people] += departed;
    }
  }

  const commissioned = births.forged * days;
  population.forged.active += commissioned;
  checkCensus(population, 'population');
  return {
    population,
    retired,
    idle: population.forged.active * (1 - serviced),
    metal: commissioned * COMMISSION_COST.metal,
    silicon: commissioned * COMMISSION_COST.silicon,
    power: commissioned * COMMISSION_COST.power,
  };
}
