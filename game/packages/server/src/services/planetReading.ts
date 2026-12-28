/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
/** @spec docs/BACKLOG.md#O2-42 | docs/BACKLOG.md §P3 “Telescope intel” | docs/GEAR_CATALOG.md §3 | docs/DAT.md §14.85 */
import {
  ARTIFICIAL_LAND,
  floorCents,
  landLevelLimit,
  landPlots,
  normalizeDemographicCounters,
  projectPlanetIntel,
  INTEL_TIER_STRATEGIC,
  type IntelTier,
  type PlanetIntel,
  type PlanetIntelFull,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { evalLazy, whenReaches } from '../sim/lazy.js';
import { drawnTechDna } from './worldDna.js';

type Db = pg.Pool | pg.PoolClient;

/**
 * Everything the server knows about a planet at this instant, before the
 * shared whitelist decides what an observer may see. Never publish it as is.
 */
export async function readPlanetFull(
  db: Db,
  body: pg.QueryResultRow,
  nowMs: number,
  tier: IntelTier,
): Promise<PlanetIntelFull> {
  // Données brutes — chargées quel que soit le palier, la PROJECTION
  // (liste blanche partagée) décide seule de ce qui sort.
  const { rows: buildingRows } = await db.query(
    `SELECT key, level, status, tile_index, config FROM buildings
     WHERE body_id = $1 ORDER BY created_at, id`,
    [body.id],
  );
  const { rows: depositRows } = await db.query(
    `SELECT resource, initial_t, amount_t, rate_t_per_day, as_of
     FROM deposits WHERE body_id = $1 ORDER BY resource`,
    [body.id],
  );
  const defenseCount = tier >= INTEL_TIER_STRATEGIC
    ? (await db.query(
        `SELECT count(*)::int AS n FROM ground_units WHERE body_id=$1 AND status='installed' AND powered`,
        [body.id],
      )).rows[0]?.n ?? 0
    : 0;

  return planetFromRows(body, nowMs, buildingRows, depositRows, defenseCount);
}

/** Identical lazy quantities and whitelist inputs for a present world and
 * the version that was on the chart at the edge of a probe's range. */
export function planetFromRows(
  body: pg.QueryResultRow, nowMs: number, buildingRows: pg.QueryResultRow[],
  depositRows: pg.QueryResultRow[], defenseCount: number,
): PlanetIntelFull {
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
      remainingT: floorCents(remaining),
      initialT: Number(d.initial_t),
      dryAt: dryMs ? new Date(dryMs).toISOString() : null,
    };
  });
  const availability = drawnTechDna({ seed: body.seed, config: body.config });
  const landLimit = landLevelLimit({ size: body.size, climate: body.climate, artificial: body.artificial === true || body.config?.artificial === true });
  if (landLimit) availability.maxLevel.set(ARTIFICIAL_LAND, landLimit);
  else availability.available.delete(ARTIFICIAL_LAND);
  // A journal keeps no target level. A site above level 1 can only be a rise.
  const land = buildingRows.find((b) => b.key === ARTIFICIAL_LAND);
  const plots = landPlots(land && { level: Number(land.level), status: land.status,
    upgradeTo: land.config?.upgradeTo ?? (land.level > 1 ? land.level + 1 : null) });
  return {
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
    tiles: Number(body.tiles ?? 0) + plots,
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
  };
}

/** The last deep scan of a body by a player, with what it saw. */
export async function readScan(db: Db, playerId: string, bodyId: string) {
  const { rows } = await db.query(
    'SELECT tier, granted_at, picture FROM player_body_intel WHERE player_id=$1 AND body_id=$2',
    [playerId, bodyId],
  );
  const row = rows[0];
  return row
    ? {
        tier: Number(row.tier) as IntelTier,
        takenAt: new Date(row.granted_at).toISOString(),
        picture: (row.picture ?? null) as PlanetIntel | null,
      }
    : null;
}

/**
 * The pulse ends: keep what the strategic step shows now, and when. A new
 * pulse on the same world replaces both.
 */
export async function keepScan(
  db: Db,
  playerId: string,
  bodyId: string,
  tier: IntelTier,
  nowMs: number,
) {
  const { rows } = await db.query(
    `SELECT b.*, p.display_name AS owner_name
     FROM bodies b LEFT JOIN players p ON p.id = b.owner_id
     WHERE b.id = $1`,
    [bodyId],
  );
  if (!rows[0]) return;
  const picture = projectPlanetIntel(tier, await readPlanetFull(db, rows[0], nowMs, tier));
  await db.query(
    `INSERT INTO player_body_intel (player_id, body_id, tier, granted_at, picture)
     VALUES ($1, $2, $3, $4, $5::jsonb)
     ON CONFLICT (player_id, body_id)
     DO UPDATE SET tier = EXCLUDED.tier, granted_at = EXCLUDED.granted_at,
                   picture = EXCLUDED.picture`,
    [playerId, bodyId, tier, new Date(nowMs), JSON.stringify(picture)],
  );
}
