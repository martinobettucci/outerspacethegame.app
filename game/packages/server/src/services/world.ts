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
import { notices } from '../messages/catalogue.js';
import {
  intelTierFromSources,
  starFieldRadiusPc,
  surveyIntelCap,
  normalizeDemographicCounters,
  BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC, SIGNAL_MIRROR_SCAN_PC, SPATIAL_GRID_CELL_PC as width,
  planetTechAvailability,
  projectPlanetIntel,
  starIsFlaring,
  INTEL_TIER_STRATEGIC,
  type FactionBanner,
  type StarHarvester,
  type IntelTier,
  type PlanetIntel,
} from '@atg/shared';
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { evalStarFuel, workingRigs } from './harvest.js';
import type pg from 'pg';
import { config } from '../config.js';
import { evalLazy, whenReaches } from '../sim/lazy.js';
import { CommandError, governingArchetypes } from './planets.js';
import { asBanner } from './diplomacyCore.js';

export { BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC };

/** Single sight footprint for planets, nearby hazards, wrecks and gates.
 * The sixth parameter excludes borrowed optics when licensing a report.
 * A direct world share is handled separately, it never projects a radius. */
const sight = (owned: string) => `WITH scopes AS (
      SELECT b.x, b.y, $2::float + $3::float * COALESCE(max(t.level),0) AS radius,
             COALESCE(max(t.level),0) AS telescope_level
      FROM bodies b LEFT JOIN buildings t ON t.body_id=b.id
        AND t.key='telescope' AND t.status='active'
      WHERE b.owner_id ${owned}
      GROUP BY b.id
      UNION ALL
      SELECT b.x,b.y,$2::float + $3::float * t.level,t.level
        FROM active_planet_shares sh JOIN bodies b ON b.id=sh.body_id
        JOIN buildings t ON t.id=sh.telescope_id
       WHERE NOT $6::boolean AND sh.guest_id ${owned} AND sh.kind='telescope'
      UNION ALL
      -- Sondes et vaisseaux hors transit : vision locale (GB §4 —
      -- « on découvre en y allant ou par sonde »). W4 (2026-07-21) :
      -- une sonde L2+ embarque un télescope L1 — ciel 60 + 200 = 260 pc.
      SELECT s.x, s.y,
             CASE
               WHEN s.hull_category = 'probe' AND COALESCE(s.probe_level, 1) >= 2
                 THEN $2::float + $3::float
               WHEN s.hull_category = 'probe' THEN $4::float
               -- W9d signal_mirror : le miroir étend le scan du vaisseau.
               WHEN s.accessories @> '["signal_mirror_enhanced"]'::jsonb THEN ${SIGNAL_MIRROR_SCAN_PC.enhanced}
               WHEN s.accessories @> '["signal_mirror"]'::jsonb THEN ${SIGNAL_MIRROR_SCAN_PC.basic}
               ELSE $5::float
             END, CASE WHEN s.hull_category='probe' AND s.probe_level>=2 THEN 1 ELSE 0 END
      FROM ships s
      WHERE s.owner_id ${owned} AND s.status IN ('hovering', 'idle', 'docked', 'stranded')
      UNION ALL
      -- W4 : la vue de bord est CONTINUE, « où que soit » la sonde —
      -- y compris en transit (position interpolée sur la mission).
      SELECT s.origin_x + (s.dest_x - s.origin_x) * frac.f,
             s.origin_y + (s.dest_y - s.origin_y) * frac.f,
             $2::float + $3::float, 1
      FROM ships s
      CROSS JOIN LATERAL (
        SELECT GREATEST(0, LEAST(1,
          EXTRACT(EPOCH FROM (now() - s.departed_at)) /
          NULLIF(EXTRACT(EPOCH FROM (s.arrives_at - s.departed_at)), 0)
        ))::float AS f
      ) frac
      WHERE s.owner_id ${owned} AND s.status = 'transit'
        AND s.hull_category = 'probe' AND COALESCE(s.probe_level, 1) >= 2
        AND s.departed_at IS NOT NULL AND s.arrives_at IS NOT NULL
    )`;
export const sightScopes = sight('= $1');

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
    `${commonSight}
     SELECT 1 FROM scopes WHERE $1::float8 IS NOT NULL
       AND (scopes.x - $1)^2 + (scopes.y - $7)^2 <= scopes.radius^2 LIMIT 1`,
    [x, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC, true, y],
  );
  return !!rowCount;
}

export interface VisibleBody {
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

/**
 * Corps visibles par un joueur. Les champs cachés (stock d'étoile…) ne
 * sortent JAMAIS d'ici ; le détail par paliers vit dans bodyIntel (chunk Q).
 */
export async function visibleBodies(
  pool: pg.Pool | pg.PoolClient,
  playerId: string,
  options: { ownSourcesOnly?: boolean; bodyId?: string } = {},
): Promise<VisibleBody[]> {
  const nowMs = Date.now();
  const { rows } = await pool.query(
    `
    ${sightScopes}, visible AS (
      SELECT found.id FROM scopes s CROSS JOIN LATERAL (
        SELECT b.id FROM bodies b WHERE
        floor(b.x / ${width}) BETWEEN floor((s.x-s.radius)/${width}) AND floor((s.x+s.radius)/${width})
        AND floor(b.y / ${width}) BETWEEN floor((s.y-s.radius)/${width}) AND floor((s.y+s.radius)/${width})
        AND (b.x-s.x)^2 + (b.y-s.y)^2 <= s.radius^2
        AND ($7::uuid IS NULL OR b.id = $7)
        OFFSET 0
      ) found
      UNION SELECT id FROM bodies WHERE owner_id=$1 AND ($7::uuid IS NULL OR id = $7)
      UNION SELECT body_id FROM active_planet_shares
        WHERE NOT $6::boolean AND guest_id=$1 AND kind='planet' AND ($7::uuid IS NULL OR body_id = $7)
    )
    SELECT DISTINCT ON (b.id)
           b.id, b.body_type, b.name, b.x, b.y, b.size, b.climate, b.quality,
           b.awaiting_founders,
           b.owner_id, p.display_name AS owner_name, b.is_starter,
           to_jsonb(banner) AS banner, direct.id IS NOT NULL AS shared,
           b.owner_id <> $1 AND NOT COALESCE(permit.banned,false)
             AND war.player_a IS NULL AND (COALESCE(permit.ally,false)
               OR (banner.retired_until IS NULL AND banner.id=mine.id)) AS ally,
           b.star_class, b.star_fuel_type, b.r_nova,
           b.star_fuel_stock, b.star_fuel_rate_u_per_day, b.star_fuel_as_of,
           b.star_fuel_initial,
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
    bodyType: r.body_type,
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
  options: { ownSourcesOnly?: boolean } = {},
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
               AND t.status = 'active'), 0) AS radius,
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
    `SELECT hull_category, accessories, probe_level,
            (x - $2::float)^2 + (y - $3::float)^2 <= $4::float^2 AS on_site FROM ships
     WHERE owner_id = $1 AND status IN ('hovering', 'idle', 'docked', 'stranded')
       AND (x - $2::float)^2 + (y - $3::float)^2 <=
           (CASE WHEN hull_category = 'probe' AND COALESCE(probe_level,1) >= 2 THEN $6::float
                 WHEN hull_category = 'probe' THEN $4::float
                 WHEN accessories @> '["signal_mirror_enhanced"]'::jsonb THEN ${SIGNAL_MIRROR_SCAN_PC.enhanced}
                 WHEN accessories @> '["signal_mirror"]'::jsonb THEN ${SIGNAL_MIRROR_SCAN_PC.basic}
                 ELSE $5::float END)^2`,
    [playerId, body.x, body.y, PROBE_SCAN_PC, SHIP_SCAN_PC, BASE_SKY_PC + TELESCOPE_SCOPE_PC_PER_LEVEL],
  );
  const probeOnSite = presenceRows.some((r) => r.hull_category === 'probe' && r.on_site);
  // W9d survey_suite : +1 palier d'intel en présence, plafonné L2/L3.
  const surveyCap = presenceRows.reduce((cap, r) => {
    const c = surveyIntelCap(Array.isArray(r.accessories) ? r.accessories : []);
    return Math.max(cap, c);
  }, 0 as 0 | 2 | 3);
  if (presenceRows.length > 0) visible = true;
  if (body.owner_id === playerId) visible = true;

  // W9e deep_scan_pulse : un instantané PERSISTÉ fixe un PLANCHER de
  // palier (v1 : la connaissance acquise ne se périme pas — annoncé).
  const { rows: snapshotRows } = await pool.query(
    `SELECT GREATEST(
       COALESCE((SELECT tier FROM player_body_intel WHERE player_id=$1 AND body_id=$2),0),
       CASE WHEN NOT $3::boolean AND EXISTS (SELECT 1 FROM active_planet_shares
         WHERE guest_id=$1 AND body_id=$2 AND kind='planet') THEN $4::int ELSE 0 END
     ) AS tier`,
    [playerId, bodyId, !!options.ownSourcesOnly, INTEL_TIER_STRATEGIC],
  );
  const snapshotFloor = Number(snapshotRows[0]?.tier ?? 0);
  const tier =
    body.owner_id === playerId
      ? 4
      : Math.max(
          snapshotFloor,
          (() => {
            const base = intelTierFromSources(sources, { visible, probeOnSite });
            return surveyCap > base ? Math.min(surveyCap, base + 1) : base;
          })(),
        );
  if (tier === 0) throw notFound;

  // Données brutes — chargées quel que soit le palier, la PROJECTION
  // (liste blanche partagée) décide seule de ce qui sort.
  const { rows: buildingRows } = await pool.query(
    `SELECT key, level, status, tile_index, config FROM buildings
     WHERE body_id = $1 ORDER BY created_at, id`,
    [bodyId],
  );
  const spaceports = buildingRows.filter(
    (b) => b.key === 'spaceport' && b.status === 'active',
  );
  const spaceportOpen =
    spaceports.length === 0
      ? null
      : spaceports.some((b) => b.config?.landing === 'everyone');
  const marketPairs = buildingRows
    .filter((b) => b.key === 'market' && b.status === 'active')
    .flatMap((b) =>
      ((b.config?.slots ?? []) as { give?: string; get?: string }[])
        .filter((s) => s?.give && s?.get)
        .map((s) => ({ give: String(s.give), get: String(s.get) })),
    );
  const innateOffers = (
    (body.config?.innateOffers ?? []) as {
      sell?: string;
      want?: string;
      price?: number;
    }[]
  )
    .filter((o) => o?.sell && o?.want)
    .map((o) => ({
      sell: String(o.sell),
      want: String(o.want),
      price: Number(o.price),
    }));

  const { rows: depositRows } = await pool.query(
    `SELECT resource, initial_t, amount_t, rate_t_per_day, as_of
     FROM deposits WHERE body_id = $1 ORDER BY resource`,
    [bodyId],
  );
  const deposits = depositRows.map((d) => {
    const remaining = evalLazy(
      {
        amount: Number(d.amount_t),
        ratePerDay: Number(d.rate_t_per_day),
        asOfMs: new Date(d.as_of).getTime(),
      },
      nowMs,
      config.TIME_SCALE,
      { min: 0 },
    );
    const dryMs =
      Number(d.rate_t_per_day) < -1e-9
        ? whenReaches(
            { amount: remaining, ratePerDay: Number(d.rate_t_per_day), asOfMs: nowMs },
            0,
            config.TIME_SCALE,
          )
        : null;
    return {
      resource: d.resource,
      remainingT: Math.floor(remaining * 100) / 100,
      initialT: Number(d.initial_t),
      dryAt: dryMs ? new Date(dryMs).toISOString() : null,
    };
  });
  const availability = planetTechAvailability(body.seed);
  const defenseCount = tier >= INTEL_TIER_STRATEGIC
    ? (await pool.query(
        `SELECT count(*)::int AS n FROM ground_units WHERE body_id=$1 AND status='installed' AND powered`,
        [bodyId],
      )).rows[0]?.n ?? 0
    : 0;

  return projectPlanetIntel(tier as IntelTier, {
    id: body.id,
    bodyType: body.body_type,
    name: body.name,
    x: Number(body.x),
    y: Number(body.y),
    size: body.size,
    climate: body.climate,
    ownerId: body.owner_id,
    ownerName: body.owner_name,
    isStarter: !!body.is_starter,
    tiles: Number(body.tiles ?? 0),
    tilesUsed: buildingRows.filter((b) => b.tile_index !== null).length,
    population: Number(body.population ?? 0),
    spaceportOpen,
    defenseCount,
    marketPairs,
    innateOffers,
    buildings: buildingRows.map((b) => ({
      key: b.key,
      level: Number(b.level),
      status: b.status,
    })),
    demographicHistory: normalizeDemographicCounters(body.demo_counters),
    quality: body.quality,
    deposits,
    techDna: {
      available: [...availability.available].sort(),
      maxLevel: Object.fromEntries(availability.maxLevel),
    },
  });
}
