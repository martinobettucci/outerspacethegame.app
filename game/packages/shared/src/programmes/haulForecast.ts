/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/**
 * Deterministic, read-only forecast for a two-way cargo shuttle.
 *
 * All arithmetic runs on whole units of 1e-6 tonnes. The input limits keep
 * every intermediate value and every total inside the safe integer range.
 */

export const UNITS_PER_TONNE = 1_000_000;
export const MAX_TRIPS = 100;
export const MAX_DELIVERY_T = 10_000_000;
export const MAX_READING_T = 1_000_000_000;
export const MAX_RESOURCES_PER_SITE = 256;
export const MAX_RESOURCE_NAME_LENGTH = 64;
export const DEFAULT_PREVIEW_LIMIT = 10;
export const MAX_PREVIEW_LIMIT = MAX_TRIPS;

/** One shipment. The floor applies to the stock at the loading site. */
export type Delivery = { resource: string; amountT: number; floorT: number };

/** Cargo for one round trip. A null back leg means an empty return. */
export type Manifest = { out: Delivery; back: Delivery | null };

export type SiteState = {
  /** Stock by resource. Null or a missing entry means unknown. */
  readonly stocks: Readonly<Record<string, number | null>>;
  /** Free storage shared by all resources at the site. Null means unknown. */
  readonly freeT: number | null;
  /** Whether the site can take delivered cargo. Null means unknown. */
  readonly acceptsCargo: boolean | null;
};

export type ReceiverState = SiteState & {
  /** Whether the operator owns the receiver. Null means unknown. */
  readonly owned: boolean | null;
};

export type ForecastInput = {
  readonly manifest: Manifest;
  /** Requested round trips, from 1 to MAX_TRIPS. */
  readonly trips: number;
  readonly home: SiteState;
  /** Null means that no contact data is available. */
  readonly receiver: ReceiverState | null;
  /** Free hold after pre-existing freight. Null means unknown. */
  readonly shipFreeHoldT: number | null;
  /** Trips to detail, from 0 to MAX_PREVIEW_LIMIT. */
  readonly previewLimit?: number;
};

export type SiteName = 'home' | 'receiver';
export type LegName = 'out' | 'back';
export type CargoAction = 'load' | 'unload';
export type Phase = `${LegName}-${CargoAction}`;

export type ImpedimentReason =
  | 'stock-unknown'
  | 'stock-short'
  | 'hold-unknown'
  | 'hold-short'
  | 'contact-missing'
  | 'ownership-unknown'
  | 'not-owned'
  | 'acceptance-unknown'
  | 'acceptance-refused'
  | 'storage-unknown'
  | 'storage-short';

export type Impediment = {
  readonly reason: ImpedimentReason;
  readonly trip: number;
  readonly leg: LegName;
  readonly phase: Phase;
  /** Site where the blocked phase takes place. */
  readonly site: SiteName;
  readonly resource: string;
  readonly requestedT: number;
  /** Stock floor of the leg at its loading site. */
  readonly floorT: number;
  /** Stock of the resource at the site of the blocked phase. */
  readonly stockT: number | null;
  /** Usable part of the limiting stock, hold or storage. */
  readonly availableT: number | null;
  /** Missing tonnes. Null when the limit is unknown or has no quantity. */
  readonly shortageT: number | null;
  /** Free storage at the destination of the leg. */
  readonly destinationFreeT: number | null;
  readonly holdFreeT: number | null;
  /** Shuttle cargo left aboard by the blocked phase. */
  readonly aboardT: number;
};

export type Transaction = {
  readonly trip: number;
  readonly leg: LegName;
  readonly phase: Phase;
  readonly site: SiteName;
  readonly resource: string;
  readonly amountT: number;
  readonly siteStockAfterT: number | null;
  readonly siteFreeAfterT: number | null;
  readonly holdFreeAfterT: number | null;
};

/**
 * delivered means loaded and unloaded.
 * aboard means loaded with a blocked unload.
 * blocked means that loading failed.
 * not-reached means that an earlier leg stopped the trip.
 */
export type LegStatus = 'delivered' | 'aboard' | 'blocked' | 'not-reached';

export type LegPreview = {
  readonly resource: string;
  readonly requestedT: number;
  readonly status: LegStatus;
  readonly originStockT: number | null;
  readonly destinationStockT: number | null;
  readonly destinationFreeT: number | null;
};

export type TripPreview = {
  readonly trip: number;
  readonly complete: boolean;
  readonly out: LegPreview;
  readonly back: LegPreview | null;
};

export type LegSummary = {
  readonly resource: string;
  readonly requestedPerTripT: number;
  readonly completedLoads: number;
  readonly completedUnloads: number;
  readonly deliveredT: number;
  readonly aboardT: number;
  readonly originStockT: number | null;
  readonly destinationStockT: number | null;
  readonly destinationFreeT: number | null;
  readonly lastTransaction: Transaction | null;
};

export type Forecast = {
  readonly status: 'complete' | 'blocked';
  readonly requestedTrips: number;
  /** Trips in which every planned leg was delivered. */
  readonly completedTrips: number;
  readonly impediment: Impediment | null;
  readonly lastTransaction: Transaction | null;
  readonly out: LegSummary;
  readonly back: LegSummary | null;
  readonly previews: readonly TripPreview[];
  /** True when attempted trips exceed the preview limit. */
  readonly previewsTruncated: boolean;
};

export type ForecastInputErrorCode =
  | 'invalid-shape'
  | 'not-finite'
  | 'negative'
  | 'out-of-range'
  | 'excess-precision'
  | 'limit-exceeded'
  | 'invalid-resource'
  | 'ambiguous-resource';

/** Raised before any simulation when the input cannot be trusted. */
export class ForecastInputError extends Error {
  readonly code: ForecastInputErrorCode;
  readonly field: string;

  constructor(code: ForecastInputErrorCode, field: string, detail: string) {
    super(`${field} ${detail}`);
    this.name = 'ForecastInputError';
    this.code = code;
    this.field = field;
  }
}

/** Whole number of 1e-6 tonne units. */
type Units = number;

type Site = {
  readonly name: SiteName;
  readonly contact: boolean;
  readonly owned: boolean | null;
  readonly accepts: boolean | null;
  readonly stocks: Map<string, Units | null>;
  free: Units | null;
};

type Cargo = {
  readonly resource: string;
  readonly amount: Units;
  readonly floor: Units;
};

type Leg = {
  readonly name: LegName;
  readonly cargo: Cargo;
  readonly origin: Site;
  readonly destination: Site;
  loads: number;
  unloads: number;
  last: Transaction | null;
};

type Voyage = {
  holdFree: Units | null;
  last: Transaction | null;
};

type Block = {
  readonly reason: ImpedimentReason;
  readonly available: Units | null;
  readonly shortage: Units | null;
};

type LegRun = {
  readonly status: LegStatus;
  readonly impediment: Impediment | null;
};

type Plan = {
  readonly trips: number;
  readonly previewLimit: number;
  readonly out: Leg;
  readonly back: Leg | null;
  readonly voyage: Voyage;
};

/** Maps a lower-case name to the only spelling accepted in one input. */
type NameRegistry = Map<string, string>;

const ACTIONS: readonly CargoAction[] = ['load', 'unload'];
const RESOURCE_PATTERN = /^[A-Za-z][A-Za-z0-9]*(?:[ _-][A-Za-z0-9]+)*$/;
const RESERVED_NAMES: ReadonlySet<string> = new Set([
  'constructor',
  'prototype',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  'tolocalestring',
  'tostring',
  'valueof',
]);

/** Absolute allowance for floating point noise, in units. */
const NOISE_UNITS = 0.001;

/**
 * Forecasts repeated round trips and stops at the first impediment.
 * Throws ForecastInputError for invalid input and never changes the input.
 */
export function forecast(input: ForecastInput): Forecast {
  const { trips, previewLimit, out, back, voyage } = readPlan(input);
  const previews: TripPreview[] = [];
  let completedTrips = 0;
  let impediment: Impediment | null = null;

  for (let trip = 1; trip <= trips; trip += 1) {
    const outRun = runLeg(out, trip, voyage);
    const outPreview = previewLeg(out, outRun.status);
    let backPreview: LegPreview | null = null;
    impediment = outRun.impediment;

    if (back !== null) {
      const backRun: LegRun =
        impediment === null ? runLeg(back, trip, voyage) : { status: 'not-reached', impediment };
      backPreview = previewLeg(back, backRun.status);
      impediment = backRun.impediment;
    }

    if (previews.length < previewLimit) {
      previews.push({
        trip,
        complete: impediment === null,
        out: outPreview,
        back: backPreview,
      });
    }
    if (impediment !== null) {
      break;
    }
    completedTrips = trip;
  }

  const attemptedTrips = completedTrips + (impediment === null ? 0 : 1);
  return {
    status: impediment === null ? 'complete' : 'blocked',
    requestedTrips: trips,
    completedTrips,
    impediment,
    lastTransaction: voyage.last,
    out: summarizeLeg(out),
    back: back === null ? null : summarizeLeg(back),
    previews,
    previewsTruncated: attemptedTrips > previews.length,
  };
}

function runLeg(leg: Leg, trip: number, voyage: Voyage): LegRun {
  for (const action of ACTIONS) {
    const block = action === 'load' ? checkLoad(leg, voyage.holdFree) : checkUnload(leg);
    if (block !== null) {
      return {
        status: action === 'load' ? 'blocked' : 'aboard',
        impediment: describeImpediment(leg, action, trip, voyage, block),
      };
    }
    commit(leg, action, trip, voyage);
  }
  return { status: 'delivered', impediment: null };
}

function checkLoad(leg: Leg, holdFree: Units | null): Block | null {
  const { amount, floor, resource } = leg.cargo;
  const stock = stockOf(leg.origin, resource);
  if (stock === null) {
    return unquantified('stock-unknown');
  }
  const needed = amount + floor;
  if (stock < needed) {
    return {
      reason: 'stock-short',
      available: Math.max(0, stock - floor),
      shortage: needed - stock,
    };
  }
  if (holdFree === null) {
    return unquantified('hold-unknown');
  }
  if (holdFree < amount) {
    return {
      reason: 'hold-short',
      available: holdFree,
      shortage: amount - holdFree,
    };
  }
  return null;
}

function checkUnload(leg: Leg): Block | null {
  const { destination, cargo } = leg;
  if (!destination.contact) {
    return unquantified('contact-missing');
  }
  if (destination.owned === null) {
    return unquantified('ownership-unknown');
  }
  if (!destination.owned) {
    return unquantified('not-owned');
  }
  if (destination.accepts === null) {
    return unquantified('acceptance-unknown');
  }
  if (!destination.accepts) {
    return unquantified('acceptance-refused');
  }
  if (destination.free === null) {
    return unquantified('storage-unknown');
  }
  if (destination.free < cargo.amount) {
    return {
      reason: 'storage-short',
      available: destination.free,
      shortage: cargo.amount - destination.free,
    };
  }
  return null;
}

function unquantified(reason: ImpedimentReason): Block {
  return { reason, available: null, shortage: null };
}

/** Applies a checked phase to the private simulation state. */
function commit(leg: Leg, action: CargoAction, trip: number, voyage: Voyage): void {
  const { resource, amount } = leg.cargo;
  const site = siteFor(leg, action);
  const stockChange = action === 'load' ? -amount : amount;

  site.stocks.set(resource, shift(stockOf(site, resource), stockChange));
  site.free = shift(site.free, -stockChange);
  voyage.holdFree = shift(voyage.holdFree, stockChange);

  if (action === 'load') {
    leg.loads += 1;
  } else {
    leg.unloads += 1;
  }

  const transaction: Transaction = {
    trip,
    leg: leg.name,
    phase: phaseOf(leg.name, action),
    site: site.name,
    resource,
    amountT: toTonnes(amount),
    siteStockAfterT: toReading(stockOf(site, resource)),
    siteFreeAfterT: toReading(site.free),
    holdFreeAfterT: toReading(voyage.holdFree),
  };
  leg.last = transaction;
  voyage.last = transaction;
}

function describeImpediment(
  leg: Leg,
  action: CargoAction,
  trip: number,
  voyage: Voyage,
  block: Block,
): Impediment {
  const { resource, amount, floor } = leg.cargo;
  const site = siteFor(leg, action);
  return {
    reason: block.reason,
    trip,
    leg: leg.name,
    phase: phaseOf(leg.name, action),
    site: site.name,
    resource,
    requestedT: toTonnes(amount),
    floorT: toTonnes(floor),
    stockT: toReading(stockOf(site, resource)),
    availableT: toReading(block.available),
    shortageT: toReading(block.shortage),
    destinationFreeT: toReading(leg.destination.free),
    holdFreeT: toReading(voyage.holdFree),
    aboardT: action === 'unload' ? toTonnes(amount) : 0,
  };
}

function previewLeg(leg: Leg, status: LegStatus): LegPreview {
  const { resource, amount } = leg.cargo;
  return {
    resource,
    requestedT: toTonnes(amount),
    status,
    originStockT: toReading(stockOf(leg.origin, resource)),
    destinationStockT: toReading(stockOf(leg.destination, resource)),
    destinationFreeT: toReading(leg.destination.free),
  };
}

function summarizeLeg(leg: Leg): LegSummary {
  const { resource, amount } = leg.cargo;
  return {
    resource,
    requestedPerTripT: toTonnes(amount),
    completedLoads: leg.loads,
    completedUnloads: leg.unloads,
    deliveredT: toTonnes(leg.unloads * amount),
    aboardT: toTonnes((leg.loads - leg.unloads) * amount),
    originStockT: toReading(stockOf(leg.origin, resource)),
    destinationStockT: toReading(stockOf(leg.destination, resource)),
    destinationFreeT: toReading(leg.destination.free),
    lastTransaction: leg.last,
  };
}

function siteFor(leg: Leg, action: CargoAction): Site {
  return action === 'load' ? leg.origin : leg.destination;
}

function phaseOf(leg: LegName, action: CargoAction): Phase {
  return `${leg}-${action}`;
}

function stockOf(site: Site, resource: string): Units | null {
  return site.stocks.get(resource) ?? null;
}

/** An unknown quantity stays unknown after a transfer. */
function shift(value: Units | null, change: Units): Units | null {
  return value === null ? null : value + change;
}

function toTonnes(units: Units): number {
  return units / UNITS_PER_TONNE;
}

function toReading(units: Units | null): number | null {
  return units === null ? null : toTonnes(units);
}

function readPlan(value: unknown): Plan {
  const input = readRecord(value, 'input');
  const names: NameRegistry = new Map();

  const manifest = readRecord(input['manifest'], 'manifest');
  const outCargo = readDelivery(manifest['out'], 'manifest.out', names);
  const backValue = manifest['back'];
  const backCargo = backValue === null ? null : readDelivery(backValue, 'manifest.back', names);

  const trips = readCount(input['trips'], 'trips', 1, MAX_TRIPS);
  const limitValue = input['previewLimit'];
  const previewLimit =
    limitValue === undefined
      ? DEFAULT_PREVIEW_LIMIT
      : readCount(limitValue, 'previewLimit', 0, MAX_PREVIEW_LIMIT);
  const holdFree = readReading(input['shipFreeHoldT'], 'shipFreeHoldT');
  const home = readHome(input['home'], names);
  const receiver = readReceiver(input['receiver'], names);

  return {
    trips,
    previewLimit,
    out: createLeg('out', outCargo, home, receiver),
    back: backCargo === null ? null : createLeg('back', backCargo, receiver, home),
    voyage: { holdFree, last: null },
  };
}

function createLeg(name: LegName, cargo: Cargo, origin: Site, destination: Site): Leg {
  return { name, cargo, origin, destination, loads: 0, unloads: 0, last: null };
}

function readHome(value: unknown, names: NameRegistry): Site {
  const record = readRecord(value, 'home');
  return {
    name: 'home',
    contact: true,
    owned: true,
    accepts: readFlag(record['acceptsCargo'], 'home.acceptsCargo'),
    stocks: readStocks(record['stocks'], 'home.stocks', names),
    free: readReading(record['freeT'], 'home.freeT'),
  };
}

function readReceiver(value: unknown, names: NameRegistry): Site {
  if (value === null) {
    return {
      name: 'receiver',
      contact: false,
      owned: null,
      accepts: null,
      stocks: new Map(),
      free: null,
    };
  }
  const record = readRecord(value, 'receiver');
  return {
    name: 'receiver',
    contact: true,
    owned: readFlag(record['owned'], 'receiver.owned'),
    accepts: readFlag(record['acceptsCargo'], 'receiver.acceptsCargo'),
    stocks: readStocks(record['stocks'], 'receiver.stocks', names),
    free: readReading(record['freeT'], 'receiver.freeT'),
  };
}

function readStocks(value: unknown, field: string, names: NameRegistry): Map<string, Units | null> {
  const record = readRecord(value, field);
  const keys = Object.keys(record);
  if (keys.length > MAX_RESOURCES_PER_SITE) {
    throw new ForecastInputError(
      'limit-exceeded',
      field,
      `must list at most ${MAX_RESOURCES_PER_SITE} resources`,
    );
  }
  const stocks = new Map<string, Units | null>();
  for (const key of keys) {
    const resource = readResource(key, field, names);
    stocks.set(resource, readReading(record[key], `${field}.${resource}`));
  }
  return stocks;
}

function readDelivery(value: unknown, field: string, names: NameRegistry): Cargo {
  const record = readRecord(value, field);
  const resource = readResource(record['resource'], `${field}.resource`, names);
  const amount = readTonnes(record['amountT'], `${field}.amountT`, MAX_DELIVERY_T, 'exact');
  if (amount === 0) {
    throw new ForecastInputError('out-of-range', `${field}.amountT`, 'must be at least 0.000001 tonnes');
  }
  const floor = readTonnes(record['floorT'], `${field}.floorT`, MAX_READING_T, 'exact');
  return { resource, amount, floor };
}

/** Error text never repeats a rejected name. */
function readResource(value: unknown, field: string, names: NameRegistry): string {
  if (typeof value !== 'string') {
    throw new ForecastInputError('invalid-shape', field, 'must be a resource name');
  }
  if (
    value.length > MAX_RESOURCE_NAME_LENGTH ||
    !RESOURCE_PATTERN.test(value) ||
    RESERVED_NAMES.has(value.toLowerCase())
  ) {
    throw new ForecastInputError('invalid-resource', field, 'contains an unsupported resource name');
  }
  const folded = value.toLowerCase();
  const known = names.get(folded);
  if (known !== undefined && known !== value) {
    throw new ForecastInputError(
      'ambiguous-resource',
      field,
      'contains resource names that differ only by letter case',
    );
  }
  names.set(folded, value);
  return value;
}

function readRecord(value: unknown, field: string): Readonly<Record<string, unknown>> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ForecastInputError('invalid-shape', field, 'must be an object');
  }
  return value as Readonly<Record<string, unknown>>;
}

function readFlag(value: unknown, field: string): boolean | null {
  if (value === null || typeof value === 'boolean') {
    return value;
  }
  throw new ForecastInputError('invalid-shape', field, 'must be true, false or null');
}

function readFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== 'number') {
    throw new ForecastInputError('invalid-shape', field, 'must be a number');
  }
  if (!Number.isFinite(value)) {
    throw new ForecastInputError('not-finite', field, 'must be finite');
  }
  if (value < 0) {
    throw new ForecastInputError('negative', field, 'must not be negative');
  }
  return value;
}

function readCount(value: unknown, field: string, minimum: number, maximum: number): number {
  const count = readFiniteNumber(value, field);
  if (count > maximum) {
    throw new ForecastInputError('limit-exceeded', field, `must not exceed ${maximum}`);
  }
  if (!Number.isInteger(count) || count < minimum) {
    throw new ForecastInputError(
      'out-of-range',
      field,
      `must be a whole number from ${minimum} to ${maximum}`,
    );
  }
  return count + 0;
}

function readReading(value: unknown, field: string): Units | null {
  return value === null ? null : readTonnes(value, field, MAX_READING_T, 'down');
}

/**
 * Converts tonnes to units. Floating point noise snaps to the nearest unit.
 * Finer precision is rejected in exact mode and rounded down for readings.
 */
function readTonnes(value: unknown, field: string, maximumT: number, mode: 'exact' | 'down'): Units {
  const tonnes = readFiniteNumber(value, field);
  if (tonnes > maximumT) {
    throw new ForecastInputError('out-of-range', field, `must not exceed ${maximumT} tonnes`);
  }
  const scaled = tonnes * UNITS_PER_TONNE;
  const nearest = Math.round(scaled);
  const tolerance = NOISE_UNITS + scaled * Number.EPSILON;
  if (Math.abs(scaled - nearest) <= tolerance) {
    // Adding zero turns negative zero into zero.
    return nearest + 0;
  }
  if (mode === 'exact') {
    throw new ForecastInputError('excess-precision', field, 'must use steps of 0.000001 tonnes');
  }
  return Math.floor(scaled);
}
