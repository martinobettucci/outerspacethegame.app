/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2/11.7 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2–4/§9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§9.4/§15 | docs/DAT.md §2/§4 | docs/MANUAL_PLAN.md §5. */
import { invalidInput } from './problem.js';
import { validation } from '../messages/catalogue.js';
import {
  ALL_RESOURCE_IDS, CHARTER_NAME_MAX, CHARTER_NAME_MIN, CHARTER_TAG_MAX, CHARTER_TAG_MIN,
  DOCK_RESERVED_SELF_MAX, DOCK_DWELL_HOURS_MIN, DOCK_DWELL_HOURS_MAX,
  FACTION_CRESTS, LANDING_MODES, MESSAGE_MAX_CHARS, TABLE_NAME_MAX,
  WORKSHOP_MODES, type DiplomaticOrder, type ResourceId,
} from '@atg/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { hailIndicator, ignoreHail, sendHail } from '../services/comms.js';
import {
  accessDossier, configureAccess, listHostilities, respondHostility,
} from '../services/diplomacyAccess.js';
import {
  chartDesk, grantChart, offerReport, revokeChart, settleReport,
} from '../services/diplomacyCharts.js';
import {
  assembly, factionOrder, proposeFaction, reviseCharter,
} from '../services/diplomacyFactions.js';
import { fuel, shipFuel } from './exchange.js';
import { portBrief } from '../services/diplomacyPorts.js';
import {
  listTables, openTable, sendAtTable, tableHistory, tableOrder,
} from '../services/diplomacyTables.js';

const id = z.string().uuid().toLowerCase();
const passage = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('permit'), guestId: id, settings: z.object({
    ally: z.boolean(), banned: z.boolean(), combat: z.boolean(),
  }).strict() }).strict(),
  z.object({ kind: z.literal('facilities'), settings: z.object({
    parking: z.boolean(), garrison: z.boolean(), repairs: z.enum(WORKSHOP_MODES),
  }).strict() }).strict(),
  z.object({ kind: z.literal('warehouse'), id, accepts: z.boolean() }).strict(),
  z.object({ kind: z.literal('port'), id, mode: z.enum(LANDING_MODES),
    selfReserved: z.number().int().min(0).max(DOCK_RESERVED_SELF_MAX).optional(),
    dwellHours: z.number().int().min(DOCK_DWELL_HOURS_MIN).max(DOCK_DWELL_HOURS_MAX).optional(),
    allyReserved: z.number().int().min(0).max(DOCK_RESERVED_SELF_MAX) }).strict(),
  z.object({ kind: z.literal('gate'), id, private: z.boolean(), allowed: z.array(id) }).strict(),
]);

/** The authenticated actor does not occur in the wire contract. A peer can
 * never provide an account, price quote, observation tier or role as proof. */
const orderSchema: z.ZodType<DiplomaticOrder> = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('hail'), id, target: z.enum(['planet', 'ship', 'faction', 'announcement']) }).strict(),
  z.object({ kind: z.literal('dismiss'), id }).strict(),
  z.object({ kind: z.literal('open'), bodyId: id, name: z.string().trim().min(1).max(TABLE_NAME_MAX) }).strict(),
  z.object({ kind: z.literal('table'), id,
    action: z.enum(['enter','decline','exit','close','invite','remove']), guestId: id.optional() }).strict(),
  z.object({ kind: z.literal('speak'), id, body: z.string().trim().min(1).max(MESSAGE_MAX_CHARS) }).strict(),
  z.object({ kind: z.literal('found'), seatId: id, charter: z.object({
    name: z.string().trim().min(CHARTER_NAME_MIN).max(CHARTER_NAME_MAX),
    tag: z.string().trim().min(CHARTER_TAG_MIN).max(CHARTER_TAG_MAX),
    crest: z.enum(FACTION_CRESTS), charter: z.string().max(MESSAGE_MAX_CHARS),
  }).strict() }).strict(),
  z.object({ kind: z.literal('charter'), id, text: z.string().max(MESSAGE_MAX_CHARS) }).strict(),
  z.object({ kind: z.literal('faction'), id, action: z.enum([
    'invite','withdraw','accept','decline','leave','promote','demote','ban','pardon','ratify','cancel',
  ]), target: id.optional(), phase: z.enum(['draft','active']).optional(), fuel }).strict(),
  z.object({ kind: z.literal('share'), guestId: id, bodyId: id, source: z.enum(['planet','telescope']) }).strict(),
  z.object({ kind: z.literal('revoke'), id }).strict(),
  z.object({ kind: z.literal('report'), guestId: id, targetId: id, terms: z.object({
    resource: z.custom<ResourceId>((s) => typeof s === 'string' && ALL_RESOURCE_IDS.includes(s as ResourceId)),
    portId: id, tons: z.number().finite().positive(),
  }).strict().optional() }).strict(),
  z.object({ kind: z.literal('settle'), id, action: z.enum(['withdraw','buy','decline']), shipId: id.optional(), fuel: shipFuel }).strict(),
  z.object({ kind: z.literal('hostility'), peerId: id, action: z.enum(['war','propose','accept','refuse']) }).strict(),
  z.object({ kind: z.literal('access'), bodyId: id, order: passage }).strict(),
]);

async function issue(pool: pg.Pool, actor: string, order: DiplomaticOrder) {
  switch (order.kind) {
    case 'hail': {
      const result = await sendHail(pool, actor, order.target, order.id);
      return { id: result.pingId };
    }
    case 'dismiss': return ignoreHail(pool, actor, order.id);
    case 'open': return openTable(pool, actor, order.bodyId, order.name);
    case 'table': return tableOrder(pool, actor, order.id, order.action, order.guestId);
    case 'speak': return sendAtTable(pool, actor, order.id, order.body);
    case 'found': return proposeFaction(pool, actor, order.seatId, order.charter);
    case 'charter': return reviseCharter(pool, actor, order.id, order.text);
    case 'faction': return factionOrder(pool, actor, order.id, order.action, order.target, order.phase, order.fuel);
    case 'share': return grantChart(pool, actor, order.guestId, order.bodyId, order.source);
    case 'revoke': return revokeChart(pool, actor, order.id);
    case 'report': return offerReport(pool, actor, order.guestId, order.targetId, order.terms);
    case 'settle': return settleReport(pool, actor, order.id, order.action, order.shipId, order.fuel);
    case 'hostility': return respondHostility(pool, actor, order.peerId, order.action);
    case 'access': return configureAccess(pool, actor, order.bodyId, order.order);
  }
}

export function registerDiplomacy(
  app: FastifyInstance, pool: pg.Pool, requirePlayer: (request: FastifyRequest) => Promise<{ id: string }>,
  wrap: (reply: FastifyReply, command: () => Promise<unknown>) => Promise<unknown>,
) {
  function read(path: string, view: (actor: string) => Promise<unknown>) {
    app.get('/diplomacy/' + path, async (req, reply) => {
      const actor = await requirePlayer(req);
      return wrap(reply, () => view(actor.id));
    });
  }
  read('indicator', (actor) => hailIndicator(pool, actor));
  read('assembly', (actor) => assembly(pool, actor));
  read('charts', (actor) => chartDesk(pool, actor));
  read('tables', (actor) => listTables(pool, actor));
  read('hostilities', (actor) => listHostilities(pool, actor));

  function readOne(path: string, view: (actor: string, id: string) => Promise<unknown>) {
    app.get('/diplomacy/' + path + '/:id', async (req, reply) => {
      const actor = await requirePlayer(req);
      const params = z.object({ id }).safeParse(req.params);
      if (!params.success) return reply.status(400).send({ error: 'invalid_id' });
      return wrap(reply, () => view(actor.id, params.data.id));
    });
  }
  readOne('charts', (actor, before) => chartDesk(pool, actor, before));
  readOne('history', async (actor, roomId) => ({ messages: await tableHistory(pool, actor, roomId) }));
  readOne('access', (actor, bodyId) => accessDossier(pool, actor, bodyId));
  readOne('brief', (actor, bodyId) => portBrief(pool, actor, bodyId));

  app.post('/diplomacy/orders', async (req, reply) => {
    const actor = await requirePlayer(req);
    const order = orderSchema.safeParse(req.body);
    if (!order.success || (order.data.kind === 'hail' && order.data.target === 'announcement'
      && !z.object({}).strict().safeParse(req.query).success)) {
      return reply.status(400).send(invalidInput(reply, validation.diplomacy));
    }
    return wrap(reply, async () => ({ ok: true, ...await issue(pool, actor.id, order.data) }));
  });
}
