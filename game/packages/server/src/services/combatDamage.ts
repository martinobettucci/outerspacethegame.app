/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import { recomputePlanetRates } from '../sim/rebase.js';
import { settleStore, settleShipWorks } from './shipWorks.js';
import { leaveParking } from './portLedger.js';
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
import { keepRetoolMark } from './retool.js';
import { takenBy } from './demolitionAccount.js';
import { workOf } from './works.js';
/** @spec docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O6-73 | docs/DAT.md §14.100 */
import { settleWorld } from '../sim/lossSettlement.js';
import { lockFleets } from './hullLocks.js';
import { refreshTracking } from './pursuitWatch.js';
import { burnFreight } from '../bourse/deadlines.js';
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import {hullLoss} from '../observatory/materiel.js';
import {display,stored} from '../observatory/clocks.js';
import {transition} from '../observatory/journal.js';
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { loseOfficers } from '../observatory/business.js';
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { scheduleLoss } from '../sim/stoppedHazards.js';
import { settleClimate } from '../services/civilEngineering.js';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import {formation,arriveInFormation} from '../sim/convoy.js';
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §3–§5 | docs/DESIGN_GUIDE.md §6/§9.2/§10.2–§10.4 | docs/MANUAL_PLAN.md §6 */
import {
  ARTIFICIAL_LAND, battleFragments, splitBattleCargo,
  BUILDINGS, COMBAT, GEAR, HULLS, PROBE, unitBuildCost, type BuildingKey, type CostBundle, type Vec2,
} from '@atg/shared';
import type pg from 'pg';
import { evalShipHull, rebaseShipDrain, type ShipRow } from '../sim/shipDrain.js';
import { releaseHarvest } from './harvest.js';
import { depositJunkAt, releaseClaim } from './junk.js';
import { releaseWreck } from '../sim/claimLinks.js';
import { voidExchangeBuilding } from './exchange.js';
import { DEMOLISH_REFUND_RATIO } from '@atg/shared';
import { closeAboard, closeProductionAt } from './workOrders.js';
import { reportCombat, type SalvoSubject } from './combatReports.js';

export function physicalMass(bundle?: CostBundle | Record<string, number>) {
  return Object.values(bundle ?? {}).reduce<number>((mass, tons) => mass + Math.max(0, Number(tons ?? 0)), 0);
}

async function hullMass(c: pg.PoolClient, ship: ShipRow) {
  const frame = HULLS[`${ship.hull_category}_${ship.hull_size}` as keyof typeof HULLS];
  let tons = physicalMass(frame?.buildCost);
  if (ship.hull_category === 'probe') {
    tons = physicalMass(PROBE.buildCost);
    if (ship.probe_level >= 2) tons += physicalMass(PROBE.l2Surcost);
    if (ship.probe_level >= 3) tons += physicalMass(PROBE.l3Surcost);
  }
  tons += physicalMass(ship.cargo) + physicalMass(ship.crusader_stock);
  for (const key of ship.item_cargo ?? []) tons += physicalMass(GEAR[key]?.fabricationCost);
  for (const [key, count] of Object.entries(ship.crusader_items ?? {})) {
    tons += Number(count) * physicalMass(GEAR[key]?.fabricationCost);
  }
  const { rows } = await c.query('SELECT unit_key,level FROM ground_units WHERE ship_id=$1', [ship.id]);
  for (const unit of rows) tons += physicalMass(unitBuildCost(unit.unit_key, unit.level));
  return tons;
}

/** Release flight-dependent links before deleting or transferring title.
 * A carrier's escorts keep their own inventory, crew and location. */
export async function separateHull(c: pg.PoolClient, ship: ShipRow, point: Vec2, nowMs: number) {
  if (ship.crusader_infra || Object.values(ship.conversions ?? {}).some((state: any) => state?.workId)) {
    await settleStore(c, ship, nowMs);
    await closeAboard(c, ship.id);
  }
  if (ship.installing_item || ship.docked_body_id) {
    const { rows } = await c.query('SELECT * FROM works WHERE target_ship_id=$1 AND closed_at IS NULL', [ship.id]);
    for (const w of rows) {
      const settle = () => w.body_id ? recomputePlanetRates(c, w.body_id, nowMs) : settleShipWorks(c, w.ship_id, nowMs);
      await settle();
      await c.query('DELETE FROM works WHERE id=$1 AND closed_at IS NULL', [w.id]);
      await settle();
    }
  }
  if(ship.crusader_infra){
    // Materialise every escort's path exactly once before clearing the link.
    await arriveInFormation(c,ship,await formation(c,ship),nowMs,point);
  }
  if (ship.harvesting_star_id) await releaseHarvest(c, ship, nowMs,'event');
  if (ship.claiming_target_id) await releaseClaim(c, ship);
  const { rows: probes } = await c.query(
    `UPDATE ships SET transfer_target_id=NULL,transfer_fuel_type=NULL,transfer_units=NULL,transfer_started_at=NULL
      WHERE transfer_target_id=$1 OR (id=$1 AND transfer_target_id IS NOT NULL) RETURNING *`, [ship.id],
  );
  for (const probe of probes) {
    await c.query(
      "DELETE FROM events WHERE processed_at IS NULL AND kind='fuel_transfer_complete' AND payload->>'probeId'=$1",
      [probe.id],
    );
    if (probe.id !== ship.id && ['idle','hovering'].includes(probe.status)) {
      await rebaseShipDrain(c, probe, nowMs, 'tank');
    }
  }
  const { rows: followers } = await c.query(
    `UPDATE ships SET follow_ship_id=NULL,status='idle',hover_body_id=NULL,docked_body_id=NULL,
       docked_at=NULL,x=$2,y=$3,installing_item=NULL,install_started_at=NULL
       WHERE follow_ship_id=$1 RETURNING *`, [ship.id, point.x, point.y],
  );
  if (followers.length) {
    // The host and the reserved installation stock vanished together.
    // A later order for the same module must not inherit the earlier timer.
    await c.query(
      `DELETE FROM events WHERE processed_at IS NULL AND kind IN ('item_installed','item_uninstalled')
         AND payload->>'shipId'=ANY($1::text[])`, [followers.map((child) => child.id)],
    );
    for (const child of followers) await rebaseShipDrain(c, child, nowMs, 'tank');
  }
  if (ship.follow_ship_id) {
    await c.query(
      `UPDATE ships SET follow_ship_id=NULL,status='idle',hover_body_id=NULL,docked_body_id=NULL,
           docked_at=NULL,x=$2,y=$3 WHERE id=$1`, [ship.id, point.x, point.y],
    );
  }
}

export async function damageHull(c: pg.PoolClient, shipId: string, remaining: number, nowMs: number) {
  const { rows: [ship] } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [shipId]);
  if (!ship) return;
  const { net, kinetic } = evalShipHull(ship, nowMs);
  await c.query(`UPDATE ships SET hull_hp=$2,hull_as_of=$3,hull_wear_hp_per_day=$4,hull_kinetic_hp_per_day=$5
    WHERE id=$1`, [shipId, remaining, new Date(nowMs), net, kinetic]);
  if (kinetic) await scheduleLoss(c, ship, remaining, net, kinetic, nowMs);
}

export async function destroyShip(
  c: pg.PoolClient, target: ShipRow, point: Vec2, nowMs: number,
  cause: 'combat' | 'nova' | 'wear' = 'combat', aggressor?: { ship: string; owner: string },
  receipt?: Pick<SalvoSubject, 'floating'>,
) {
  if (target.hull_category === 'personal') return 0;
  await lockFleets(c, () => [target.id]);
  // The targeting fix may precede a repair, a breach or a transfer.
  const { rows: [ship] } = await c.query<ShipRow>(
    "SELECT * FROM ships WHERE id=$1 AND status<>'cargo' FOR UPDATE", [target.id],
  );
  if (!ship || ship.hull_category === 'personal') return 0;
  await settleStore(c, ship, nowMs);
  // One debris field at the carrier position. A packed hull cannot own
  // freight itself, and has no separate wreck or independent trajectory.
  const { rows: packed } = await c.query<ShipRow>(
    'SELECT * FROM ships WHERE freight_ship_id=$1 ORDER BY id FOR UPDATE', [ship.id],
  );
  // Only a battle leaves debris (GAME_BOOK §22).
  const { floating, separatedT } = splitBattleCargo(cause === 'combat' ? ship.cargo ?? {} : {});
  let debris = cause === 'combat' ? battleFragments(await hullMass(c, ship), separatedT) : 0;
  for (const hull of packed) {
    const frame = HULLS[`${hull.hull_category}_${hull.hull_size}` as keyof typeof HULLS];
    if (cause === 'combat') debris += battleFragments(physicalMass(frame.buildCost));
    await hullLoss(c, hull, nowMs, cause);
  }
  const { rows: holds } = await c.query(
    'SELECT * FROM combat_operations WHERE actor_id=$1 OR target_id=$1 FOR UPDATE', [ship.id],
  );
  for (const hold of holds) {
    await reportCombat(c, [hold.owner_id, hold.defender_id], {
      incident: hold.id, when: nowMs, kind: 'cancel',
      title: hold.kind === 'occupy' ? 'Occupation broken' : 'Boarding broken',
      detail: `${ship.name} was destroyed during the operation.`,
    });
  }
  await burnFreight(c, ship.id, nowMs);
  await hullLoss(c,ship,nowMs,cause)
  await separateHull(c, ship, point, nowMs);
  await loseOfficers(c,nowMs,'ship',ship.id,cause);
  await c.query(
    `DELETE FROM events WHERE processed_at IS NULL AND
       ((kind IN ('ship_arrival','ship_fuel_out','ship_retrieved','survival_low','survival_out','crew_watch',
          'harvest_full','nox_pull','hull_repaired','debris_loss','dock_eviction','colony_established','salvage_claimed',
          'shield_morph_complete','item_installed','item_uninstalled','conversion_edge',
          'auto_trade_check','crusader_daily','item_fabricated','ship_built','unit_built')
         AND payload->>'shipId'=$1)
        OR (kind='ship_built' AND payload->>'crusaderShipId'=$1)
        OR (kind='combat_crossing' AND payload->>'ship'=$1)
        OR (kind='combat_contact' AND (payload->>'target'=$1 OR payload->>'watcher'=$1)))`, [ship.id],
  );
  // Freight, participants, holds, manual offers and onboard work orders
  // share this hull's lifetime through their DELETE CASCADE foreign keys.
  if (ship.status === 'warehoused') {
    await leaveParking(c, ship.id, nowMs);
    await transition(c,'storage',ship.id,nowMs,{active:false});
  }
  if (ship.status === 'derelict') await releaseWreck(c, ship.id);
  await c.query('DELETE FROM ships WHERE id=$1', [ship.id]);
  await refreshTracking(c,ship.owner_id,nowMs);
  await depositJunkAt(c, point.x, point.y, debris, nowMs, aggressor, floating);
  if (receipt && Object.keys(floating).length) receipt.floating = floating;
  const supportWorld = ship.docked_body_id ?? ship.hover_body_id;
  if (supportWorld) await settleWorld(c, supportWorld, nowMs);
  return 1 + packed.length;
}

export async function destroyUnit(c: pg.PoolClient, id: string, point: Vec2, nowMs: number) {
  const { rows } = await c.query('DELETE FROM ground_units WHERE id=$1 RETURNING unit_key,level', [id]);
  const unit = rows[0];
  if (!unit) return;
  const mass = physicalMass(unitBuildCost(unit.unit_key, unit.level));
  await depositJunkAt(c, point.x, point.y, mass * COMBAT.salvageFraction, nowMs);
}

export async function destroyBuilding(c: pg.PoolClient, id: string, point: Vec2, nowMs: number) {
  const { rows } = await c.query('SELECT * FROM buildings WHERE id=$1 FOR UPDATE', [id]);
  const building = rows[0];
  if (!building) return;
  if (building.key===ARTIFICIAL_LAND) {
    // Its plots go down with it, and so does what stands on them.
    const { rows: lost } = await c.query(
      `SELECT b.id FROM buildings b JOIN bodies w ON w.id=b.body_id
        WHERE w.id=$1 AND b.tile_index>=w.tiles ORDER BY b.tile_index`, [building.body_id]);
    for (const b of lost) await destroyBuilding(c,b.id,point,nowMs);
  }
  if (building.key==='terraformer') await settleClimate(c,building.body_id,nowMs);
  if (['market','warehouse'].includes(building.key)) await voidExchangeBuilding(c, id, nowMs);
  await loseOfficers(c,nowMs,'building',id,'building');
  await closeProductionAt(c,id,nowMs);
  await c.query("DELETE FROM events WHERE processed_at IS NULL AND kind='demolition_complete' AND payload->>'buildingId'=$1",[id]);
  const watchers=building.key==='telescope'?(await c.query(`
    SELECT guest_id AS player FROM planet_shares WHERE telescope_id=$1
    UNION SELECT owner_id FROM bodies WHERE id=$2`,[id,building.body_id])).rows:[]
  // Its works are read at the instant of the loss.
  if (building.status === 'constructing') await settleWorld(c, building.body_id, nowMs);
  const work = await workOf(c, id);
  await keepRetoolMark(c, building.body_id, building.config?.lastInstantRetoolMs);
  await c.query('DELETE FROM buildings WHERE id=$1', [id]);
  for(const w of watchers)await refreshTracking(c,w.player,nowMs)
  if(building.key==='warehouse'){await display(c,building.body_id,nowMs);await stored(c,nowMs,{world:building.body_id})}
  const definition = BUILDINGS[building.key as BuildingKey];
  let mass = physicalMass(definition?.placementCost);
  for (let level = 2; level <= building.level; level++) mass += physicalMass(definition?.levelUpCost[level - 2]);
  if(building.config?.investedPaid!=null)mass=physicalMass(building.config.investedPaid);
  // @spec docs/BACKLOG.md#O5-28. The unfinished works leave what they had used.
  if(work)mass+=physicalMass(takenBy(work));
  if(building.status==='demolishing')mass*=1-DEMOLISH_REFUND_RATIO;
  if(mass>0)await depositJunkAt(c,point.x,point.y,mass*COMBAT.salvageFraction,nowMs);
  await settleWorld(c, building.body_id, nowMs);
}
