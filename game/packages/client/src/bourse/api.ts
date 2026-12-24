/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { boursePair, isExchangeResource, type BourseBook, type BourseDepot, type BourseDesk, type BourseQuoteRow, type BourseReceipt } from '@atg/shared';

export interface Ticket {
  bodyId: string;
  give: string;
  get: string;
  mT: number;
  price: number;
  hours: 24 | 72 | 168 | 0;
  depot: BourseDepot;
}

export type Instruction =
  | { kind: 'place'; body: { bodyId: string; open: boolean } }
  | { kind: 'share'; body: { bodyId: string; resource: string; pct: number } }
  | { kind: 'cancel'; body: { orderId: string } }
  | { kind: 'withdraw'; body: { bodyId: string; resource: string; mT: number } }
  | { kind: 'seal'; body: { bodyId: string; resource: string; mT: number; toBodyId: string } }
  | { kind: 'load'; body: { tripId: string; shipId: string; mT: number } }
  | { kind: 'deliver' | 'unoffer'; body: { tripId: string } }
  | { kind: 'offer'; body: { tripId: string; reward: { resource: string; mT: number; depotBodyId: string } } }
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
      headers: { 'X-ATG-Viewer': viewer, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      signal,
      body: body && JSON.stringify(body),
    });
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok || (data?.ok === false && path !== '/preview')) {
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
            desk.carrierOffers, desk.depots, desk.ships].every(Array.isArray) ||
          desk.orders.some(o => !boursePair(o.give, o.get) || !date(o.expiresAt)) ||
          desk.positions.some(p => !isExchangeResource(p.resource) || !optionalDate(p.dueAt)) ||
          [...desk.trips, ...desk.carrierOffers].some(t => !optionalDate(t.dueAt)))
        throw new Refusal('unavailable');
      return desk;
    },
    async book(bodyId: string, base: string, quote: string, signal: AbortSignal) {
      const params = new URLSearchParams({ base, quote });
      const book = await send<BourseBook>('/' + encodeURIComponent(bodyId) + '/book?' + params, signal);
      if (book?.bodyId !== bodyId || book.base !== base || book.quote !== quote ||
          !levels(book.bids) || !levels(book.asks) || !book.vault || !optionalDate(book.last?.at ?? null))
        throw new Refusal('unavailable');
      return book;
    },
    async compare(give: string, get: string, mT: number, shipId: string, signal: AbortSignal) {
      const params = new URLSearchParams({ give, get, mT: String(mT) });
      if (shipId) params.set('shipId', shipId);
      const result = await send<{ rows: BourseQuoteRow[] }>('/compare?' + params, signal);
      if (!Array.isArray(result?.rows) || result.rows.some(row => !optionalDate(row.last?.at ?? null)))
        throw new Refusal('unavailable');
      return result.rows;
    },
    async preview(ticket: Ticket, signal: AbortSignal) {
      const receipt = await send<BourseReceipt>('/preview', signal, ticket);
      if (!validReceipt(receipt, ticket)) throw new Refusal('unavailable');
      return receipt;
    },
    async order(ticket: Ticket, signal: AbortSignal) {
      const result = await send<SignedOrder>('/order', signal, ticket);
      if (!validReceipt(result?.receipt, ticket)) throw new Refusal('unavailable');
      return result;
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
const levels = (rows: BourseBook['bids']) => Array.isArray(rows) &&
  rows.every(row => positive(row.price) && positive(row.mT));

function validReceipt(r: BourseReceipt | undefined, ticket: Ticket): boolean {
  if (r?.ok === false) return (r.refusal === null || typeof r.refusal === 'string') &&
    (r.missingMt === null || Number.isSafeInteger(r.missingMt));
  if (!r || r.ok !== true || r.refusal || !date(r.dueAt) || !levels(r.fills) ||
      ![r.lockMt, r.bondMt, r.feeMt, r.restingMt].every(n => Number.isSafeInteger(n) && n >= 0)) return false;
  const buy = ticket.give > ticket.get;
  return (ticket.hours !== 0 || !r.restingMt) &&
    r.fills.every(row => buy ? row.price <= ticket.price : row.price >= ticket.price) &&
    r.fills.reduce((sum, row) => sum + row.mT, r.restingMt) <= ticket.mT;
}

export type BourseApi = ReturnType<typeof bourseApi>;
