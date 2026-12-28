/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O2-46 | docs/VEHICLE_FREIGHT.md | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9/§10 | docs/DAT.md §4 | docs/MANUAL_PLAN.md §6 */
import { registerGround } from './ground.js';
import { invalidInput } from './problem.js';
import { validation } from '../messages/catalogue.js';
import {
  ALL_UNIT_KEYS, FLEET_TACTICS, COMBAT_POSTURES, COMBAT_PRIORITIES, type CombatOrder, type UnitKey,
} from '@atg/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import {UNIVERSE_SIZE_PC,type FleetInstruction} from '@atg/shared'
import {fleetDesk,dissolveFleet,organizeFleet} from '../services/formations.js'
import {sendExpedition,stopPursuit} from '../services/expeditions.js'
import {reviewFlight} from '../services/fleetTravel.js'
import { z } from 'zod';
import { combatBoard, garrisonWorld } from '../services/combatIntel.js';
import { combatCommand } from '../services/combatOrders.js';
import { combatReports } from '../services/combatReports.js';
import { combatTransaction } from '../services/combatRules.js';

import { moveVehicleFreight, vehicleDeck } from '../services/vehicleFreight.js';

const id = z.string().uuid();
const cargo = { vehicleId: id, kind: z.enum(['unit', 'ship']), direction: z.enum(['load', 'unload']) };
/** The port is a world or an own Crusader, never both. */
const freight = z.union([
  z.object({ bodyId: id, ...cargo }).strict(), z.object({ carrierId: id, ...cargo }).strict(),
]);
const shipIds = z.array(id).min(1);
const group=z.object({id,revision:z.number().int().positive().max(2147483647)}).strict()
const wing=z.union([z.object({solo:id}).strict(),z.object({group}).strict()])
const coord=z.number().finite().min(0).lt(UNIVERSE_SIZE_PC)
const goal=z.discriminatedUnion('kind',[
 z.object({kind:z.literal('point'),x:coord,y:coord}).strict(),
 z.object({kind:z.literal('orbit'),bodyId:id}).strict(),
 z.object({kind:z.literal('relief'),battleId:id}).strict(),
 z.object({kind:z.literal('vengeance'),sightingId:id,extraPc:z.number().finite().min(0).max(UNIVERSE_SIZE_PC),reserve:z.number().finite().min(0).max(UNIVERSE_SIZE_PC)}).strict(),
])
/** @spec docs/BACKLOG.md#O2-43 | docs/FLIGHT.md §14 */
const departure=z.object({wing,goal,keepBehind:z.array(id).max(500).optional()}).strict()
export const fleetSchema:z.ZodType<FleetInstruction>=z.discriminatedUnion('action',[
 z.object({action:z.literal('organize'),draft:z.object({name:z.string().trim().min(1).max(48),members:shipIds,current:group.optional()}).strict()}).strict(),
 z.object({action:z.literal('dissolve'),group}).strict(),
 z.object({action:z.literal('review'),draft:departure}).strict(),
 z.object({action:z.literal('send'),draft:departure,signature:id}).strict(),
 z.object({action:z.literal('stop'),mission:id}).strict()
])
const key = z.custom<UnitKey>((v) => typeof v === 'string' && ALL_UNIT_KEYS.includes(v as UnitKey));
const priority = z.enum(COMBAT_PRIORITIES);
const vehicle = { bodyId: id, unitId: id };
const orderSchema: z.ZodType<CombatOrder> = z.discriminatedUnion('action', [
  z.object({ action: z.literal('policy'), shipId: id, posture: z.enum(COMBAT_POSTURES), priority,
    retaliate: z.boolean(), evade: z.boolean(),tactic:z.enum(FLEET_TACTICS).optional() }).strict(),
  z.object({action:z.literal('tactic'),shipId:id,engagementId:id,round:z.number().int().min(1).max(2147483647),tactic:z.enum(FLEET_TACTICS),targetId:id.optional(),remember:z.boolean().optional()}).strict(),
  z.object({ action: z.literal('attack'), shipIds, targetId: id,group:group.optional() }).strict(),
  z.object({ action: z.literal('raid'), shipIds, bodyId: id, buildingId: id.optional(),group:group.optional() }).strict(),
  z.object({ action: z.literal('retreat'), shipId:id,formation:group.extend({engagementId:id,members:shipIds}).strict().optional() }).strict(),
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
  return reply.status(400).send(invalidInput(reply, validation.combat));
}

/** Read the rights and their projections in a single snapshot. A world
 * changing hands during a request must never expose the new owner's manifests. */
export function readBoard<T>(pool: pg.Pool, project: (c: pg.PoolClient) => Promise<T>) {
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
  registerGround(app,pool,requirePlayer,wrap);
  app.get('/fleets',async(req,reply)=>{
    const player=await requirePlayer(req)
    reply.header('Cache-Control','private, no-store')
    if(req.headers['x-atg-viewer']!==undefined && req.headers['x-atg-viewer']!==player.id)
      return reply.code(403).send({error:'session_changed'})
    return wrap(reply,()=>readBoard(pool,c=>fleetDesk(c,player.id)))
  })
  app.post('/fleets/orders',async(req,reply)=>{
    const {id:player}=await requirePlayer(req)
    reply.header('Cache-Control','private, no-store')
    if(req.headers['x-atg-viewer']!==undefined && req.headers['x-atg-viewer']!==player)
      return reply.code(403).send({error:'session_changed'})
    const result=fleetSchema.safeParse(req.body)
    if(!result.success)return invalid(reply)
    const order=result.data
    return wrap(reply,async()=>{
      switch(order.action){
       case 'organize':return organizeFleet(pool,player,order.draft)
       case 'dissolve':return dissolveFleet(pool,player,order.group)
       case 'review':return reviewFlight(pool,player,order.draft)
       case 'send':return sendExpedition(pool,player,order.draft,order.signature)
       case 'stop':return stopPursuit(pool,player,order.mission)
      }
    })
  })
  app.get('/ships/:shipId/vehicles', async (req, reply) => {
    const player = await requirePlayer(req);
    const parsed = z.object({ shipId: id }).strict().safeParse(req.params);
    if (!parsed.success) return invalid(reply);
    reply.header('Cache-Control', 'private, no-store');
    return wrap(reply, () => readBoard(pool, c => vehicleDeck(c, player.id, parsed.data)));
  });
  app.get('/planets/:bodyId/vehicles', async (req, reply) => {
    const player = await requirePlayer(req);
    const parsed = z.object({ bodyId: id }).strict().safeParse(req.params);
    if (!parsed.success) return invalid(reply);
    reply.header('Cache-Control', 'private, no-store');
    return wrap(reply, () => readBoard(pool, c => vehicleDeck(c, player.id, parsed.data)));
  });
  app.post('/ships/:shipId/vehicle-freight', async (req, reply) => {
    const player = await requirePlayer(req);
    const carrier = z.object({ shipId: id }).strict().safeParse(req.params);
    const order = freight.safeParse(req.body);
    if (!carrier.success || !order.success) return invalid(reply);
    return wrap(reply, async () => {
      await combatTransaction(pool, c => moveVehicleFreight(c, player.id, carrier.data.shipId, order.data));
      return { accepted: true };
    });
  });
  app.get('/combat', async (req, reply) => {
    const player = await requirePlayer(req);
    reply.header('Cache-Control', 'private, no-store');
    if (req.headers['x-atg-viewer'] !== undefined && req.headers['x-atg-viewer'] !== player.id)
      return reply.code(403).send({ error: 'session_changed' });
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
    if (req.headers['x-atg-viewer'] !== undefined && req.headers['x-atg-viewer'] !== player.id)
      return reply.code(403).send({ error: 'session_changed' });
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
