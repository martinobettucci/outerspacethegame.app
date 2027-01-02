/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 */
/** @spec docs/BACKLOG.md#O4-26 | docs/DAT.md §14.193 | docs/SCHEMA.md §169 */
/** @spec docs/BACKLOG.md#O5-46 | docs/SCHEMA.md §170 | docs/DAT.md §14.194 */
/** @spec docs/BACKLOG.md#O5-40 | docs/SCHEMA.md §162 | docs/DESIGN_GUIDE.md §6.4 */
/** @spec docs/BACKLOG.md#O5-38 | docs/SCHEMA.md §156 | docs/DAT.md §14.173 | docs/DESIGN_GUIDE.md §3.4.1 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Migrations framework”; docs/SCHEMA.md §Conventions; CLAUDE.md §24. */
/**
 * Migrateur SQL minimal et explicite (CLAUDE.md §24) : applique dans l'ordre
 * les fichiers `migrations/NNN_nom.sql` non encore enregistrés dans
 * `schema_migrations`, chacun dans sa transaction.
 *
 * Usage : `pnpm --filter @atg/server migrate` (DATABASE_URL du .env).
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';
import {
  constructionPace, GAME_DAY_SECONDS, GENERIC_MINE, PREFABRICATION, prefabricationRank, type FixedWork, type WorkLevel,
} from '@atg/shared';
import { config } from '../config.js';
import { withSavedClock } from '../sim/devClock.js';
import { createPool } from './pool.js';

const MIGRATIONS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../migrations',
);

/** @spec docs/SCHEMA.md §146. Runs in the migration transaction. */
export async function settleLegacyPorts(client: pg.PoolClient, at: number) {
  // A rate is in game days. SQL alone cannot know which clock runs
  // this universe. Settle both sides of the old rate together.
  const { rows } = await client.query<{ id: string }>(
    `SELECT DISTINCT b.id FROM bodies b JOIN ships s ON s.docked_body_id=b.id
     WHERE s.status='docked' AND s.owner_id IS DISTINCT FROM b.owner_id
       AND s.hull_repair_hp_per_day>0 ORDER BY b.id`,
  );
  if (rows.length) {
    const { lockGround } = await import('../services/hullLocks.js');
    const { recomputePlanetRates } = await import('../sim/rebase.js');
    await lockGround(client, { ports: rows.map(r => r.id) });
    for (const { id } of rows) await recomputePlanetRates(client, id, at, { beforeIndustryIndex: true });
  }
}

/** First read of an existing universe. The written shift alone cannot
 * tell who is at school or on standby. Keep sealed clocks for wake-up. */
export async function settleIndustrialShifts(
  client: pg.PoolClient, at: number, recipe: typeof GENERIC_MINE.recipe | null = null,
) {
  const { rows } = await client.query<{ id: string }>(
    `SELECT b.id FROM bodies b
       WHERE b.body_type='planet' AND b.owner_id IS NOT NULL AND NOT b.awaiting_founders
         AND NOT EXISTS (SELECT FROM sleeping_worlds s WHERE s.body_id=b.id)
         AND EXISTS (SELECT FROM buildings p WHERE p.body_id=b.id AND p.recipe IS NOT NULL
           AND (($1::text IS NULL AND p.status='active') OR p.recipe=$1))
       ORDER BY b.id`, [recipe],
  );
  if (!rows.length) return;
  const { lockGround } = await import('../services/hullLocks.js');
  const { recomputePlanetRates } = await import('../sim/rebase.js');
  await lockGround(client, { ports: rows.map(row => row.id) });
  for (const { id } of rows) await recomputePlanetRates(client, id, at);
}

/** @spec docs/BACKLOG.md#O5-40 | docs/SCHEMA.md §162 | docs/DESIGN_GUIDE.md §6.4
 * The schemas printed before the rule and still in the store of a world take
 * the level that this world can reach, when it holds the design. One that is
 * under an open offer or a receipt keeps its key, which both sides have read. */
export async function gradeStoredSchemas(client: pg.PoolClient) {
  const { PLAN_DESIGNS, planStockKey } = await import('@atg/shared');
  const { worldTechAvailability } = await import('../services/planets.js');
  const keys = PLAN_DESIGNS.map(design => planStockKey(design));
  const { rows } = await client.query<{ id: string; seed: string; config: unknown }>(
    `SELECT id,seed,config FROM bodies b WHERE body_type='planet' AND (
       EXISTS (SELECT FROM planet_items WHERE body_id=b.id AND item_key=ANY($1::text[]))
       OR EXISTS (SELECT FROM works WHERE body_id=b.id AND kind='item' AND closed_at IS NULL
                    AND payload->>'itemKey'=ANY($1::text[]))) ORDER BY id`, [keys]);
  for (const body of rows) {
    const { maxLevel } = await worldTechAvailability(client, body);
    for (const design of PLAN_DESIGNS) {
      const level = maxLevel.get(design) ?? 1;
      if (level === 1) continue;
      const change = [body.id, planStockKey(design), planStockKey(design, level)];
      await client.query(
        `UPDATE planet_items p SET item_key=$3 WHERE body_id=$1 AND item_key=$2
           AND NOT EXISTS (SELECT FROM custody_receipts r WHERE r.subject_id=p.id AND r.phase IN ('packing','sealed'))
           AND NOT EXISTS (SELECT FROM manual_offers o WHERE o.status='open' AND o.get_asset->>'id'=p.id::text)`, change);
      await client.query(
        `UPDATE works SET payload=jsonb_set(payload,'{itemKey}',to_jsonb($3::text))
          WHERE body_id=$1 AND kind='item' AND closed_at IS NULL AND payload->>'itemKey'=$2`, change);
    }
  }
}

/** @spec docs/BACKLOG.md#O5-46 | docs/SCHEMA.md §170 | docs/DAT.md §14.194
 * The retools and conversions already open never had terms. They receive one
 * agreed factor, read from their signed length, so that their date does not
 * move: the government and the engineer are already in it. The ranks studied by
 * now are noted and do not count again. */
export async function fillRetoolTerms(client: pg.PoolClient, dayMs: number) {
  const { rows } = await client.query<{ id: string; kind: FixedWork; total_ms: string; level: WorkLevel; learned: string[] }>(
    `SELECT w.id,w.kind,w.total_ms,b.level,
       ARRAY(SELECT node_key FROM tech_unlocks t WHERE t.body_id=w.body_id AND t.node_key=ANY($1::text[])) AS learned
     FROM works w JOIN buildings b ON b.id=coalesce(w.building_id,w.host_id)
     WHERE w.kind IN ('generic','retool') AND w.closed_at IS NULL AND w.terms IS NULL`, [PREFABRICATION]);
  for (const w of rows) {
    const standard = constructionPace(w.level, { industry: 1, engineer: 0, trade: 0, rank: 0 }, 0, dayMs, w.kind).totalMs;
    await client.query('UPDATE works SET terms=$2 WHERE id=$1', [w.id, {
      key: w.kind, level: w.level, dayMs, industry: Number(w.total_ms) / standard, engineer: 0, agreed: true,
      studied: prefabricationRank(w.learned),
    }]);
  }
}

export async function runMigrations(
  pool: pg.Pool,
  dir: string = MIGRATIONS_DIR,
): Promise<string[]> {
  const applied: string[] = [];
  const files = (await readdir(dir))
    .filter((f) => /^\d{3}_.+\.sql$/.test(f))
    .sort();

  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`);
    // Verrou consultatif : deux migrateurs concurrents ne s'entrelacent pas.
    await client.query('SELECT pg_advisory_lock(727001)');
    try {
      const { rows } = await client.query<{ name: string }>(
        'SELECT name FROM schema_migrations',
      );
      const done = new Set(rows.map((r) => r.name));
      for (const file of files) {
        if (done.has(file)) continue;
        const sql = await readFile(path.join(dir, file), 'utf8');
        await client.query('BEGIN');
        try {
          await client.query(sql);
          if (file === '146_port_services.sql') await settleLegacyPorts(client, Date.now());
          if (file === '156_industrial_shifts.sql') await settleIndustrialShifts(client, Date.now());
          if (file === '162_artificial_land.sql') await gradeStoredSchemas(client);
          // The roster is independent of the stored rates. A single rebase
          // settles their last interval before writing the new slopes and edges.
          if (file === '163_generic_mine_shifts.sql' || file === '175_autonomous_mine.sql') {
            await withSavedClock(pool, client, config.TIME_SCALE,
              at => settleIndustrialShifts(client, at, GENERIC_MINE.recipe));
          }
          // @spec docs/BACKLOG.md#O4-26 | docs/SCHEMA.md §169 | docs/DAT.md §14.193
          if (file === '169_lasting_debris.sql') {
            const { settleFormerDebris } = await import('./lastingDebris.js');
            await withSavedClock(pool, client, config.TIME_SCALE, at => settleFormerDebris(client, at));
          }
          if (file === '170_retool_crew.sql')
            await fillRetoolTerms(client, GAME_DAY_SECONDS * 1000 / config.TIME_SCALE);
          await client.query(
            'INSERT INTO schema_migrations (name) VALUES ($1)',
            [file],
          );
          await client.query('COMMIT');
          applied.push(file);
        } catch (err) {
          await client.query('ROLLBACK');
          throw new Error(`Échec de la migration ${file} : ${String(err)}`);
        }
      }
    } finally {
      await client.query('SELECT pg_advisory_unlock(727001)');
    }
  } finally {
    client.release();
  }
  return applied;
}

// Exécution directe en CLI.
if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  const pool = createPool();
  runMigrations(pool)
    .then((applied) => {
      console.log(
        applied.length > 0
          ? `Migrations appliquées : ${applied.join(', ')}`
          : 'Base à jour — aucune migration à appliquer.',
      );
      return pool.end();
    })
    .catch((err) => {
      console.error(String(err));
      process.exitCode = 1;
      return pool.end();
    });
}
