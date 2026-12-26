/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import type { BourseOptionKind, BourseTermDays } from './bourse.js';
import type { FuelSignature, StarFuel } from './fuelPayment.js';
import type { IssuedName } from './ships.js';
// Wire contract for /bourse. Amounts in integer mT, prices in micro-quote per base unit, dates ISO.
export type BourseDepot = { kind: 'world'; bodyId: string } | { kind: 'title' };
export interface BoursePlaceRow { bodyId: string; name: string; own: boolean; open: boolean; suspended: boolean; canOpen: boolean; x: number; y: number }
/** Only when the depot is short of the asked good: the missing part and what
 * each star-fuel would take from the same depot, bond included, beside what it
 * may still give. Amounts in mT. */
export interface BourseFuelQuote { missingMt: number; costs: { resource: StarFuel; rate: number; mT: number; roomMt: number }[] }
/** What leaves the depot of a payment partly made in fuel. */
export interface BoursePaidLine { resource: string; principalMt: number; bondMt: number }
export interface BourseLevel { price: number; mT: number }
export interface BourseBook { maturityAt: string | null; options: BourseOptionRow[]; bodyId: string; base: string; quote: string; bids: BourseLevel[]; asks: BourseLevel[]; last: { price: number; at: string } | null; vault: Record<string, number>; feeBp: number }
export interface BourseOrder { maturityAt: string | null; id: string; bodyId: string; place: string; give: string; get: string; side: 'buy' | 'sell'; price: number; openMt: number; filledMt: number; depot: BourseDepot; lockedMt: number; bondMt: number; expiresAt: string }
export interface BoursePosition { maturityAt: string | null; termDays?: BourseTermDays; bodyId: string; place: string; resource: string; mT: number; onSiteMt: number; dueAt: string | null; depotBodyId: string | null; lockedMt: number; bondMt: number }
export interface BourseTrip { id: string; resource: string; mT: number; from: { bodyId: string; name: string }; to: { bodyId: string; name: string }; dueAt: string | null; containers: number; atDestination: boolean; status: 'ready' | 'offered' | 'accepted' | 'aboard'; shipId: string | null; reward: { resource: string; mT: number } | null; rewardFuel?: { resource: string; mT: number } | null; mine: boolean }
export interface BourseDesk { options: BourseOptionRow[]; places: BoursePlaceRow[]; orders: BourseOrder[]; positions: BoursePosition[]; trips: BourseTrip[]; carrierOffers: BourseTrip[]; depots: { bodyId: string; name: string; stock: Record<string, number>; free: Record<string, number>; sharePct: Record<string, number>; keeps: { oxygen: boolean; silicon: boolean } }[]; ships: { id: string; name: string; issuedName?: IssuedName; bodyId: string | null; freeContainers: number }[]; serverNow: string; timeScale: number }
export interface BourseQuoteRow { maturityAt: string | null; bodyId: string; place: string; averagePrice: number | null; executableMt: number; feeMt: number; netMt: number; last: { price: number; at: string } | null; feeBp: number; trip: { distancePc: number; fuelU: number; fuelType: string; days: number; tolls: Record<string, number> } | null }
export interface BourseReceipt { maturityAt: string | null; ok: boolean; refusal: string | null; missingMt: number | null; lockMt: number; bondMt: number; feeMt: number; fills: { price: number; mT: number }[]; restingMt: number; dueAt: string; protection: string | null; fuel?: BourseFuelQuote; paid?: BoursePaidLine[] }
// Omit termDays for spot. A null date on a selected tenor means a
// new series will open with its first resting order. Confirm that state
// or the exact advertised ISO date with expectedMaturityAt.
export interface BourseOrderInput {
  bodyId: string; give: string; get: string; mT: number; price: number;
  hours: 0 | 24 | 72 | 168; depot: BourseDepot;
  termDays?: BourseTermDays; expectedMaturityAt?: string | null;
  /** Immediate orders only: the fuel and the most of it that may be taken. */
  fuel?: FuelSignature;
}

export interface BourseOptionRow {
  id: string; revision: number; bodyId: string; kind: BourseOptionKind;
  base: string; quote: string; mT: number; strike: number; quoteMt: number;
  premium: { resource: string; mT: number }; expiresAt: string;
  listed: boolean; resale: boolean; pending: boolean; writer: boolean; holder: boolean;
  // Only the private row shows one's own cover. A holder sees it only
  // between the exercise signature and the spot posting.
  cover: { depot: BourseDepot; resource: string; lockedMt: number; bondMt: number; fuel?: BoursePaidLine } | null;
}
interface BourseOptionRef { bodyId: string; optionId: string; revision: number }
export type BourseOptionInput =
  | { action: 'write'; bodyId: string; kind: BourseOptionKind; base: string; quote: string;
      mT: number; strike: number; premium: { resource: string; mT: number };
      days: BourseTermDays; depot: BourseDepot }
  | (BourseOptionRef & { action: 'buy' | 'exercise'; depot: BourseDepot; fuel?: FuelSignature })
  | (BourseOptionRef & { action: 'resell'; premiumMt: number })
  | (BourseOptionRef & { action: 'cancel' });

export interface BourseOptionReceipt {
  ok: boolean; refusal: string | null; missingMt: number | null;
  optionId: string | null; revision: number | null;
  expiresAt: string | null; dueAt: string | null; pending: boolean;
  lock: { resource: string; principalMt: number; bondMt: number } | null;
  receive: { resource: string; grossMt: number; feeMt: number } | null;
  protection: string | null;
  fuel?: BourseFuelQuote;
  paid?: BoursePaidLine[];
}
export interface BourseOfferReceipt { ok: boolean; refusal: string | null; missingMt: number | null; fuel?: BourseFuelQuote; paid?: BoursePaidLine[] }
// GET book and compare accept optional termDays. POST preview and order take BourseOrderInput.
// POST /bourse/option/preview and /bourse/option take BourseOptionInput and return BourseOptionReceipt.
// GET  /bourse                                        -> BourseDesk
// GET  /bourse/:bodyId/book?base=&quote=              -> BourseBook   (404 for an unvisited place)
// GET  /bourse/compare?give=&get=&mT=&shipId=         -> { rows: BourseQuoteRow[] }
// POST /bourse/place   { bodyId, open }               POST /bourse/share { bodyId, resource, pct }
// POST /bourse/preview { bodyId, give, get, mT, price, hours: 24|72|168|0, depot } -> BourseReceipt  (0 = immediate; mT always counts the base; read only)
// POST /bourse/order   same body                      -> { orderId: string|null, receipt: BourseReceipt }
// POST /bourse/cancel  { orderId }
// POST /bourse/withdraw { bodyId, resource, mT }      -> becomes an ordinary exchange claim at the place
// POST /bourse/load    { tripId, shipId, mT }         POST /bourse/deliver { tripId }
// POST /bourse/seal    { bodyId, resource, mT, toBodyId } -> creates a trip from a title
// POST /bourse/offer/preview and /bourse/offer { tripId, reward: { resource, mT, depotBodyId }, fuel? } -> BourseOfferReceipt  POST /bourse/unoffer { tripId }  POST /bourse/accept { tripId, shipId }
