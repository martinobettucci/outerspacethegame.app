/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
import { registerExchangeTable } from './exchangeTable.js';
import { registerMeetings } from './meetings.js';
import { registerAnnouncements } from './announcements.js';
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import { gameNow } from '../sim/devClock.js';
import { FUEL_LIMIT_MAX, isExchangeResource, PORT_MATERIALS, PORT_SERVICES, validFuelLimits, type FuelLimits } from '@atg/shared';
import { portBoard, setPortTerms } from '../services/portPrices.js';
import { portReceipts } from '../services/portLedger.js';
import { orderPortServices } from '../services/portOrders.js';
import { changedPort } from '../services/portSale.js';
import { commandProblem } from './problem.js';
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1, 11.5, 11.7 | docs/DAT.md §§14.106, 14.133 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §9 | docs/DESIGN_GUIDE.md §18 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DAT.md §4 */
import { invalidInput } from './problem.js';
import { validation } from '../messages/catalogue.js';
import { AUCTION_HOURS, EXCHANGE_MAX_T, EXCHANGE_MIN_T, EXCHANGE_SLOT_CUSTOMERS, STAR_FUELS } from '@atg/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { buyOrBid, createSale, withdrawSale } from '../services/exchange.js';
import { collectExchangeClaim } from '../services/exchangeBase.js';
import { tradeAllowance } from '../services/combatRules.js';
import { exchangeBoard } from '../services/exchangeBoard.js';
import { assignDisplay } from '../services/exchangeInventory.js';
import { answerProposal, postProposal } from '../services/exchangeManual.js';
import { amendMarket, changeLiquidity } from '../services/exchangePools.js';
import { executeSwap } from '../services/exchangeSwap.js';
import { executeInnateTrade } from '../services/market.js';
import { fuelTerms, setFuelRates } from '../services/fuelRates.js';
import { readFuelGuard, setFuelLimits } from '../services/fuelLimits.js';
import { signingTerms } from '../services/fuelPayment.js';

const id = z.string().uuid();
const key = z.string().min(1).max(64);
const tons = z.number().finite().min(EXCHANGE_MIN_T).max(EXCHANGE_MAX_T);
const slot = { marketId: id, slotIndex: z.number().int().min(0).max(2) };
const location = { ...slot, bodyId: id };
const terms = z.object({
  dailyLimitT: z.number().finite().min(0).max(EXCHANGE_MAX_T),
  absoluteLimitT: z.number().finite().min(0).max(EXCHANGE_MAX_T),
  whitelist: z.array(id).max(EXCHANGE_SLOT_CUSTOMERS),
}).strict();

const resource = z.object({ kind: z.literal('resource'), key, tons }).strict();
const cargo = z.discriminatedUnion('kind', [resource, z.object({ kind: z.literal('item'), key }).strict()]);
const display = z.discriminatedUnion('kind', [
  resource,
  z.object({ kind: z.literal('item'), key, id }).strict(),
  z.object({ kind: z.literal('ship'), key, id }).strict(),
  z.object({ kind: z.literal('unit'), key, id }).strict(),
]);
const inquiry = z.object({ bodyId: id.optional() }).strict();
const expected = z.object({ give: key, get: key, minimumT: z.number().finite().positive() }).strict();
/** A captain signs a type of fuel and the most of it that may be taken. */
const basicFuel = z.object({ resource: z.enum(STAR_FUELS), maxT: z.number().finite().positive() }).strict();
export const fuel = basicFuel.optional();
export const fuelLimitInput = z.custom<FuelLimits>(validFuelLimits);
// A calculated route with a heavier load can exceed the editable floor.
const crossed = z.object({
  maxFuelT: z.number().finite().min(0).max(FUEL_LIMIT_MAX).optional(),
  reserveU: z.number().finite().nonnegative().optional(),
}).strict().refine(value => value.maxFuelT !== undefined || value.reserveU !== undefined);
export const fuelSignature = basicFuel.extend({ cross: crossed.optional() });
export const shipFuel = fuelSignature.optional();
const order = { expected, shipId: id, giveT: tons, fuel: shipFuel };
const duration = z.union([
  z.literal(AUCTION_HOURS[0]), z.literal(AUCTION_HOURS[1]), z.literal(AUCTION_HOURS[2]),
]);

function invalid(reply: FastifyReply) {
  return reply.status(400).send(invalidInput(reply, validation.exchange));
}

/** Authenticate before validation. Body fields can never supply the active Sovereign. */
export function registerExchangeRoutes(
  app: FastifyInstance, pool: pg.Pool,
  requirePlayer: (req: FastifyRequest) => Promise<{ id: string }>,
  wrap: (reply: FastifyReply, run: () => Promise<unknown>) => Promise<unknown>,
) {
  registerAnnouncements(app, pool, requirePlayer, wrap);
  registerMeetings(app, pool, requirePlayer, wrap);
  registerExchangeTable(app, pool, requirePlayer, wrap);
  app.get('/exchange/allowance', async (req,reply)=>{
    const player=await requirePlayer(req);
    if(!z.object({}).strict().safeParse(req.query).success)return invalid(reply);
    reply.header('Cache-Control','private, no-store');
    return wrap(reply,()=>tradeAllowance(pool,player.id));
  });
  const rate = z.number().finite().positive().nullable().optional();
  const port = z.object({ id }).strict();
  const known = key.refine(isExchangeResource);
  const service = z.enum(PORT_SERVICES);
  const ally = z.enum(['same', 'half', 'free']);
  const setting = z.union([
    z.object({ service, ally, mode: z.enum(['default', 'gift']) }).strict(),
    z.object({ service, ally, mode: z.literal('fixed'), resource: known, unitT: tons }).strict(),
    z.object({ reserve: z.enum(PORT_MATERIALS), tons: z.number().finite().min(0).max(EXCHANGE_MAX_T) }).strict(),
  ]);
  const line = z.object({
    service, quantity: tons, fuel: shipFuel, rate: z.number().finite().positive().optional(),
    price: z.object({ resource: known, unitT: z.number().finite().nonnegative(),
      heavyT: z.number().finite().nonnegative().optional() }).strict(),
  }).strict();
  const ticket = z.object({ ref: id, bodyId: id, hostId: id, ally: z.boolean(), payerId: id,
    lines: z.array(line).min(1).max(PORT_SERVICES.length), freightId: id.optional() }).strict();
  app.get('/bodies/:id/port-services', async (req, reply) => {
    const player = await requirePlayer(req);
    const where = port.safeParse(req.params);
    if (!where.success || !z.object({}).strict().safeParse(req.query).success) return invalid(reply);
    reply.header('Cache-Control', 'private, no-store');
    return wrap(reply, () => portBoard(pool, player.id, where.data.id));
  });
  app.post('/bodies/:id/port-services', async (req, reply) => {
    const player = await requirePlayer(req);
    const where = port.safeParse(req.params);
    const input = setting.safeParse(req.body);
    if (!where.success || !input.success) return invalid(reply);
    return wrap(reply, () => setPortTerms(pool, player.id, where.data.id, input.data));
  });
  const page = z.object({ before: id.optional() }).strict();
  for (const path of ['/ships/:id/port-receipts', '/port-receipts']) {
    app.get(path, async (req, reply) => {
      const player = await requirePlayer(req);
      const where = z.object({ id: id.optional() }).strict().safeParse(req.params);
      const query = page.safeParse(req.query);
      if (!where.success || !query.success) return invalid(reply);
      reply.header('Cache-Control', 'private, no-store');
      return wrap(reply, () => portReceipts(pool, player.id, where.data.id, gameNow(), query.data.before));
    });
  }
  app.post('/ships/:id/port-services', async (req, reply) => {
    const player = await requirePlayer(req);
    const where = port.safeParse(req.params);
    const input = ticket.safeParse(req.body);
    if (!where.success || !input.success) return invalid(reply);
    return wrap(reply, async () => {
      try {
        return await orderPortServices(pool, player.id, where.data.id, input.data);
      } catch (e) {
        if (changedPort(e)) return reply.status(409).send({ ...commandProblem(reply, e), current: e.current });
        throw e;
      }
    });
  });
  app.get('/ships/:id/fuel-limits', async (req, reply) => {
    const player = await requirePlayer(req);
    const where = port.safeParse(req.params);
    const query = z.object({ gateId: id.optional() }).strict().safeParse(req.query);
    if (!where.success || !query.success) return invalid(reply);
    reply.header('Cache-Control', 'private, no-store');
    return wrap(reply, () => readFuelGuard(pool, player.id, where.data.id, query.data.gateId));
  });
  app.post('/ships/:id/fuel-limits', async (req, reply) => {
    const player = await requirePlayer(req);
    const where = port.safeParse(req.params);
    const input = fuelLimitInput.safeParse(req.body);
    if (!where.success || !input.success) return invalid(reply);
    return wrap(reply, () => setFuelLimits(pool, player.id, where.data.id, input.data));
  });
  app.get('/bodies/:id/fuel-rates', async (req, reply) => {
    const player = await requirePlayer(req);
    const where = port.safeParse(req.params);
    const asked = z.object({ shipId: id.optional() }).strict().safeParse(req.query);
    if (!where.success || !asked.success) return invalid(reply);
    reply.header('Cache-Control', 'private, no-store');
    const { shipId } = asked.data;
    return wrap(reply, () => shipId ? signingTerms(pool, player.id, where.data.id, shipId)
      : fuelTerms(pool, player.id, where.data.id));
  });
  app.post('/bodies/:id/fuel-rates', async (req, reply) => {
    const player = await requirePlayer(req);
    const where = port.safeParse(req.params);
    const input = z.object({
      resource: key, rates: z.object({ fuel_cold: rate, fuel_hot: rate, fuel_gas: rate }).strict(),
    }).strict().safeParse(req.body);
    if (!where.success || !input.success) return invalid(reply);
    return wrap(reply, () => setFuelRates(pool, player.id, where.data.id, input.data));
  });
  app.get('/exchange', async (req, reply) => {
    const player = await requirePlayer(req);
    const parsed = inquiry.safeParse(req.query);
    if (!parsed.success) return invalid(reply);
    reply.header('Cache-Control', 'private, no-store');
    return wrap(reply, () => exchangeBoard(pool, player.id, parsed.data.bodyId));
  });

  function command<T extends z.ZodTypeAny>(
    name: string, schema: T, perform: (player: string, input: z.output<T>) => Promise<unknown>,
  ) {
    app.post(`/exchange/${name}`, async (req, reply) => {
      const player = await requirePlayer(req);
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return invalid(reply);
      return wrap(reply, () => perform(player.id, parsed.data));
    });
  }

  command('display', z.object({
    bodyId: id, kind: z.enum(['ship', 'unit', 'item']), assetId: id, warehouseId: id.nullable(),
  }).strict(), (player, input) => assignDisplay(pool, player, input));

  command('offer', z.object({
    bodyId: id, shipId: id, give: cargo, get: display, fuel,
  }).strict(), async (player, input) => {
    const row = await postProposal(pool, player, input);
    return { id: row.id, expiresAt: row.expires_at };
  });

  command('answer', z.object({
    id, revision: z.number().int().min(0), action: z.enum(['accept', 'decline', 'cancel', 'counter']),
    give: cargo.optional(), getTons: tons.optional(), fuel: shipFuel,
  }).strict().refine((p) => p.action === 'counter' || (!p.give && !p.getTons))
    .refine((p) => !p.fuel || p.action === 'accept'),
  (player, input) => answerProposal(pool, player, input));

  command('terms', z.discriminatedUnion('action', [
    z.object({ ...location, action: z.literal('close') }).strict(),
    z.object({ ...location, action: z.literal('terms'), acceptsVisitors: z.boolean(), terms }).strict(),
  ]), (player, input) => amendMarket(pool, player, input));

  command('liquidity', z.discriminatedUnion('action', [
    z.object({
      ...location, action: z.literal('add'), tonsX: tons, shipId: id.optional(),
      expected: z.object({ x: key, y: key, maxY: tons }).strict().optional(),
    }).strict(),
    z.object({
      ...location, action: z.literal('remove'), pct: z.number().finite().positive().max(100),
      expected: z.object({ x: key, y: key, minX: z.number().finite().positive(),
        minY: z.number().finite().positive() }).strict().optional(),
    }).strict(),
  ]), (player, input) => changeLiquidity(pool, player, input));

  command('swap', z.discriminatedUnion('action', [
    z.object({ ...order, ...slot, action: z.literal('fixed') }).strict(),
    z.object({ ...order, ...slot, action: z.literal('amm'), give: key }).strict(),
    z.object({ ...order, bodyId: id, action: z.literal('route'), give: key, get: key }).strict(),
  ]), (player, input) => executeSwap(pool, player, input));

  command('supply', z.object({
    bodyId: id, shipId: id, offerIndex: z.number().int().min(0), buyT: tons,stores:z.boolean().optional(),
    expected: z.object({ sell: key, want: key, maxT: z.number().finite().positive() }).strict(),
    fuel: shipFuel,
  }).strict(), (player, input) => executeInnateTrade(pool, player, input.bodyId, input.offerIndex,
    input.shipId, input.buyT, { expected: input.expected,stores:input.stores,fuel:input.fuel }));

  command('list', z.object({
    ...location, assetId: id, kind: z.enum(['item', 'ship', 'unit', 'planet', 'npc']),
    resource: key, reserveT: tons, bond: z.number().finite().positive(),
    hours: duration.optional(), confirmedName: z.string().min(1).max(256).optional(), fuel,
  }).strict(), (player, input) => createSale(pool, player, input));

  command('purchase', z.object({
    listingId: id, shipId: id, action: z.enum(['buy', 'bid']), amountT: tons, fuel: shipFuel,
  }).strict(), (player, input) => buyOrBid(pool, player, input));

  command('withdraw', z.object({ listingId: id }).strict(),
    (player, input) => withdrawSale(pool, player, input.listingId));

  command('collect', z.object({
    claimId: id, shipId: id.optional(), targetBodyId: id.optional(),
    tons: z.number().finite().positive().optional(),
  }).strict().refine((p) => !p.shipId || !p.targetBodyId),
  (player, input) => collectExchangeClaim(pool, player, input));
}
