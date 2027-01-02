/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.104 */
/** @spec docs/BACKLOG.md#O2-42 | docs/GEAR_CATALOG.md §3 | docs/DAT.md §14.85 | docs/SCHEMA.md §114 */
/** @spec docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.95 */
/** @spec docs/BACKLOG.md#O1-65 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.81 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §6 | docs/FLIGHT.md §8/§9 | docs/DAT.md §14.11 | docs/DESIGN_SYSTEM_APP.md §14.27 | docs/MANUAL_PLAN.md §10.5 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.9 | docs/GAME_BOOK.md §4 | docs/MANUAL_PLAN.md §4 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P3 “Galaxy map”/“Telescope intel”/“Sondes v3”; docs/GAME_BOOK.md §2/§4/§20; docs/DESIGN_GUIDE.md §2/§4.1; docs/MASTER_PLAN.md §W4. */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2–§3 | docs/DESIGN_GUIDE.md §4.1/§15 | docs/MANUAL_PLAN.md §5. */
/**
 * Visibilité & brouillard de guerre — GAMEBOOK §4.
 * Scope = union des cercles par planète possédée :
 * rayon = BASE_SKY_PC + 200 pc × niveau de l'unique télescope actif du monde.
 * BASE_SKY_PC = 60 pc [TUNE-GAP : « ciel local » non chiffré par le guide —
 * permet de voir sa propre poche (étoile 40 pc, sauvages ≤ 60 pc) sans
 * télescope ; le voisin garanti (150–240 pc) exige un télescope].
 */
import { calendarSql, currentClock, gameNow } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import {
  RADAR_STATUSES, PROBE_TELESCOPE_LEVEL, telescopeRangePc,
  SERVICE_FLOOR, WEATHER_TELESCOPE_LEVEL, type ChartWeatherAccess,
  intelTierFromSources,
  starFieldRadiusPc,
  surveyIntelCap,
  BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC, SIGNAL_MIRROR_SCAN_PC, SPATIAL_GRID_CELL_PC as width,
  projectPlanetIntel,
  withScanPicture,
  starIsFlaring,
  INTEL_TIER_STRATEGIC,
  type FactionBanner,
  type SightCircle,
  type StarHarvester,
  type IntelTier,
  type PlanetIntel,
} from '@atg/shared';
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { evalStarFuel, workingRigs } from './harvest.js';
import { flareFraction } from '../sim/hazardGrid.js';
import type pg from 'pg';
import { config } from '../config.js';
import { readPlanetFull, readScan } from './planetReading.js';
import { CommandError, governingArchetypes } from './planets.js';
import { asBanner } from './diplomacyCore.js';
import { rateSql } from './serviceRates.js';

export { BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC };

/** @spec docs/BACKLOG.md#O1-102 | docs/DAT.md §14.92 | docs/SCHEMA.md §148
 * Same piecewise linear motion as legProgress. Dates and speed changes
 * are on the saved millisecond calendar. Only moving hulls with bends
 * need to expand JSON. Keep one fraction for both axes and all readers. */
type SightTime = 'now()' | '$7::timestamptz' | '$8::timestamptz' | 'calendar';
const hullPosition = (clock: SightTime) => `
  CROSS JOIN LATERAL (
    SELECT floor(extract(epoch FROM ${clock === 'calendar' ? calendarSql() : clock}) * 1000)::float8 AS ms,
           floor(extract(epoch FROM r.departed_at) * 1000)::float8 AS start_ms,
           floor(extract(epoch FROM r.arrives_at) * 1000)::float8 AS end_ms
  ) t
  CROSS JOIN LATERAL (
    SELECT CASE
      WHEN r.status <> 'transit' OR r.origin_x IS NULL OR r.dest_x IS NULL
        OR t.start_ms IS NULL OR t.end_ms IS NULL THEN NULL
      WHEN t.ms <= t.start_ms THEN 0
      WHEN t.ms >= t.end_ms THEN 1
      WHEN jsonb_array_length(r.flight_leg->'bends') > 0 THEN (
        SELECT lo + (hi-lo) * (t.ms-a) / (b-a)
        FROM (
          SELECT COALESCE(max("atMs") FILTER (WHERE "atMs" <= t.ms), t.start_ms) AS a,
                 COALESCE(min("atMs") FILTER (WHERE "atMs" > t.ms), t.end_ms) AS b,
                 COALESCE(max(share) FILTER (WHERE "atMs" <= t.ms), 0) AS lo,
                 COALESCE(min(share) FILTER (WHERE "atMs" > t.ms), 1) AS hi
          FROM jsonb_to_recordset(r.flight_leg->'bends') AS bend("atMs" float8, share float8)
        ) span
      )
      ELSE (t.ms-t.start_ms) / (t.end_ms-t.start_ms)
    END AS f OFFSET 0
  ) leg
  CROSS JOIN LATERAL (
    SELECT CASE WHEN leg.f IS NULL THEN r.x ELSE r.origin_x + (r.dest_x-r.origin_x)*leg.f END AS x,
           CASE WHEN leg.f IS NULL THEN r.y ELSE COALESCE(r.origin_y,0) + (COALESCE(r.dest_y,0)-COALESCE(r.origin_y,0))*leg.f END AS y
  ) pos`;

/** The four range parameters have the same slots in every sight query.
 * Probe optics take precedence over accessories, as in hullRadar. */
const probeTelescope = `s.hull_category='probe' AND s.probe_level >= ${PROBE_TELESCOPE_LEVEL}`;
const hullReach = `CASE
    WHEN ${probeTelescope} THEN $2::float + $3::float
    WHEN s.hull_category='probe' THEN $4::float
    WHEN s.accessories @> '["signal_mirror_enhanced"]'::jsonb THEN ${SIGNAL_MIRROR_SCAN_PC.enhanced}
    WHEN s.accessories @> '["signal_mirror"]'::jsonb THEN ${SIGNAL_MIRROR_SCAN_PC.basic}
    ELSE $5::float
  END AS radius, CASE WHEN ${probeTelescope} THEN 1 ELSE 0 END AS telescope_level`;

const maxHullPc = Math.max(PROBE_SCAN_PC, SHIP_SCAN_PC, telescopeRangePc(1), ...Object.values(SIGNAL_MIRROR_SCAN_PC));
const maxWorldPc = telescopeRangePc(3);
type OwnerFilter = '= $1' | 'IS NOT NULL';

/** Owner lookup for the chart. Only the all-captain point query needs
 * a spatial prefilter on the position provider (self or escort leader). */
export const hullScopes = (owned: OwnerFilter, clock: SightTime = 'calendar') => `
  SELECT pos.x, pos.y, s.hull_category, s.accessories, ${hullReach}
  FROM ships s JOIN ships r ON r.id=COALESCE(s.follow_ship_id,s.id) AND r.owner_id=s.owner_id
  ${hullPosition(clock)}
  WHERE s.owner_id ${owned} AND (s.hull_category<>'personal' OR s.meeting_id IS NULL)
    AND s.status IN ('${RADAR_STATUSES.join("','")}')
    AND (s.follow_ship_id IS NULL OR s.status <> 'docked')
    ${owned === 'IS NOT NULL' ? `AND r.owner_id IS NOT NULL
      AND (CASE WHEN r.status='transit' AND r.origin_x IS NOT NULL AND r.dest_x IS NOT NULL
              AND r.departed_at IS NOT NULL AND r.arrives_at IS NOT NULL
              THEN box(point(r.origin_x,COALESCE(r.origin_y,0)), point(r.dest_x,COALESCE(r.dest_y,0)))
              ELSE box(point(r.x,r.y),point(r.x,r.y)) END) &&
          box(point($1::float8-${maxHullPc}, $7::float8-${maxHullPc}),
              point($1::float8+${maxHullPc}, $7::float8+${maxHullPc}))` : ''}`;

// A service keeps some ordinary sight even with no hands. Check the crew
// before the post bonus, which could otherwise lift an empty site above the floor.
const weatherLevel = `CASE WHEN t.workforce > 0 AND t.run_pct > 0
  AND t.abandoned_at IS NULL AND COALESCE(t.combat_hp,1) > 0
  AND COALESCE((b.service_rates->>'telescope')::float8,1) > ${SERVICE_FLOOR}
  THEN t.level ELSE 0 END`;

/** Single sight footprint for planets, nearby hazards, wrecks and gates.
 * The sixth parameter excludes borrowed optics when licensing a report.
 * A direct world share is handled separately, it never projects a radius.
 * A ship docked aboard a carrier brings no sight, as for its radar.
 * @spec docs/BACKLOG.md#O1-65 | docs/COMBAT.md §15 | docs/DAT.md §14.92. */
const sight = (owned: OwnerFilter, clock: SightTime = 'now()') => `WITH scopes AS (
      SELECT b.x, b.y, $2::float + $3::float * COALESCE(max(t.level),0) * ${rateSql('b','telescope')} AS radius,
             COALESCE(max(t.level),0) AS telescope_level, max(${weatherLevel}) AS weather_level
      FROM bodies b LEFT JOIN buildings t ON t.body_id=b.id
        AND t.key='telescope' AND t.status='active'
      WHERE b.owner_id ${owned}
      ${owned === 'IS NOT NULL' ? `AND floor(b.x / ${width}) BETWEEN floor(($1::float8-${maxWorldPc})/${width}) AND floor(($1::float8+${maxWorldPc})/${width})
        AND floor(b.y / ${width}) BETWEEN floor(($7::float8-${maxWorldPc})/${width}) AND floor(($7::float8+${maxWorldPc})/${width})` : ''}
      GROUP BY b.id
      UNION ALL
      SELECT b.x,b.y,$2::float + $3::float * t.level * ${rateSql('b','telescope')},t.level,${weatherLevel}
        FROM active_planet_shares sh JOIN bodies b ON b.id=sh.body_id
        JOIN buildings t ON t.id=sh.telescope_id
       WHERE NOT $6::boolean AND sh.guest_id ${owned} AND sh.kind='telescope'
      UNION ALL
      SELECT x,y,radius,telescope_level,0 FROM (${hullScopes(owned, clock)}) watch
    )`;
export const sightScopes = sight('= $1');

/** The same moving scopes as the chart, evaluated at an explicit saved
 * instant for the worker. The sixth argument always excludes loans. */
export const ownSightAt = sight('= $1', '$7::timestamptz');
export const ownSightValues = (player: string, now: number) => [
  player, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC, true, new Date(now),
];
// Keep the ordinary, precomputed SQL. Only a moving calendar needs a
// new timestamp expression at the time the query actually runs.
export const liveSight = () => currentClock() ? sight('= $1', 'calendar') : sightScopes;

/** What the captain sees now, as the chart does: positions and radii, never the instrument. */
export async function sightCircles(db: pg.Pool | pg.PoolClient, playerId: string): Promise<SightCircle[]> {
  const { rows } = await db.query<SightCircle>(
    `${liveSight()} SELECT DISTINCT x::float8 AS x, y::float8 AS y, radius::float8 AS radius FROM scopes ORDER BY radius DESC, x, y`,
    [playerId, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC, false],
  );
  return rows;
}

/** Grade and range must belong to the same instrument. */
export function strategicAt(site: 'b' | 'j') {
  return `EXISTS (SELECT 1 FROM scopes s WHERE s.telescope_level >= ${INTEL_TIER_STRATEGIC}
    AND (${site}.x-s.x)^2 + (${site}.y-s.y)^2 <= s.radius^2)`;
}

/** @spec docs/BACKLOG.md#O6-26 | docs/DESIGN_GUIDE.md §2.2b | docs/GAME_BOOK.md §19 */
/** The same footprint for every Sovereign at once. World generation must
 * not keep its own, narrower idea of what somebody can already see. */
const commonSight = sight('IS NOT NULL');
export async function pointInSight(db: pg.Pool | pg.PoolClient, x: number, y: number) {
  const { rowCount } = await db.query(
    `${currentClock() ? sight('IS NOT NULL', 'calendar') : commonSight}
     SELECT 1 FROM scopes WHERE $1::float8 IS NOT NULL
       AND (scopes.x - $1)^2 + (scopes.y - $7)^2 <= scopes.radius^2 LIMIT 1`,
    [x, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC, true, y],
  );
  return !!rowCount;
}

export function mayReadBulletin(playerId: string, body?: { owner_id: string | null; weather_level?: number }): boolean {
  return body?.owner_id === playerId || (body?.weather_level ?? 0) >= WEATHER_TELESCOPE_LEVEL;
}

export interface VisibleBody {
  lineToll?: import('@atg/shared').LineToll;
  weatherAccess?: ChartWeatherAccess;
  id: string;
  bodyType: 'planet' | 'star' | 'black_hole';
  name: string;
  x: number;
  y: number;
  size: string | null;
  climate: string | null;
  quality: string | null;
  ownerId: string | null;
  ownerName: string | null;
  isStarter: boolean;
  starClass: string | null;
  starFuelType: string | null;
  owned: boolean;
  banner: FactionBanner | null;
  ally: boolean;
  shared: boolean;
  /** Only present for a star covered by a strategic telescope. */
  harvesters?: StarHarvester[];
  flaring: boolean;
  /** Monde annihilé par supernova (cendre — jamais recolonisable). */
  awaitingFounders:boolean;
  annihilated: boolean;
  artificial: boolean;
  /** W5 : rayon du champ climatique d'une étoile (pc), sinon null. */
  starFieldPc: number | null;
}

/** Same current sight for the chart and its skies. $7 optionally narrows it to a body. */
const coverage = `, coverage AS (
      SELECT found.id, s.weather_level FROM scopes s CROSS JOIN LATERAL (
        SELECT b.id FROM bodies b WHERE
        floor(b.x / ${width}) BETWEEN floor((s.x-s.radius)/${width}) AND floor((s.x+s.radius)/${width})
        AND floor(b.y / ${width}) BETWEEN floor((s.y-s.radius)/${width}) AND floor((s.y+s.radius)/${width})
        AND (b.x-s.x)^2 + (b.y-s.y)^2 <= s.radius^2
        AND ($7::uuid IS NULL OR b.id = $7)
        OFFSET 0
      ) found
      UNION ALL SELECT id, 0 FROM bodies WHERE owner_id=$1 AND ($7::uuid IS NULL OR id = $7)
      UNION ALL SELECT body_id, 0 FROM active_planet_shares
        WHERE NOT $6::boolean AND guest_id=$1 AND kind='planet' AND ($7::uuid IS NULL OR body_id = $7)
    ), visible AS (
      SELECT id, max(weather_level) AS weather_level FROM coverage GROUP BY id
    )`;
const visibleSql = sightScopes + coverage;
export const visibleBodyIds = () => currentClock() ? liveSight() + coverage : visibleSql;

/**
 * Corps visibles par un joueur. Les champs cachés (stock d'étoile…) ne
 * sortent JAMAIS d'ici ; le détail par paliers vit dans bodyIntel (chunk Q).
 */
export async function visibleBodies(
  pool: pg.Pool | pg.PoolClient,
  playerId: string,
  options: { ownSourcesOnly?: boolean; bodyId?: string; atMs?: number } = {},
): Promise<VisibleBody[]> {
  const nowMs = options.atMs ?? gameNow();
  const { rows } = await pool.query(
    `
    ${visibleBodyIds()}
    SELECT DISTINCT ON (b.id)
           b.id, b.body_type, b.name, b.x, b.y, b.size, b.climate, b.quality,
           b.awaiting_founders, v.weather_level, b.line_toll,
           b.owner_id, p.display_name AS owner_name, b.is_starter,
           to_jsonb(banner) AS banner, direct.id IS NOT NULL AS shared,
           b.owner_id <> $1 AND NOT COALESCE(permit.banned,false)
             AND war.player_a IS NULL AND (COALESCE(permit.ally,false)
               OR (banner.retired_until IS NULL AND banner.id=mine.id)) AS ally,
           b.star_class, b.star_fuel_type, b.r_nova,
           b.star_fuel_stock, b.star_fuel_rate_u_per_day, b.star_fuel_as_of,
           b.star_fuel_initial, b.star_flare_fraction,
           CASE WHEN b.body_type='star' AND ${strategicAt('b')} THEN ARRAY(
             SELECT jsonb_strip_nulls(jsonb_build_object('ownerName',r.owner_name,'shipName',r.ship_name,
               'issuedName',CASE WHEN r.owner_id=$1 THEN r.issued_name END))
             FROM (${workingRigs('$8')}) r WHERE r.star_id=b.id ORDER BY r.owner_name,r.ship_name
           ) END AS harvesters,
           (b.config->>'annihilated') IS NOT NULL AS annihilated,
           b.config @> '{"artificial":true}' AS artificial
    FROM visible v JOIN bodies b ON b.id=v.id
    LEFT JOIN players p ON p.id = b.owner_id
    LEFT JOIN faction_banners banner ON banner.player_id=b.owner_id
    LEFT JOIN faction_banners mine ON mine.player_id=$1 AND mine.retired_until IS NULL
    LEFT JOIN planet_permits permit ON permit.body_id=b.id AND permit.guest_id=$1
    LEFT JOIN hostilities war ON war.player_a=LEAST(b.owner_id,$1::uuid)
                            AND war.player_b=GREATEST(b.owner_id,$1::uuid)
    LEFT JOIN active_planet_shares direct ON NOT $6::boolean AND direct.body_id=b.id
      AND direct.guest_id=$1 AND direct.kind='planet'
    WHERE ($7::uuid IS NULL OR b.id = $7)
    ORDER BY b.id
    `,
    [playerId, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC,
      !!options.ownSourcesOnly,options.bodyId??null,new Date(nowMs)],
  );
  return rows.map((r) => ({
    id: r.id,
    ...(r.line_toll && !r.annihilated && { lineToll: r.line_toll }),
    bodyType: r.body_type,
    ...(r.body_type === 'planet' && r.climate && !r.annihilated && r.owner_id !== playerId && r.weather_level > 0
      ? { weatherAccess: mayReadBulletin(playerId, r) ? 'open' as const : 'upgrade' as const }
      : {}),
    name: r.name,
    x: r.x,
    y: r.y,
    size: r.size,
    climate: r.climate,
    // Fuite canon corrigée (chunk Q) : la QUALITÉ est de l'intel de
    // palier 4 (deep sight) — jamais publiée par la simple visibilité.
    // Champ conservé (null) pour la stabilité du schéma.
    quality: r.owner_id === playerId ? r.quality : null,
    ownerId: r.owner_id,
    ownerName: r.owner_name,
    banner: asBanner(r.banner),
    ally: !!r.ally,
    shared: !!r.shared,
    isStarter: r.is_starter,
    starClass: r.star_class,
    starFuelType: r.star_fuel_type,
    ...(r.harvesters != null && { harvesters: r.harvesters }),
    // Flare (GB §22) : la SEULE jauge que l'univers donne — un booléen,
    // jamais le stock. Visible dès que l'étoile l'est (scope/vision).
    flaring:
      r.body_type === 'star'
        ? starIsFlaring(
            evalStarFuel(r, nowMs),
            Number(r.star_fuel_initial ?? 0),
            flareFraction(r),
          )
        : false,
    annihilated: !!r.annihilated,
    awaitingFounders: r.owner_id === playerId && !!r.awaiting_founders,
    artificial: !!r.artificial,
    // W5 : le champ climatique est PUBLIC dès que l'étoile est visible
    // (comme le flare) — un rayon, jamais le stock.
    starFieldPc:
      r.body_type === 'star' ? starFieldRadiusPc(Number(r.r_nova ?? 0)) : null,
    owned: r.owner_id === playerId,
  }));
}

/**
 * Intel planétaire par paliers (GB §20, DG §4.1/§11.3) — calcul SERVEUR
 * uniquement (CLAUDE.md §10). Palier 0 ⇒ not_found (jamais forbidden :
 * pas d'oracle d'existence). Lecture pure, pas de transaction.
 * GET /planets/:id reste owner-only : le détail OPÉRATIONNEL (stocks,
 * recettes, workforce, config) n'est jamais de l'intel, même à L4.
 */
export async function bodyIntel(
  pool: pg.Pool | pg.PoolClient,
  playerId: string,
  bodyId: string,
  nowMs: number,
  options: { ownSourcesOnly?: boolean; liveOnly?: boolean } = {},
): Promise<PlanetIntel> {
  // A transfer can occur between the rights check and the last query for
  // defenses. Always project from a single revision, including reads from
  // the public detail and port routes. Already transactional callers retain
  // the transaction and locks they own.
  if (!('release' in pool)) {
    const client=await pool.connect()
    try {
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
      const projection=await bodyIntel(client,playerId,bodyId,nowMs,options)
      await client.query('COMMIT')
      return projection
    } catch (reason) {
      await client.query('ROLLBACK')
      throw reason
    } finally {client.release()}
  }
  const { rows: bodies } = await pool.query(
    `SELECT b.*, p.display_name AS owner_name
     FROM bodies b LEFT JOIN players p ON p.id = b.owner_id
     WHERE b.id = $1`,
    [bodyId],
  );
  const body = bodies[0];
  // Corps inconnu ET corps hors scope répondent LA MÊME chose (404).
  const notFound = new CommandError('not_found', notices.noKnownContactHereSelect);
  if (!body) throw notFound;
  if (body.body_type !== 'planet') {
    throw new CommandError(
      'not_available',
      notices.detailedIntelAvailablePlanets,
    );
  }

  // Sources : chaque monde possédé dont le scope COMBINÉ couvre la cible
  // apporte son MEILLEUR télescope actif ([TUNE-GAP] indice = meilleur
  // instrument) et son caractère scientifique (gouvernance).
  const { rows: sourceRows } = await pool.query(
    `SELECT w.id,w.owner_id,
            (SELECT max(t.level) FROM buildings t
             WHERE t.body_id = w.id AND t.key = 'telescope'
               AND t.status = 'active') AS best_level,
            $3::float + COALESCE((SELECT max($4::float * t.level)
             FROM buildings t
             WHERE t.body_id = w.id AND t.key = 'telescope'
               AND t.status = 'active'), 0) * ${rateSql('w','telescope')} AS radius,
            sqrt((w.x - $5::float)^2 + (w.y - $6::float)^2) AS distance
     FROM bodies w WHERE (w.owner_id = $1 AND w.id <> $2)
       OR (NOT $7::boolean AND EXISTS (
         SELECT 1 FROM active_planet_shares s WHERE s.guest_id=$1
           AND s.body_id=w.id AND s.kind='telescope'))`,
    [playerId, bodyId, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, body.x, body.y,
      !!options.ownSourcesOnly],
  );
  const sources: { telescopeLevel: 1 | 2 | 3; scientificSource: boolean }[] = [];
  let visible = false;
  for (const w of sourceRows) {
    if (Number(w.distance) > Number(w.radius)) continue;
    visible = true;
    const level = Number(w.best_level ?? 0);
    if (level >= 1) {
      const archetypes = await governingArchetypes(pool, w.id, w.owner_id);
      sources.push({
        telescopeLevel: Math.min(3, level) as 1 | 2 | 3,
        scientificSource: archetypes.includes('scientific'),
      });
    }
  }
  // Présence propre : vaisseau à portée de scan ⇒ visible ; sonde à
  // portée ⇒ deep sight [TUNE-GAP].
  const { rows: presenceRows } = await pool.query(
    `SELECT hull_category, accessories,
            (x-$6::float)^2 + (y-$7::float)^2 <= $4::float^2 AS on_site
     FROM (${hullScopes('= $1', '$8::timestamptz')}) watch
     WHERE (x-$6::float)^2 + (y-$7::float)^2 <= radius^2`,
    [playerId, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC,
      body.x, body.y, new Date(nowMs)],
  );
  const probeOnSite = presenceRows.some((r) => r.hull_category === 'probe' && r.on_site);
  // W9d survey_suite : +1 palier d'intel en présence, plafonné L2/L3.
  const surveyCap = presenceRows.reduce((cap, r) => {
    const c = surveyIntelCap(Array.isArray(r.accessories) ? r.accessories : []);
    return Math.max(cap, c);
  }, 0 as 0 | 2 | 3);
  if (presenceRows.length > 0) visible = true;
  if (body.owner_id === playerId) visible = true;

  // A full planet share opens the strategic step while it lasts.
  const { rows: shareRows } = await pool.query(
    `SELECT 1 FROM active_planet_shares
     WHERE NOT $3::boolean AND guest_id=$1 AND body_id=$2 AND kind='planet' LIMIT 1`,
    [playerId, bodyId, !!options.ownSourcesOnly],
  );
  const shareFloor = shareRows.length > 0 ? INTEL_TIER_STRATEGIC : 0;
  const tier =
    body.owner_id === playerId
      ? 4
      : Math.max(
          shareFloor,
          (() => {
            const base = intelTierFromSources(sources, { visible, probeOnSite });
            return surveyCap > base ? Math.min(surveyCap, base + 1) : base;
          })(),
        );

  const live = tier === 0
    ? null
    : projectPlanetIntel(tier as IntelTier, await readPlanetFull(pool, body, nowMs, tier as IntelTier));
  // W9e deep_scan_pulse: a dated picture of what the pulse saw. It never
  // raises live sight, and a sale or a port notice never reads it (O2.42).
  const out = options.ownSourcesOnly || options.liveOnly || tier >= INTEL_TIER_STRATEGIC
    ? live
    : withScanPicture(live, await readScan(pool, playerId, bodyId));
  if (!out) throw notFound;
  return out;
}
