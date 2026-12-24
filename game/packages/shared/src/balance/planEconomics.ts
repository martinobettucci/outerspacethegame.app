/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/**
 * Analytical balance model for printed technology plans.
 *
 * It compares two ways of getting one technology placed on a destination world:
 *
 * - `on-site-research`: pay research and placement there, importing what is missing;
 * - `imported-plan`: pay research at the origin, ship the printed plan (always one
 *   cargo slot), consume it on arrival, and still pay placement there.
 *
 * The module is pure: no clock, randomness, I/O or mutation of its inputs.
 *
 * Quantities are converted once to integer micro-tons and computed with `bigint`,
 * so binary floating-point noise can never open an extra cargo slot.
 */

/** Tons (or another per-material decimal) indexed by material identifier. */
export type MaterialAmounts = Readonly<Record<string, number>>;

export type AlternativeKind = 'on-site-research' | 'imported-plan';

export interface Technology {
  /** Nominal research charge, before the coefficient of the world that pays it. */
  readonly researchTons: MaterialAmounts;
  /** Fixed placement charge, always paid at the destination and never discounted. */
  readonly placementTons: MaterialAmounts;
}

export interface OriginWorld {
  /** Material available to load, print and fuel; `'unlimited'` disables the check. */
  readonly stockTons: MaterialAmounts | 'unlimited';
  /** Multiplier from 0.9 to 1 on research paid here to print the plan. */
  readonly localDiscount: number;
}

export interface DestinationWorld {
  readonly stockTons: MaterialAmounts;
  /** Multiplier from 0.9 to 1 on research paid here. */
  readonly localDiscount: number;
}

export interface CrewedShip {
  /** Ordinary cargo slots available on each voyage. */
  readonly cargoSlots: number;
  readonly crew: number;
  /** Fuel for one complete round trip, held in tanks rather than cargo slots. */
  readonly fuelTonsPerRoundTrip: MaterialAmounts;
  /** Life support per crew member and game hour, held outside cargo slots. */
  readonly suppliesTonsPerCrewGameHour: MaterialAmounts;
  readonly outboundGameHours: number;
  readonly returnGameHours: number;
}

export interface ComparisonInput {
  readonly technology: Technology;
  readonly origin: OriginWorld;
  readonly destination: DestinationWorld;
  /** Tons of a single material held by one cargo slot, on board or on the ground. */
  readonly cargoSlotTons: number;
  readonly ship: CrewedShip;
  /** Game hours elapsed per real hour: 1 for real time, 3600 for accelerated play. */
  readonly timeScale: number;
  /** Reference tons per ton of each material. A material not listed weighs 1. */
  readonly equivalenceWeights?: MaterialAmounts;
}

export interface AlternativeBreakdown {
  readonly kind: AlternativeKind;
  /** Research actually paid, after the coefficient of the paying world. */
  readonly researchTons: MaterialAmounts;
  readonly placementTons: MaterialAmounts;
  /** Part of the destination's needs covered by its own stock. */
  readonly drawnFromDestinationTons: MaterialAmounts;
  /** Part of the destination's needs that has to be shipped. */
  readonly importedTons: MaterialAmounts;
  readonly materialSlots: number;
  readonly planSlots: 0 | 1;
  /** Shipped slots: `materialSlots + planSlots`. */
  readonly cargoSlots: number;
  /** Destination slots once all freight is merged with its stock, before any use. */
  readonly groundSlots: number;
  readonly voyages: number;
  /** Fuel and life support for every voyage, return legs included. */
  readonly voyageTons: MaterialAmounts;
  /** Everything taken from the origin: freight, printing, fuel and life support. */
  readonly originDemandTons: MaterialAmounts;
  /** What the origin lacks. Empty when the alternative is feasible. */
  readonly missingAtOriginTons: MaterialAmounts;
  readonly feasible: boolean;
  /** Research, placement and voyages, regardless of which world supplied them. */
  readonly spentByMaterialTons: MaterialAmounts;
  readonly spentTons: number;
  readonly equivalentTons: number;
  /** Until the last delivery, with one ship making its voyages in sequence. */
  readonly deliveryGameHours: number;
  readonly deliveryRealHours: number;
  /** Until the ship is back from its last voyage. */
  readonly roundTripGameHours: number;
  readonly roundTripRealHours: number;
}

/** On-site value minus plan value: a positive number favours the plan. */
export interface PlanSavings {
  readonly cargoSlots: number;
  readonly groundSlots: number;
  readonly voyages: number;
  readonly spentTons: number;
  readonly equivalentTons: number;
}

export type VerdictReason =
  | 'feasibility'
  | 'equivalent-material'
  | 'cargo-slots'
  | 'identical'
  | 'both-infeasible';

export interface Verdict {
  readonly preferred: AlternativeKind | 'tie' | 'none';
  readonly reason: VerdictReason;
}

export interface ShippingComparison {
  readonly onSite: AlternativeBreakdown;
  readonly plan: AlternativeBreakdown;
  readonly savings: PlanSavings;
  /** Reference cost of a single crewed round trip, excluding its freight. */
  readonly equivalentTonsPerRoundTrip: number;
  readonly verdict: Verdict;
}

/** Raised for an invalid input; `path` locates the offending field. */
export class PlanEconomicsError extends RangeError {
  readonly path: string;

  constructor(path: string, problem: string) {
    super(`${path}: ${problem}`);
    this.name = 'PlanEconomicsError';
    this.path = path;
  }
}

/** Smallest quantity represented by the model, in tons. */
export const TON_RESOLUTION = 0.000001;

const SCALE = 1_000_000;
const SCALE_UNITS = 1_000_000n;
/** Hourly rates are tiny, so they keep three more decimals than tonnages. */
const RATE_SCALE = 1_000_000_000;
const RATE_SCALE_UNITS = 1_000_000_000n;
/** Keeps every scaled input inside the safe integer range. */
const MAX_VALUE = 1_000_000_000;
const MAX_RATE = 1_000_000;
const MAX_COUNT = 1_000_000;
const MIN_DISCOUNT_UNITS = 900_000n;

/** Material quantities in integer units. Zero entries are never stored. */
type Ledger = ReadonlyMap<string, bigint>;

const EMPTY_LEDGER: Ledger = new Map<string, bigint>();

interface Model {
  readonly researchAtOrigin: Ledger;
  readonly researchAtDestination: Ledger;
  readonly placement: Ledger;
  readonly originStock: Ledger | 'unlimited';
  readonly destinationStock: Ledger;
  readonly slotUnits: bigint;
  readonly shipSlots: bigint;
  readonly roundTripSupplies: Ledger;
  readonly outboundHours: bigint;
  readonly returnHours: bigint;
  readonly timeScale: bigint;
  readonly weights: Ledger;
}

interface Evaluation {
  readonly breakdown: AlternativeBreakdown;
  readonly spentUnits: bigint;
  readonly equivalentUnits: bigint;
}

// --- Input parsing -----------------------------------------------------------

function parseNonNegative(value: number, path: string, scale = SCALE, max = MAX_VALUE): bigint {
  if (!Number.isFinite(value)) {
    throw new PlanEconomicsError(path, 'must be a finite number');
  }
  if (value < 0 || value > max) {
    throw new PlanEconomicsError(path, `must be between 0 and ${max}`);
  }
  return BigInt(Math.round(value * scale));
}

function parsePositive(value: number, path: string, scale = SCALE, max = MAX_VALUE): bigint {
  const units = parseNonNegative(value, path, scale, max);
  if (units === 0n) {
    throw new PlanEconomicsError(
      path,
      `must be positive and not round to zero at ${scale} units per whole`,
    );
  }
  return units;
}

function parseCount(value: number, path: string): bigint {
  if (!Number.isInteger(value) || value < 1 || value > MAX_COUNT) {
    throw new PlanEconomicsError(path, `must be an integer between 1 and ${MAX_COUNT}`);
  }
  return BigInt(value);
}

function parseDiscount(value: number, path: string): bigint {
  const units = parseNonNegative(value, path);
  if (units < MIN_DISCOUNT_UNITS || units > SCALE_UNITS) {
    throw new PlanEconomicsError(path, 'must be between 0.9 and 1');
  }
  return units;
}

function checkMaterial(material: string, path: string): void {
  if (material.trim() === '') {
    throw new PlanEconomicsError(path, 'contains a blank material identifier');
  }
}

/** Stocks may be empty or contain zeros. */
function parseStock(amounts: MaterialAmounts, path: string): Ledger {
  const ledger = new Map<string, bigint>();
  for (const [material, value] of Object.entries(amounts)) {
    checkMaterial(material, path);
    const units = parseNonNegative(value, `${path}.${material}`);
    if (units > 0n) ledger.set(material, units);
  }
  return ledger;
}

/** Every listed amount must be strictly positive. */
function parsePositiveAmounts(
  amounts: MaterialAmounts,
  path: string,
  scale = SCALE,
  max = MAX_VALUE,
): Ledger {
  const ledger = new Map<string, bigint>();
  for (const [material, value] of Object.entries(amounts)) {
    checkMaterial(material, path);
    ledger.set(material, parsePositive(value, `${path}.${material}`, scale, max));
  }
  return ledger;
}

/** A cost has at least one material: nothing in this model is free. */
function parseCost(amounts: MaterialAmounts, path: string, scale = SCALE, max = MAX_VALUE): Ledger {
  const ledger = parsePositiveAmounts(amounts, path, scale, max);
  if (ledger.size === 0) {
    throw new PlanEconomicsError(path, 'must charge at least one material');
  }
  return ledger;
}

function parseInput(input: ComparisonInput): Model {
  const { technology, origin, destination, ship } = input;
  const research = parseCost(technology.researchTons, 'technology.researchTons');
  const crew = parseCount(ship.crew, 'ship.crew');
  const outboundHours = parsePositive(ship.outboundGameHours, 'ship.outboundGameHours');
  const returnHours = parsePositive(ship.returnGameHours, 'ship.returnGameHours');
  const crewHours = crew * (outboundHours + returnHours);
  const lifeSupport = mapUnits(
    parseCost(ship.suppliesTonsPerCrewGameHour, 'ship.suppliesTonsPerCrewGameHour', RATE_SCALE, MAX_RATE),
    (rate) => ceilDivide(rate * crewHours, RATE_SCALE_UNITS),
  );

  return {
    researchAtOrigin: applyDiscount(research, parseDiscount(origin.localDiscount, 'origin.localDiscount')),
    researchAtDestination: applyDiscount(
      research,
      parseDiscount(destination.localDiscount, 'destination.localDiscount'),
    ),
    placement: parseCost(technology.placementTons, 'technology.placementTons'),
    originStock:
      origin.stockTons === 'unlimited' ? 'unlimited' : parseStock(origin.stockTons, 'origin.stockTons'),
    destinationStock: parseStock(destination.stockTons, 'destination.stockTons'),
    slotUnits: parsePositive(input.cargoSlotTons, 'cargoSlotTons'),
    shipSlots: parseCount(ship.cargoSlots, 'ship.cargoSlots'),
    roundTripSupplies: merge(
      parseCost(ship.fuelTonsPerRoundTrip, 'ship.fuelTonsPerRoundTrip'),
      lifeSupport,
    ),
    outboundHours,
    returnHours,
    timeScale: parsePositive(input.timeScale, 'timeScale'),
    weights: parsePositiveAmounts(input.equivalenceWeights ?? {}, 'equivalenceWeights'),
  };
}

// --- Exact ledger arithmetic -------------------------------------------------

/** Ceiling division for a non-negative dividend and a positive divisor. */
function ceilDivide(dividend: bigint, divisor: bigint): bigint {
  return (dividend + divisor - 1n) / divisor;
}

function mapUnits(ledger: Ledger, transform: (units: bigint) => bigint): Ledger {
  const result = new Map<string, bigint>();
  for (const [material, units] of ledger) {
    const transformed = transform(units);
    if (transformed > 0n) result.set(material, transformed);
  }
  return result;
}

/** Fractions of a micro-ton are charged in full, so a cost is never understated. */
function applyDiscount(cost: Ledger, discount: bigint): Ledger {
  return mapUnits(cost, (units) => ceilDivide(units * discount, SCALE_UNITS));
}

function merge(...ledgers: readonly Ledger[]): Ledger {
  const result = new Map<string, bigint>();
  for (const ledger of ledgers) {
    for (const [material, units] of ledger) {
      result.set(material, (result.get(material) ?? 0n) + units);
    }
  }
  return result;
}

/** The part of `demand` that `supply` cannot cover, material by material. */
function uncovered(demand: Ledger, supply: Ledger): Ledger {
  const result = new Map<string, bigint>();
  for (const [material, units] of demand) {
    const missing = units - (supply.get(material) ?? 0n);
    if (missing > 0n) result.set(material, missing);
  }
  return result;
}

/** Slots never mix materials: each one is rounded up on its merged total. */
function countSlots(ledger: Ledger, slotUnits: bigint): bigint {
  let slots = 0n;
  for (const units of ledger.values()) slots += ceilDivide(units, slotUnits);
  return slots;
}

function totalUnits(ledger: Ledger): bigint {
  let total = 0n;
  for (const units of ledger.values()) total += units;
  return total;
}

function equivalentUnitsOf(ledger: Ledger, weights: Ledger): bigint {
  let weighted = 0n;
  for (const [material, units] of ledger) {
    weighted += units * (weights.get(material) ?? SCALE_UNITS);
  }
  return ceilDivide(weighted, SCALE_UNITS);
}

function toDecimal(units: bigint): number {
  return Number(units) / SCALE;
}

/** Sorted by code unit, so output order does not depend on input order or locale. */
function toAmounts(ledger: Ledger): MaterialAmounts {
  const entries = [...ledger].sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  return Object.fromEntries(entries.map(([material, units]) => [material, toDecimal(units)]));
}

// --- Comparison --------------------------------------------------------------

function evaluate(kind: AlternativeKind, model: Model): Evaluation {
  const usesPlan = kind === 'imported-plan';
  const planSlots = usesPlan ? 1 : 0;
  const research = usesPlan ? model.researchAtOrigin : model.researchAtDestination;
  const destinationDemand = usesPlan ? model.placement : merge(research, model.placement);

  const imported = uncovered(destinationDemand, model.destinationStock);
  const drawn = uncovered(destinationDemand, imported);
  const materialSlots = countSlots(imported, model.slotUnits);
  const cargoSlots = materialSlots + BigInt(planSlots);
  const groundSlots =
    countSlots(merge(model.destinationStock, imported), model.slotUnits) + BigInt(planSlots);

  const voyages = ceilDivide(cargoSlots, model.shipSlots);
  const voyageSupplies = mapUnits(model.roundTripSupplies, (units) => units * voyages);
  const originDemand = merge(imported, usesPlan ? research : EMPTY_LEDGER, voyageSupplies);
  const missingAtOrigin =
    model.originStock === 'unlimited' ? EMPTY_LEDGER : uncovered(originDemand, model.originStock);

  const spent = merge(research, model.placement, voyageSupplies);
  const spentUnits = totalUnits(spent);
  const equivalentUnits = equivalentUnitsOf(spent, model.weights);

  const roundTripHours = voyages * (model.outboundHours + model.returnHours);
  // The last return leg happens after delivery; without a voyage nothing is awaited.
  const deliveryHours = voyages === 0n ? 0n : roundTripHours - model.returnHours;
  // Both operands share the same scale, so their ratio is directly in real hours.
  const toRealHours = (hours: bigint): number => Number(hours) / Number(model.timeScale);

  return {
    spentUnits,
    equivalentUnits,
    breakdown: {
      kind,
      researchTons: toAmounts(research),
      placementTons: toAmounts(model.placement),
      drawnFromDestinationTons: toAmounts(drawn),
      importedTons: toAmounts(imported),
      materialSlots: Number(materialSlots),
      planSlots,
      cargoSlots: Number(cargoSlots),
      groundSlots: Number(groundSlots),
      voyages: Number(voyages),
      voyageTons: toAmounts(voyageSupplies),
      originDemandTons: toAmounts(originDemand),
      missingAtOriginTons: toAmounts(missingAtOrigin),
      feasible: missingAtOrigin.size === 0,
      spentByMaterialTons: toAmounts(spent),
      spentTons: toDecimal(spentUnits),
      equivalentTons: toDecimal(equivalentUnits),
      deliveryGameHours: toDecimal(deliveryHours),
      deliveryRealHours: toRealHours(deliveryHours),
      roundTripGameHours: toDecimal(roundTripHours),
      roundTripRealHours: toRealHours(roundTripHours),
    },
  };
}

/** Feasibility first, then equivalent material, then shipped slots. */
function decide(onSite: Evaluation, plan: Evaluation): Verdict {
  if (!onSite.breakdown.feasible && !plan.breakdown.feasible) {
    return { preferred: 'none', reason: 'both-infeasible' };
  }
  if (onSite.breakdown.feasible !== plan.breakdown.feasible) {
    return {
      preferred: plan.breakdown.feasible ? 'imported-plan' : 'on-site-research',
      reason: 'feasibility',
    };
  }
  if (onSite.equivalentUnits !== plan.equivalentUnits) {
    return {
      preferred: plan.equivalentUnits < onSite.equivalentUnits ? 'imported-plan' : 'on-site-research',
      reason: 'equivalent-material',
    };
  }
  if (onSite.breakdown.cargoSlots !== plan.breakdown.cargoSlots) {
    return {
      preferred:
        plan.breakdown.cargoSlots < onSite.breakdown.cargoSlots ? 'imported-plan' : 'on-site-research',
      reason: 'cargo-slots',
    };
  }
  return { preferred: 'tie', reason: 'identical' };
}

/**
 * Compares on-site research with one imported plan for a single placement.
 *
 * An infeasible alternative keeps its full theoretical cost, with the shortage
 * listed in `missingAtOriginTons`.
 *
 * @throws {PlanEconomicsError} when an input is outside the documented domain.
 */
export function compareShipping(input: ComparisonInput): ShippingComparison {
  const model = parseInput(input);
  const onSite = evaluate('on-site-research', model);
  const plan = evaluate('imported-plan', model);

  return {
    onSite: onSite.breakdown,
    plan: plan.breakdown,
    savings: {
      cargoSlots: onSite.breakdown.cargoSlots - plan.breakdown.cargoSlots,
      groundSlots: onSite.breakdown.groundSlots - plan.breakdown.groundSlots,
      voyages: onSite.breakdown.voyages - plan.breakdown.voyages,
      spentTons: toDecimal(onSite.spentUnits - plan.spentUnits),
      equivalentTons: toDecimal(onSite.equivalentUnits - plan.equivalentUnits),
    },
    equivalentTonsPerRoundTrip: toDecimal(equivalentUnitsOf(model.roundTripSupplies, model.weights)),
    verdict: decide(onSite, plan),
  };
}

// --- Sensitivity experiment --------------------------------------------------

/** Destination stock as quarters of the nominal research and placement need. */
export type StockQuartile = 1 | 2 | 3 | 4;

export type ClockId = '1x' | '3600x' | 'custom';

export interface DiscountScenario {
  readonly id: string;
  readonly originDiscount: number;
  readonly destinationDiscount: number;
}

export interface CustomClock {
  readonly timeScale: number;
  readonly outboundGameHours: number;
  readonly returnGameHours: number;
}

export interface SensitivityOptions {
  readonly customClock: CustomClock;
  /** Defaults to `DEFAULT_DISCOUNT_SCENARIOS`. */
  readonly discounts?: readonly DiscountScenario[];
}

export interface SensitivityRow {
  readonly stockQuartile: StockQuartile;
  readonly discountId: string;
  readonly clockId: ClockId;
  /** Complete input of this row, so that it can be replayed on its own. */
  readonly input: ComparisonInput;
  readonly comparison: ShippingComparison;
}

export const STOCK_QUARTILES: readonly StockQuartile[] = [1, 2, 3, 4];

export const DEFAULT_DISCOUNT_SCENARIOS: readonly DiscountScenario[] = [
  { id: 'none', originDiscount: 1, destinationDiscount: 1 },
  { id: 'destination-0.9', originDiscount: 1, destinationDiscount: 0.9 },
  { id: 'origin-0.9', originDiscount: 0.9, destinationDiscount: 1 },
  { id: 'both-0.95', originDiscount: 0.95, destinationDiscount: 0.95 },
  { id: 'both-0.9', originDiscount: 0.9, destinationDiscount: 0.9 },
];

/**
 * Runs every combination of stock quartile, discount scenario and clock, in that
 * nesting order.
 *
 * Quartiles replace the base stock of the required materials only; other stocks
 * remain. They refer to the undiscounted need, so a given quartile is the same
 * physical stock in every discount scenario. The 1x and 3600x clocks keep the base
 * travel times, while the custom clock brings its own.
 */
export function runSensitivityExperiment(
  base: ComparisonInput,
  options: SensitivityOptions,
): readonly SensitivityRow[] {
  const { customClock, discounts = DEFAULT_DISCOUNT_SCENARIOS } = options;
  if (discounts.length === 0) {
    throw new PlanEconomicsError('discounts', 'must contain a scenario');
  }

  const nominalNeed = merge(
    parseCost(base.technology.researchTons, 'technology.researchTons'),
    parseCost(base.technology.placementTons, 'technology.placementTons'),
  );
  const { outboundGameHours, returnGameHours } = base.ship;
  const clocks: readonly (CustomClock & { readonly id: ClockId })[] = [
    { id: '1x', timeScale: 1, outboundGameHours, returnGameHours },
    { id: '3600x', timeScale: 3600, outboundGameHours, returnGameHours },
    { ...customClock, id: 'custom' },
  ];

  const rows: SensitivityRow[] = [];
  for (const stockQuartile of STOCK_QUARTILES) {
    const quartileStock = toAmounts(
      mapUnits(nominalNeed, (units) => (units * BigInt(stockQuartile)) / 4n),
    );
    for (const discount of discounts) {
      for (const clock of clocks) {
        const input: ComparisonInput = {
          ...base,
          origin: { ...base.origin, localDiscount: discount.originDiscount },
          destination: {
            stockTons: { ...base.destination.stockTons, ...quartileStock },
            localDiscount: discount.destinationDiscount,
          },
          ship: {
            ...base.ship,
            outboundGameHours: clock.outboundGameHours,
            returnGameHours: clock.returnGameHours,
          },
          timeScale: clock.timeScale,
        };
        rows.push({
          stockQuartile,
          discountId: discount.id,
          clockId: clock.id,
          input,
          comparison: compareShipping(input),
        });
      }
    }
  }
  return rows;
}
