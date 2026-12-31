/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import { gameNow } from '../sim/devClock.js';
import type { GroundRequest } from '@atg/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { guards } from '../messages/catalogue.js';
import { snapshotRead } from '../services/orderTransaction.js';
import { groundCommand } from '../services/groundCommands.js';
import { groundDesk, groundReadings } from '../services/groundReadings.js';
import { invalidInput } from './problem.js';

const id = z.string().uuid().transform(value => value.toLowerCase());
const n = z.number().int().min(0).max(2147483647);
const trades = z.object({ civilian:n, engineer:n, medic:n, official:n, soldier:n }).strict();
const priority = z.array(id).max(500).refine(ids => new Set(ids).size === ids.length);
const instructions = z.object({ call:trades, priority, leaflet:z.enum(['accept','refuse']) }).strict();
const dock = { shipId:id, bodyId:id };
const draft = z.discriminatedUnion('kind',[
  z.object({kind:z.literal('load'), ...dock, trades, operationId:id.optional()}).strict(),
  z.object({kind:z.literal('return'), ...dock, partyId:id}).strict(),
]);
const current = {operationId:id,version:n};
export const groundSchema: z.ZodType<GroundRequest> = z.discriminatedUnion('action',[
  z.object({action:z.literal('review'),draft}).strict(),
  z.object({action:z.literal('confirm'),shipId:id,reviewId:id}).strict(),
  z.object({action:z.literal('standing'),bodyId:id,version:n,instructions}).strict(),
  z.object({action:z.literal('land'),...dock,partyId:id,actorId:id,priority}).strict(),
  z.object({action:z.literal('relieve'),...current,partyId:id,shipId:id}).strict(),
  z.object({action:z.literal('priorities'),...current,priority}).strict(),
  z.object({action:z.literal('withdraw'),...current}).strict(),
  z.object({action:z.literal('offer'),...current}).strict(),
  z.object({action:z.literal('answer'),...current,answer:z.enum(['accept','counter','refuse'])}).strict(),
  z.object({action:z.literal('defend'),...current,instructions}).strict(),
]);

export function registerGround(app: FastifyInstance, pool: pg.Pool,
  requirePlayer: (req: FastifyRequest) => Promise<{id:string}>,
  wrap: (reply: FastifyReply, run: () => Promise<unknown>) => Promise<unknown>) {
  async function viewer(req: FastifyRequest, reply: FastifyReply) {
    const {id:player} = await requirePlayer(req);
    reply.header('Cache-Control','private, no-store');
    if (req.headers['x-atg-viewer'] !== undefined && req.headers['x-atg-viewer'] !== player) {
      reply.code(403).send({error:'session_changed'});
      return;
    }
    return player;
  }
  function read<T>(work: (c: pg.PoolClient) => Promise<T>) {
    return snapshotRead(pool,work);
  }
  app.get('/combat/ground',async (req,reply) => {
    const player = await viewer(req,reply);
    if (!player) return reply;
    return wrap(reply,() => read(c => groundDesk(c,player)));
  });
  app.get('/combat/ground/:operationId',async (req,reply) => {
    const player = await viewer(req,reply);
    if (!player) return reply;
    const parsed = z.object({operationId:id}).strict().safeParse(req.params);
    if (!parsed.success) return reply.code(400).send(invalidInput(reply,guards.groundInvalid));
    return wrap(reply,() => read(async c => (await groundReadings(c,player,gameNow(),parsed.data.operationId))[0]));
  });
  app.post('/combat/ground/orders',async (req,reply) => {
    const player = await viewer(req,reply);
    if (!player) return reply;
    const parsed = groundSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send(invalidInput(reply,guards.groundInvalid));
    return wrap(reply,() => groundCommand(pool,player,parsed.data));
  });
}
