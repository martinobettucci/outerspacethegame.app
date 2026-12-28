/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2/11.7 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { gameNow } from '../sim/devClock.js';
import { settleStore } from './shipWorks.js';
import { notices } from '../messages/catalogue.js';
import { requireWorldService } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2–4/§9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §3 | docs/DESIGN_GUIDE.md §3.3b/§4.1/§6/§15 | docs/MANUAL_PLAN.md §5. */
import {
  ALL_RESOURCE_IDS, INTEL_TIER_DEEP_SIGHT, validReportPrice,
  type Charts, type FuelSignature, type PlanetIntel, type ResourceId, type ShareKind,
} from '@atg/shared';
import type pg from 'pg';
import {refreshTracking} from './pursuitWatch.js'
import { loadProductionSnapshot, recomputePlanetRates } from '../sim/rebase.js';
import { CommandError } from './planets.js';
import { rateSql } from './serviceRates.js';
import {
  BASE_SKY_PC, bodyIntel, hullScopes, PROBE_SCAN_PC, SHIP_SCAN_PC, TELESCOPE_SCOPE_PC_PER_LEVEL,
} from './world.js';
import { diplomaticCommand, lockSovereigns, requireContact, requireWorld, signalBudget, type Db } from './diplomacyCore.js';
import { canUseTrade, isExcluded } from './diplomacyAccess.js';
import { assertOffSiege, assertShipFree, recordTradeTransfer } from './combatRules.js';
import { moveStock, writeHold } from './exchangeBase.js';
import { assertShipUnlisted } from './exchangeInventory.js';
import { settlePayment } from './fuelPayment.js';

export function grantChart(
  pool: pg.Pool, actor: string, guestId: string, bodyId: string, kind: ShareKind,
) {
  return diplomaticCommand(pool, async (client) => {
    await requireWorld(client, actor, bodyId);
    await lockSovereigns(client, [actor]);
    await requireContact(client, actor, guestId);
    if (await isExcluded(client, bodyId, guestId)) {
      throw new CommandError('forbidden', notices.banOrActiveHostilitiesPrevent);
    }
    const { maxShares, shares } = await signalBudget(client, actor);
    if (shares >= maxShares) {
      throw new CommandError('not_available', notices.noGrantSlotsLeftRevoke);
    }
    let telescopeId: string | null = null;
    if (kind === 'telescope') {
      const instrument = await client.query(
        "SELECT id FROM buildings WHERE body_id=$1 AND key='telescope' AND status='active' FOR SHARE",
        [bodyId],
      );
      telescopeId = instrument.rows[0]?.id;
      if (!telescopeId) throw new CommandError('not_available', notices.worldNoActiveTelescope);
    }
    const { rows } = await client.query(
      `INSERT INTO planet_shares(giver_id,guest_id,body_id,kind,telescope_id)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id`,
      [actor, guestId, bodyId, kind, telescopeId],
    );
    if (!rows[0]) throw new CommandError('not_available', notices.alreadyShareSourceThem);
    return { id: String(rows[0].id) };
  });
}

export async function revokeChart(db: Db, actor: string, id: string,when=gameNow()) {
  const close=async(c:pg.PoolClient)=>{
    const { rows } = await c.query(
      'DELETE FROM planet_shares WHERE id=$1 AND $2 IN (giver_id,guest_id) RETURNING guest_id', [id, actor],
    );
    if (!rows.length) throw new CommandError('forbidden', notices.participantsEndGrant);
    await refreshTracking(c,rows[0].guest_id,when)
  }
  return 'release' in db?close(db):diplomaticCommand(db,close)
}

export interface ScanTerms {
  portId: string;
  resource: ResourceId;
  tons: number;
}

/** Only direct observation may be copied. A borrowed instrument grants no
 * sublicense. Payment, if requested, will be physical at the chosen port. */
export function offerReport(
  pool: pg.Pool, actor: string, guestId: string, targetId: string, terms?: ScanTerms,
) {
  return diplomaticCommand(pool, async (client) => {
    await requireContact(client, actor, guestId);
    if (terms) {
      if (!validReportPrice(terms.tons) || !ALL_RESOURCE_IDS.includes(terms.resource)) {
        throw new CommandError('not_available', notices.chooseCargoResourcePositiveAmount);
      }
      await requireWorld(client, actor, terms.portId);
      await requireWorldService(client,terms.portId,'newMarket',true);
      if (await isExcluded(client, terms.portId, guestId)) {
        throw new CommandError('forbidden', notices.contactBarredPaymentWorld);
      }
    }
    const now = gameNow();
    const report = await bodyIntel(client, actor, targetId, now, { ownSourcesOnly: true });
    if (report.tier !== INTEL_TIER_DEEP_SIGHT) {
      throw new CommandError('forbidden', notices.reportRequiresOwnDeepSight);
    }
    const { rows } = await client.query(
      `INSERT INTO scan_reports(giver_id,guest_id,target_name,port_id,report,resource,tons,status,settled_at)
        VALUES($1,$2,$3,$4,$5::jsonb,$6,$7,$8,CASE WHEN $8='delivered' THEN now() END)
        RETURNING id`,
      [actor, guestId, report.name, terms?.portId ?? null, JSON.stringify(report),
        terms?.resource ?? null, terms?.tons ?? 0, terms ? 'offered' : 'delivered'],
    );
    return { id: String(rows[0].id) };
  });
}

export function settleReport(
  pool: pg.Pool, actor: string, reportId: string,
  action: 'withdraw' | 'buy' | 'decline', shipId?: string, fuel?: FuelSignature,
) {
  return diplomaticCommand(pool, async (client) => {
    const { rows: offers } = await client.query(
      `SELECT port_id,giver_id FROM scan_reports WHERE id=$1 AND $2 IN (giver_id,guest_id)`,
      [reportId, actor],
    );
    const portId = offers[0]?.port_id;
    if (!portId) throw new CommandError('forbidden', notices.noActiveOfferContact);
    if (action === 'buy') {
      await requireWorld(client, offers[0]!.giver_id, portId);
      await assertOffSiege(client, portId);
    }
    const { rows } = await client.query(
      "SELECT * FROM scan_reports WHERE id=$1 AND status='offered' FOR UPDATE", [reportId],
    );
    const offer = rows[0];
    if (!offer) throw new CommandError('not_available', notices.reportNoLongerSale);
    if (actor !== (action === 'withdraw' ? offer.giver_id : offer.guest_id)) {
      throw new CommandError('forbidden', notices.offerBelongsOtherParty);
    }
    if (action !== 'buy') {
      await client.query('UPDATE scan_reports SET status=$2,settled_at=now() WHERE id=$1',
        [reportId, action === 'withdraw' ? 'withdrawn' : 'declined']);
      return;
    }
    if (!shipId) {
      throw new CommandError('forbidden', notices.selectOwnShipDockedPayment);
    }
    const { rows: ships } = await client.query(
      `SELECT * FROM ships WHERE id=$1 AND owner_id=$2 AND docked_body_id=$3
          AND status='docked' AND hull_category IN ('cargo','civil') FOR UPDATE`,
      [shipId, actor, portId],
    );
    if (!ships[0]) throw new CommandError('forbidden', notices.localCargoOrCivilHull);
    await lockSovereigns(client,[offer.giver_id,actor]);
    if(!await canUseTrade(client,portId,actor)) {
      throw new CommandError('forbidden',notices.tradeAccessPaymentWorldBeen);
    }
    await assertShipFree(client, shipId);
    await assertShipUnlisted(client, shipId);
    const [ship] = ships;
    const now = gameNow();
    await settleStore(client, ship, now);
    const snap = await loadProductionSnapshot(client, portId, now, { forUpdate: true });
    if (!snap || snap.ownerId !== offer.giver_id) throw new CommandError('forbidden', notices.paymentPortChangedHands);
    const paid = await settlePayment(client, {
      ship, bodyId: portId, resource: offer.resource, dueT: Number(offer.tons), nowMs: now,
      tender: { fuel }, channel: 'report', lacking: notices.selectedHoldCannotMeetPrice,
    });
    await recordTradeTransfer(client, actor, offer.giver_id, paid.receivedT, now);
    await recordTradeTransfer(client, offer.giver_id, actor, 0, now);
    await writeHold(client, ship, now);
    await moveStock(client, portId, paid.received, now);
    await client.query("UPDATE scan_reports SET status='delivered',settled_at=now() WHERE id=$1", [reportId]);
  });
}

/** Enumerate deep-sight subjects with a single bounded-authority query,
 * including independent scan pulses but excluding borrowed telescopes. */
async function reportSubjects(db: Db, actor: string) {
  const { rows } = await db.query(
    `WITH eyes AS (
       SELECT w.x,w.y,$2::float + t.level*$3::float*${rateSql('w','telescope')} AS radius
       FROM bodies w JOIN buildings t ON t.body_id=w.id AND t.key='telescope'
          AND t.status='active' AND t.level=3
       WHERE w.owner_id=$1 AND (
          EXISTS (SELECT 1 FROM npcs n WHERE n.bound_host_type='planet'
             AND n.bound_host_id=w.id AND n.role='scientist')
          OR EXISTS (SELECT 1 FROM ships s JOIN players p ON p.id=s.owner_id
              WHERE s.owner_id=$1 AND s.docked_body_id=w.id AND s.status='docked'
                AND s.hull_category='personal' AND p.politics='scientific')
       )
       UNION ALL
       SELECT x,y,$4::float FROM (${hullScopes('= $1')}) watch
         WHERE hull_category='probe'
     )
     SELECT b.id,b.name FROM bodies b WHERE b.body_type='planet' AND (
         b.owner_id=$1 OR EXISTS(SELECT 1 FROM player_body_intel i
            WHERE i.player_id=$1 AND i.body_id=b.id AND i.tier=$6)
         OR EXISTS(SELECT 1 FROM eyes e WHERE (e.x-b.x)^2+(e.y-b.y)^2<=e.radius^2)
       ) ORDER BY b.name,b.id`,
    [actor, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC, INTEL_TIER_DEEP_SIGHT],
  );
  return rows.map((r) => ({ id: r.id, name: r.name }));
}

export async function chartDesk(db: Db, playerId: string, before?:string): Promise<Charts> {
  const { rows: sources } = await db.query(
    `SELECT b.id,b.name,COALESCE(t.level,0) AS telescope FROM bodies b
       LEFT JOIN buildings t ON t.body_id=b.id AND t.key='telescope' AND t.status='active'
       WHERE b.owner_id=$1 ORDER BY b.name,b.id`, [playerId],
  );
  const { rows: grants } = await db.query(
    `SELECT s.id,s.body_id,b.name,s.kind,s.giver_id=$1 AS outgoing,
          a.id IS NOT NULL AS active,p.display_name AS other_name
       FROM planet_shares s JOIN bodies b ON b.id=s.body_id
       LEFT JOIN active_planet_shares a ON a.id=s.id
       JOIN players p ON p.id=CASE WHEN s.giver_id=$1 THEN s.guest_id ELSE s.giver_id END
       WHERE $1 IN (s.giver_id,s.guest_id) ORDER BY s.created_at DESC,s.id`,
    [playerId],
  );
  const { rows: reports } = await db.query(
    `SELECT r.id,r.giver_id=$1 AS outgoing,r.created_at,r.target_name,r.resource,r.tons,
        p.display_name AS other_name,b.name AS port_name,
        CASE WHEN r.guest_id=$1 AND r.status='offered' THEN r.port_id END AS port_id,
        CASE WHEN r.giver_id=$1 OR r.status='delivered' THEN r.report END AS copy,
        CASE WHEN r.guest_id=$1 AND r.status='offered' THEN (
          SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',s.id,'name',s.name,'issuedName',s.issued_name,
              'held',COALESCE((s.cargo->>r.resource)::float,0),
              'cargo',s.cargo,'fuel',s.fuel,'fuelType',s.engine_type)) ORDER BY s.name,s.id)
            FROM ships s WHERE s.docked_body_id=r.port_id AND s.owner_id=$1 AND s.status='docked'
              AND s.hull_category IN ('civil','cargo')
        ) END AS ships,r.status
       FROM scan_reports r LEFT JOIN bodies b ON b.id=r.port_id
       JOIN players p ON p.id=CASE WHEN r.giver_id=$1 THEN r.guest_id ELSE r.giver_id END
       WHERE $1 IN (r.giver_id,r.guest_id) AND r.status IN ('offered','delivered')
         AND ($2::uuid IS NULL OR (r.created_at, r.id) < (
          SELECT c.created_at,c.id FROM scan_reports c
          WHERE c.id=$2 AND $1 IN (c.giver_id,c.guest_id)))
       ORDER BY r.created_at DESC,r.id DESC LIMIT 26`, [playerId,before??null],
  );
  return {
    sources: sources.map((r) => ({ id: r.id, name: r.name, telescope: Number(r.telescope) })),
    grants: grants.map((r) => ({
      id: r.id, kind: r.kind, worldId: r.body_id, worldName: r.name,
      otherName: r.other_name, outgoing: r.outgoing, active: r.active,
    })),
    before: reports.length>25 ? reports[24]!.id : null,
    reports: reports.slice(0,25).map((r) => ({
      id: r.id, targetName: r.target_name, portId: r.port_id, portName: r.port_name, otherName: r.other_name,
      outgoing: r.outgoing, createdAt: new Date(r.created_at).toISOString(),
      resource: r.resource, tons: Number(r.tons), report: r.copy as PlanetIntel | null,
      ships: r.ships ?? [], offered: r.status === 'offered',
    })),
    candidates: await reportSubjects(db, playerId),
  };
}
