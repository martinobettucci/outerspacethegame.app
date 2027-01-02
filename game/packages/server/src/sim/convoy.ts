/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { notices } from '../messages/catalogue.js';
import type pg from 'pg';
import { legWindow } from '@atg/shared';
import { config } from '../config.js';
import { CommandError } from '../services/planets.js';
import { assertShipFree } from '../services/combatRules.js';
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { checkDeparture } from './stoppedHazards.js';
import { chargeLeg } from './legHazards.js';
import { shipPosition } from '../services/ships.js';
import { enqueue } from './events.js';
import { gameDaysToRealMs, crossingTime } from './lazy.js';
import {
  evalShipHull,
  rebaseShipHull,
  survivalOverdue,
  type ShipRow,
} from './shipDrain.js';

type Point = { x: number; y: number };

/** New and surviving guests share the one daily wake-up of a locked
 * host. A dormant ferry with zero residents may have no alarm yet. */
export async function wakeCarrier(c: pg.PoolClient, shipId: string, nowMs: number) {
  const { rowCount } = await c.query(
    "SELECT 1 FROM events WHERE kind='crusader_daily' AND processed_at IS NULL AND payload->>'shipId'=$1 LIMIT 1",
    [shipId],
  );
  if (!rowCount)
    await enqueue(
      c,
      'crusader_daily',
      crossingTime(nowMs + gameDaysToRealMs(1, config.TIME_SCALE), nowMs),
      { shipId },
    );
}

/** Lock the real attachment list for the entire transfer. */
export async function formation(c: pg.PoolClient, host: ShipRow) {
  if (!host.crusader_infra) return [];
  return (
    await c.query(
      "SELECT * FROM ships WHERE follow_ship_id=$1 AND status IN ('hovering','docked') ORDER BY id FOR UPDATE",
      [host.id],
    )
  ).rows;
}

export async function prepareConvoy(c: pg.PoolClient, host: ShipRow, nowMs: number, gate = false, inspectOnly=false) {
  const guests = await formation(c, host);
  if (gate && (host.settlers > 0 || guests.some((g) => g.settlers > 0)))
    throw new CommandError(
      'not_available',
      notices.gateExitOpensDeepSpace,
    );
  for (const guest of guests) {
    if (guest.owner_id !== host.owner_id || survivalOverdue(guest, nowMs))
      throw new CommandError('not_available', notices.checkEveryGuestDeparture);
    await assertShipFree(c, guest.id);
    if (guest.status !== 'hovering'||inspectOnly) continue;
    if (gate) throw new CommandError('not_available', notices.exteriorEscortsBerthOrCross);
    // Stop charging the field at the origin. On separation or arrival the
    // path is billed to this escort with its own shields and armour.
    // On a turn the host is already under way, far from that field.
    if (host.status !== 'transit') await checkDeparture(c, guest, nowMs);
    await rebaseShipHull(c, { ...guest, status: 'transit' }, nowMs);
  }
  return guests;
}

export async function onStationHp(
  c: pg.PoolClient,
  guest: ShipRow,
  host: ShipRow,
  nowMs: number,
  _point: Point,
  fromMs = 0,
): Promise<number> {
  if (guest.status !== 'hovering' || host.status !== 'transit' || !host.departed_at || !host.arrives_at)
    return evalShipHull(guest, nowMs).hp;
  const start = Math.max(
    new Date(host.departed_at).getTime(),
    guest.created_at ? new Date(guest.created_at).getTime() : 0,
  );
  const from = shipPosition(host as Parameters<typeof shipPosition>[0], start);
  return chargeLeg(
    c,
    {
      ...guest,
      status: 'transit',
      origin_x: from.x,
      origin_y: from.y,
      dest_x: host.dest_x,
      dest_y: host.dest_y,
      host_departed_ms: new Date(host.departed_at).getTime(),
      departed_at: new Date(start),
      arrives_at: host.arrives_at,
      flight_leg: {
        bends: legWindow(
          new Date(host.departed_at).getTime(), new Date(host.arrives_at).getTime(), host.flight_leg?.bends,
          start, new Date(host.arrives_at).getTime(),
        ),
      },
    },
    Math.max(start, fromMs),
    nowMs,
  );
}

export async function arriveInFormation(
  c: pg.PoolClient,
  host: ShipRow,
  guests: ShipRow[],
  nowMs: number,
  point: Point,
) {
  for (const guest of guests) {
    const hp = await onStationHp(c, guest, host, nowMs, point);
    const {
      rows: [fresh],
    } = await c.query(
      `UPDATE ships SET x=$2,y=$3,hull_hp=$4,hull_wear_hp_per_day=0,hull_kinetic_hp_per_day=0,hull_as_of=$5
         WHERE id=$1 AND follow_ship_id=$6 RETURNING *`,
      [guest.id, point.x, point.y, hp, new Date(nowMs), host.id],
    );
    if (fresh && fresh.status === 'hovering') await rebaseShipHull(c, fresh, nowMs);
  }
}
