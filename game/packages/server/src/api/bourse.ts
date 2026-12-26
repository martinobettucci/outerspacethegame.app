/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { invalidInput } from './problem.js';
import { validation } from '../messages/catalogue.js';
import { bourseRules as rules, isExchangeResource } from '@atg/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { acceptTrip, deliverTrip, loadTrip, offerTrip, previewOffer, withdrawOffer, withdrawTitle } from '../bourse/freight.js';
import { optionCommand } from '../bourse/options.js';
import { placeOrder, previewOrder } from '../bourse/orders.js';
import { cancelOrder, setPlace, setShare } from '../bourse/places.js';
import { bourseDesk, comparePlaces, readBook } from '../bourse/readings.js';
import { fuel } from './exchange.js';

const id = z.string().uuid().toLowerCase();
const key = z.string().max(64).refine(isExchangeResource);
const integer = z.number().safe().int().positive();
const empty = z.object({}).strict();
const pair = { give: key, get: key };
const title = { bodyId: id, resource: key, mT: integer };
const days = z.union([z.literal(rules.BOURSE_TERM_DAYS[0]), z.literal(rules.BOURSE_TERM_DAYS[1]),
  z.literal(rules.BOURSE_TERM_DAYS[2])]);
const termQuery = z.string().regex(/^[1-9][0-9]?$/).transform(Number).pipe(days).optional();
const depot = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('world'), bodyId: id }).strict(),
  z.object({ kind: z.literal('title') }).strict(),
]);
const terms = z.object({
  bodyId: id, ...pair, mT: integer, price: integer,
  hours: z.union([z.literal(0), z.literal(rules.BOURSE_ORDER_HOURS[0]),
    z.literal(rules.BOURSE_ORDER_HOURS[1]), z.literal(rules.BOURSE_ORDER_HOURS[2])]),
  depot, termDays: days.optional(), expectedMaturityAt: z.string().datetime().nullable().optional(), fuel,
}).strict().refine((r) => (r.expectedMaturityAt === undefined) === (r.termDays === undefined));
const optionRef = { bodyId: id, optionId: id, revision: integer };
const premium = integer.max(rules.BOURSE_MAX_MT);
const option = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('write'), bodyId: id, kind: z.enum(['call', 'put']), base: key, quote: key,
    mT: integer.min(rules.BOURSE_MIN_MT).max(rules.BOURSE_MAX_MT), strike: integer, days, depot,
    premium: z.object({ resource: key, mT: premium }).strict(),
  }).strict(),
  z.object({ ...optionRef, action: z.literal('buy'), depot, fuel }).strict(),
  z.object({ ...optionRef, action: z.literal('exercise'), depot, fuel }).strict(),
  z.object({ ...optionRef, action: z.literal('resell'), premiumMt: premium }).strict(),
  z.object({ ...optionRef, action: z.literal('cancel') }).strict(),
]);
const compare = z.object({
  termDays: termQuery,
  ...pair, mT: z.string().regex(/^[1-9][0-9]{0,9}$/).transform(Number)
    .pipe(integer.min(rules.BOURSE_MIN_MT).max(rules.BOURSE_MAX_MT)), shipId: id.optional(),
}).strict();
const lookup = z.object({ base: key, quote: key, termDays: termQuery }).strict();
const location = z.object({ bodyId: id }).strict();
const trip = z.object({ tripId: id }).strict();

function invalid(reply: FastifyReply) {
  return reply.status(400).send(invalidInput(reply, validation.bourse));
}

/** Authenticate before validating terms. No command takes the acting
 * player, a clock, a quoted balance, or a simulated receipt as authority. */
export function registerBourseRoutes(
  app: FastifyInstance, pool: pg.Pool,
  requirePlayer: (req: FastifyRequest) => Promise<{ id: string }>,
  wrap: (reply: FastifyReply, run: () => Promise<unknown>) => Promise<unknown>,
) {
  // Set the policy before Fastify parses JSON, including malformed requests.
  const privacy = {
    async onRequest(_req: FastifyRequest, reply: FastifyReply) {
      reply.header('Cache-Control', 'private, no-store');
    },
  };
  app.get('/bourse', privacy, async (req, reply) => {
    const player = (await requirePlayer(req)).id;
    if (!empty.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => bourseDesk(pool, player));
  });
  app.get('/bourse/:bodyId/book', privacy, async (req, reply) => {
    const player = (await requirePlayer(req)).id;
    const p = location.safeParse(req.params), q = lookup.safeParse(req.query);
    if (!p.success || !q.success) return invalid(reply);
    return wrap(reply, () => readBook(pool, player, p.data.bodyId, q.data.base, q.data.quote, q.data.termDays));
  });
  app.get('/bourse/compare', privacy, async (req, reply) => {
    const player = (await requirePlayer(req)).id;
    const parsed = compare.safeParse(req.query);
    if (!parsed.success) return invalid(reply);
    const { give, get, mT, shipId, termDays } = parsed.data;
    return wrap(reply, () => comparePlaces(pool, player, give, get, mT, shipId, termDays));
  });
  function command<T extends z.ZodTypeAny>(
    name: string, schema: T, perform: (player: string, input: z.output<T>) => Promise<unknown>,
  ) {
    app.post(`/bourse/${name}`, privacy, async (req, reply) => {
      const player = (await requirePlayer(req)).id;
      const parsed = schema.safeParse(req.body);
      if (!parsed.success || !empty.safeParse(req.query).success) return invalid(reply);
      return wrap(reply, () => perform(player, parsed.data));
    });
  }
  command('place', location.extend({ open: z.boolean() }),
    (p, r) => setPlace(pool, p, r.bodyId, r.open));
  command('share', location.extend({ resource: key, pct: z.number().int().min(0).max(rules.BOURSE_MAX_SHARE_PCT) }),
    (p, r) => setShare(pool, p, r.bodyId, r.resource, r.pct));
  command('preview', terms, (p, r) => previewOrder(pool, p, r));
  command('order', terms, (p, r) => placeOrder(pool, p, r));
  command('option/preview', option, (p, r) => optionCommand(pool, p, r, false));
  command('option', option, (p, r) => optionCommand(pool, p, r, true));
  command('cancel', z.object({ orderId: id }).strict(), (p, r) => cancelOrder(pool, p, r.orderId));
  command('withdraw', z.object(title).strict(), (p, r) => withdrawTitle(pool, p, r.bodyId, r.resource, r.mT));
  command('seal', z.object({ ...title, toBodyId: id }).strict(),
    (p, r) => withdrawTitle(pool, p, r.bodyId, r.resource, r.mT, r.toBodyId));
  command('load', trip.extend({ shipId: id, mT: integer }),
    (p, r) => loadTrip(pool, p, r.tripId, r.shipId, r.mT));
  command('deliver', trip, (p, r) => deliverTrip(pool, p, r.tripId));
  const offered = trip.extend({ reward: z.object({ resource: key, mT: integer, depotBodyId: id }).strict(), fuel });
  command('offer/preview', offered, (p, r) => previewOffer(pool, p, r.tripId, r.reward, r.fuel));
  command('offer', offered, (p, r) => offerTrip(pool, p, r.tripId, r.reward, r.fuel));
  command('unoffer', trip, (p, r) => withdrawOffer(pool, p, r.tripId));
  command('accept', trip.extend({ shipId: id }), (p, r) => acceptTrip(pool, p, r.tripId, r.shipId));
}
