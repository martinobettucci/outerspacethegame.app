/** @spec docs/BACKLOG.md#O6-18 | docs/OVERHAUL.md §O6.18 | docs/BALANCE_LOG.md §17 | docs/GAME_BOOK.md §12 | docs/GAME_BIBLE.md §3 | docs/DESIGN_GUIDE.md §4.2 */
/**
 * Shares a closed stock between passenger cohorts for one leg, with no inflow.
 *
 * Unknowns, for a duration T:
 *   e = adapted member-days fed by substitution (regular food + silicon);
 *   x = kg of cultured food eaten by the general cohort.
 * With F = general food per day, A = adapted headcount, c / r / k = cultured,
 * substitute and silicon rates, and R, K, S the regular, cultured, silicon stock:
 *   cultured: c(AT - e) + x <= K        regular: FT - x + re <= R
 *   silicon:  ke <= S                   0 <= x <= FT,  0 <= e <= AT
 *
 * Eliminating x, then e (Fourier-Motzkin), leaves only limits of the form
 * "daily demand * T <= weighted stock", so the longest T is a plain minimum.
 * The smallest e, then the smallest x, are the largest of their lower bounds.
 *
 * Inputs are read as the decimals they print as and computed as exact
 * fractions: 0.3 kg at 0.1 kg/day lasts 3 days, and ties need no tolerance.
 */

export type Party = { general: number; synthetic: number; adapted: number };

export type Basket = {
  water: number;
  air: number;
  regular: number;
  cultured: number;
  charge: number;
  silicon: number;
};

/** Every rate is in kg/person/day and strictly positive. */
export type Needs = {
  general: { water: number; air: number; food: number };
  synthetic: { water: number; charge: number };
  adapted: { water: number; air: number; cultured: number; substitute: number; silicon: number };
};

export type SupplyPlan = {
  /** Authoritative: decided exactly, before results are rounded to numbers. */
  feasible: boolean;
  /** Longest duration all members survive together, capped at the request. */
  supportedDays: number;
  /** Consumption over `supportedDays`; never more than the stock. */
  used: Basket;
  /** `Basket` keys taking part in a binding limit; empty when feasible. */
  shortage: string[];
  /** Member-days of adapted passengers fed by substitution. */
  adaptedEmergencyDays: number;
};

type Fraction = { readonly n: bigint; readonly d: bigint }; // d > 0

const ZERO: Fraction = { n: 0n, d: 1n };
const ONE: Fraction = { n: 1n, d: 1n };
const OUTPUT_DIGITS = 40;

const add = (a: Fraction, b: Fraction): Fraction => ({ n: a.n * b.d + b.n * a.d, d: a.d * b.d });
const sub = (a: Fraction, b: Fraction): Fraction => ({ n: a.n * b.d - b.n * a.d, d: a.d * b.d });
const mul = (a: Fraction, b: Fraction): Fraction => ({ n: a.n * b.n, d: a.d * b.d });
/** The divisor must be positive. */
const div = (a: Fraction, b: Fraction): Fraction => ({ n: a.n * b.d, d: a.d * b.n });
const less = (a: Fraction, b: Fraction): boolean => a.n * b.d < b.n * a.d;
const max = (a: Fraction, b: Fraction): Fraction => (less(a, b) ? b : a);
const min = (a: Fraction, b: Fraction): Fraction => (less(b, a) ? b : a);

function fromNumber(value: number): Fraction {
  const [mantissa = '0', exponent = '0'] = String(value).split('e');
  const [whole = '0', decimals = ''] = mantissa.split('.');
  const digits = BigInt(whole + decimals);
  const power = Number(exponent) - decimals.length;
  return power >= 0
    ? { n: digits * 10n ** BigInt(power), d: 1n }
    : { n: digits, d: 10n ** BigInt(-power) };
}

/** Truncates far below double precision, so `used` cannot round above stock. */
function toNumber({ n, d }: Fraction): number {
  if (n === 0n) return 0;
  const scale = OUTPUT_DIGITS + d.toString().length - n.toString().length;
  const digits = scale >= 0 ? (n * 10n ** BigInt(scale)) / d : n / (d * 10n ** BigInt(-scale));
  const value = Number(`${digits}e${-scale}`);
  if (!Number.isFinite(value)) throw new RangeError('result exceeds the number range');
  return value;
}

type Rule = 'amount' | 'rate' | 'headcount';

function parseValue(value: unknown, path: string, rule: Rule): Fraction {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${path} must be a finite number`);
  }
  if (value < 0) throw new RangeError(`${path} must not be negative`);
  if (rule === 'rate' && value === 0) throw new RangeError(`${path} must be strictly positive`);
  if (rule === 'headcount' && !Number.isSafeInteger(value)) {
    throw new RangeError(`${path} must be a whole number of people`);
  }
  return fromNumber(value);
}

function parseGroup<K extends string>(
  source: unknown,
  path: string,
  keys: readonly K[],
  rule: Rule,
): Record<K, Fraction> {
  if (typeof source !== 'object' || source === null) {
    throw new TypeError(`${path} must be an object`);
  }
  const fields = source as Record<string, unknown>;
  return Object.fromEntries(
    keys.map((key) => [key, parseValue(fields[key], `${path}.${key}`, rule)]),
  ) as Record<K, Fraction>;
}

const RESOURCES = ['water', 'air', 'regular', 'cultured', 'charge', 'silicon'] as const;
type Weights = Partial<Record<(typeof RESOURCES)[number], Fraction>>;

/** Survival requires: demand * T <= sum of weight * stock. */
type Limit = { demand: Fraction; weights: Weights };

type FoodRates = {
  general: Fraction; // whole cohort, per day
  adapted: Fraction; // headcount
  cultured: Fraction;
  substitute: Fraction;
  silicon: Fraction;
};

function foodLimits(rates: FoodRates, canSubstitute: boolean): Limit[] {
  const { general, adapted, cultured, substitute, silicon } = rates;
  const demandAt = (rate: Fraction): Fraction => add(general, mul(adapted, rate));
  const limits: Limit[] = [];

  if (!canSubstitute) {
    limits.push({ demand: mul(adapted, cultured), weights: { cultured: ONE } });
    // Regular food is only relevant when somebody can eat it.
    if (general.n > 0n) {
      limits.push({ demand: demandAt(cultured), weights: { regular: ONE, cultured: ONE } });
    }
    return limits;
  }

  const dearer = max(cultured, substitute);
  const saving = max(ZERO, sub(cultured, substitute)); // food kg saved per substitution
  limits.push(
    // Adapted meals: one cultured ration, or one dose of silicon, per member-day.
    { demand: mul(adapted, cultured), weights: { cultured: ONE, silicon: div(cultured, silicon) } },
    // Total food mass, relieved by silicon only when substitution saves mass.
    {
      demand: demandAt(cultured),
      weights: { regular: ONE, cultured: ONE, silicon: div(saving, silicon) },
    },
    // Total food mass if every adapted meal had the lighter form.
    { demand: demandAt(min(cultured, substitute)), weights: { regular: ONE, cultured: ONE } },
    // Each store valued by the adapted meals it can provide.
    {
      demand: demandAt(dearer),
      weights: { regular: div(dearer, substitute), cultured: div(dearer, cultured) },
    },
  );
  return limits;
}

/**
 * Plans the longest common survival up to `days`. Among allocations reaching
 * that duration, minimises adapted substitution, then general cultured use.
 *
 * @throws TypeError on missing or non-numeric input, RangeError on negative
 * quantities, zero rates, fractional people or an unrepresentable result.
 */
export function planSupplies(
  party: Party,
  stock: Basket,
  needs: Needs,
  days: number,
  adapter: boolean,
): SupplyPlan {
  const people = parseGroup(party, 'party', ['general', 'synthetic', 'adapted'], 'headcount');
  const store = parseGroup(stock, 'stock', RESOURCES, 'amount');
  const general = parseGroup(needs?.general, 'needs.general', ['water', 'air', 'food'], 'rate');
  const synthetic = parseGroup(needs?.synthetic, 'needs.synthetic', ['water', 'charge'], 'rate');
  const adapted = parseGroup(
    needs?.adapted,
    'needs.adapted',
    ['water', 'air', 'cultured', 'substitute', 'silicon'],
    'rate',
  );
  const requested = parseValue(days, 'days', 'amount');
  if (typeof adapter !== 'boolean') throw new TypeError('adapter must be a boolean');

  const canSubstitute = adapter && people.adapted.n > 0n;
  const generalFood = mul(people.general, general.food);
  const water = add(
    add(mul(people.general, general.water), mul(people.synthetic, synthetic.water)),
    mul(people.adapted, adapted.water),
  );
  const air = add(mul(people.general, general.air), mul(people.adapted, adapted.air));
  const charge = mul(people.synthetic, synthetic.charge);

  const limits: Limit[] = [
    { demand: water, weights: { water: ONE } },
    { demand: air, weights: { air: ONE } },
    { demand: charge, weights: { charge: ONE } },
    ...foodLimits({ ...adapted, general: generalFood, adapted: people.adapted }, canSubstitute),
  ];
  const endurance = limits
    .filter(({ demand }) => demand.n > 0n)
    .map(({ demand, weights }) => {
      const supply = RESOURCES.reduce(
        (total, name) => add(total, mul(weights[name] ?? ZERO, store[name])),
        ZERO,
      );
      return { weights, lasts: div(supply, demand) };
    });
  const supported = endurance.reduce((shortest, { lasts }) => min(shortest, lasts), requested);
  const feasible = !less(supported, requested);
  const binding = feasible ? [] : endurance.filter(({ lasts }) => !less(supported, lasts));

  // Minimum substitution: cover missing cultured meals, then save food mass if
  // general passengers would otherwise go hungry.
  const generalMeals = mul(generalFood, supported);
  const adaptedDays = mul(people.adapted, supported);
  let emergency = ZERO;
  if (canSubstitute) {
    emergency = max(emergency, sub(adaptedDays, div(store.cultured, adapted.cultured)));
    if (less(adapted.substitute, adapted.cultured)) {
      const wanted = add(generalMeals, mul(adapted.cultured, adaptedDays));
      const missing = sub(wanted, add(store.regular, store.cultured));
      emergency = max(emergency, div(missing, sub(adapted.cultured, adapted.substitute)));
    }
  }
  const regularWanted = add(generalMeals, mul(adapted.substitute, emergency));
  const generalCultured = max(ZERO, sub(regularWanted, store.regular));
  const adaptedCultured = mul(adapted.cultured, sub(adaptedDays, emergency));

  return {
    feasible,
    supportedDays: toNumber(supported),
    used: {
      water: toNumber(mul(water, supported)),
      air: toNumber(mul(air, supported)),
      regular: toNumber(sub(regularWanted, generalCultured)),
      cultured: toNumber(add(adaptedCultured, generalCultured)),
      charge: toNumber(mul(charge, supported)),
      silicon: toNumber(mul(adapted.silicon, emergency)),
    },
    shortage: RESOURCES.filter((name) => binding.some(({ weights }) => (weights[name] ?? ZERO).n > 0n)),
    adaptedEmergencyDays: toNumber(emergency),
  };
}
