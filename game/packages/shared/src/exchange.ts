/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.133, 14.134 | docs/SCHEMA.md §142 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §4.2/§6/§11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §9 | docs/DESIGN_GUIDE.md §18 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
import type {ReserveGauge} from './reserves.js';
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/MANUAL_PLAN.md §5 */
import { AMM_FEE_HOUSE_BP, ammQuote, type AmmQuote } from './amm.js';
import type { AutoTradeRefusals, AutoTradeRule } from './autoTrade.js';
import type { RefusalDetail } from './refusals/index.js';
import { podPrices } from './pods.js';
import type { IssuedName } from './ships.js';
import type { Deposit, FuelRates, StarFuel } from './fuelPayment.js';
import { ALL_RESOURCE_IDS, type ResourceBundle, type ResourceId } from './resources.js';
import type { Look } from './characters.js';
import type { Archetype, NpcRole, People, Rarity, VehicleSize } from './types.js';

/** Shared by the worker, quote form and Player Codex. Hours are game hours. */
export const AUCTION_HOURS = [24, 48, 72] as const;
export const AUCTION_BOND_RATE = 0.01;
export const AUCTION_SECOND_PRICE_BUMP = 0.05;
export const AUCTION_RELIST_HOURS = 72;
export const AUCTION_MARKET_LEVEL = 2;
export const CASINO_HOUSE_BONUS = 0.05;
export const COMMERCE_DAILY_BONUS = 0.5;
export const EXCHANGE_MIN_T = 0.000001;
export const EXCHANGE_MAX_T = 1_000_000;
export const EXCHANGE_SLOT_CUSTOMERS = 64;
export const EXCHANGE_MAX_RECENT = 50;
export const EXCHANGE_HOUR_MS = 3_600_000;

export type ExchangeDuration = (typeof AUCTION_HOURS)[number];

export function isExchangeResource(key: string): key is ResourceId {
  return ALL_RESOURCE_IDS.includes(key as ResourceId);
}

export function validExchangeQuantity(n: number): boolean {
  return Number.isFinite(n) && n >= EXCHANGE_MIN_T && n <= EXCHANGE_MAX_T;
}

/** Dollars and AMM spot never enter the calculation. One pod is the common basket. */
export function censusValue(
  cost: Readonly<Record<string, number | undefined>>,
  totals: ResourceBundle,
): number {
  const prices = podPrices(totals);
  let value = 0;
  for (const [resource, tonnes] of Object.entries(cost)) {
    if (tonnes === undefined) continue;
    if (!Number.isFinite(tonnes) || tonnes < 0) throw new RangeError('Invalid appraisal.');
    const ratio = isExchangeResource(resource) ? prices.fuel_cells / prices[resource] : 1;
    value += tonnes * ratio;
  }
  return value;
}

/** Round the quoted bond up to a millionth of a cell so a paid listing is never free. */
export function listingBond(valueCells: number): number {
  if (!Number.isFinite(valueCells) || valueCells < 0) throw new RangeError('Invalid appraisal.');
  return Math.max(1, Math.ceil(valueCells * AUCTION_BOND_RATE * 1e6)) / 1e6;
}

export function exchangeDeadline(nowMs: number, hours: number, timeScale: number): number {
  if (!(timeScale > 0) || !Number.isFinite(timeScale)) throw new RangeError('Invalid clock.');
  return nowMs + Math.ceil(hours * EXCHANGE_HOUR_MS / timeScale);
}

export interface SealedBid {
  playerId: string;
  maxT: number;
  placedAtMs: number;
}

/** At most one maximum per bidder. The secondary order also resolves equal clock ticks. */
export function clearSealedSale(
  reserveT: number,
  bids: readonly SealedBid[],
): { winnerId: string | null; priceT: number; refunds: { playerId: string; tons: number }[] } {
  if (!validExchangeQuantity(reserveT)) throw new RangeError('Invalid reserve.');
  const owners = new Set<string>();
  for (const bid of bids) {
    if (!validExchangeQuantity(bid.maxT) || !Number.isFinite(bid.placedAtMs)
        || !bid.playerId || owners.has(bid.playerId)) throw new RangeError('Invalid sealed bid.');
    owners.add(bid.playerId);
  }
  const [first, next] = bids.filter((b) => b.maxT >= reserveT).sort((a, b) =>
    b.maxT - a.maxT || a.placedAtMs - b.placedAtMs ||
    (a.playerId < b.playerId ? -1 : a.playerId === b.playerId ? 0 : 1));
  const priceT = first
    ? Math.min(first.maxT, Math.max(reserveT, (next?.maxT ?? 0) * (1 + AUCTION_SECOND_PRICE_BUMP)))
    : 0;
  return {
    winnerId: first?.playerId ?? null,
    priceT,
    refunds: bids.map((b) => ({
      playerId: b.playerId,
      tons: b.maxT - (b.playerId === first?.playerId ? priceT : 0),
    })).filter((b) => b.tons > 0),
  };
}

export function exchangeDailyMultiplier(mercantileLimit: number, districtLevel: number): number {
  return mercantileLimit * (1 + COMMERCE_DAILY_BONUS * districtLevel);
}

/** `governor` and `aboard` are the statistics of two merchants: the one who
 * governs the market world, and the one aboard the ship of the trader. */
export function exchangeHouseFeeBp(casinoLevel: number, governor = 0, aboard = 0): number {
  return AMM_FEE_HOUSE_BP * (1 + CASINO_HOUSE_BONUS * casinoLevel) * (1 + governor) * (1 - aboard);
}

/** Units measure proportional ownership independently of a planet's current ruler. */
export function liquidityDeposit(rx: number, ry: number, total: number, x: number) {
  if (![rx, ry, total, x].every((n) => n > 0 && Number.isFinite(n))) {
    throw new RangeError('Invalid liquidity.');
  }
  const units = total * (x / rx);
  const y = x * (ry / rx);
  if (!Number.isFinite(y) || !Number.isFinite(units) || !(y > 0) ||
      !(total + units > total) || !(rx + x > rx) || !(ry + y > ry)) {
    throw new RangeError('Deposit is outside the pool precision.');
  }
  return { units, x, y };
}

export function liquidityWithdrawal(
  rx: number, ry: number, total: number, held: number, pct: number,
) {
  if (![rx, ry, total, held, pct].every((n) => n > 0 && Number.isFinite(n))
      || pct > 100 || held > total) throw new RangeError('Invalid share withdrawal.');
  const units = pct === 100 ? held : held * (pct / 100);
  const fraction = units / total;
  if (!(rx * fraction > 0) || !(ry * fraction > 0) || held - units === held) {
    throw new RangeError('Withdrawal is below pool precision.');
  }
  return { units, x: rx * fraction, y: ry * fraction, closes: units === total };
}

export type ExchangeAssetKind = 'item' | 'ship' | 'unit' | 'npc' | 'planet';

export interface ExchangeHull {
  hullCategory: string;
  hullSize: string | null;
  engineType: string | null;
  probeLevel: number;
  upgrades: Record<string, number>;
  accessories: string[];
}

export interface ExchangeLot {
  kind: ExchangeAssetKind;
  id: string;
  key: string;
  name: string;
  /** Present while the server's own name still stands. Owner's view only. */
  issuedName?: IssuedName;
  warehouseId?: string | null;
  public?: boolean;
  size?: VehicleSize;
  level?: number;
  hp?: number;
  fuel?: number;
  crew?: number;
  equipment?: string[];
  hull?: ExchangeHull;
  npc?: { role: NpcRole; rarity: Rarity; people: People; rolls: Record<string, number> } & Look;
  planet?: {
    tiles: number;
    deposits: ResourceId[];
    governors: Archetype[];
    temporary: Archetype | null;
    allowed: string[];
    denied: string[];
    permanentAllowed: string[];
  };
}

export interface ExchangeAsset extends ExchangeLot {
  bond: number;
  /** A server refusal is authoritative, including for previously available lots. */
  blocked: string | null;
  /** The same refusal, for a page that writes it in the active language. */
  blockedDetail?: RefusalDetail | null;
  relistAt: string | null;
}

export interface ExchangeListing {
  id: string;
  bodyId: string;
  port: string;
  marketId: string;
  slotIndex: number;
  seller: string;
  own: boolean;
  lot: ExchangeLot;
  resource: ResourceId;
  reserveT: number;
  endsAt: string | null;
  myBidT: number | null;
  /** Live for a fixed sale, kept at opening for sealed bids. */
  rateSource?: 'port' | 'fair';
  /** Older sealed sale without a fuel deposit or a snapshot yet. */
  ratePending?: boolean;
  fuelRates?: Record<StarFuel, number>;
  /** What the caller alone handed over for their bid, in the order of deposit. */
  myDeposit?: Deposit[];
  canCancel: boolean;
  status: 'open' | 'sold' | 'void' | 'withdrawn' | 'unsold';
  closedAt: string | null;
  paidT: number | null;
  won: boolean;
  reason: string | null;
}

export type ExchangeParcel =
  | { kind: 'resource'; key: string; tons: number }
  | { kind: 'item'; key: string; id?: string }
  | { kind: 'unit' | 'ship'; key: string; id: string; name?: string };

export interface ExchangeProposal {
  id: string;
  bodyId: string;
  port: string;
  shipId: string;
  ship: string;
  /** Present for the visitor's own ship, while the server's name stands. */
  issuedName?: IssuedName;
  partner: string;
  /** From the visitor's perspective, to preserve manual_offers semantics. */
  give: ExchangeParcel;
  get: ExchangeParcel;
  visitor: boolean;
  counter: boolean;
  revision: number;
  expiresAt: string;
  status: 'open' | 'expired' | 'cancelled' | 'declined' | 'accepted';
  /** Fuel that the proposer signed, at the rate of that day. The most that may
   * be taken is told to him alone. */
  fuel?: { resource: StarFuel; rate: number; maxT?: number };
  /** What left the ship of the proposer when fuel was used. */
  paid?: ResourceBundle;
}

export interface ExchangeShip {
  id: string;
  name: string;
  /** Present while the server's own name still stands. Owner's view only. */
  issuedName?: IssuedName;
  key: string;
  docked: boolean;
  /** A docked craft: whether its world has a standing spaceport (O1.57). */
  standingPort?: boolean;
  /** While the crew of the port still prepares the quay (O5.23). */
  quayOpensAt?: string;
  hull: ExchangeHull;
  /** This projection is restricted to the vessel owner. */
  autoTrade: AutoTradeRule[];
  fuelLimits?: import('./fuelLimits.js').FuelLimits;
  /** Why an order bought nothing at its last check (docs/BACKLOG.md#O3-8). */
  autoTradeRefusals?: AutoTradeRefusals;
  tankFuel: string;
  reserves:ReserveGauge;
  cargo: ResourceBundle;
  items: string[];
  occupied: number;
  capacity: number;
}

export interface ExchangePort {
  id: string;
  name: string;
  own: boolean;
  ships: ExchangeShip[];
}

export interface ExchangeClaim {
  id: string;
  bodyId: string;
  port: string;
  annihilated: boolean;
  parcel: { resource: ResourceId; tons: number } | { itemKey: string };
  reason: string;
  placedAt: string;
}

export interface ExchangePosition {
  marketId: string;
  bodyId: string;
  port: string;
  slotIndex: number;
  x: ResourceId;
  y: ResourceId;
  rx: number;
  ry: number;
  share: number;
}

export interface ExchangeTerms {
  dailyLimitT: number;
  absoluteLimitT: number;
  whitelist: string[];
}

export type ExchangePair = ExchangeTerms & {
  index: number;
  available: boolean;
  dailyT: number;
  lifetimeT: number;
  /** Day limit set by a market short of staff, whatever the owner chose (O5.23). */
  crewLimitT?: number;
} & (
  | { mode: 'fixed'; give: ResourceId; get: ResourceId; rate: number; stockT: number | null; nextPriceAt: string }
  | { mode: 'amm'; x: ResourceId; y: ResourceId; rx: number; ry: number; lpBp: number; houseBp: number; acceptsVisitors: boolean }
);

export interface TradeAllowance {
  protected: boolean;
  remainingT: number | null;
  utcDay: string;
}

export interface ExchangeBoard {
  serverTime: string;
  ports: ExchangePort[];
  selected: {
    bodyId: string;
    canTrade: boolean;
    publicWarehouse: boolean;
    hospitality: null | {
      sell: ResourceId; want: ResourceId; price: number; keepFloorT: number; availableT: number;
    }[];
    canBrowse: boolean;
    dailyMultiplier: number;
    warehouses: { id: string; name: string; tileIndex?: number; level?: number; public: boolean }[];
    stock: ResourceBundle;
    assets: ExchangeAsset[];
    markets: {
      id: string;
      name: string;
      tileIndex?: number;
      level: number;
      slots: (ExchangePair | { mode: 'listing'; index: number } | null)[];
    }[];
    /** Only the owner can review a new listing at this port. */
    listingTerms?: { rateSource: 'port' | 'fair'; fuelRates: FuelRates };
    listings: ExchangeListing[];
  } | null;
  contacts: { id: string; name: string }[];
  proposals: ExchangeProposal[];
  history: ExchangeListing[];
  claims: ExchangeClaim[];
  positions: ExchangePosition[];
}

export interface ExchangePath {
  marketId: string;
  pair: ExchangePair;
}

export interface ExchangeLeg extends ExchangePath {
  give: ResourceId;
  get: ResourceId;
  gaveT: number;
  gotT: number;
  lpFeeT: number;
  houseFeeT: number;
  pool?: AmmQuote;
}

/** The day limit that applies: the smaller of the owner's and the crew's. */
export const dailyCapT = (pair: { dailyLimitT: number; crewLimitT?: number }, multiplier: number) =>
  Math.min(pair.dailyLimitT ? pair.dailyLimitT * multiplier : Infinity, pair.crewLimitT ?? Infinity);

export function remainingInputs(pair: ExchangePair, multiplier: number) {
  const daily = dailyCapT(pair, multiplier) - pair.dailyT;
  const lifetime = pair.absoluteLimitT ? pair.absoluteLimitT - pair.lifetimeT : Infinity;
  return { daily, lifetime, left: Math.max(0, Math.min(daily, lifetime)) };
}

/** All legs have the visitor's perspective, including automatic orders above the port. */
export function quoteExchangeLeg(
  path: ExchangePath, give: ResourceId, gaveT: number, dailyMultiplier: number,
): ExchangeLeg | null {
  const p = path.pair;
  if (!p.available || !(gaveT > 0) || !Number.isFinite(gaveT)
      || remainingInputs(p, dailyMultiplier).left + 1e-9 < gaveT) return null;
  if (p.mode === 'fixed') {
    const gotT = gaveT * p.rate;
    if (p.stockT === null || p.give !== give || !(gotT > 0) || gotT > p.stockT || !Number.isFinite(gotT)) return null;
    return { ...path, give, get: p.get, gaveT, gotT, lpFeeT: 0, houseFeeT: 0 };
  }
  if ((give !== p.x && give !== p.y) || !(p.rx > 0 && p.ry > 0)) return null;
  const [rIn, rOut] = give === p.x ? [p.rx, p.ry] : [p.ry, p.rx];
  const pool = ammQuote(rIn, rOut, gaveT, p.lpBp, p.houseBp);
  if (!(pool.outT > 0 && pool.newRIn > rIn && pool.newROut > 0 && pool.newROut < rOut)
      || !Number.isFinite(pool.newRIn)) return null;
  return {
    ...path, give, get: give === p.x ? p.y : p.x, gaveT, gotT: pool.outT,
    lpFeeT: pool.lpFeeT, houseFeeT: pool.houseFeeT, pool,
  };
}

/** Highest-paid executable AMM route. The middle token never takes up a container. */
export function bestExchangeRoute(
  paths: readonly ExchangePath[], give: ResourceId, get: ResourceId, gaveT: number,
  dailyMultiplier: number,
): ExchangeLeg[] {
  if (give === get) return [];
  const amm = paths.filter((p) => p.pair.mode === 'amm' && p.pair.available);
  const routes: ExchangeLeg[][] = [];
  for (const a of amm) {
    const first = quoteExchangeLeg(a, give, gaveT, dailyMultiplier);
    if (!first) continue;
    if (first.get === get) {
      routes.push([first]);
      continue;
    }
    for (const b of amm) {
      if (a.marketId === b.marketId && a.pair.index === b.pair.index) continue;
      const second = quoteExchangeLeg(b, first.get, first.gotT, dailyMultiplier);
      if (second && second.get === get) routes.push([first, second]);
    }
  }
  const routeId = (legs: ExchangeLeg[]) => legs.map((l) => `${l.marketId}:${l.pair.index}`).join('|');
  routes.sort((a, b) => b.at(-1)!.gotT - a.at(-1)!.gotT || routeId(a).localeCompare(routeId(b)));
  return routes[0] ?? [];
}

/** Keep the selected route fixed while sampling an order. Its initial
 * tangent includes every fee. The distance below that tangent measures only
 * the impact of finite reserves, independent of how many legs are quoted.
 * Exclude broken paths and orders too small to resolve at the pool precision. */
export function poolDepth(legs: readonly ExchangeLeg[], dailyMultiplier: number) {
  const first = legs[0], last = legs.at(-1);
  if (!first || !last || legs.length > 2 || !validExchangeQuantity(first.gaveT)) return null;
  let marginalRate = 1;
  let paid = first.give;
  for (const { pair, give, get } of legs) {
    if (pair.mode !== 'amm' || give !== paid) return null;
    const reserveRatio = give === pair.x ? pair.ry / pair.rx : pair.rx / pair.ry;
    marginalRate *= reserveRatio * (1 - (pair.lpBp + pair.houseBp) / 10_000);
    paid = get;
  }
  const estimateT = first.gaveT * marginalRate;
  if (!Number.isFinite(estimateT) || estimateT <= 0) return null;
  const samples = [{ paidT: 0, receivedT: 0 }];
  const steps = 32;
  for (let i = 1; i <= steps; i++) {
    const paidT = first.gaveT * (i / steps);
    let receivedT = paidT;
    for (const leg of legs) {
      const current = quoteExchangeLeg(leg, leg.give, receivedT, dailyMultiplier);
      if (!current || current.get !== leg.get) return null;
      receivedT = current.gotT;
    }
    samples.push({ paidT, receivedT });
  }
  if (samples.at(-1)!.receivedT !== last.gotT) return null;
  return { samples, estimateT, impact: Math.max(0, 1 - last.gotT / estimateT) };
}

/** Price for a target quantity. A constant-product leg charges both fees on input. */
export function exchangeForOutput(
  path: ExchangePath, get: ResourceId, targetT: number, dailyMultiplier: number,
): ExchangeLeg | null {
  if (!Number.isFinite(targetT) || targetT <= 0) return null;
  const p = path.pair;
  if (p.mode === 'fixed') {
    if (p.stockT === null || get !== p.get || !(p.rate > 0)) return null;
    const cost = Math.min(targetT, p.stockT) / p.rate;
    // Division followed by multiplication can land one ULP above an exact stock balance.
    return quoteExchangeLeg(path, p.give, cost * (cost * p.rate > p.stockT ? 1 - Number.EPSILON : 1), dailyMultiplier);
  }
  if (get !== p.x && get !== p.y) return null;
  const [rIn, rOut] = get === p.y ? [p.rx, p.ry] : [p.ry, p.rx];
  if (targetT >= rOut) return null;
  const cost = (targetT * rIn) / (rOut - targetT) / (1 - (p.lpBp + p.houseBp) / 10_000);
  return quoteExchangeLeg(path, get === p.y ? p.x : p.y, cost, dailyMultiplier);
}

export function censusExchangePrice(prices: Record<ResourceId, number>, give: ResourceId, get: ResourceId) {
  return prices[give] / prices[get];
}
