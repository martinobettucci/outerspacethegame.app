/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O1-65 | docs/GAME_BOOK.md §4 | docs/COMBAT.md §15 | docs/DAT.md §14.81 */
/** @spec docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
import type pg from 'pg';
import { combatDistance, hullRadar, RADAR_STATUSES, telescopeRangePc, type ShipContact, type ThreatRecord, type Vec2 } from '@atg/shared';
import { hullPoint, hullRows, exposed, type Fighter } from './combatHulls.js';
import type { ShipRow } from '../sim/shipDrain.js';
import { combatMs, type CombatReader } from './combatRules.js';
import { rateSql } from './serviceRates.js';

export type Scope = Vec2 & {
  radius: number;
  level: ShipContact['tier'];
  motion?: ShipRow;
  vessel?: { id: string; name: string };
};

/** A direct share of the planet is not a share of its telescope.
 * A local scanner never promotes a visitor to an L3 manifest. */
export async function instruments(c: CombatReader, playerId: string, nowMs: number): Promise<Scope[]> {
  const { rows } = await c.query(
    `SELECT b.x,b.y,coalesce(max(t.level),0)::int AS level,${rateSql('b','telescope')} AS rate FROM bodies b LEFT JOIN buildings t
         ON b.id=t.body_id AND t.key='telescope' AND t.status='active'
       WHERE b.owner_id=$1 AND b.body_type='planet' GROUP BY b.id
     UNION ALL SELECT b.x,b.y,t.level,${rateSql('b','telescope')} FROM active_planet_shares sh
       JOIN bodies b ON b.id=sh.body_id JOIN buildings t ON t.id=sh.telescope_id
       WHERE sh.guest_id=$1 AND sh.kind='telescope'`,
    [playerId],
  );
  const scopes: Scope[] = rows.map((s) => ({
    x: s.x,
    y: s.y,
    radius: telescopeRangePc(s.level, s.rate),
    level: s.level,
  }));
  const ships = await hullRows(
    c,
    `s.owner_id=$1
    AND (s.follow_ship_id IS NULL OR s.status<>'docked')
    AND (s.hull_category<>'personal' OR s.meeting_id IS NULL)
    AND s.status=ANY($2::text[])`,
    [playerId, RADAR_STATUSES],
  );
  for (const row of ships) {
    const { radiusPc, telescopeLevel } = hullRadar({
      hullCategory: row.hull_category,
      probeLevel: row.probe_level,
      accessories: row.accessories,
    });
    scopes.push({
      ...hullPoint(row, nowMs),
      vessel: { id: row.id, name: row.name },
      level: telescopeLevel,
      ...((row.leader ?? row).status === 'transit' && { motion: row }),
      radius: radiusPc,
    });
  }
  return scopes;
}

export function contactTier(scopes: Scope[], position: Vec2) {
  let best: ShipContact['tier'] | undefined;
  for (const scope of scopes) {
    if (combatDistance(scope, position) <= scope.radius && (best === undefined || scope.level > best)) {
      best = scope.level;
    }
  }
  return best;
}

/** Observe the act before either hull is removed from the scene. The
 * scanner check is the same one as the live scope. Neither an ally's
 * broadcast nor a diplomatic incident alone can create a sighting. */
export async function witness(
  c: pg.PoolClient,
  observer: string,
  battle: string,
  targets: Fighter[],
  victim: string,
  when: number,
) {
  const scopes = await instruments(c, observer, when);
  const seen = targets.filter(({ row }) => row.owner_id !== observer && exposed(row)
    && contactTier(scopes, hullPoint(row, when)) !== undefined);
  if (!seen.length) return;
  await c.query(
    `INSERT INTO hostile_sightings(observer_id,attacker_id,observed_ship_id,live_ship_id,incident_id,
         aggressor,callsign,victim,witnessed_at)
       SELECT $1,s.attacker,s.id,s.id,$2,s.aggressor,s.callsign,$3,$4
         FROM jsonb_to_recordset($5) AS s(id uuid,attacker uuid,aggressor text,callsign text)
         ON CONFLICT(observer_id,incident_id,observed_ship_id,attacker_id) DO NOTHING`,
    [observer, battle, victim, new Date(when), JSON.stringify(seen.map(({ id, name, row }) =>
      ({ id, attacker: row.owner_id, aggressor: row.display_name, callsign: name })))],
  );
}

/** Choose a single owned scanner. The retained echo belongs to the current
 * observation only, never to the historical incident. */
export function radarCoverage(scopes: Scope[], position: Vec2) {
  let orbital = false;
  let best: {
    sensor: string;
    name: string;
    dx: number;
    dy: number;
    radius: number;
    margin: number;
  } | null = null;
  for (const eye of scopes) {
    const distance = combatDistance(eye, position);
    if (distance > eye.radius) continue;
    if (!eye.vessel) {
      orbital = true;
      continue;
    }
    const margin = eye.radius - distance;
    if (best && (margin < best.margin || (margin === best.margin && best.sensor <= eye.vessel.id)))
      continue;
    best = {
      sensor: eye.vessel.id,
      name: eye.vessel.name,
      dx: position.x - eye.x,
      dy: position.y - eye.y,
      radius: eye.radius,
      margin,
    };
  }
  return {
    planet: orbital,
    ...(best && {
      ship: { name: best.name, dx: best.dx, dy: best.dy, radius: best.radius, margin: best.margin },
    }),
  };
}

export async function paintHostiles(
  c: CombatReader,
  player: string,
  when: number,
  contacts: ShipContact[],
  scopes: Scope[],
) {
  if (!contacts.length) return;
  const { rows } = await c.query(
    `SELECT DISTINCT ON (w.live_ship_id) w.id,w.live_ship_id,w.witnessed_at,w.victim
    FROM hostile_sightings w JOIN ships s ON w.live_ship_id=s.id AND w.attacker_id=s.owner_id
    WHERE w.observer_id=$1 AND w.witnessed_at<=$2 AND w.live_ship_id=ANY($3::uuid[])
    ORDER BY w.live_ship_id,w.witnessed_at DESC,w.id`,
    [player, new Date(when), contacts.map((t) => t.id)],
  );
  const marks = new Map(rows.map((r) => [r.live_ship_id, r]));
  for (const ship of contacts) {
    const record = marks.get(ship.id);
    if (record)
      ship.hostile = {
        sightingId: record.id,
        radar: radarCoverage(scopes, ship),
        observedAt: combatMs(record.witnessed_at),
        victim: record.victim,
      };
  }
}

/** Redacted history remains legible even when the last scanner was
 * destroyed. A historical ID cannot identify a ship on another screen. */
export async function threatHistory(
  c: CombatReader,
  player: string,
  when: number,
  visible: ShipContact[],
): Promise<ThreatRecord[]> {
  const { rows } = await c.query(
    `SELECT id,callsign,aggressor,victim,witnessed_at FROM hostile_sightings
     WHERE observer_id=$1 AND witnessed_at<=$2 ORDER BY witnessed_at DESC,id LIMIT 80`,
    [player, new Date(when)],
  );
  return rows.map((row) => {
    const live = visible.find((v) => v.hostile?.sightingId === row.id);
    return {
      id: row.id,
      name: row.callsign,
      attacker: row.aggressor,
      victim: row.victim,
      observedAt: combatMs(row.witnessed_at),
      ...(live && { contactId: live.id }),
    };
  });
}

/** A fresh join on the historical owner prevents a stale pursuit from
 * acquiring rights to a different hull, even for an instant. */
export async function trackedContact(
  c: CombatReader,
  player: string,
  record: string,
  when: number,
  lock = false,
) {
  const [target] = await hullRows(
    c,
    `s.id=(SELECT w.live_ship_id FROM hostile_sightings w
      WHERE w.id=$1 AND w.observer_id=$2 AND w.attacker_id=s.owner_id AND w.witnessed_at<=$3)`,
    [record, player, new Date(when)],
    lock,
  );
  if (!target || !exposed(target)) return null;
  const scopes = await instruments(c, player, when);
  const point = hullPoint(target, when);
  return contactTier(scopes, point) === undefined ? null : { target, scopes, point };
}
