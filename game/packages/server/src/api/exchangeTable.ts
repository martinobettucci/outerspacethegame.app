/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { rescueOrder } from '../services/rescue.js';
import { validRescueMass } from '../services/rescuePrice.js';
import { ALL_RESOURCE_IDS, EXCHANGE_MAX_T, EXCHANGE_MIN_T, isExchangeResource, TABLE_LINES } from '@atg/shared';
import { validation } from '../messages/catalogue.js';
import { tableOrder, tableRecords } from '../services/exchangeTable.js';
import { invalidInput } from './problem.js';

const id = z.string().uuid().toLowerCase();
const channel = z.object({ id }).strict();
const empty = z.object({}).strict();
const stamp = { meeting: id, revision: z.number().int().positive().max(2147483647) };
const heads = z.number().int().min(0).max(1_000_000);
const ages = z.object({ children: heads, actives: heads, seniors: heads }).strict();
const line = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('resource'), ship: id, key: z.string().min(1).max(64),
    tons: z.number().finite().min(EXCHANGE_MIN_T).max(EXCHANGE_MAX_T) }).strict(),
  z.object({ kind: z.literal('item'), ship: id, key: z.string().min(1).max(64), count: z.number().int().min(1).max(10_000) }).strict(),
  z.object({ kind: z.literal('unit'), ship: id, id }).strict(),
  z.object({ kind: z.literal('hull'), ship: id, id }).strict(),
  z.object({ kind: z.literal('people'), ship: id, people: z.object({ human: ages, forged: ages, vess: ages }).strict() }).strict(),
  z.object({ kind: z.literal('character'), id }).strict(),
]);
export const tableInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('sit') }).strict(),
  z.object({ kind: z.literal('offer'), ...stamp, lines: z.array(line).max(TABLE_LINES) }).strict(),
  z.object({ kind: z.literal('agree'), ...stamp }).strict(),
  z.object({ kind: z.literal('retract'), ...stamp }).strict(),
  z.object({ kind: z.literal('leave'), ...stamp }).strict(),
]);
const payment = z.object({
  key: z.string().refine(isExchangeResource),
  tons: z.number().finite().refine(validRescueMass),
}).strict();
export const rescueInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('call') }).strict(),
  z.object({ kind: z.literal('leave'), visit: id }).strict(),
  z.object({ kind: z.literal('offer'), visit: id, lines: z.array(payment).max(ALL_RESOURCE_IDS.length)
    .refine(lines => new Set(lines.map(l => l.key)).size === lines.length) }).strict(),
  z.object({ kind: z.literal('agree'), visit: id, ticket: id, confirmed: z.literal(true) }).strict(),
]);
export const recordQuery = z.object({
  before: z.string().regex(/^[1-9][0-9]{0,18}$/).refine(v => v.length < 19 || v <= '9223372036854775807').optional(),
}).strict();

export function registerExchangeTable(
  app: FastifyInstance, pool: pg.Pool,
  requirePlayer: (req: FastifyRequest) => Promise<{ id: string }>,
  wrap: (reply: FastifyReply, run: () => Promise<unknown>) => Promise<unknown>,
) {
  const path = '/channels/:id/table';
  const invalid = (reply: FastifyReply) => reply.status(400).send(invalidInput(reply, validation.table));
  const privateRoute = (fn: (req: FastifyRequest, reply: FastifyReply, actor: string) => Promise<unknown>) =>
    async (req: FastifyRequest, reply: FastifyReply) => {
      const actor = await requirePlayer(req);
      reply.header('Cache-Control', 'private, no-store');
      const viewer = req.headers['x-atg-viewer'];
      if (viewer !== undefined && viewer !== actor.id) return reply.status(403).send({ error: 'session_changed' });
      return fn(req, reply, actor.id);
    };
  app.post('/planets/:id/rescue', privateRoute(async (req, reply, actor) => {
    const params = channel.safeParse(req.params), input = rescueInput.safeParse(req.body);
    if (!params.success || !input.success || !empty.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => rescueOrder(pool, actor, params.data.id, input.data));
  }));
  app.post(path, privateRoute(async (req, reply, actor) => {
    const params = channel.safeParse(req.params), input = tableInput.safeParse(req.body);
    if (!params.success || !input.success || !empty.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => tableOrder(pool, actor, params.data.id, input.data));
  }));
  app.get(path + '/records', privateRoute(async (req, reply, actor) => {
    const params = channel.safeParse(req.params), query = recordQuery.safeParse(req.query);
    if (!params.success || !query.success) return invalid(reply);
    return wrap(reply, () => tableRecords(pool, actor, params.data.id, query.data.before));
  }));
}
