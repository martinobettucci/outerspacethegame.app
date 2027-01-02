/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { languageHeader, type ReceivedDetail } from '../i18n/problems';
import { boursePair, isExchangeResource, isStarFuel, type BourseBook, type BourseOptionInput, type BourseOptionReceipt, type BourseOptionRow, type BourseOrderInput, type BourseTermDays, type BourseDesk, type BourseQuoteRow, type BourseReceipt,
  type BourseFuelQuote, type BourseOfferReceipt, type FuelSignature } from '@atg/shared';

export type Ticket = BourseOrderInput;

export type Instruction =
  | { kind: 'place'; body: { bodyId: string; open: boolean } }
  | { kind: 'share'; body: { bodyId: string; resource: string; pct: number } }
  | { kind: 'cancel'; body: { orderId: string } }
  | { kind: 'withdraw'; body: { bodyId: string; resource: string; mT: number } }
  | { kind: 'seal'; body: { bodyId: string; resource: string; mT: number; toBodyId: string } }
  | { kind: 'load'; body: { tripId: string; shipId: string; mT: number } }
  | { kind: 'deliver' | 'unoffer'; body: { tripId: string } }
  | { kind: 'offer'; body: { tripId: string; reward: { resource: string; mT: number; depotBodyId: string }; fuel?: FuelSignature } }
  | { kind: 'accept'; body: { tripId: string; shipId: string } };

export interface SignedOrder {
  orderId: string | null;
  receipt: BourseReceipt;
}

export interface Acknowledgement {
  mT?: number;
  loadUntil?: string;
}

export class Refusal extends Error {
  constructor(
    readonly code: string,
    message = '',
    readonly missingMt: number | null = null,
    readonly conflict = '',
    readonly status = 0,
    readonly language?: 'en' | 'fr',
    /** Key and arguments of a named refusal of the server. */
    readonly detail?: ReceivedDetail,
  ) {
    super(message);
  }
}

/** A receiver owns its requests. Bind them to this viewer, bypass caches and
 * never replay a write automatically, even if a response was lost. */
export function bourseApi(viewer: string) {
  async function send<T>(path: string, signal: AbortSignal, body?: object): Promise<T> {
    const response = await fetch('/api/bourse' + path, {
      method: body ? 'POST' : 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: { ...languageHeader(), 'X-ATG-Viewer': viewer, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      signal,
      body: body && JSON.stringify(body),
    });
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok || (data?.ok === false && !path.endsWith('/preview'))) {
      // A hidden place and a missing record have exactly the same reply.
      const code = data?.refusal ?? data?.code ?? data?.error;
      if (response.status === 404 || code === 'not_found')
        throw new Refusal('not_found', '', null, '', 404);
      if (response.status >= 500) throw new Refusal('unavailable', '', null, '', response.status);
      const conflict = data?.conflictingOrderId ?? data?.orderId;
      throw new Refusal(
        typeof code === 'string' ? code : 'refused',
        typeof data?.message === 'string' ? data.message : '',
        Number.isSafeInteger(data?.missingMt) ? data.missingMt : null,
        typeof conflict === 'string' ? conflict : '',
        response.status,
        response.headers?.get?.('Content-Language') === 'fr' ? 'fr' : undefined,
        data?.detail && typeof data.detail === 'object' ? data.detail : undefined,
      );
    }
    if (!data && response.status !== 204) throw new Refusal('unavailable');
    return data as T;
  }

  return {
    async desk(signal: AbortSignal) {
      const desk = await send<BourseDesk>('', signal);
      if (!desk || !Number.isFinite(Date.parse(desk.serverNow)) || !(desk.timeScale > 0) ||
          !Number.isFinite(desk.timeScale) || ![desk.places, desk.orders, desk.positions, desk.trips,
            desk.carrierOffers, desk.depots, desk.ships, desk.options].every(Array.isArray) ||
          !desk.options.every(validOption) ||
          desk.orders.some(o => !boursePair(o.give, o.get) || !date(o.expiresAt) || !optionalDate(o.maturityAt)) ||
          desk.positions.some(p => !isExchangeResource(p.resource) || !optionalDate(p.dueAt) || !optionalDate(p.maturityAt) || (!!p.maturityAt !== !!p.termDays)) ||
          [...desk.trips, ...desk.carrierOffers].some(t => !optionalDate(t.dueAt)))
        throw new Refusal('unavailable');
      return desk;
    },
    async book(bodyId: string, base: string, quote: string, signal: AbortSignal, termDays?: BourseTermDays) {
      const params = new URLSearchParams({ base, quote });
      if(termDays)params.set('termDays',String(termDays));
      const book = await send<BourseBook>('/' + encodeURIComponent(bodyId) + '/book?' + params, signal);
      if (book?.bodyId !== bodyId || book.base !== base || book.quote !== quote ||
          !optionalDate(book.maturityAt) || (!termDays && book.maturityAt !== null) ||
          !Array.isArray(book.options) || !book.options.every(o=>validOption(o) && o.bodyId === bodyId && o.base===base && o.quote===quote && o.cover===null) ||
          !levels(book.bids) || !levels(book.asks) || !book.vault || !optionalDate(book.last?.at ?? null))
        throw new Refusal('unavailable');
      return book;
    },
    async compare(give: string, get: string, mT: number, shipId: string, signal: AbortSignal, termDays?: BourseTermDays) {
      const params = new URLSearchParams({ give, get, mT: String(mT) });
      if (shipId) params.set('shipId', shipId);
      if(termDays)params.set('termDays',String(termDays));
      const result = await send<{ rows: BourseQuoteRow[] }>('/compare?' + params, signal);
      if (!Array.isArray(result?.rows) || result.rows.some(row => !optionalDate(row.maturityAt) || !optionalDate(row.last?.at ?? null)))
        throw new Refusal('unavailable');
      return result.rows;
    },
    async preview(ticket: Ticket, signal: AbortSignal) {
      const receipt = await send<BourseReceipt>('/preview', signal, ticket);
      if (!validReceipt(receipt, ticket)) throw new Refusal('unavailable');
      return receipt;
    },
    /** What an offer takes from its depot, and what fuel would complete it. */
    async offerPreview(body: Extract<Instruction, { kind: 'offer' }>['body'], signal: AbortSignal) {
      const r = await send<BourseOfferReceipt>('/offer/preview', signal, body);
      if (typeof r?.ok !== 'boolean' || !validFuel(r.fuel)) throw new Refusal('unavailable');
      return r;
    },
    async order(ticket: Ticket, signal: AbortSignal) {
      const result = await send<SignedOrder>('/order', signal, ticket);
      if (!validReceipt(result?.receipt, ticket)) throw new Refusal('unavailable');
      return result;
    },
    async option(input:BourseOptionInput, signal:AbortSignal, preview:boolean) {
      const r=await send<BourseOptionReceipt>(preview?'/option/preview':'/option',signal,input);
      if(!validOptionReceipt(r,input,preview))throw new Refusal('unavailable');
      return r;
    },
    async submit(command: Instruction, signal: AbortSignal) {
      const response = await send<Acknowledgement | null>('/' + command.kind, signal, command.body);
      const ack: Acknowledgement = {};
      if ((command.kind === 'seal' || command.kind === 'withdraw') && response?.mT && positive(response.mT))
        ack.mT = response.mT;
      if (command.kind === 'accept' && response?.loadUntil && date(response.loadUntil))
        ack.loadUntil = response.loadUntil;
      return ack;
    },
  };
}

const date = (value: string) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const optionalDate = (value: string | null) => value === null || date(value);
const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
const amount = (n: number) => Number.isSafeInteger(n) && n >= 0;
const validFuel = (quote: BourseFuelQuote | undefined) => quote === undefined || (positive(quote.missingMt) &&
  Array.isArray(quote.costs) && quote.costs.every(c => isExchangeResource(c.resource) && c.rate > 0 &&
    positive(c.mT) && amount(c.roomMt)));
const validOption = (r: BourseOptionRow) => r && typeof r.id === 'string' && typeof r.bodyId === 'string' &&
  positive(r.revision) && (r.kind === 'call' || r.kind === 'put') && date(r.expiresAt) &&
  isExchangeResource(r.base) && isExchangeResource(r.quote) && r.base < r.quote &&
  positive(r.mT) && positive(r.strike) && positive(r.quoteMt) && isExchangeResource(r.premium?.resource) && positive(r.premium.mT) &&
  [r.writer,r.holder,r.resale,r.pending,r.listed].every(v => typeof v === 'boolean') &&
  (!r.cover || (isExchangeResource(r.cover.resource) && validCover(r.cover) && amount(r.cover.bondMt) &&
    (r.cover.depot?.kind === 'title' || (r.cover.depot?.kind === 'world' && typeof r.cover.depot.bodyId === 'string'))));
/** Fuel may stand for the whole of an exercise: the good then holds nothing. */
const validCover = (c: NonNullable<BourseOptionRow['cover']>) => c.fuel
  ? amount(c.lockedMt) && isStarFuel(c.fuel.resource) && positive(c.fuel.principalMt) && amount(c.fuel.bondMt)
  : positive(c.lockedMt);
function validOptionReceipt(r: BourseOptionReceipt, input: BourseOptionInput, preview:boolean):boolean {
  if (r?.ok === false) return typeof r.refusal === 'string' && (r.missingMt === null || amount(r.missingMt)) &&
    validFuel(r.fuel);
  if (r?.ok !== true || r.refusal || !r.expiresAt || !date(r.expiresAt) || !optionalDate(r.dueAt) ||
      typeof r.pending !== 'boolean' || (input.action !== 'write' && r.optionId !== input.optionId)) return false;
  if (r.receive && (!isExchangeResource(r.receive.resource) || !positive(r.receive.grossMt) ||
      !amount(r.receive.feeMt) || r.receive.feeMt > r.receive.grossMt)) return false;
  if (r.lock && (!isExchangeResource(r.lock.resource) || !positive(r.lock.principalMt) || !amount(r.lock.bondMt))) return false;
  if (input.action !== 'write' && preview && r.revision !== input.revision) return false;
  if (input.action === 'cancel') return !r.receive && !r.dueAt && !r.pending &&
    (preview || (r.lock ? r.revision===null : r.revision===input.revision+1));
  if (input.action === 'resell') return !r.lock && r.receive?.grossMt === input.premiumMt && !r.pending && !r.dueAt;
  if (!r.lock) return false;
  if (input.action === 'write') return r.receive?.resource === input.premium.resource && r.receive.grossMt === input.premium.mT;
  return !!r.dueAt && (input.action === 'buy' || !!r.receive);
}
const levels = (rows: BourseBook['bids']) => Array.isArray(rows) &&
  rows.every(row => positive(row.price) && positive(row.mT));

function validReceipt(r: BourseReceipt | undefined, ticket: Ticket): boolean {
  if (r?.ok === false) return (r.refusal === null || typeof r.refusal === 'string') &&
    (r.missingMt === null || Number.isSafeInteger(r.missingMt)) && validFuel(r.fuel);
  if (!r || r.ok !== true || r.refusal || !date(r.dueAt) || !levels(r.fills) ||
      ![r.lockMt, r.bondMt, r.feeMt, r.restingMt].every(n => Number.isSafeInteger(n) && n >= 0)) return false;
  if(!optionalDate(r.maturityAt) || !!ticket.termDays !== !!r.maturityAt ||
      (ticket.expectedMaturityAt && ticket.expectedMaturityAt !== r.maturityAt)) return false;
  const buy = ticket.give > ticket.get;
  return (ticket.hours !== 0 || !r.restingMt) &&
    r.fills.every(row => buy ? row.price <= ticket.price : row.price >= ticket.price) &&
    r.fills.reduce((sum, row) => sum + row.mT, r.restingMt) <= ticket.mT;
}

export type BourseApi = ReturnType<typeof bourseApi>;
