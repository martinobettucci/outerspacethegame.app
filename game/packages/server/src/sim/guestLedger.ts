/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { burnFreight } from '../bourse/deadlines.js';
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { loseOfficers } from '../observatory/business.js';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import type pg from 'pg';
import {
  FOOD_RESOURCES,
  POP_NEEDS_PER_1000_PER_DAY,
  OXYGEN_PER_1000_PER_DAY,
  OXYGEN_RATION_RATIO,
  limitingReserve,
  survivalDrainMult,
} from '@atg/shared';
import { separateHull } from '../services/combatDamage.js';
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { shipPosition } from '../services/ships.js';
import { formation, onStationHp } from './convoy.js';
import { type GameEvent } from './events.js';
import {
  cryoStasisActive,
  evalShipFuel,
  evalShipSurvival,
  hoverFuelDue,
  rebaseShipDrain,
  shipRation,
  storeSnapshot,
  type ShipRow,
} from './shipDrain.js';

type Point = { x: number; y: number };

/** All crew loss at sea creates the same recoverable physical wreck. */
export async function leaveWreck(
  client: pg.PoolClient,
  event: GameEvent,
  ship: ShipRow,
  dead: Date,
  point: Point,
  hp: number,
) {
  const shipId = ship.id;
  const nowMs = dead.getTime();
  const fuel = evalShipFuel(ship, nowMs);
  const survival = storeSnapshot(ship, evalShipSurvival(ship, nowMs));
  // Subsequent recovery must not resurrect the leg or the resources
  // already spent. Other typed tanks and any spare oxygen stay aboard.
  await burnFreight(client, shipId, nowMs);
  await separateHull(client, ship, point, nowMs);
  await loseOfficers(client,nowMs,'ship',shipId,'life_support');
  await client.query(
    `UPDATE ships SET status='derelict',owner_id=NULL,auto_trade='[]',
        x=$3,y=$4,origin_x=NULL,origin_y=NULL,dest_x=NULL,dest_y=NULL,
        departed_at=NULL,arrives_at=NULL,dest_body_id=NULL,flight_leg=NULL,docked_body_id=NULL,docked_at=NULL,
        fuel=$5,fuel_as_of=$2,fuel_rate_u_per_day=0,
        survival=$6,survival_as_of=$2,survival_rate_t_per_day=0,
        hull_hp=$7,hull_as_of=$2,hull_wear_hp_per_day=0,hull_kinetic_hp_per_day=0,
        installing_item=NULL,install_started_at=NULL
       WHERE id=$1`,
    [shipId, dead, point.x, point.y, { ...ship.fuel, [fuel.type]: fuel.units }, survival, hp],
  );
  await client.query(
    `DELETE FROM events WHERE processed_at IS NULL AND id<>$2
       AND kind IN ('survival_low','survival_out','ship_fuel_out','ship_arrival','auto_trade_check','hull_repaired','debris_loss','item_installed','item_uninstalled')
       AND payload->>'shipId'=$1`,
    [shipId, event.id],
  );
}

/** Run after resident demand. Draw a complete meal from one source only.
 * A short carrier ration leaves the entire partial quantity in the hold. */
export async function serveGuests(
  client: pg.PoolClient,
  event: GameEvent,
  host: ShipRow,
  stock: Record<string, number>,
) {
  const nowMs = event.dueAt.getTime();
  const guests = await formation(client, host);
  if (!guests.length) return false;
  const { rows: counts } = await client.query(
    `SELECT bound_host_id AS id,count(*)::int AS count FROM npcs WHERE bound_host_type='ship'
     AND bound_host_id=ANY($1::uuid[]) GROUP BY bound_host_id`,
    [guests.map((g) => g.id)],
  );
  const crew = new Map(counts.map((r) => [r.id, Number(r.count)]));
  const point = shipPosition(host as Parameters<typeof shipPosition>[0], nowMs);
  let attached = 0;
  for (const g of guests) {
    const people = crew.get(g.id) ?? 0;
    if (people > 0 && !cryoStasisActive(g, nowMs)) {
      const diners = (people * survivalDrainMult(g.accessories ?? [])) / 1000;
      const food = diners * POP_NEEDS_PER_1000_PER_DAY.food;
      const water = diners * POP_NEEDS_PER_1000_PER_DAY.water;
      const oxygen = diners * OXYGEN_PER_1000_PER_DAY;
      if (
        FOOD_RESOURCES.reduce((m, k) => m + (stock[k] ?? 0), 0) + 1e-9 >= food &&
        (stock.water ?? 0) + 1e-9 >= water &&
        (stock.oxygen ?? 0) + 1e-9 >= oxygen
      ) {
        let left = food;
        for (const k of FOOD_RESOURCES) {
          const debit = Math.min(stock[k] ?? 0, left);
          if (debit > 0) {
            stock[k] = stock[k]! - debit;
            left -= debit;
          }
        }
        stock.water = Math.max(0, stock.water! - water);
        stock.oxygen = Math.max(0, stock.oxygen! - oxygen);
      } else {
        const stores = evalShipSurvival(g, nowMs);
        const ration = shipRation({ ...g, follow_ship_id: null, status: 'idle' }, people, nowMs);
        const enough = limitingReserve(stores).amount > ration + 1e-12;
        g.survival = storeSnapshot(g, {
          food: Math.max(0, stores.food - ration),
          water: Math.max(0, stores.water - ration),
          oxygen: stores.oxygen == null ? null : Math.max(0, stores.oxygen - ration * OXYGEN_RATION_RATIO),
          ratePerDay: 0,
        });
        g.survival_as_of = event.dueAt;
        g.survival_rate_t_per_day = 0;
        if (!enough) {
          const hp = await onStationHp(client, g, host, nowMs, point);
          if (hp > 0) await leaveWreck(client, event, g, event.dueAt, point, hp);
          continue;
        }
        await client.query(
          'UPDATE ships SET survival=$2,survival_as_of=$3,survival_rate_t_per_day=0 WHERE id=$1',
          [g.id, g.survival, event.dueAt],
        );
      }
    }
    if (g.status === 'hovering') {
      const due = await hoverFuelDue(client, { ...g, ...point });
      const type = g.engine_type ?? 'cold';
      const k = 'fuel_' + type;
      if (due > 0) {
        if ((stock[k] ?? 0) + 1e-9 >= due) stock[k] = Math.max(0, stock[k]! - due);
        else if (people > 0) {
          // An uncrewed overflow hull still awaits its first appointment.
          const left = Math.max(0, evalShipFuel(g, nowMs).units - due);
          const fuel = { ...g.fuel, [type]: left };
          if (left <= 1e-9) {
            const hp = await onStationHp(client, g, host, nowMs, point);
            if (hp <= 0) continue;
            const {
              rows: [stranded],
            } = await client.query(
              `UPDATE ships SET status='stranded',follow_ship_id=NULL,hover_body_id=NULL,x=$2,y=$3,
              fuel=$4,fuel_rate_u_per_day=0,fuel_as_of=$5,hull_hp=$6,hull_as_of=$5,hull_wear_hp_per_day=0,hull_kinetic_hp_per_day=0
               WHERE id=$1 RETURNING *`,
              [g.id, point.x, point.y, fuel, event.dueAt, hp],
            );
            await rebaseShipDrain(client, stranded, nowMs, 'none', { checkLowNow: true });
            continue;
          }
          await client.query('UPDATE ships SET fuel=$2,fuel_as_of=$3,fuel_rate_u_per_day=0 WHERE id=$1', [
            g.id,
            fuel,
            event.dueAt,
          ]);
        }
      }
    }
    attached++;
  }
  return attached > 0;
}
