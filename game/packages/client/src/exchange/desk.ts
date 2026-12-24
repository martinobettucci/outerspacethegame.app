/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { createContext, useContext, type ReactNode } from 'react';
import { GEAR, RESOURCES, containersUsedTotal, exchangeDeadline, type ExchangeBoard, type ExchangeParcel, type ExchangePort,
  type ExchangeShip, type ResourceId } from '@atg/shared';
import { call } from '../api';
import { exchangeText as t } from './en';

export type MarketPage = 'trading' | 'auctions' | 'claims';
export type TradePanel = 'pairs' | 'warehouse' | 'proposals' | 'hospitality';
export type SalePanel = 'live' | 'sell' | 'history';
export type ClaimPanel = 'collect' | 'positions';
export type Selected = NonNullable<ExchangeBoard['selected']>;
export type Market = Selected['markets'][number];
export type ReviewRow = [string, ReactNode];
export interface Decision {
  title: string;
  rows: ReviewRow[];
  note?: ReactNode;
  transfer?: boolean;
  dangerous?: boolean;
  worldName?: string;
  confirm: string;
  execute: () => Promise<unknown>;
  done: string;
  after?: () => void;
}

export interface Desk {
  account: string;
  port: ExchangePort;
  local: Selected;
  board: ExchangeBoard;
  ship?: ExchangeShip;
  nowMs: number;
  open: (title: string, view: ReactNode) => void;
  review: (action: Decision) => void;
  visit: (id: string) => void;
  trade: (panel: TradePanel) => void;
  sales: (panel: SalePanel, slot?: { marketId: string; slotIndex: number }) => void;
  displaySlot?: { marketId: string; slotIndex: number };
  claims: (panel: ClaimPanel) => void;
}
export const DeskContext = createContext<Desk | null>(null);
export function useDesk() {
  const desk = useContext(DeskContext);
  if (!desk) throw new Error('Exchange desk unavailable.');
  return desk;
}

type Command = 'display' | 'offer' | 'answer' | 'swap' | 'supply' | 'terms' | 'liquidity' | 'list' | 'purchase' | 'withdraw' | 'collect';
export const post = <T = unknown>(command: Command, body: unknown) =>
  call<T>('POST', `/exchange/${command}`, body);

const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 });
const instant = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short',
});
export const number = (n: number) => !Number.isFinite(n) ? '—'
  : n !== 0 && Math.abs(n) < 0.000001 ? n.toExponential(3) : decimal.format(n);
export const tonnes = (n: number) => `${number(n)} T`;
export const date = (value: string) => instant.format(new Date(value));
const label = (key: string) => key.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
export const pretty = (key: string) => {
  const design=GEAR[key]?.design;
  return design ? t.planName(label(design)) : label(key);
};
export const resourceName = (key: string) => RESOURCES[key as ResourceId]?.name ?? pretty(key);
export function parcelName(parcel: ExchangeParcel) {
  if (parcel.kind === 'resource') return `${tonnes(parcel.tons)} ${resourceName(parcel.key)}`;
  return ('name' in parcel && parcel.name) || pretty(parcel.key);
}
export function wallDuration(hours: number, scale: number) {
  const ms = exchangeDeadline(0, hours, scale > 0 ? scale : 1);
  return duration(ms);
}
export function timeLeft(end: string, nowMs: number) {
  return duration(Date.parse(end) - nowMs);
}
function duration(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  if (seconds <= 0) return t.ended;
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds / 60) % 60}m`;
}

/** Preserve the weight of packed units which is included in the server's occupied count. */
export function packAfter(ship: ExchangeShip, give?: ExchangeParcel, get?: ExchangeParcel) {
  const cargo = { ...ship.cargo };
  let items = ship.items.length;
  const vehicles = ship.occupied - containersUsedTotal(ship.cargo, ship.items);
  if (give?.kind === 'resource') {
    const key = give.key as ResourceId;
    cargo[key] = (cargo[key] ?? 0) - give.tons;
  } else if (give?.kind === 'item') items--;
  if (get?.kind === 'resource') {
    const key = get.key as ResourceId;
    cargo[key] = (cargo[key] ?? 0) + get.tons;
  } else if (get?.kind === 'item') items++;
  return containersUsedTotal(cargo, [], vehicles) + items;
}

export function cargoProblem(ship: ExchangeShip | undefined, give?: ExchangeParcel, get?: ExchangeParcel) {
  if (!ship?.capacity) return t.chooseShip;
  if (give?.kind === 'resource' && (ship.cargo[give.key as ResourceId] ?? 0) < give.tons) return t.poor;
  if (give?.kind === 'item' && !ship.items.includes(give.key)) return t.noGearHold;
  return packAfter(ship, give, get) > ship.capacity ? t.noSpace : '';
}
export function payload(parcel: ExchangeParcel) {
  if ('name' in parcel) return { kind: parcel.kind, id: parcel.id, key: parcel.key };
  return parcel;
}
export function exchangeError(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message || t.unknown;
  }
  return t.unknown;
}
