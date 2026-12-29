/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O6-28 | docs/DAT.md §14.29 | docs/DESIGN_GUIDE.md §1 | CLAUDE.md §15 */
/** @spec docs/BACKLOG.md#O6-28 | docs/DAT.md §14.29 | docs/DESIGN_GUIDE.md §1 | CLAUDE.md §15 */
/** @verifies docs/BACKLOG.md#O6-24 | docs/DAT.md §14.27 | CLAUDE.md §15 */
/** @spec docs/BACKLOG.md#O6-24 | docs/DAT.md §14.27 | CLAUDE.md §15 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
/** @verifies docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–7 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–7 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { accessoryNode, SERVICE_EFFECTS, crewNeeded, isService, MIN_CREW, starterStores, watchOf, type HullSize } from '@atg/shared';
/** @verifies This test file verifies: CLAUDE.md §15; docs/DAT.md §6. */
/**
 * Base de test dédiée (atg_test) sur la MÊME instance Postgres locale que
 * le dev — vraie base, vraies migrations (CLAUDE.md §15), sans polluer
 * l'univers de démonstration seedé de la base `atg`.
 */
import type pg from 'pg';
import { config, loadConfig } from '../../src/config.js';
import { runMigrations } from '../../src/db/migrate.js';
import { createPool } from '../../src/db/pool.js';
import { evalLazy, type LazyQuantity } from '../../src/sim/lazy.js';
import { afterAll } from 'vitest';
import { reserveFixtures } from './reservation.js';

// Registered before the suite's own teardown. Vitest runs teardown hooks
// in reverse order, keeping this session alive until the application's
// last pool has drained. Session loss releases the PostgreSQL lock too.
let release: (() => Promise<void>) | undefined;
afterAll(async () => {
  await release?.();
  release = undefined;
});

const QUERY_LIMIT_MS = 50_000;
export async function createTestPool(): Promise<pg.Pool> {
  const config = loadConfig(process.env);
  const lease = await reserveFixtures(config.DATABASE_URL, async (address) => {
    const pool = createPool(address);
    // A frozen query fails alone, before the limit of its test: it would keep
    // its locks and stop every file that comes after it.
    pool.on('connect', (client) => { void client.query(`SET statement_timeout = ${QUERY_LIMIT_MS}`); });
    try {
      const current = await pool.query<{ name: string }>('SELECT current_database() AS name');
      if (current.rows[0]?.name !== 'atg_test') throw new Error('Unexpected fixture database.');
      await runMigrations(pool);
      await pool.query('TRUNCATE economic_observations, observation_intervals, events, npcs, ships, bodies, players, junk_fields CASCADE');
      return pool;
    } catch (error) {
      await pool.end();
      throw error;
    }
  });
  release = lease.release;
  return lease.value;
}

/** The pepper of the configuration: a registration names it, as the game does.
 * @spec docs/DESIGN_GUIDE.md §2.2b */
export const LUCK_PEPPER = config.LUCK_PEPPER;

/** Services inserted without staff work slowly (DESIGN_GUIDE §3.4.1). A test
 * about something else gives the services of its world their crew, with a small
 * margin for the births of the run. The next computation finds the same rates. */
export async function staffServices(pool: pg.Pool, bodyId: string) {
  const { rows } = await pool.query(
    `SELECT b.id,b.key,b.level,b.workforce,w.population FROM buildings b JOIN bodies w ON w.id=b.body_id
      WHERE b.body_id=$1`, [bodyId],
  );
  for (const { id, key, level, workforce, population } of rows) {
    if (!isService(key) || SERVICE_EFFECTS[key] === 'clock') continue;
    const crew = Math.ceil(crewNeeded(key, level, Number(population)) * 1.1);
    if (workforce < crew) await pool.query('UPDATE buildings SET workforce=$2 WHERE id=$1', [id, crew]);
  }
  await pool.query("UPDATE bodies SET service_rates='{}' WHERE id=$1", [bodyId]);
}

/** Synthetic hulls inserted by service tests need a real complement to
 * reach flight. Never substitute this for the player's recruitment flow.
 * Fire-control, navigation and risk modifiers remain neutral. */
export async function staffTestHull(pool: pg.Pool, id: string, vacantSeats = 0) {
  const { rows: [vessel] } = await pool.query(
    "SELECT owner_id,hull_size,hull_category FROM ships WHERE id=$1", [id],
  );
  if (!vessel || ['probe', 'personal'].includes(vessel.hull_category)) {
    throw new Error('Expected a crewed hull');
  }
  const count = MIN_CREW[vessel.hull_size as HullSize] - vacantSeats;
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO npcs(gender,face,owner_id,people,role,rarity,bound_host_type,bound_host_id,stat_rolls)
       SELECT 'she',1,$1,'human','engineer','common','ship',$2,'{}'
         FROM generate_series(1,$3::int) RETURNING id`, [vessel.owner_id, id, count],
  );
  return rows.map(row => row.id);
}

/** Synthetic free-space fixtures only. Do not mask an explicit dry tank,
 * a partial, legacy or in-service manifest. Flight tests with a real
 * port must use provisionShip instead. */
export async function readyTestHull(pool: pg.Pool,id:string) {
  const {rowCount}=await pool.query(
    `UPDATE ships SET survival='{"food_2":4,"water":4,"oxygen":0.24}'
       WHERE id=$1 AND survival='{}' AND survival_watch IS NULL`,[id],
  );
  if(!rowCount)throw new Error('Specify an empty synthetic hull or stock it explicitly.');
  return staffTestHull(pool,id);
}

/** A stored amount with its flow and date, as the server reads them.
 * A missing row is an empty reserve. */
export async function stockRecord(pool: pg.Pool, bodyId: string, resource: string): Promise<LazyQuantity> {
  const { rows: [row] } = await pool.query(
    'SELECT amount_t, rate_t_per_day, as_of FROM planet_stock WHERE body_id=$1 AND resource=$2',
    [bodyId, resource],
  );
  if (!row) return { amount: 0, ratePerDay: 0, asOfMs: 0 };
  return { amount: Number(row.amount_t), ratePerDay: Number(row.rate_t_per_day), asOfMs: new Date(row.as_of).getTime() };
}

/** What `before` holds on the date `after` was written, without any command.
 * Residents drink and mines dig between two reads, faster on a fast clock,
 * so an exact movement is the difference with this amount. */
export function carriedTo(before: LazyQuantity, after: LazyQuantity): number {
  return evalLazy(before, after.asOfMs, config.TIME_SCALE, { min: 0 });
}

/** One pilot in ten is a Vess, three in ten are Forged. A test that measures
 * human rations fixes the people of the starter crew, and packs for it. */
export async function humanPilot(pool: pg.Pool, shipId: string) {
  await pool.query("UPDATE npcs SET people='human' WHERE bound_host_type='ship' AND bound_host_id=$1", [shipId]);
  await pool.query('UPDATE ships SET survival=$2 WHERE id=$1', [shipId, starterStores(watchOf(['human']))]);
}

/** The world has already studied these accessories. For a test of the
 * manufacture itself: the study has its own, in accessoryDiscovery.test.ts. */
export async function studied(pool: pg.Pool, bodyId: string, ...items: string[]) {
  const nodes = items.map((item) => accessoryNode(item));
  if (nodes.includes(null)) throw new Error('One of these items needs no study.');
  await pool.query(
    'INSERT INTO tech_unlocks(body_id,node_key) SELECT $1,unnest($2::text[]) ON CONFLICT DO NOTHING', [bodyId, nodes],
  );
}
