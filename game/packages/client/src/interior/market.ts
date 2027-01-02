/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** What the inside of a market shows, read from what its owner already sees. */
import {
  AUCTION_MARKET_LEVEL, dailyCapT, MARKET_SLOTS_BY_LEVEL, remainingInputs,
  type ExchangeBoard, type ExchangeLot, type ExchangePair, type HullSize, type People, type ResourceId,
} from '@atg/shared';
import type { RoomState } from './roomPlan';
import type { TelescopeFacts } from './telescope';

/** The part of the board of this world that the room reads. */
export type MarketBoard = Pick<NonNullable<ExchangeBoard['selected']>, 'markets' | 'listings' | 'dailyMultiplier'>;
/** What holds a counter still although its owner has set it up. */
export type CounterStop = 'limit' | 'bare';
export type Counter =
  | { kind: 'free' }
  | { kind: 'pair'; give: ResourceId; get: ResourceId; stop: CounterStop | null; pace: number }
  /** Two reserves, each against the larger one. */
  | { kind: 'pool'; give: ResourceId; get: ResourceId; stop: CounterStop | null; pace: number; shares: [number, number] }
  | { kind: 'sale'; sealed: boolean; lot: Lot };
/** Only what the model of a lot needs, and its name. */
export type Lot = Pick<ExchangeLot, 'kind' | 'key' | 'name' | 'size' | 'level' | 'hull'>;
export type CustomerPlace = 'counter' | 'bench' | 'lectern' | 'gate';
/** Somebody from a ship. `n` is their counter or their seat, `side` the left or the right one there. */
export interface Customer { place: CustomerPlace; n: number; side: 0 | 1; people: People }
export type MarketState = 'works' | 'repair' | 'closed' | 'unstaffed' | CounterStop | 'running';
export interface MarketFacts {
  state: MarketState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** One for each slot of the level, in the order of the panel. */
  counters: Counter[];
  /** The counter whose lot stands under the great bell of the auction floor. */
  floor: number | null;
  customers: Customer[];
  /** The light of the hour and what falls on the square, whoever is there. */
  outside: TelescopeFacts['outside'];
}

const step = (level: number) => Math.min(3, Math.max(1, level)) as 1 | 2 | 3;
export const counterCount = (level: number) => MARKET_SLOTS_BY_LEVEL[step(level)];
export const hasFloor = (level: number) => step(level) >= AUCTION_MARKET_LEVEL;
/** Seats in front of the great bell. */
export const BENCHES = 4;
/** Customers that a docked hull brings. [TUNE] */
export const CREW_ASHORE = { s: 2, m: 3, l: 4 } as const satisfies Record<HullSize, number>;
/** Pace of a counter that has only just traded today. A counter at its limit would reach 1. [TUNE] */
export const FIRST_TRADE = 0.35;
const DUST = 1e-6;
const part = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

function paceOf(pair: ExchangePair, multiplier: number) {
  if (!(pair.dailyT > 0)) return 0;
  const cap = dailyCapT(pair, multiplier);
  return FIRST_TRADE + (1 - FIRST_TRADE) * (Number.isFinite(cap) && cap > 0 ? part(pair.dailyT / cap) : 0);
}

function counters({ building: b, planet: w }: RoomState, board: MarketBoard | null, served: boolean): Counter[] {
  const here = board?.markets.find((m) => m.id === b.id), sales = board?.listings.filter((l) => l.marketId === b.id && l.status === 'open') ?? [];
  return Array.from({ length: counterCount(b.level) }, (_, index): Counter => {
    const raw = b.marketSlots?.[index], sale = sales.find((l) => l.slotIndex === index);
    if (sale) {
      const { kind, key, name, size, level, hull } = sale.lot;
      return { kind: 'sale', sealed: sale.endsAt !== null, lot: { kind, key, name, size, level, hull } };
    }
    if (!raw) return { kind: 'free' };
    const seen = here?.slots[index], pair = seen && seen.mode !== 'listing' ? seen : null;
    const spent = !!pair && remainingInputs(pair, board!.dailyMultiplier).left <= DUST;
    const run = (stop: CounterStop | null) => ({ stop, pace: pair && served && !stop ? paceOf(pair, board!.dailyMultiplier) : 0 });
    if ('mode' in raw) {
      const { x, y, rx, ry } = raw.pool, most = Math.max(rx, ry);
      return { kind: 'pool', give: x as ResourceId, get: y as ResourceId, ...run(spent ? 'limit' : null), shares: most > 0 ? [part(rx / most), part(ry / most)] : [0, 0] };
    }
    const get = raw.get as ResourceId, bare = !!w.stock && !((w.stock[get]?.amount ?? 0) > DUST);
    return { kind: 'pair', give: raw.give as ResourceId, get, ...run(spent ? 'limit' : bare ? 'bare' : null) };
  });
}

/** Whoever is next, the peoples of the world evenly mixed. */
function mix(folk: readonly [number, number, number]) {
  const all = (['human', 'forged', 'vess'] as const).flatMap((p, i) => Array<People>(folk[i]!).fill(p));
  return (k: number) => all[(k * 3 + 1) % (all.length || 1)] ?? 'human';
}

/** A sample of the crews ashore: the hulls of this world, own and visiting, whether or not they have a berth. */
function customers({ craft }: RoomState, all: readonly Counter[], floor: number | null, folk: readonly [number, number, number]): Customer[] {
  const guests = [...(craft?.plan.berths ?? []).flatMap((b) => (b.guest ? [b.guest.size] : [])), ...(craft?.plan.overflow ?? []).map((g) => g.size), ...(craft?.ground ?? []).map((s) => s.hullSize)];
  const ashore = guests.reduce((n, size) => n + (CREW_ASHORE[size as HullSize] ?? CREW_ASHORE.s), 0);
  const open = all.flatMap((c, i) => (c.kind !== 'free' && !(c.kind !== 'sale' && c.stop) ? [i + 1] : []));
  const at = (side: 0 | 1) => open.map((n) => ({ place: 'counter', n, side }) as const);
  const seats = floor === null ? [] : [2, 3, 1, 4].map((n) => ({ place: 'bench', n, side: 0 }) as const);
  const places = [...at(0), ...seats.slice(0, 2), { place: 'lectern', n: 1, side: 0 } as const, ...at(1), ...seats.slice(2), { place: 'gate', n: 1, side: 0 } as const], who = mix(folk);
  return places.slice(0, ashore).map((p, k) => ({ ...p, people: who(k) }));
}

/** `open`, `crew` and `folk` come from the shift that every room reads the same way. */
export function marketFacts(state: RoomState, open: boolean, crew: number, folk: readonly [number, number, number]): MarketFacts {
  const { building: b, market: board = null } = state, served = open && crew > 0, all = counters(state, board, served);
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing', { hp, maxHp } = b.condition ?? {};
  const stops = all.flatMap((c) => ('stop' in c && c.stop ? [c.stop] : []));
  const now: MarketState = works ? 'works' : b.condition?.repairDueAt != null ? 'repair' : !open ? 'closed' : !crew ? 'unstaffed' : stops[0] ?? 'running';
  const ends = (i: number) => Date.parse(board?.listings.find((l) => l.marketId === b.id && l.status === 'open' && l.slotIndex === i)?.endsAt ?? '');
  const auctions = all.flatMap((c, i) => (c.kind === 'sale' && c.sealed ? [i] : [])).sort((p, q) => ends(p) - ends(q) || p - q);
  const floor = hasFloor(b.level) ? auctions[0] ?? null : null;
  return {
    state: now, counters: all, floor, customers: served ? customers(state, all, floor, folk) : [],
    damaged: now !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp,
    outside: state.outside ?? { daylight: 1, fall: null },
  };
}
