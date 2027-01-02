/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { gameNow } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import { requireWorldService } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–5/§9 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §4–§6 | docs/DESIGN_GUIDE.md §6/§9.4/§10.1 | docs/MANUAL_PLAN.md §6 */
import {
  COMBAT, UNIT_DEPLOY_MINUTES, UNIT_INSTALL_CONCURRENCY, UNIT_INSTALL_HOURS,
  UNIT_UPKEEP_CELLS_PER_DAY, unitStats,
  type CombatPriority, type GroundPosture, type VehicleSize,
  term,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { surfaceStrike } from '../sim/debrisHit.js';
import { enqueue, type GameEvent } from '../sim/events.js';
import { evalLazy } from '../sim/lazy.js';
import { rebaseShipDrain } from '../sim/shipDrain.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { CommandError } from './planets.js';
import { lockDiplomaticGround, requireHeld, visitingUnits } from './diplomaticGround.js';
import { mayInstallAlly } from './diplomacyAccess.js';
import { assertOffSiege, combatMs, deferSiegeEvent, gameHoursMs, isUnderSiege } from './combatRules.js';
import { freeGroundPosition, groundSlots } from './combatStorage.js';
import { completeUnit } from './combatIndustry.js';
import { serviceRateOf } from './serviceRates.js';
import { reportCombat } from './combatReports.js';
export { storedGroundCount } from './combatStorage.js';

type GroundRow = pg.QueryResultRow;

async function unitAt(c: pg.PoolClient, bodyId: string, unitId: string) {
  const { rows } = await c.query(
    `SELECT u.*,b.owner_id AS host,b.name AS world FROM ground_units u JOIN bodies b ON b.id=u.body_id
       WHERE b.id=$1 AND u.id=$2 AND b.owner_id IS NOT NULL FOR UPDATE OF b,u`,
    [bodyId, unitId],
  );
  return rows[0];
}

async function changeClock(
  c: pg.PoolClient, unitId: string, ready: number, phase: 'service' | 'deploy' | 'impound',
) {
  await enqueue(c, 'combat_ground', new Date(ready), { phase, unitId, ready });
}

async function payGroundService(c: pg.PoolClient, unit: GroundRow, nowMs: number) {
  const { rows } = await c.query(
    `SELECT * FROM planet_stock WHERE body_id=$1 AND resource='fuel_cells' FOR UPDATE`, [unit.body_id],
  );
  const stock = rows[0];
  const cells = stock ? evalLazy({
    amount: stock.amount_t, ratePerDay: stock.rate_t_per_day, asOfMs: combatMs(stock.as_of),
  }, nowMs, config.TIME_SCALE, { min: 0 }) : 0;
  const paid = cells + 1e-9 >= UNIT_UPKEEP_CELLS_PER_DAY;
  if (paid) {
    await c.query(
      `UPDATE planet_stock SET amount_t=$2,as_of=greatest(as_of,$3)
        WHERE body_id=$1 AND resource='fuel_cells'`,
      [unit.body_id, Math.max(0, cells - UNIT_UPKEEP_CELLS_PER_DAY), new Date(nowMs)],
    );
    await recomputePlanetRates(c, unit.body_id, nowMs);
  }
  const next = nowMs + gameHoursMs(24);
  await c.query('UPDATE ground_units SET powered=$2,service_at=$3 WHERE id=$1',
    [unit.id, paid, new Date(next)]);
  await changeClock(c, unit.id, next, 'service');
  if (paid && !unit.powered && unit.status !== 'impounded') {
    const { contestOccupation } = await import('./combatOperations.js');
    await contestOccupation(c, unit.body_id, nowMs);
  }
  if (paid !== !!unit.powered || unit.status === 'installing') {
    await reportCombat(c, [unit.owner_id, unit.host], {
      incident: unit.id, when: nowMs, kind: 'ground',
      title: `${unit.world} · ${paid ? 'screen online' : 'cells depleted'}`,
      detail: `${term('en', unit.unit_key)} L${unit.level} ${paid
        ? 'received its daily service.' : 'has no power. Supply cells before the next daily service.'}`,
    });
  }
}

async function impound(
  c: pg.PoolClient, unit: GroundRow, nowMs: number,
) {
  // A siege at revocation locks the weapon immediately. Start the entire
  // off-siege delay at the first free edge, never at the earlier ban.
  const siege = await isUnderSiege(c, unit.body_id);
  const due = siege ? null : nowMs + gameHoursMs(COMBAT.impoundHours);
  await c.query(
    `UPDATE ground_units SET status='impounded',transition_at=$2,warehouse_id=NULL,posture='hold'
       WHERE id=$1`, [unit.id, due === null ? null : new Date(due)],
  );
  await changeClock(c, unit.id, due ?? nowMs, 'impound');
  await reportCombat(c, [unit.owner_id, unit.host], {
    incident: unit.id, when: nowMs, kind: 'ground',
    title: `Guest reserve impounded · ${unit.world}`,
    detail: `Fire control disabled. Removal after ${COMBAT.impoundHours} game hours off siege.`,
  });
}

/** The world lock serializes sieges. Exclude the whole period from each
 * outstanding guest hold, even when it ends before any removal was due.
 * A guest banned during combat earned no time before the ceasefire.
 * Older scheduled edges compare the saved deadline and harmlessly expire. */
export async function restartImpounds(
  c:pg.PoolClient,bodyId:string,startedMs:number,nowMs:number,
) {
  const { rows }=await c.query(
    `SELECT id,transition_at FROM ground_units WHERE body_id=$1 AND status='impounded'
       AND (transition_at IS NULL OR transition_at>$2) ORDER BY id FOR UPDATE`,
    [bodyId,new Date(startedMs)],
  );
  for (const unit of rows) {
    const remaining = unit.transition_at ? combatMs(unit.transition_at)-startedMs : gameHoursMs(COMBAT.impoundHours);
    const due=nowMs+remaining;
    await c.query('UPDATE ground_units SET transition_at=$2 WHERE id=$1',[unit.id,new Date(due)]);
    await changeClock(c,unit.id,due,'impound');
  }
}

/** Diplomacy calls this from the same transaction that revoked access.
 * No newly hostile allied unit gets a round of free fire. */
export async function refreshAllyUnits(
  c: pg.PoolClient, players: string[], nowMs = gameNow(), worlds?: string[],
) {
  const held = worlds ?? (await lockDiplomaticGround(c, players)).worlds;
  const { rows } = await c.query(
    `SELECT u.id,u.body_id,u.owner_id ${visitingUnits} ORDER BY u.body_id,u.id`, [players],
  );
  requireHeld(rows.map(row => row.body_id), held);
  for (const candidate of rows) {
    if (await mayInstallAlly(c, candidate.body_id, candidate.owner_id)) continue;
    // The world is already held. Take the unit before choosing a destination.
    // Recheck both the deployment and its permission after a possible wait.
    const unit = await unitAt(c, candidate.body_id, candidate.id);
    if (!unit || unit.host === unit.owner_id || unit.owner_id !== candidate.owner_id
        || !['installing', 'installed', 'returning'].includes(unit.status)
        || await mayInstallAlly(c, unit.body_id, unit.owner_id)) continue;
    if (unit.status === 'installing') {
      await c.query("UPDATE ground_units SET posture='hold' WHERE id=$1", [unit.id]);
      await returnToReserve(c, unit);
      continue;
    }
    await impound(c, unit, nowMs);
  }
}

export async function changeUnit(
  c: pg.PoolClient, playerId: string, bodyId: string, unitId: string,
  direction: 'install' | 'withdraw' | 'evict', nowMs: number,
) {
  const unit = await unitAt(c, bodyId, unitId);
  if (!unit || (direction === 'evict' ? unit.host !== playerId : unit.owner_id !== playerId)) {
    throw new CommandError('not_found', notices.noMatchingVehicleUnderCommand);
  }
  await assertOffSiege(c, bodyId);
  await requireWorldService(c,bodyId,'garrison');
  if (direction === 'evict') {
    if (unit.owner_id === playerId || unit.status !== 'installed') {
      throw new CommandError('forbidden', notices.installedGuestUnitBeEvicted);
    }
    await impound(c, unit, nowMs);
    return;
  }
  const { assertUnitUnlisted } = await import('./exchange.js');
  await assertUnitUnlisted(c, unitId);
  const permission = unit.host === playerId || await mayInstallAlly(c, bodyId, playerId);
  if (!permission) throw new CommandError('forbidden', notices.hostNotGrantedGarrisonRights);
  const slots = await groundSlots(c, bodyId);
  if (slots.transitions >= UNIT_INSTALL_CONCURRENCY) {
    throw new CommandError('not_available', notices.allDeploymentTeamsAreBusy);
  }
  let hours = UNIT_INSTALL_HOURS;
  if (direction === 'install') {
    if (unit.status !== 'stored') throw new CommandError('not_available', notices.chooseStoredUnitDeploy);
    if (slots.occupied + unitStats(unit.unit_key, unit.level).slots > slots.slots) {
      throw new CommandError('not_available', notices.areTooFewGarrisonSlots);
    }
    if (unit.warehouse_id) hours = UNIT_DEPLOY_MINUTES[unit.size as VehicleSize] / 60 / await serviceRateOf(c, bodyId, 'warehouse', unit.warehouse_id);
    await c.query(
      "UPDATE ground_units SET status='installing',transition_at=$2 WHERE id=$1",
      [unit.id, new Date(nowMs + gameHoursMs(hours))],
    );
  } else {
    if (unit.status !== 'installed') throw new CommandError('not_available', notices.chooseInstalledUnitWithdraw);
    const place = await freeGroundPosition(c, bodyId, unit.size, unit.host === playerId);
    if (!place) throw new CommandError('not_available',
      unit.host === playerId ? notices.vehicleStorageFull : notices.noGuestVehicleSpace);
    await c.query(
      "UPDATE ground_units SET status='returning',transition_at=$2,warehouse_id=$3 WHERE id=$1",
      [unit.id, new Date(nowMs + gameHoursMs(hours)), place.id],
    );
  }
  await changeClock(c, unitId, nowMs + gameHoursMs(hours), 'deploy');
}

export async function groundPolicy(
  c: pg.PoolClient, playerId: string, bodyId: string, unitId: string,
  posture: GroundPosture, priority: CombatPriority, nowMs: number,
) {
  const unit = await unitAt(c, bodyId, unitId);
  if (!unit || unit.owner_id !== playerId || unit.status !== 'installed') {
    throw new CommandError('not_available', notices.ownInstalledUnitsAcceptOrders);
  }
  if(unit.host===playerId)await requireWorldService(c,bodyId,'garrison',true);
  if (unit.host !== playerId && !(await mayInstallAlly(c, bodyId, playerId))) {
    throw new CommandError('forbidden', notices.garrisonRightsExpired);
  }
  await c.query('UPDATE ground_units SET posture=$2,priority=$3 WHERE id=$1', [unitId, posture, priority]);
  if(posture==='hold') await c.query('DELETE FROM combat_screen_orders WHERE unit_id=$1',[unitId]);
  if (unit.powered && (posture === 'unknown' || posture === 'all')) {
    const { watchGarrison } = await import('./combatWatch.js');
    await watchGarrison(c, bodyId, nowMs);
  }
}

async function returnToReserve(c: pg.PoolClient, unit: GroundRow) {
  // Remove a reservation before choosing the final balance. Damage to a
  // warehouse during the wait must never silently discard the vehicle.
  await c.query(
    `UPDATE ground_units SET status='escrow',warehouse_id=NULL,transition_at=NULL,
        powered=false,service_at=NULL WHERE id=$1`, [unit.id],
  );
  const place = await freeGroundPosition(c, unit.body_id, unit.size, unit.host === unit.owner_id);
  if (place) {
    await c.query("UPDATE ground_units SET status='stored',warehouse_id=$2 WHERE id=$1", [unit.id, place.id]);
  }
  return place;
}

async function finishWithdrawal(c: pg.PoolClient, unit: GroundRow, nowMs: number) {
  const place = await returnToReserve(c, unit);
  await reportCombat(c, [unit.owner_id, unit.host], {
    incident: unit.id, when: nowMs, kind: 'ground', title: `Withdrawal · ${unit.world}`,
    detail: place ? 'Vehicle returned to local storage.' : 'Storage full. Dock a carrier to collect this vehicle.',
  });
}

export async function onGroundEdge(c: pg.PoolClient, event: GameEvent) {
  if (event.payload.phase === 'build') return completeUnit(c, event);
  const unitId = String(event.payload.unitId ?? '');
  const nowMs = event.dueAt.getTime();
  if (!unitId) return;
  const { rows } = await c.query('SELECT body_id FROM ground_units WHERE id=$1', [unitId]);
  if (!rows[0]?.body_id) return;
  const unit = await unitAt(c, rows[0].body_id, unitId);
  if (!unit) return;
  const ready = Number(event.payload.ready);
  if (event.payload.phase === 'service') {
    if (!unit.service_at || combatMs(unit.service_at) !== ready || nowMs < ready
        || !['installed','returning','impounded'].includes(unit.status)) return;
    await payGroundService(c, unit, nowMs);
    if (unit.status === 'installed' && !unit.powered && ['unknown','all'].includes(unit.posture)) {
      const { watchGarrison } = await import('./combatWatch.js');
      await watchGarrison(c, unit.body_id, nowMs);
    }
    return;
  }
  if (event.payload.phase === 'impound' && unit.status === 'impounded' && !unit.transition_at) {
    if (await deferSiegeEvent(c, event, unit.body_id)) return;
    const due = nowMs + gameHoursMs(COMBAT.impoundHours);
    await c.query('UPDATE ground_units SET transition_at=$2 WHERE id=$1', [unit.id, new Date(due)]);
    await changeClock(c, unit.id, due, 'impound');
    return;
  }
  if (!unit.transition_at || combatMs(unit.transition_at) !== ready || nowMs < ready) return;
  if (await deferSiegeEvent(c, event, unit.body_id)) return;
  if (event.payload.phase === 'impound' && unit.status === 'impounded') {
    return finishWithdrawal(c, unit, nowMs);
  }
  if (event.payload.phase !== 'deploy') return;
  if (unit.status === 'returning') return finishWithdrawal(c, unit, nowMs);
  if (unit.status !== 'installing') return;
  if (unit.host !== unit.owner_id && !(await mayInstallAlly(c, unit.body_id, unit.owner_id))) {
    await returnToReserve(c, unit);
    return;
  }
  const slots = await groundSlots(c, unit.body_id);
  if (slots.occupied > slots.slots) {
    const place = await returnToReserve(c, unit);
    await reportCombat(c, [unit.owner_id], {
      incident: unit.id, when: nowMs, kind: 'cancel',
      title: `Deployment canceled · ${unit.world}`, detail: place
        ? 'Garrison capacity fell. The vehicle remains in private storage.'
        : 'Storage full. Dock a carrier to collect this vehicle.',
    });
    return;
  }
  await c.query(
    "UPDATE ground_units SET status='installed',transition_at=NULL,warehouse_id=NULL WHERE id=$1", [unit.id],
  );
  await payGroundService(c, unit, nowMs);
  if (['unknown','all'].includes(unit.posture)) {
    const { watchGarrison } = await import('./combatWatch.js');
    await watchGarrison(c, unit.body_id, nowMs);
  }
}

/** Extinction leaves inert local collection rights. A stellar explosion
 * consumes the site and its goods. No forgotten timer can rearm a ruin. */
export async function abandonGround(
  c: pg.PoolClient, bodyId: string, nowMs: number, annihilated: boolean,
) {
  const { loseGround } = await import('./groundSettlement.js');
  const casualties = await loseGround(c,bodyId,nowMs);
  const { rows: owners } = await c.query(
    `SELECT owner_id FROM ground_units WHERE body_id=$1
     UNION SELECT owner_id FROM combat_operations WHERE body_id=$1
     UNION SELECT defender_id FROM combat_operations WHERE body_id=$1
     UNION SELECT initiator_id FROM combat_engagements WHERE body_id=$1
     UNION SELECT defender_id FROM combat_engagements WHERE body_id=$1`, [bodyId],
  );
  if (!annihilated) {
    const { rows: leaving } = await c.query(
      `UPDATE ships SET status='hovering',docked_body_id=NULL,docked_at=NULL,hover_body_id=$1
         WHERE id IN (SELECT actor_id FROM combat_operations WHERE body_id=$1)
           AND status='docked' AND docked_body_id=$1 RETURNING *`, [bodyId],
    );
    for (const ship of leaving) {
      await surfaceStrike(c, ship, 'takeoff', nowMs);
      await rebaseShipDrain(c, ship, nowMs, 'tank');
    }
  }
  await c.query('DELETE FROM combat_operations WHERE body_id=$1', [bodyId]);
  await c.query('DELETE FROM combat_engagements WHERE body_id=$1', [bodyId]);
  await c.query('DELETE FROM unit_queue WHERE district_id IN (SELECT id FROM buildings WHERE body_id=$1)', [bodyId]);
  if (annihilated) await c.query('DELETE FROM ground_units WHERE body_id=$1', [bodyId]);
  else await c.query(
    `UPDATE ground_units SET status='escrow',warehouse_id=NULL,powered=false,service_at=NULL,
       transition_at=NULL,posture='hold' WHERE body_id=$1`, [bodyId],
  );
  await reportCombat(c, owners.map((o) => o.owner_id), {
    incident: bodyId, when: nowMs, kind: 'cancel', title: 'Ground command lost',
    detail: annihilated ? 'The blast destroyed the entire garrison.' : 'The colony fell silent. All local weapons are offline.',
  });
  return casualties;
}
