/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.90 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { gameNow } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import { orderTransaction } from './orderTransaction.js';
import { worlds } from '../messages/catalogue.js';
import { merchantDeparted } from '../bourse/places.js';
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { requireWorldService } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { observe } from '../observatory/journal.js';
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–6 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
import { manualService } from './flightCustody.js';
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §6 | docs/FLIGHT.md §8/§9 | docs/DAT.md §14.11 | docs/DESIGN_SYSTEM_APP.md §14.27 | docs/MANUAL_PLAN.md §10.5 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import {chronicleGate, chroniclePrice} from './chronicle.js';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { surfaceStrike } from '../sim/debrisHit.js';
import {prepareConvoy, arriveInFormation} from '../sim/convoy.js';
import { lockGround } from './hullLocks.js';
import { companyHulls } from './orbitCompany.js';
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
import { requireFlightStores } from './lifeSupport.js';
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P3 “Stargates”; docs/GAME_BOOK.md §6; docs/DESIGN_GUIDE.md §9.3–§9.4. */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §4–§5 | docs/FLIGHT.md §1–§2 | docs/DESIGN_GUIDE.md §9.3–§9.4. */
/**
 * A gate can be built by one owner or with explicit two-party consent.
 * Both current endpoint owners retain admission. Other travellers may
 * have to hold a permit and pay from their hull at the entrance world.
 */
import {
  gateTollMult,
  ALL_RESOURCE_IDS,
  gateBuildHours,
  STARGATE_COST,
  STARGATE_PROPOSAL_TTL_HOURS,
  STARGATE_SPLIT_COST,
  gateExitPoint,
  stargateExitOffset,
  type FuelSignature,
  type ResourceBundle,
} from '@atg/shared';
import type pg from 'pg';
import { createWorkOrder } from './workOrders.js';
import { settleStore } from './shipWorks.js';
import { config } from '../config.js';
import { rebaseShipDrain } from '../sim/shipDrain.js';
import { releaseClaim } from './junk.js';
import { releaseHarvest } from './harvest.js';
import { CommandError } from './planets.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { liveSight } from './world.js';
import { isPlanetAlly, isExcluded } from './diplomacyAccess.js';
import { privilegesAt } from './diplomacyCore.js';
import { serviceRateOf } from './serviceRates.js';
import { requireCrewForFlight, requirePortMovement } from './diplomacyPorts.js';
import { assertOffSiege, recordTradeTransfer } from './combatRules.js';
import { moveStock } from './exchangeBase.js';
import { settlePayment, type Payment, type Tender } from './fuelPayment.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

async function lockOwnedShip(
  client: pg.PoolClient,
  playerId: string,
  shipId: string,
): Promise<Row> {
  const { rows } = await client.query(
    `SELECT * FROM ships WHERE id = $1 FOR UPDATE`,
    [shipId],
  );
  const ship = rows[0];
  if (!ship) throw new CommandError('not_found', notices.shipNotFound);
  if (ship.owner_id !== playerId) {
    throw new CommandError('forbidden', notices.doNotCommandShip);
  }
  return ship;
}

async function hoursAtYard(client: pg.PoolClient, world: string, player: string) {
  const privilege = await privilegesAt(client, world, player);
  return gateBuildHours(privilege.industrialDuration, await serviceRateOf(client, world, 'stargate_yard'));
}

/** Construit un gate entre le monde du yard et un AUTRE monde possédé. */
export async function buildStargate(
  pool: pg.Pool,
  playerId: string,
  yardBodyId: string,
  destBodyId: string,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ gateId: string; completesAt: Date }> {
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  if (yardBodyId === destBodyId) {
    throw new CommandError('not_available', notices.chooseTwoDifferentWorldsGate);
  }
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    // Verrou des deux mondes par id CROISSANT (anti-deadlock).
    const ids = [yardBodyId, destBodyId].sort();
    const { rows: bodies } = await client.query(
      `SELECT * FROM bodies WHERE id = ANY($1) AND body_type = 'planet'
       ORDER BY id FOR UPDATE`,
      [ids],
    );
    for (const w of bodies) await requireWorldService(client,w.id,'production',true);
    const origin = bodies.find((b) => b.id === yardBodyId);
    const dest = bodies.find((b) => b.id === destBodyId);
    if (!origin || !dest) throw new CommandError('not_found', notices.worldNotFound);
    for (const b of [origin, dest]) {
      if (b.owner_id !== playerId) {
        throw new CommandError(
          'forbidden',
          notices.ownBothWorldsSharedGate,
        );
      }
      if (b.config?.annihilated) {
        throw new CommandError('not_available', notices.worldBeenDestroyedChooseAnother);
      }
    }
    const { rows: yards } = await client.query(
      `SELECT id,level FROM buildings
       WHERE body_id = $1 AND key = 'stargate_yard' AND status = 'active' ORDER BY id`,
      [yardBodyId],
    );
    if (!yards[0]) {
      throw new CommandError('not_available', notices.needActiveStargateYardHere);
    }
    // Doublon d'abord (refus le plus précis), saturation ensuite.
    const { rows: dup } = await client.query(
      `SELECT 1 FROM stargates
       WHERE (a_body_id = $1 AND b_body_id = $2)
          OR (a_body_id = $2 AND b_body_id = $1)`,
      [yardBodyId, destBodyId],
    );
    if (dup[0]) {
      throw new CommandError('not_available', notices.gateAlreadyLinksTheseWorlds);
    }
    const capacity = yards.reduce((t, y) => t + Number(y.level), 0);
    const { rows: building } = await client.query(
      `SELECT count(*)::int AS n FROM stargates
       WHERE status = 'building' AND (a_body_id = $1 OR b_body_id = $1)`,
      [yardBodyId],
    );
    if (Number(building[0].n) >= capacity) {
      throw new CommandError(
        'not_available',
        notices.yardSlotsUsed(building[0].n, capacity),
      );
    }
    const hours = await hoursAtYard(client, yardBodyId, playerId);
    const { rows: created } = await client.query(
      `INSERT INTO stargates (a_body_id, b_body_id, owner_id, status, completes_at, created_at)
       VALUES ($1, $2, $3, 'building', NULL, $4) RETURNING id`,
      [yardBodyId, destBodyId, playerId, new Date(nowMs)],
    );
    const gateId = created[0]!.id;
    const { completesAt } = await createWorkOrder(client, {
      bodyId: yardBodyId, kind: 'gate', hostId: yards[0]!.id, gateId, nowMs, totalHours: hours, timeScale,
      payload: { gateId, bodyId: yardBodyId, site: 'stargate_yard' }, cost: STARGATE_COST,
    });
    await chronicleGate(client, gateId);
    return { gateId: created[0]!.id, completesAt };
  }, worlds.pending);
}

/** Configure le péage (propriétaire seulement — DG §9.4). */
export async function setStargateToll(
  pool: pg.Pool,
  playerId: string,
  gateId: string,
  input: { resource: string | null; amount: number },
): Promise<void> {
  if (
    input.resource !== null &&
    !ALL_RESOURCE_IDS.includes(input.resource as (typeof ALL_RESOURCE_IDS)[number])
  ) {
    throw new CommandError('not_available', notices.chooseValidTollResource);
  }
  if (!Number.isFinite(input.amount) || input.amount < 0) {
    throw new CommandError('not_available', notices.setTollZeroOrMore);
  }
  return orderTransaction(pool, async (client) => {
    // Same lock order as crossing and title transfer.
    const {rows:ends}=await client.query(
      'SELECT b.id FROM bodies b JOIN stargates g ON b.id IN (g.a_body_id,g.b_body_id) WHERE g.id=$1 ORDER BY b.id FOR UPDATE OF b',[gateId])
    for(const w of ends)await requireWorldService(client,w.id,'credits',true)
    const { rows } = await client.query(
      `SELECT * FROM stargates WHERE id = $1 FOR UPDATE`,
      [gateId],
    );
    if (!rows[0]) throw new CommandError('not_found', notices.gateNotFound);
    const { rowCount: endpoint } = await client.query(
      'SELECT 1 FROM bodies WHERE id IN ($1,$2) AND owner_id=$3',
      [rows[0].a_body_id, rows[0].b_body_id, playerId],
    );
    if (!endpoint || rows[0].owner_id !== playerId) {
      throw new CommandError('forbidden', notices.doNotOwnGate);
    }
    await client.query(
      `UPDATE stargates SET toll_resource = $2, toll_amount = $3 WHERE id = $1`,
      [gateId, input.resource, input.amount],
    );
    await chroniclePrice(client,rows[0],input);
  }, worlds.pending);
}

/**
 * Traverse un gate ACTIF depuis l'un de ses endpoints (à quai ou en
 * survol) : péage hard pour les non-propriétaires (soute, puis
 * carburant signé → stock du monde d'ENTRÉE), capacité 1/tick/direction, sortie dispersée à l'idle
 * près du monde de destination. Instantané, zéro carburant (canon).
 */
export async function traverseStargate(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  gateId: string,
  opts: { nowMs?: number; tickMs?: number; fuel?: FuelSignature } = {},
): Promise<{ x: number; y: number; scatterPc: number; paid?: Payment }> {
  const { fuel, ...clock } = opts;
  return manualService(pool, shipId, (client) =>
    gateOnClient(client, playerId, shipId, gateId, { ...clock, tender: { fuel } }));
}

export async function checkGateAccess(client:pg.PoolClient,playerId:string,gate:pg.QueryResultRow,at:string,destId:string){
  if (await isExcluded(client, at, playerId) || await isExcluded(client, destId, playerId)) {
    throw new CommandError('forbidden', notices.oneEndpointOwnersClosedAccess);
  }
  if (gate.restricted && !(await client.query(
    'SELECT 1 FROM gate_permits WHERE gate_id=$1 AND guest_id=$2', [gate.id, playerId],
  )).rowCount) {
    throw new CommandError('forbidden', notices.privateRouteNeedsPermitGate);
  }
}

export async function gateOnClient(
  client: pg.PoolClient,
  playerId: string,
  shipId: string,
  gateId: string,
  opts: { nowMs?: number; tickMs?: number; tender?: Tender; spendable?: ResourceBundle } = {},
): Promise<{ x: number; y: number; scatterPc: number; paid?: Payment }> {
  const nowMs = opts.nowMs ?? gameNow();
  const tickMs = Math.max(1, opts.tickMs ?? 500);
  // Both endpoint worlds, then the carrier and its passengers, then the
  // gate. A concurrent transfer cannot deliver the toll to a stale host.
  await lockGround(client, {
    hulls: () => companyHulls(client, playerId, [shipId]), owner: playerId, port: true,
    worlds: async () => (await client.query<{ id: string }>(
      'SELECT unnest(ARRAY[a_body_id,b_body_id]) AS id FROM stargates WHERE id=$1', [gateId])).rows.map((w) => w.id),
  });
  const { rows: endpoints } = await client.query(
    `SELECT b.id,b.owner_id,b.x,b.y,b.config FROM bodies b JOIN stargates g
      ON b.id IN (g.a_body_id,g.b_body_id) WHERE g.id=$1 ORDER BY b.id FOR UPDATE OF b`,
    [gateId],
  );
  const ship = await lockOwnedShip(client, playerId, shipId);
  if (!['docked', 'hovering'].includes(ship.status)) {
    throw new CommandError('not_available', notices.dockOrHoverGateEndpoint);
  }
  const at = ship.docked_body_id ?? ship.hover_body_id;
  const { rows: gates } = await client.query(
    `SELECT * FROM stargates WHERE id = $1 AND status = 'active' FOR UPDATE`,
    [gateId],
  );
  const gate = gates[0];
  if (!gate) throw new CommandError('not_found', notices.gateNotFoundOrStill);
  if (at !== gate.a_body_id && at !== gate.b_body_id) {
    throw new CommandError('not_available', notices.moveShipOneGateEndpoints);
  }
  const entering = at === gate.a_body_id ? 'a_to_b' : 'b_to_a';
  const destId = at === gate.a_body_id ? gate.b_body_id : gate.a_body_id;
  const origin = endpoints.find((b) => b.id === at);
  const destination = endpoints.find((b) => b.id === destId);
  /** @spec docs/BACKLOG.md#O2-24 | docs/GAME_BOOK.md §6 | docs/DESIGN_GUIDE.md §9.3 */
  const farLost = !!destination?.config?.annihilated;
  if (!origin?.owner_id || origin.config?.annihilated ||
      !destination || (!destination.owner_id && !farLost)) {
    throw new CommandError('not_available', notices.bothEndpointsNeedLivingHost);
  }
  if (farLost && ship.hull_category === 'personal') {
    throw new CommandError('forbidden', notices.farWorldLostPersonalCraft);
  }
  const isStakeholder = endpoints.some((b) => b.owner_id === playerId);
  if (!isStakeholder) await checkGateAccess(client, playerId, gate, at, destId);
  if (ship.hull_category === 'personal' && destination.owner_id !== playerId &&
      !await isPlanetAlly(client, destId, playerId)) {
    throw new CommandError(
      'forbidden', notices.sovereignPersonalShipTravelOwn,
    );
  }
  if (ship.line_course?.held) throw new CommandError('not_available', notices.lineHeld);
  await requirePortMovement(client, ship, nowMs);
  if (!ship.docked_body_id) await assertOffSiege(client, at);
  await requireCrewForFlight(client, ship, nowMs);
  await observe(client,'voyage',null,nowMs,{kind:'gate',from:at,to:destId,ship:ship.id,owner:playerId})
  await requireFlightStores(client,ship,nowMs);
  const guests=await prepareConvoy(client,ship,nowMs,true);
  // Capacité 1 vaisseau/tick/direction [TUNE].
  const lastCol = entering === 'a_to_b' ? 'last_a_to_b' : 'last_b_to_a';
  const last = gate[lastCol] ? new Date(gate[lastCol]).getTime() : 0;
  if (nowMs - last < tickMs) {
    throw new CommandError(
      'not_available',
      notices.gateRechargingOneShipCross,
    );
  }
  // Only visitors pay. The entrance world receives the actual goods
  // and fuel taken by the common settlement.
  let paid: Payment | undefined;
  if (
    !isStakeholder &&
    gate.toll_resource &&
    Number(gate.toll_amount) > 0
  ) {
    for(const w of endpoints)await requireWorldService(client,w.id,'crossingPaid',true)
    // W9d stargate_caller : péage étranger réduit [TUNE].
    const toll =
      Number(gate.toll_amount) *
      gateTollMult(Array.isArray(ship.accessories) ? ship.accessories : []);
    await settleStore(client, ship, nowMs);
    paid = await settlePayment(client, {
      ship, bodyId: at, resource: gate.toll_resource, dueT: toll, nowMs, channel: 'toll', delivery: { gateId },
      tender: opts.tender ?? {}, spendable: opts.spendable, lacking: notices.tollCargo(toll, gate.toll_resource),
    });
    await recordTradeTransfer(client, playerId, origin.owner_id, paid.receivedT, nowMs);
    await observe(client,'toll',null,nowMs,{world:at,ship:ship.id,trader:playerId,owner:origin.owner_id,gate:gate.id,resource:gate.toll_resource,amount:toll});
    await client.query('UPDATE ships SET cargo=$2 WHERE id=$1', [shipId, JSON.stringify(ship.cargo ?? {})]);
    await settleStore(client, ship, nowMs);
    await moveStock(client, at, paid.received, nowMs);
  }
  // Départ : récolte/réclamation abandonnées (on quitte la zone).
  if (ship.harvesting_star_id) await releaseHarvest(client, ship, nowMs);
  if (ship.claiming_target_id) await releaseClaim(client, ship);
  // A gate throws the ship out in open space, where nothing is landed on.
  if (ship.status === 'docked' && ship.docked_body_id) await surfaceStrike(client, ship, 'takeoff', nowMs);
  // Sortie dispersée : U(0–15) pc, hash seedé (shipId, tick) — DG §9.3.
  const tick = Math.floor(nowMs / tickMs);
  const { dx, dy } = stargateExitOffset(shipId, tick);
  const {x,y}=gateExitPoint({x:Number(destination.x),y:Number(destination.y)},{dx,dy});
  await client.query(
    `UPDATE stargates SET ${lastCol} = to_timestamp($2 / 1000.0)
     WHERE id = $1`,
    [gateId, nowMs],
  );
  await client.query(
    `UPDATE ships SET status = 'idle', x = $2, y = $3,
       docked_body_id = NULL, docked_at = NULL, hover_body_id = NULL,
       harvesting_star_id = NULL, claiming_target_id = NULL, follow_ship_id = NULL
     WHERE id = $1`,
    [shipId, x, y],
  );
  if (ship.hull_category === 'personal' && ship.docked_body_id) await merchantDeparted(client, at, nowMs);
  await arriveInFormation(client,ship,guests,nowMs,{x,y});
  await rebaseShipDrain(
    client,
    {
      ...ship,
      status: 'idle',
      x,
      y,
      docked_body_id: null,
      hover_body_id: null,
      harvesting_star_id: null,
      claiming_target_id: null,
    },
    nowMs,
    'tank',
  );
  await recomputePlanetRates(client, at, nowMs);
  const { contactAtRest } = await import('./combatWatch.js');
  await contactAtRest(client, shipId, nowMs);
  return { x, y, scatterPc: Math.hypot(dx, dy), ...(paid && { paid }) };
}

/** Gates dont l'un des endpoints est VISIBLE du joueur (scopes standard). */
export async function visibleStargates(
  pool: pg.Pool,
  playerId: string,
  scopes: { baseSkyPc: number; telescopePcPerLevel: number; probePc: number; shipPc: number },
): Promise<
  {
    id: string;
    aBodyId: string;
    bBodyId: string;
    ownerId: string;
    status: string;
    startedAt:string;
    completesAt:string|null;
    tollResource: string | null;
    tollAmount: number;
    restricted: boolean;
    admitted: boolean;
    stakeholder: boolean;
    lostBodyId: string | null;
  }[]
> {
  const { rows } = await pool.query(
    `${liveSight()}
    SELECT g.*, $1 IN (a.owner_id,b.owner_id) AS stakeholder,
      CASE WHEN a.config->>'annihilated'='true' THEN a.id
           WHEN b.config->>'annihilated'='true' THEN b.id END AS lost_body_id,
      (a.owner_id IS NOT NULL OR a.config->>'annihilated'='true') AND
      (b.owner_id IS NOT NULL OR b.config->>'annihilated'='true') AND
        ($1 IN (a.owner_id,b.owner_id) OR (
          (NOT g.restricted OR EXISTS (SELECT 1 FROM gate_permits
                WHERE gate_id=g.id AND guest_id=$1))
          AND NOT EXISTS (SELECT 1 FROM planet_permits p
                WHERE p.body_id IN (a.id,b.id) AND p.guest_id=$1 AND p.banned)
          AND NOT EXISTS (SELECT 1 FROM hostilities h
                WHERE (h.player_a=$1 AND h.player_b IN (a.owner_id,b.owner_id))
                   OR (h.player_b=$1 AND h.player_a IN (a.owner_id,b.owner_id)))
        )) AS admitted
    FROM stargates g JOIN bodies a ON a.id=g.a_body_id JOIN bodies b ON b.id=g.b_body_id
    WHERE EXISTS (
      SELECT 1 FROM scopes s, bodies e
      WHERE e.id IN (g.a_body_id,g.b_body_id)
        AND (e.x - s.x)^2 + (e.y - s.y)^2 <= s.radius^2
    ) OR EXISTS (
      SELECT 1 FROM active_planet_shares sh WHERE sh.guest_id=$1 AND sh.kind='planet'
        AND sh.body_id IN (g.a_body_id,g.b_body_id)
    ) ORDER BY g.id`,
    [
      playerId,
      scopes.baseSkyPc,
      scopes.telescopePcPerLevel,
      scopes.probePc,
      scopes.shipPc,
      false,
    ],
  );
  return rows.map((r) => ({
    id: r.id,
    aBodyId: r.a_body_id,
    bBodyId: r.b_body_id,
    ownerId: r.owner_id,
    status: r.status,
    startedAt: new Date(r.created_at).toISOString(),
    completesAt:r.completes_at?new Date(r.completes_at).toISOString():null,
    tollResource: r.toll_resource,
    tollAmount: Number(r.toll_amount ?? 0),
    restricted: !!r.restricted,
    admitted: !!r.admitted,
    stakeholder: !!r.stakeholder,
    lostBodyId: r.lost_body_id ?? null,
  }));
}


/**
 * Propose un gate 50/50 vers le monde d'AUTRUI (canon « both consent ») :
 * yard ACTIF côté proposeur, cible possédée par un AUTRE joueur, aucune
 * paire existante (gate ou proposition ouverte). L’acceptation ouvre un travail sur chacun des deux mondes.
 */
export async function proposeStargate(
  pool: pg.Pool,
  playerId: string,
  fromBodyId: string,
  toBodyId: string,
): Promise<{ proposalId: string }> {
  if (fromBodyId === toBodyId) {
    throw new CommandError('not_available', notices.chooseTwoDifferentWorldsGate);
  }
  return orderTransaction(pool, async (client) => {
    const ids = [fromBodyId, toBodyId].sort();
    const { rows: bodies } = await client.query(
      `SELECT * FROM bodies WHERE id = ANY($1) AND body_type = 'planet'
       ORDER BY id FOR UPDATE`,
      [ids],
    );
    for (const w of bodies) await requireWorldService(client,w.id,'newMarket',true);
    const origin = bodies.find((b) => b.id === fromBodyId);
    const dest = bodies.find((b) => b.id === toBodyId);
    if (!origin || !dest) throw new CommandError('not_found', notices.worldNotFound);
    if (origin.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.chooseStartingWorldOwn);
    }
    if (!dest.owner_id) {
      throw new CommandError('not_available', notices.wildWorldChooseWorldOwned);
    }
    if (dest.owner_id === playerId) {
      throw new CommandError(
        'not_available',
        notices.ownBothWorldsBuildGate,
      );
    }
    if (origin.config?.annihilated || dest.config?.annihilated) {
      throw new CommandError('not_available', notices.oneTheseWorldsBeenDestroyed);
    }
    const { rows: yards } = await client.query(
      `SELECT 1 FROM buildings
       WHERE body_id = $1 AND key = 'stargate_yard' AND status = 'active'`,
      [fromBodyId],
    );
    if (!yards[0]) {
      throw new CommandError('not_available', notices.needActiveStargateYardHere);
    }
    const { rows: dupGate } = await client.query(
      `SELECT 1 FROM stargates
       WHERE (a_body_id = $1 AND b_body_id = $2)
          OR (a_body_id = $2 AND b_body_id = $1)`,
      [fromBodyId, toBodyId],
    );
    if (dupGate[0]) {
      throw new CommandError('not_available', notices.gateAlreadyLinksTheseWorlds);
    }
    const { rows: dupProp } = await client.query(
      `SELECT 1 FROM stargate_proposals
       WHERE status = 'open'
         AND ((from_body_id = $1 AND to_body_id = $2)
           OR (from_body_id = $2 AND to_body_id = $1))`,
      [fromBodyId, toBodyId],
    );
    if (dupProp[0]) {
      throw new CommandError(
        'not_available',
        notices.gateProposalAlreadyOpenBetween,
      );
    }
    const { rows: created } = await client.query(
      `INSERT INTO stargate_proposals (proposer_id, from_body_id, to_body_id)
       VALUES ($1, $2, $3) RETURNING id`,
      [playerId, fromBodyId, toBodyId],
    );
    return { proposalId: created[0]!.id };
  }, worlds.pending);
}

/** Balayage paresseux du TTL (48 h réelles [TUNE-v1]). */
async function expireStaleProposals(client: pg.PoolClient): Promise<void> {
  await client.query(
    `UPDATE stargate_proposals SET status = 'expired', resolved_at = now()
     WHERE status = 'open'
       AND created_at < now() - ($1 || ' hours')::interval`,
    [String(STARGATE_PROPOSAL_TTL_HOURS)],
  );
}

/**
 * Répond à une proposition (propriétaire du monde CIBLE uniquement —
 * §10). Chaque monde fournit sa moitié au fil du chantier.
 */
export async function respondStargateProposal(
  pool: pg.Pool,
  playerId: string,
  proposalId: string,
  accept: boolean,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ gateId: string | null }> {
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    await expireStaleProposals(client);
    const { rows: props } = await client.query(
      `SELECT * FROM stargate_proposals WHERE id = $1 FOR UPDATE`,
      [proposalId],
    );
    const prop = props[0];
    if (!prop || prop.status !== 'open') {
      throw new CommandError('not_found', notices.gateProposalClosedOrUnavailable);
    }
    const ids = [prop.from_body_id, prop.to_body_id].sort();
    const { rows: bodies } = await client.query(
      `SELECT * FROM bodies WHERE id = ANY($1) ORDER BY id FOR UPDATE`,
      [ids],
    );
    const origin = bodies.find((b) => b.id === prop.from_body_id);
    const dest = bodies.find((b) => b.id === prop.to_body_id);
    if (!dest || dest.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.ownerDestinationWorldRespond);
    }
    if (!accept) {
      await client.query(
        `UPDATE stargate_proposals SET status = 'declined', resolved_at = now()
         WHERE id = $1`,
        [proposalId],
      );
      return { gateId: null };
    }
    for (const w of bodies) await requireWorldService(client,w.id,'newMarket',true);
    if (!origin || origin.owner_id !== prop.proposer_id) {
      throw new CommandError(
        'not_available',
        notices.startingWorldChangedHandsProposal,
      );
    }
    if (origin.config?.annihilated || dest.config?.annihilated) {
      throw new CommandError('not_available', notices.oneTheseWorldsBeenDestroyed);
    }
    const { rows: yards } = await client.query(
      `SELECT id,level FROM buildings
       WHERE body_id = $1 AND key = 'stargate_yard' AND status = 'active' ORDER BY id`,
      [prop.from_body_id],
    );
    if (!yards[0]) {
      throw new CommandError('not_available', notices.originGateYardInactive);
    }
    const { rows: dupGate } = await client.query(
      `SELECT 1 FROM stargates
       WHERE (a_body_id = $1 AND b_body_id = $2)
          OR (a_body_id = $2 AND b_body_id = $1)`,
      [prop.from_body_id, prop.to_body_id],
    );
    if (dupGate[0]) {
      throw new CommandError('not_available', notices.gateAlreadyLinksTheseWorlds);
    }
    const capacity = yards.reduce((t, y) => t + Number(y.level), 0);
    const { rows: building } = await client.query(
      `SELECT count(*)::int AS n FROM stargates
       WHERE status = 'building' AND (a_body_id = $1 OR b_body_id = $1)`,
      [prop.from_body_id],
    );
    if (Number(building[0].n) >= capacity) {
      throw new CommandError(
        'not_available',
        notices.startingWorldNoFreeGate,
      );
    }
    const hours = await hoursAtYard(client, prop.from_body_id, prop.proposer_id);
    const { rows: created } = await client.query(
      `INSERT INTO stargates (a_body_id, b_body_id, owner_id, status, completes_at, created_at)
       VALUES ($1, $2, $3, 'building', NULL, $4) RETURNING id`,
      [prop.from_body_id, prop.to_body_id, prop.proposer_id, new Date(nowMs)],
    );
    const gateId = created[0]!.id;
    for (const bodyId of ids) await createWorkOrder(client, {
      bodyId, kind: 'gate', hostId: bodyId === prop.from_body_id ? yards[0]!.id : undefined,
      gateId, nowMs, totalHours: hours, timeScale, cost: STARGATE_SPLIT_COST,
      payload: { gateId, bodyId, shared: true, site: 'stargate_yard' },
    });
    await client.query(`UPDATE stargates SET completes_at=(SELECT CASE WHEN bool_and(due_at IS NOT NULL)
       THEN max(due_at) END FROM works WHERE gate_id=$1 AND closed_at IS NULL) WHERE id=$1`, [gateId]);
    await chronicleGate(client, gateId);
    await client.query(
      `UPDATE stargate_proposals SET status = 'accepted', resolved_at = now()
       WHERE id = $1`,
      [proposalId],
    );
    return { gateId: created[0]!.id };
  }, worlds.pending);
}

/** Annule SA proposition ouverte. */
export async function cancelStargateProposal(
  pool: pg.Pool,
  playerId: string,
  proposalId: string,
): Promise<void> {
  return orderTransaction(pool, async (client) => {
    const { rows } = await client.query(
      `SELECT * FROM stargate_proposals WHERE id = $1 FOR UPDATE`,
      [proposalId],
    );
    if (!rows[0] || rows[0].status !== 'open') {
      throw new CommandError('not_found', notices.gateProposalClosedOrUnavailable);
    }
    if (rows[0].proposer_id !== playerId) {
      throw new CommandError('forbidden', notices.sovereignWhoSentProposalCancel);
    }
    await client.query(
      `UPDATE stargate_proposals SET status = 'cancelled', resolved_at = now()
       WHERE id = $1`,
      [proposalId],
    );
  }, worlds.pending);
}

/** Propositions me concernant (entrantes par monde cible + sortantes). */
export async function listStargateProposals(
  pool: pg.Pool,
  playerId: string,
): Promise<{
  incoming: {
    id: string;
    fromBodyId: string;
    fromBodyName: string;
    buildHours: number;
    toBodyId: string;
    proposerName: string;
    createdAt: string;
  }[];
  outgoing: {
    id: string;
    fromBodyId: string;
    toBodyId: string;
    toBodyName: string;
    status: string;
  }[];
}> {
  return orderTransaction(pool, async (client) => {
    await expireStaleProposals(client);
    const { rows: incoming } = await client.query(
      `SELECT p.id, p.from_body_id, fb.name AS from_name, p.to_body_id, p.proposer_id,
              pl.display_name AS proposer_name, p.created_at
       FROM stargate_proposals p
       JOIN bodies tb ON tb.id = p.to_body_id
       JOIN bodies fb ON fb.id = p.from_body_id
       JOIN players pl ON pl.id = p.proposer_id
       WHERE p.status = 'open' AND tb.owner_id = $1
       ORDER BY p.created_at DESC`,
      [playerId],
    );
    const { rows: outgoing } = await client.query(
      `SELECT p.id, p.from_body_id, p.to_body_id, tb.name AS to_name, p.status
       FROM stargate_proposals p
       JOIN bodies tb ON tb.id = p.to_body_id
       WHERE p.proposer_id = $1
       ORDER BY p.created_at DESC
       LIMIT 20`,
      [playerId],
    );
    // The host yard pays the time on both consensual and local orders.
    // Send only the duration to the partner, never the crew or the holder.
    const buildHours = new Map<string, number>();
    for (const r of incoming) {
      if (buildHours.has(r.from_body_id)) continue;
      buildHours.set(r.from_body_id, await hoursAtYard(client, r.from_body_id, r.proposer_id));
    }
    return {
      incoming: incoming.map((r) => ({
        id: r.id,
        fromBodyId: r.from_body_id,
        fromBodyName: r.from_name,
        buildHours: buildHours.get(r.from_body_id)!,
        toBodyId: r.to_body_id,
        proposerName: r.proposer_name,
        createdAt: new Date(r.created_at).toISOString(),
      })),
      outgoing: outgoing.map((r) => ({
        id: r.id,
        fromBodyId: r.from_body_id,
        toBodyId: r.to_body_id,
        toBodyName: r.to_name,
        status: r.status,
      })),
    };
  }, worlds.pending);
}
