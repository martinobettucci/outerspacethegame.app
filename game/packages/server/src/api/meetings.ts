/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { MEETING_SHIPS, UNIVERSE_SIZE_PC } from '@atg/shared';
import { validation } from '../messages/catalogue.js';
import { readAttack } from '../services/meetingAttack.js';
import { appointments, meetingCard } from '../services/meetingState.js';
import { meetingOrder, previewMeeting, readRoster } from '../services/meetings.js';
import { invalidInput } from './problem.js';

const id = z.string().uuid().toLowerCase();
const channel = z.object({ id }).strict();
const empty = z.object({}).strict();
const stamp = { id, revision: z.number().int().positive().max(2147483647) };
const coordinate = z.number().finite().min(0).lt(UNIVERSE_SIZE_PC);
const terms = z.object({
  x: coordinate, y: coordinate, limit: z.number().int().min(1).max(MEETING_SHIPS),
  date: z.number().int().positive().max(253402214399999),
}).strict();
const ships = z.array(id).min(1).max(MEETING_SHIPS).refine(ids => new Set(ids).size === ids.length);
const draft = z.object({ terms, ships }).strict();

export const meetingInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('propose'), terms, ships }).strict(),
  z.object({ kind: z.literal('counter'), ...stamp, terms, ships }).strict(),
  z.object({ kind: z.literal('accept'), ...stamp, ships }).strict(),
  z.object({ kind: z.literal('depart'), ...stamp, review: z.string().regex(/^[0-9a-f]{64}$/) }).strict(),
  z.object({ kind: z.literal('attack'), ...stamp, review: z.string().regex(/^[0-9a-f]{64}$/) }).strict(),
  z.object({ kind: z.literal('decline'), ...stamp }).strict(),
  z.object({ kind: z.literal('withdraw'), ...stamp }).strict(),
  z.object({ kind: z.literal('return'), ...stamp }).strict(),
]);
export const meetingQuery = z.object({
  before: z.string().regex(/^[1-9][0-9]{0,18}$/).refine(v => v.length < 19 || v <= '9223372036854775807').optional(),
}).strict();

export function registerMeetings(
  app: FastifyInstance, pool: pg.Pool,
  requirePlayer: (req: FastifyRequest) => Promise<{ id: string }>,
  wrap: (reply: FastifyReply, run: () => Promise<unknown>) => Promise<unknown>,
) {
  const path = '/channels/:id/meetings';
  const invalid = (reply: FastifyReply) => reply.status(400).send(invalidInput(reply, validation.meeting));
  const privateRoute = (fn: (req: FastifyRequest, reply: FastifyReply, actor: string) => Promise<unknown>) =>
    async (req: FastifyRequest, reply: FastifyReply) => {
      const actor = await requirePlayer(req);
      reply.header('Cache-Control', 'private, no-store');
      const viewer = req.headers['x-atg-viewer'];
      if (viewer !== undefined && viewer !== actor.id)
        return reply.status(403).send({ error: 'session_changed' });
      return fn(req, reply, actor.id);
    };
  app.get('/meetings', privateRoute(async (req, reply, actor) => {
    if (!empty.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => appointments(pool, actor));
  }));
  app.get(path, privateRoute(async (req, reply, actor) => {
    const params = channel.safeParse(req.params), query = meetingQuery.safeParse(req.query);
    if (!params.success || !query.success) return invalid(reply);
    return wrap(reply, () => meetingCard(pool, actor, params.data.id, query.data.before));
  }));
  app.get(path + '/fleet', privateRoute(async (req, reply, actor) => {
    const params = channel.safeParse(req.params);
    if (!params.success || !empty.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => readRoster(pool, actor, params.data.id));
  }));
  app.get(path + '/attack', privateRoute(async (req, reply, actor) => {
    const params = channel.safeParse(req.params);
    if (!params.success || !empty.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => readAttack(pool, actor, params.data.id));
  }));
  app.post(path + '/review', privateRoute(async (req, reply, actor) => {
    const params = channel.safeParse(req.params), input = draft.safeParse(req.body);
    if (!params.success || !input.success || !empty.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => previewMeeting(pool, actor, params.data.id, input.data));
  }));
  app.post(path, privateRoute(async (req, reply, actor) => {
    const params = channel.safeParse(req.params), input = meetingInput.safeParse(req.body);
    if (!params.success || !input.success || !empty.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => meetingOrder(pool, actor, params.data.id, input.data));
  }));
}
