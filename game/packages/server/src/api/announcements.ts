/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import {
  ANNOUNCEMENT_DAYS, ANNOUNCEMENT_FAMILIES, ANNOUNCEMENT_KINDS, announcementGood, validAnnouncementAmount,
} from '@atg/shared';
import { validation } from '../messages/catalogue.js';
import { listAnnouncements, postAnnouncement, withdrawAnnouncement } from '../services/announcements.js';
import { invalidInput } from './problem.js';

const good = z.string().min(1).max(64).refine(key => !!announcementGood(key));
const kind = z.enum(ANNOUNCEMENT_KINDS);
const flag = z.enum(['true', 'false']).transform(v => v === 'true').optional();
const empty = z.object({}).strict();
const withdrawal = z.object({ id: z.string().uuid() }).strict();
export const announcementInput = z.object({
  good, kind, amount: z.number().finite().positive(),
  days: z.union([z.literal(ANNOUNCEMENT_DAYS[0]), z.literal(ANNOUNCEMENT_DAYS[1]), z.literal(ANNOUNCEMENT_DAYS[2])]),
}).strict().refine(v => validAnnouncementAmount(v.good, v.amount));

export const announcementQuery = z.object({
  good: good.optional(), kind: kind.optional(), family: z.enum(ANNOUNCEMENT_FAMILIES).optional(),
  known: flag, reachable: flag, mine: flag,
  before: z.string().regex(/^[1-9][0-9]{0,18}$/).refine(s => s.length < 19 || s <= '9223372036854775807').optional(),
}).strict().refine(v => !v.good || !v.family || announcementGood(v.good)?.family === v.family);

export function registerAnnouncements(
  app: FastifyInstance, pool: pg.Pool,
  requirePlayer: (req: FastifyRequest) => Promise<{ id: string }>,
  wrap: (reply: FastifyReply, run: () => Promise<unknown>) => Promise<unknown>,
) {
  const path = '/exchange/announcements';
  const invalid = (reply: FastifyReply) => reply.status(400).send(invalidInput(reply, validation.exchange));
  app.get(path, async (req, reply) => {
    const player = await requirePlayer(req);
    const filters = announcementQuery.safeParse(req.query);
    if (!filters.success) return invalid(reply);
    reply.header('Cache-Control', 'private, no-store');
    return wrap(reply, () => listAnnouncements(pool, player.id, filters.data));
  });
  app.post(path, async (req, reply) => {
    const player = await requirePlayer(req);
    const draft = announcementInput.safeParse(req.body);
    if (!draft.success || !empty.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => postAnnouncement(pool, player.id, draft.data));
  });
  app.post(path + '/withdraw', async (req, reply) => {
    const player = await requirePlayer(req);
    const input = withdrawal.safeParse(req.body);
    if (!input.success || !empty.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => withdrawAnnouncement(pool, player.id, input.data.id));
  });
}
