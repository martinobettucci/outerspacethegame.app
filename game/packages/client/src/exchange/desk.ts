/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/DESIGN_SYSTEM_APP.md §14.108 | docs/BACKLOG.md#O3-3 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { createContext, useContext, type ReactNode } from 'react';
import {
  containersUsedTotal,
  exchangeDeadline,
  type ExchangeBoard,
  type ExchangeParcel,
  type ExchangePort,
  type ExchangeShip,
  type ResourceBundle,
  type ResourceId,
} from '@atg/shared';
import { call } from '../api';
import { exchangeText as t, type PortCopy } from './en';

export type MarketPage = 'trading' | 'auctions' | 'claims';
export type TradePanel = 'pairs' | 'warehouse' | 'proposals' | 'hospitality' | 'rates';
export type SalePanel = 'live' | 'sell' | 'history';
export type ClaimPanel = 'collect' | 'positions';
export type Selected = NonNullable<ExchangeBoard['selected']>;
export type Market = Selected['markets'][number];
export type ReviewRow = [string, ReactNode];
/** A caption of the port dictionary that is a complete text. */
export type PortLine = { [K in keyof PortCopy]: PortCopy[K] extends string ? K : never }[keyof PortCopy];
export interface Decision {
  title: string;
  rows: ReviewRow[];
  note?: ReactNode;
  transfer?: boolean;
  /** Ore this decision takes from one of the player's own worlds. */
  ore?: { worldId: string; tons: number; loadingShipId?: string };
  dangerous?: boolean;
  worldName?: string;
  confirm: string;
  execute: () => Promise<unknown>;
  /** Key of the confirmation. The deck builds the sentence when it is displayed.
   * Absent when the control that was used says it in its place. */
  done?: PortLine;
  /** For a confirmation that announces an offer awaiting another player: false once a
   * fresh board shows that the offer is over. The confirmation then leaves. */
  standing?: (board: ExchangeBoard, answer: unknown) => boolean;
  after?: () => void;
}

/** A proposal still waiting for the reply it announced, at the same revision. */
export const awaitingReply = (board: ExchangeBoard, id: unknown, revision: number) =>
  board.proposals.some((p) => p.id === id && p.status === 'open' && p.revision === revision);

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

type Command =
  | 'display'
  | 'offer'
  | 'answer'
  | 'swap'
  | 'supply'
  | 'terms'
  | 'liquidity'
  | 'list'
  | 'purchase'
  | 'withdraw'
  | 'collect';
export const post = <T = unknown>(command: Command, body: unknown) =>
  call<T>('POST', `/exchange/${command}`, body);

export function wallDuration(hours: number, scale: number) {
  const ms = exchangeDeadline(0, hours, scale > 0 ? scale : 1);
  return duration(ms);
}
export function duration(ms: number, ended: string = t.ended) {
  const seconds = Math.ceil(ms / 1000);
  if (seconds <= 0) return ended;
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds / 60) % 60}m`;
}

/** Preserve the weight of packed units which is included in the server's occupied count. */
export function packAfter(
  ship: ExchangeShip, give?: ExchangeParcel, get?: ExchangeParcel, alsoGiven: ResourceBundle = {},
) {
  const cargo = { ...ship.cargo };
  for (const [key, tons] of Object.entries(alsoGiven) as [ResourceId, number][]) {
    cargo[key] = Math.max(0, (cargo[key] ?? 0) - tons);
  }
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

export function payload(parcel: ExchangeParcel) {
  if ('name' in parcel) return { kind: parcel.kind, id: parcel.id, key: parcel.key };
  return parcel;
}
