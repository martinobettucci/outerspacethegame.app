/** @spec docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import type { Climate, PlanetSize, Quality } from '../types.js';
import type { CharterOrder, CharterQuote, MinimumGrade, PackSize } from './worldCharter.js';
import { shareOf } from './worldContent.js';
export const GRADE_TICKETS = Object.freeze({ F: 40, E: 25, D: 16, C: 10, B: 6, A: 3 });
export const POISON_CHANCE = 0.1;
export const CHARTER_MIN_PC = 5;
export const CHARTER_TRIES = 128;
export const CHARTER_QUOTE_MINUTES = 15;
export const CHARTER_PAGE = 24;
export const CHARTER_HULL_LIMIT = 32;
export type DeedEntry = {
  id: string;
  name: string;
  size: PlanetSize;
  grade: Quality;
  drawnGrade: Quality;
  climate: Climate;
  tiles: number;
  x: number;
  y: number;
  distance: number;
  attempts: number;
};
export type RegisteredWorld = DeedEntry & { control: 'inhabited' | 'unoccupied' | 'orbital' | 'former' };
export type CharterDocket = {
  id: string;
  quote: CharterQuote;
  createdMs: number;
  expiresMs: number;
  endedMs: number | null;
  phase: 'pending' | 'awarded' | 'expired' | 'cancelled';
  origin: { x: number; y: number } | null;
  worlds: RegisteredWorld[];
};
export type CharterOffice = {
  simulated: true;
  viewer: string;
  clockMs: number;
  offers: CharterQuote[];
  pending: CharterDocket | null;
  history: CharterDocket[];
  more: string | null;
};
export type NewCharter = CharterOrder & { requestId: string };
export type ReviewedDocket = {
  id: string;
  worlds: PackSize;
  minimumGrade: MinimumGrade | null;
  currency: 'EUR';
  totalCents: number;
  /** The share of the deposits that the buyer read, returned like the price. */
  depositPercent: number;
};
export function reviewedDocket(d: CharterDocket): ReviewedDocket {
  return {
    id: d.id,
    ...d.quote.order,
    currency: d.quote.currency,
    totalCents: d.quote.totalCents,
    depositPercent: shareOf(d.quote),
  };
}
export type FoundingHulls = Array<{
  shipId: string;
  manifest: { children: number; actives: number; seniors: number };
}>;
