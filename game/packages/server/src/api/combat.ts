/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9/§10 | docs/DAT.md §4 | docs/MANUAL_PLAN.md §6 */
import {localizedMessage, validation} from './problem.js';
import {
  ALL_UNIT_KEYS, FLEET_TACTICS, COMBAT_POSTURES, COMBAT_PRIORITIES, type CombatOrder, type UnitKey,
} from '@atg/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { combatBoard, garrisonWorld } from '../services/combatIntel.js';
import { combatCommand } from '../services/combatOrders.js';
import { combatReports } from '../services/combatReports.js';
import { combatTransaction } from '../services/combatRules.js';

const id = z.string().uuid();
const shipIds = z.array(id).min(1);
const key = z.custom<UnitKey>((v) => typeof v === 'string' && ALL_UNIT_KEYS.includes(v as UnitKey));
const priority = z.enum(COMBAT_PRIORITIES);
const vehicle = { bodyId: id, unitId: id };
const orderSchema: z.ZodType<CombatOrder> = z.discriminatedUnion('action', [
  z.object({ action: z.literal('policy'), shipId: id, posture: z.enum(COMBAT_POSTURES), priority,
    retaliate: z.boolean(), evade: z.boolean(),tactic:z.enum(FLEET_TACTICS).optional() }).strict(),
  z.object({action:z.literal('tactic'),shipId:id,engagementId:id,round:z.number().int().min(1).max(2147483647),tactic:z.enum(FLEET_TACTICS),targetId:id.optional(),remember:z.boolean().optional()}).strict(),
  z.object({ action: z.literal('attack'), shipIds, targetId: id }).strict(),
  z.object({ action: z.literal('raid'), shipIds, bodyId: id, buildingId: id.optional() }).strict(),
  z.object({ action: z.literal('retreat'), shipId: id }).strict(),
  z.object({ action: z.literal('board'), shipId: id, targetId: id }).strict(),
  z.object({ action: z.literal('occupy'), shipId: id, bodyId: id }).strict(),
  z.object({ action: z.literal('cancel'), operationId: id }).strict(),
  z.object({ action: z.literal('unit_unlock'), bodyId: id, key }).strict(),
  z.object({ action: z.literal('unit_build'), bodyId: id, districtId: id, key,
    level: z.number().int().min(1).max(3) }).strict(),
  z.object({ action: z.literal('unit_change'), ...vehicle,
    direction: z.enum(['install','withdraw','evict']) }).strict(),
  z.object({ action: z.literal('unit_policy'), ...vehicle,
    posture: z.enum(['hold','respond','unknown','all']), priority }).strict(),
  z.object({ action: z.literal('unit_transfer'), ...vehicle, shipId: id,
    direction: z.enum(['load','unload']) }).strict(),
  z.object({ action: z.literal('unit_fire'), ...vehicle, targetId: id }).strict(),
]);

function invalid(reply: FastifyReply) {
  return reply.status(400).send({ error: 'invalid_input', message: localizedMessage(reply,validation.combat) });
}

/** Read the rights and their projections in a single snapshot. A world
 * changing hands during a request must never expose the new owner's manifests. */
function readBoard<T>(pool: pg.Pool, project: (c: pg.PoolClient) => Promise<T>) {
  return combatTransaction(pool, async (c) => {
    await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    return project(c);
  });
}

export function registerCombatRoutes(
  app: FastifyInstance, pool: pg.Pool,
  requirePlayer: (req: FastifyRequest) => Promise<{ id: string }>,
  wrap: (reply: FastifyReply, run: () => Promise<unknown>) => Promise<unknown>,
) {
  app.get('/combat', async (req, reply) => {
    const player = await requirePlayer(req);
    reply.header('Cache-Control', 'private, no-store');
    return wrap(reply, () => readBoard(pool, (c) => combatBoard(c, player.id)));
  });
  app.get('/combat/world/:bodyId', async (req, reply) => {
    const player = await requirePlayer(req);
    const parsed = z.object({ bodyId: id }).strict().safeParse(req.params);
    if (!parsed.success) return invalid(reply);
    reply.header('Cache-Control', 'private, no-store');
    return wrap(reply, () => readBoard(pool, (c) => garrisonWorld(c, player.id, parsed.data.bodyId)));
  });
  app.get('/combat/reports', async (req, reply) => {
    const player = await requirePlayer(req);
    const parsed = z.object({ before: z.string().regex(/^[1-9]\d{0,17}$/).optional() }).strict().safeParse(req.query);
    if (!parsed.success) return invalid(reply);
    reply.header('Cache-Control', 'private, no-store');
    return wrap(reply, () => combatReports(pool, player.id, parsed.data.before));
  });
  app.post('/combat/orders', async (req, reply) => {
    const player = await requirePlayer(req);
    const parsed = orderSchema.safeParse(req.body);
    if (!parsed.success) return invalid(reply);
    return wrap(reply, async () => {
      await combatCommand(pool, player.id, parsed.data);
      return { accepted: true };
    });
  });
}
