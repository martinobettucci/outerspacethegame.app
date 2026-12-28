/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
import type { Look } from './characters.js';
import { apportionResidents } from './colonization.js';
import { censusValue, isExchangeResource, validExchangeQuantity } from './exchange.js';
import { GEAR } from './items.js';
import { packMeals } from './meals.js';
import { podPrices, RARITY_TIER_INDEX } from './pods.js';
import {
  addResidents, afterDeparture, AGE_KEYS, apportionPeoples, emptyResidents, headcount, residentNeeds, residentTotals,
  type Residents,
} from './residents.js';
import type { ResourceBundle } from './resources.js';
import { containersUsed, HULLS, type IssuedName } from './ships.js';
import { joinTrades, splitTrades, type Trades } from './trades.js';
import { PEOPLES, type HullCategory, type HullSize, type NpcRole, type People, type Rarity, type VehicleSize } from './types.js';
import { unitBuildCost, VEHICLE_CARGO_CONTAINERS, type UnitKey } from './units.js';

/** [TUNE] Real milliseconds without a sign before a captain has left the table. */
export const TABLE_GRACE_MS = 30_000;
/** [TUNE] Real milliseconds between two signs of an open window. */
export const TABLE_POLL_MS = 2_000;
/** [TUNE] Lines of one offer. */
export const TABLE_LINES = 200;
export const TABLE_RECORDS = 20;

export type TableLine =
  | { kind: 'resource'; ship: string; key: string; tons: number }
  | { kind: 'item'; ship: string; key: string; count: number }
  | { kind: 'unit' | 'hull'; ship: string; id: string }
  | { kind: 'people'; ship: string; people: Residents }
  | { kind: 'character'; id: string };

/** Why something stays with its owner, who alone reads it. */
export type TableBar = 'mounted' | 'sealed' | 'founding' | 'party' | 'crew' | 'post' | 'governor' | 'bound'
  | 'custody' | 'sale' | 'colony';

export interface TableCard extends Look {
  role: NpcRole;
  people: People;
  rarity: Rarity;
  rolls: Record<string, number>;
}
export interface TableUnit { id: string; key: UnitKey; level: number; hp: number; size: VehicleSize; bar: TableBar | null }
export interface TablePacked {
  id: string;
  key: `${HullCategory}_${HullSize}`;
  name: string;
  size: VehicleSize;
  hp: number;
  maxHp: number;
  equipment: string[];
  bar: TableBar | null;
}
export interface TableCharacter { id: string; card: TableCard; bar: TableBar | null }
/** A docked ship as its owner's hold allows it. `sealed` containers never move. */
export interface TableHull {
  id: string;
  name: string;
  issuedName?: IssuedName;
  category: string;
  size: string | null;
  containers: number;
  cargo: Record<string, number>;
  items: { key: string; id: string | null }[];
  units: TableUnit[];
  packed: TablePacked[];
  sealed: number;
  mounted: string[];
  seats: number;
  residents: Residents;
  trades: Trades;
  origin: string | null;
  founding: boolean;
  party: boolean;
}
export interface TableFleet {
  player: string;
  hulls: TableHull[];
  characters: TableCharacter[];
  /** Days of flight to the home of this captain. */
  days: number;
  /** Tonnes that a new account can still receive today. */
  allowance: number | null;
}

/** One good, as both captains see it. */
export type TableGood =
  | { kind: 'resource'; key: string; tons: number }
  | { kind: 'item'; key: string; count: number }
  | { kind: 'unit'; key: UnitKey; level: number; hp: number }
  | { kind: 'hull'; key: TablePacked['key']; hp: number; maxHp: number; equipment: string[] }
  | { kind: 'people'; people: Residents; trades: Trades }
  | { kind: 'character'; card: TableCard };
/** The same with its source, for its owner alone. */
export type OwnGood = TableGood & { line: TableLine };

/** What is missing. An empty object fits. */
export interface TableShortage {
  tons?: number;
  vehicles?: number;
  berths?: number;
  /** Real meals. */
  food?: number;
  water?: number;
  oxygen?: number;
  /** Tonnes above the daily limit of a new account. */
  allowance?: number;
}
export const fits = (short: TableShortage) => Object.keys(short).length === 0;

export type TableCancel = 'offer' | 'cargo' | 'ship' | 'away';
export interface TableSide {
  agreed: boolean;
  value: number;
  /** The room of this captain for what the other gives. */
  short: TableShortage;
}
export interface TableStock {
  ship: { id: string; name: string; issuedName?: IssuedName; category: string; size: string | null };
  used: number;
  containers: number;
  seats: number;
  goods: OwnGood[];
  kept: { bar: TableBar; good?: TableGood; keys?: string[]; count?: number }[];
}
export interface TableReading {
  meeting: string;
  revision: number;
  now: number;
  /** The window closes for both. */
  until: number;
  partner: string;
  /** The other captain sits at the table. Without them nothing of theirs is shown. */
  here: boolean;
  mine: TableSide & { offer: OwnGood[] };
  theirs: (TableSide & { offer: TableGood[] }) | null;
  stock: TableStock[];
  characters: { good: OwnGood; bar: TableBar | null }[];
  /** Ships of this captain that could not fly home after the exchange. */
  wayHome: { fuel: string[]; supplies: string[] };
  cancelled: { reason: TableCancel; mine: boolean | null } | null;
  /** Record of the last exchange at this meeting. A new one shows both captains that it is done. */
  last: TableRecord | null;
}
export type TableOrder =
  | { kind: 'sit' }
  | { kind: 'offer'; meeting: string; revision: number; lines: TableLine[] }
  | { kind: 'agree' | 'retract' | 'leave'; meeting: string; revision: number };
export interface TableExchange { given: TableGood[]; received: TableGood[]; givenValue: number; receivedValue: number }
export interface TableRecord extends TableExchange { id: string; at: string }
export interface TableRecords { records: TableRecord[]; before: string | null }
/** As stored with the message, by player. */
export interface TableDocket { gave: Record<string, TableGood[]>; value: Record<string, number> }
export function exchangeFor(docket: TableDocket, viewer: string): TableExchange {
  const other = Object.keys(docket.gave).find(id => id !== viewer) ?? '';
  return { given: docket.gave[viewer] ?? [], received: docket.gave[other] ?? [],
    givenValue: docket.value[viewer] ?? 0, receivedValue: docket.value[other] ?? 0 };
}

export const tableHere = (seen: number | null, wall: number) => seen !== null && wall - seen <= TABLE_GRACE_MS;

const whole = (r: Residents) => PEOPLES.every(p => AGE_KEYS.every(a => Number.isSafeInteger(r[p][a]) && r[p][a] >= 0));
const count = (r: Residents) => headcount(residentTotals(r));

/** Only the shape. What the captain really has is read by the server. */
export function validLine(line: TableLine): boolean {
  switch (line.kind) {
    case 'resource': return isExchangeResource(line.key) && validExchangeQuantity(line.tons);
    case 'item': return Object.hasOwn(GEAR, line.key) && Number.isSafeInteger(line.count) && line.count > 0;
    case 'people': return whole(line.people) && count(line.people) > 0;
    default: return true;
  }
}

/** One line per source and good. A second one would spend the same goods twice. */
export function lineId(line: TableLine): string {
  if (line.kind === 'character') return 'character:' + line.id;
  return [line.kind, line.ship, line.kind === 'people' ? '' : 'key' in line ? line.key : line.id].join(':');
}

const least = (a: Residents, b: Residents): Residents => {
  const result = emptyResidents();
  for (const p of PEOPLES) for (const age of AGE_KEYS) result[p][age] = Math.min(a[p][age], Math.floor(b[p][age]));
  return result;
};

/** What the captain can still give of this line, null when nothing is left. */
function available(fleet: TableFleet, line: TableLine): TableLine | null {
  if (line.kind === 'character')
    return fleet.characters.some(c => c.id === line.id && !c.bar) ? line : null;
  const hull = fleet.hulls.find(h => h.id === line.ship);
  if (!hull) return null;
  switch (line.kind) {
    case 'resource': {
      const tons = Math.min(line.tons, hull.cargo[line.key] ?? 0);
      return validExchangeQuantity(tons) ? { ...line, tons } : null;
    }
    case 'item': {
      const n = Math.min(line.count, hull.items.filter(i => i.key === line.key).length);
      return n > 0 ? { ...line, count: n } : null;
    }
    case 'unit': return hull.units.some(u => u.id === line.id && !u.bar) ? line : null;
    case 'hull': return hull.packed.some(u => u.id === line.id && !u.bar) ? line : null;
    case 'people': {
      if (hull.founding || hull.party) return null;
      const people = least(line.people, hull.residents);
      return count(people) > 0 ? { ...line, people } : null;
    }
  }
}

/** Goods which left a hold, or came aboard a ship which left, leave the table. */
export function trimOffer(fleet: TableFleet, lines: readonly TableLine[]): TableLine[] {
  return lines.flatMap(line => available(fleet, line) ?? []);
}

const movedTrades = (hull: TableHull, group: Residents) =>
  splitTrades(hull.trades, residentTotals(hull.residents), residentTotals(group));

const unitGood = ({ key, level, hp }: TableUnit): TableGood => ({ kind: 'unit', key, level, hp });
const packedGood = ({ key, hp, maxHp, equipment }: TablePacked): TableGood => ({ kind: 'hull', key, hp, maxHp, equipment });

/** The lines are already trimmed to this fleet. */
export function goodsOf(fleet: TableFleet, lines: readonly TableLine[]): OwnGood[] {
  return lines.flatMap((line): OwnGood[] => {
    if (line.kind === 'character') {
      const who = fleet.characters.find(c => c.id === line.id);
      return who ? [{ kind: 'character', card: who.card, line }] : [];
    }
    const hull = fleet.hulls.find(h => h.id === line.ship);
    if (!hull) return [];
    switch (line.kind) {
      case 'resource': return [{ kind: 'resource', key: line.key, tons: line.tons, line }];
      case 'item': return [{ kind: 'item', key: line.key, count: line.count, line }];
      case 'unit': return hull.units.filter(u => u.id === line.id).map(u => ({ ...unitGood(u), line }));
      case 'hull': return hull.packed.filter(u => u.id === line.id).map(u => ({ ...packedGood(u), line }));
      case 'people': return [{ kind: 'people', people: line.people, trades: movedTrades(hull, line.people).moved, line }];
    }
  });
}

/** The other captain sees goods, not the ships that carry them. */
export function mergeGoods(goods: readonly (TableGood | OwnGood)[]): TableGood[] {
  const merged: TableGood[] = [];
  for (const good of goods) {
    const { line: _source, ...bare } = good as OwnGood;
    const next = bare as TableGood;
    const same = merged.find(g => (g.kind === 'resource' || g.kind === 'item') && g.kind === next.kind && g.key === next.key)
      ?? merged.find(g => g.kind === 'people' && next.kind === 'people');
    if (!same) merged.push({ ...next });
    else if (same.kind === 'resource' && next.kind === 'resource') same.tons += next.tons;
    else if (same.kind === 'item' && next.kind === 'item') same.count += next.count;
    else if (same.kind === 'people' && next.kind === 'people') {
      same.people = addResidents(same.people, next.people);
      same.trades = joinTrades(same.trades, next.trades);
    }
  }
  return merged;
}

/** The census value, in tonnes of fuel cells. People have no price. */
export function goodsValue(goods: readonly TableGood[], totals: ResourceBundle): number {
  const piece = (key: string) => censusValue(GEAR[key]?.fabricationCost ?? {}, totals);
  return goods.reduce((sum, good) => {
    switch (good.kind) {
      case 'resource': return sum + censusValue({ [good.key]: good.tons }, totals);
      case 'item': return sum + good.count * piece(good.key);
      case 'unit': return sum + censusValue(unitBuildCost(good.key, good.level), totals);
      case 'hull': return sum + censusValue(HULLS[good.key].buildCost, totals) + good.equipment.reduce((n, k) => n + piece(k), 0);
      case 'character': return sum + podPrices(totals).fuel_cells * RARITY_TIER_INDEX[good.card.rarity];
      case 'people': return sum;
    }
  }, 0);
}

interface Group { origin: string | null; people: Residents; trades: Trades }
interface Parcel {
  cargo: Map<string, number>;
  items: TableHull['items'];
  units: TableUnit[];
  packed: TablePacked[];
  groups: Group[];
  characters: TableCharacter[];
}
const DUST = 1e-9;
const volume = (v: { size: VehicleSize }) => VEHICLE_CARGO_CONTAINERS[v.size];
export const hullLoad = (h: TableHull) => containersUsed(h.cargo) + h.items.length + h.sealed +
  [...h.units, ...h.packed].reduce((n, v) => n + volume(v), 0);
const freeRoom = (h: TableHull) => Math.max(0, h.containers - hullLoad(h));

/** Take the goods of one offer out of a copy of the fleet. */
function unload(fleet: TableFleet, lines: readonly TableLine[]): { left: TableFleet; parcel: Parcel } {
  const hulls = fleet.hulls.map(h => ({ ...h, cargo: { ...h.cargo }, items: [...h.items], units: [...h.units], packed: [...h.packed] }));
  const byId = new Map(hulls.map(h => [h.id, h]));
  const parcel: Parcel = { cargo: new Map(), items: [], units: [], packed: [], groups: [], characters: [] };
  const gone = new Set<string>();
  for (const line of lines) {
    if (line.kind === 'character') {
      const who = fleet.characters.find(c => c.id === line.id);
      if (who) { parcel.characters.push(who); gone.add(who.id); }
      continue;
    }
    const hull = byId.get(line.ship);
    if (!hull) continue;
    if (line.kind === 'resource') {
      const left = (hull.cargo[line.key] ?? 0) - line.tons;
      if (left > 0) hull.cargo[line.key] = left;
      else delete hull.cargo[line.key];
      parcel.cargo.set(line.key, (parcel.cargo.get(line.key) ?? 0) + line.tons);
    } else if (line.kind === 'item') {
      for (let n = 0; n < line.count; n++) {
        const [piece] = hull.items.splice(hull.items.findIndex(i => i.key === line.key), 1);
        if (piece) parcel.items.push(piece);
      }
    } else if (line.kind === 'people') {
      const { moved, left } = movedTrades(hull, line.people);
      hull.residents = afterDeparture(hull.residents, line.people);
      hull.trades = count(hull.residents) > 0 ? left : {};
      parcel.groups.push({ origin: hull.origin, people: line.people, trades: moved });
      if (!count(hull.residents)) hull.origin = null;
    } else if (line.kind === 'unit') {
      parcel.units.push(...hull.units.filter(v => v.id === line.id));
      hull.units = hull.units.filter(v => v.id !== line.id);
    } else {
      parcel.packed.push(...hull.packed.filter(v => v.id === line.id));
      hull.packed = hull.packed.filter(v => v.id !== line.id);
    }
  }
  return { left: { ...fleet, hulls, characters: fleet.characters.filter(c => !gone.has(c.id)) }, parcel };
}

/** What living people take on the way home. Forged wait on standby. */
function voyage(people: Residents, days: number) {
  const day = residentNeeds(people, true, 0);
  return { meals: day.meals, water: day.water * days, oxygen: day.oxygen * days };
}

/** The fleet flies home together, so any of its holds feeds its passengers. */
function lacking(hulls: readonly TableHull[], days: number) {
  const need = voyage(hulls.reduce((sum, h) => addResidents(sum, h.residents), emptyResidents()), days);
  const held: Record<string, number> = {};
  for (const h of hulls) for (const [key, tons] of Object.entries(h.cargo)) held[key] = (held[key] ?? 0) + tons;
  return { food: packMeals(held, need.meals, days).short,
    water: need.water - (held.water ?? 0), oxygen: need.oxygen - (held.oxygen ?? 0) };
}

/** Largest group first. The number of people left without a seat. */
function board(hulls: TableHull[], groups: readonly Group[]): number {
  const joined: Group[] = [];
  for (const g of groups) {
    const same = joined.find(j => j.origin === g.origin);
    if (same) { same.people = addResidents(same.people, g.people); same.trades = joinTrades(same.trades, g.trades); }
    else joined.push({ ...g });
  }
  let berths = 0;
  for (const g of joined.sort((a, b) => count(b.people) - count(a.people))) {
    for (;;) {
      const all = count(g.people);
      if (!all) break;
      const free = (h: TableHull) => Math.floor(h.seats) - count(h.residents);
      const [hull] = hulls.filter(h => free(h) > 0 && !h.founding && !h.party && (!count(h.residents) || h.origin === g.origin))
        .map(h => ({ h, own: count(h.residents) > 0, whole: free(h) >= all }))
        .sort((a, b) => Number(b.whole) - Number(a.whole) || Number(b.own) - Number(a.own)
          || (a.whole ? free(a.h) - free(b.h) : free(b.h) - free(a.h)))
        .map(x => x.h);
      if (!hull) { berths += all; break; }
      const totals = residentTotals(g.people);
      const part = free(hull) >= all ? g.people : apportionPeoples(g.people, apportionResidents(totals, free(hull)));
      const trades = splitTrades(g.trades, totals, residentTotals(part));
      hull.residents = addResidents(hull.residents, part);
      hull.trades = joinTrades(hull.trades, trades.moved);
      hull.origin = g.origin;
      g.people = afterDeparture(g.people, part);
      g.trades = trades.left;
    }
  }
  return berths;
}

function stow(hull: TableHull, key: string, tons: number, parcel: Parcel) {
  if (!(tons > 0)) return;
  hull.cargo[key] = (hull.cargo[key] ?? 0) + tons;
  const left = parcel.cargo.get(key)! - tons;
  if (left > DUST) parcel.cargo.set(key, left);
  else parcel.cargo.delete(key);
}
const slack = (h: TableHull, key: string) => {
  const t = h.cargo[key] ?? 0;
  return Math.max(0, Math.ceil(t - DUST) - t);
};

/** Fixed order: people, vehicles from the largest, pieces, then resources.
 * Sizes 1, 2 and 4 divide each other, so the largest first always finds a
 * place when one exists. */
function receive(fleet: TableFleet, parcel: Parcel): { hulls: TableHull[]; short: TableShortage } {
  const { hulls, days } = fleet;
  const received = [...parcel.cargo.values()].reduce((n, t) => n + t, 0);
  const berths = board(hulls, parcel.groups);
  let vehicles = 0;
  const berth = <T extends TableUnit | TablePacked>(v: T, deck: (h: TableHull) => T[]) => {
    const hull = hulls.find(h => freeRoom(h) >= volume(v));
    if (hull) deck(hull).push(v);
    else vehicles++;
  };
  const queue = [...parcel.units.map(v => ({ v, unit: true as const })), ...parcel.packed.map(v => ({ v, unit: false as const }))]
    .sort((a, b) => volume(b.v) - volume(a.v));
  for (const next of queue) {
    if (next.unit) berth(next.v as TableUnit, h => h.units);
    else berth(next.v as TablePacked, h => h.packed);
  }
  let tons = 0;
  const rooms = hulls.map(h => ({ h, free: freeRoom(h) }));
  for (const piece of parcel.items) {
    const room = rooms.find(r => r.free >= 1);
    if (!room) { tons++; continue; }
    room.h.items.push(piece);
    room.free--;
  }
  for (const key of [...parcel.cargo.keys()]) {
    for (const { h } of rooms) if (parcel.cargo.has(key) && h.cargo[key]) stow(h, key, Math.min(parcel.cargo.get(key)!, slack(h, key)), parcel);
    for (const room of rooms) {
      const left = parcel.cargo.get(key);
      if (!left) break;
      if (room.free < 1) continue;
      const part = Math.min(left, room.free);
      stow(room.h, key, part, parcel);
      room.free -= Math.ceil(part - DUST);
    }
    tons += parcel.cargo.get(key) ?? 0;
  }
  const lack = parcel.groups.length ? lacking(hulls, days) : {};
  const all = { tons, vehicles, berths, ...lack, allowance: fleet.allowance === null ? 0 : received - fleet.allowance };
  return { hulls, short: Object.fromEntries(Object.entries(all).filter(([, n]) => n > DUST)) };
}

export interface TableResult { hulls: TableHull[]; characters: TableCharacter[]; short: TableShortage }
/** Both holds after the exchange. Everything is given before anything is
 * received, so two full ships can swap their loads. Nothing is written. */
export function balanceHolds(
  a: TableFleet, b: TableFleet, fromA: readonly TableLine[], fromB: readonly TableLine[],
): { mine: TableResult; theirs: TableResult } {
  const outA = unload(a, fromA), outB = unload(b, fromB);
  const side = (out: typeof outA, parcel: Parcel): TableResult => {
    const { hulls, short } = receive(out.left, { ...parcel, cargo: new Map(parcel.cargo), groups: parcel.groups.map(g => ({ ...g })) });
    return { hulls, short, characters: [...out.left.characters, ...parcel.characters] };
  };
  return { mine: side(outA, outB.parcel), theirs: side(outB, outA.parcel) };
}

/** Resources alone weigh in the daily limit of a new account (EXCHANGE §1). */
export const offeredTons = (lines: readonly TableLine[]) => lines.reduce((n, l) => n + (l.kind === 'resource' ? l.tons : 0), 0);

/** The hold of one ship as its owner reads it, with what stays and why. */
export function tableStock(fleet: TableFleet): Pick<TableReading, 'stock' | 'characters'> {
  const stock = fleet.hulls.map((h): TableStock => {
    const people = count(h.residents);
    const lines: TableLine[] = [
      ...Object.entries(h.cargo).sort(([a], [b]) => a < b ? -1 : 1)
        .map(([key, tons]): TableLine => ({ kind: 'resource', ship: h.id, key, tons })),
      ...[...new Set(h.items.map(i => i.key))].sort()
        .map((key): TableLine => ({ kind: 'item', ship: h.id, key, count: h.items.filter(i => i.key === key).length })),
      ...h.units.map((u): TableLine => ({ kind: 'unit', ship: h.id, id: u.id })),
      ...h.packed.map((u): TableLine => ({ kind: 'hull', ship: h.id, id: u.id })),
      ...(people ? [{ kind: 'people' as const, ship: h.id, people: h.residents }] : []),
    ];
    const kept: TableStock['kept'] = [
      ...h.units.flatMap(u => u.bar ? [{ bar: u.bar, good: unitGood(u) }] : []),
      ...h.packed.flatMap(u => u.bar ? [{ bar: u.bar, good: packedGood(u) }] : []),
      ...(people && (h.founding || h.party) ? [{ bar: h.founding ? 'founding' as const : 'party' as const,
        good: { kind: 'people' as const, people: h.residents, trades: h.trades } }] : []),
      ...(h.mounted.length ? [{ bar: 'mounted' as const, keys: h.mounted }] : []),
      ...(h.sealed ? [{ bar: 'sealed' as const, count: h.sealed }] : []),
      ...(h.category === 'combat' && h.size === 'l' ? [{ bar: 'colony' as const }] : []),
    ];
    return {
      ship: { id: h.id, name: h.name, ...(h.issuedName && { issuedName: h.issuedName }), category: h.category, size: h.size },
      used: hullLoad(h), containers: h.containers, seats: h.seats, goods: goodsOf(fleet, trimOffer(fleet, lines)), kept,
    };
  });
  return { stock, characters: fleet.characters.map(({ id, card, bar }) =>
    ({ good: { kind: 'character', card, line: { kind: 'character', id } }, bar })) };
}
