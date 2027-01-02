/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-52 | docs/FLIGHT.md §12 | docs/DAT.md §14.150 (a wreck settles its converters) */
/** @spec docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { burnFreight } from '../bourse/deadlines.js';
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { loseOfficers } from '../observatory/business.js';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import type pg from 'pg';
import {
  crewOutlook,
  conversionOf,
  crewSize,
  emptyWatch,
  FOOD_VALUE,
  hostMenus,
  lineStoresClosed,
  NEED_RESOURCE,
  storesAfter,
  TABLE_ORDER,
  type Diner,
  type FoodId,
  type NeedKey,
  type ResourceId,
  type Watch,
} from '@atg/shared';
import type { Taken } from './aboard.js';
import { separateHull } from '../services/combatDamage.js';
import { settleConversion, type ConversionState } from '../services/conversions.js';
import { config } from '../config.js';
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { shipPosition } from '../services/ships.js';
import { formation, onStationHp } from './convoy.js';
import { type GameEvent } from './events.js';
import {
  cryoStasisActive,
  evalShipFuel, evaluatedSlots,
  evalShipSurvival,
  hoverFuelDue,
  rebaseShipDrain,
  readCrews,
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
  // A converter at work has changed the hold, the tank and the hull since its
  // last settlement. A batch leaves its unused inputs in the hold.
  const running = Object.entries((ship.conversions ?? {}) as Record<string, ConversionState>)
    .filter(([key, state]) => conversionOf(key)?.mode === 'continuous' && state.runPct > 0);
  if (running.length) {
    // A repair starts from the hull that the loss found, which the caller may
    // not have written in this object. The settlement stops at the maximum.
    Object.assign(ship, { hull_hp: hp, hull_as_of: dead });
    for (const [key] of running) await settleConversion(client, ship, key, nowMs, config.TIME_SCALE);
    hp = ship.hull_hp;
  }
  // The real quantity of every grade: the trip burned only the way it flew.
  const fuel = evaluatedSlots(ship, nowMs);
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
        survival=$6,survival_as_of=$2,survival_watch=NULL,
        hull_hp=$7,hull_as_of=$2,hull_wear_hp_per_day=0,hull_kinetic_hp_per_day=0,
        installing_item=NULL,install_started_at=NULL,conversions='{}'
       WHERE id=$1`,
    [shipId, dead, point.x, point.y, fuel, survival, hp],
  );
  await client.query(
    `DELETE FROM events WHERE processed_at IS NULL AND id<>$2
       AND kind IN ('survival_low','survival_out','crew_watch','ship_fuel_out','ship_arrival','auto_trade_check','hull_repaired','debris_loss','item_installed','item_uninstalled','conversion_edge')
       AND payload->>'shipId'=$1`,
    [shipId, event.id],
  );
}

/** One day of meals from a carrier's stock, in the order of the table. A people
 * is served whole or not at all, and the peoples left out are returned: they eat
 * from their own hull. */
export function serveTable(stock: Record<string, number>, ration: Watch, note?: Taken): Watch {
  const own = { ...ration };
  const held = (key: string) => Math.max(0, stock[key] ?? 0);
  for (const { people, menu: rank } of TABLE_ORDER) {
    if (!(own[people] > 0)) continue;
    const { foods, courses } = hostMenus(people, own[people], true)[rank]!;
    const worth = (food: FoodId) => FOOD_VALUE[food][people as Diner];
    const laid = (kind: NeedKey) => (kind === 'food'
      ? foods.reduce((meals, food) => meals + held(food) * worth(food), 0) : held(NEED_RESOURCE[kind]));
    if (!courses.every(({ kind, tonnes }) => laid(kind) + 1e-9 >= tonnes)) continue;
    const debit = (key: ResourceId, tonnes: number) => {
      const taken = Math.min(held(key), tonnes);
      if (!(taken > 0)) return 0;
      stock[key] = held(key) - taken;
      note?.(key, taken, people);
      return taken;
    };
    for (const { kind, tonnes } of courses) {
      if (kind !== 'food') { debit(NEED_RESOURCE[kind], tonnes); continue; }
      let meals = tonnes;
      for (const food of foods) if (meals > 1e-12) meals -= debit(food, meals / worth(food)) * worth(food);
    }
    own[people] = 0;
  }
  return own;
}

/** The meals of one ship for a day, then what its own reserves must still give.
 * Null when nobody eats. `lost` says that this day is its last. */
export function guestMeal(
  guest: ShipRow, crew: Watch, stock: Record<string, number>, nowMs: number, taken?: Taken,
) {
  const ration = shipRation({ ...guest, follow_ship_id: null, status: 'idle' }, crew, nowMs);
  const own = ration && serveTable(stock, ration, taken);
  if (!own || crewSize(own) <= 0) return null;
  const stores = evalShipSurvival(guest, nowMs);
  const { lossDays } = crewOutlook(stores, own);
  const left = storesAfter(stores, own, 1);
  return { left: { ...left, oxygen: stores.oxygen === null ? null : left.oxygen },
    lost: lossDays !== null && lossDays <= 1 + 1e-9 };
}

/** A day of escort fuel, taken from the carrier whole or not at all. */
export async function escortFuel(
  client: pg.PoolClient, guest: ShipRow, point: Point, stock: Record<string, number>,
) {
  const due = await hoverFuelDue(client, { ...guest, ...point });
  const type: string = guest.engine_type ?? 'cold';
  const resource = ('fuel_' + type) as ResourceId;
  const paid = due > 0 && (stock[resource] ?? 0) + 1e-9 >= due;
  if (paid) stock[resource] = Math.max(0, stock[resource]! - due);
  return { due, type, resource, paid };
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
  const crews = await readCrews(client, guests.map((g) => g.id));
  const point = shipPosition(host as Parameters<typeof shipPosition>[0], nowMs);
  let attached = 0;
  for (const g of guests) {
    const crew = crews.get(g.id) ?? emptyWatch();
    // The compulsory surprise day protects the guests too, including a
    // docked hull with no individual flight. Escort fuel is still due.
    const stop = host.line_course?.held;
    const meal = lineStoresClosed(stop, nowMs) ? null : guestMeal(g, crew, stock, nowMs);
    if (meal) {
      g.survival = storeSnapshot(g, meal.left);
      g.survival_as_of = event.dueAt;
      g.survival_watch = null;
      if (meal.lost) {
        const hp = await onStationHp(client, g, host, nowMs, point);
        if (hp > 0) await leaveWreck(client, event, g, event.dueAt, point, hp);
        continue;
      }
      await client.query(
        'UPDATE ships SET survival=$2,survival_as_of=$3,survival_watch=NULL WHERE id=$1',
        [g.id, g.survival, event.dueAt],
      );
    }
    if (g.status === 'hovering') {
      const { due, type, paid } = await escortFuel(client, g, point, stock);
      if (due > 0 && !paid && crewSize(crew) > 0) {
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
    attached++;
  }
  return attached > 0;
}
