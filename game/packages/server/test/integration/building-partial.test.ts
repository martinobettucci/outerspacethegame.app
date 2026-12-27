/** @verifies docs/BACKLOG.md#O6-28 | docs/DAT.md §14.29 | docs/DESIGN_GUIDE.md §1 | CLAUDE.md §15 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/MASTER_PLAN.md §W7 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.143 */
/**
 * A world with an industry of level 3 builds like any other: a construction
 * and a level take their goods as they progress, without instalments. The
 * armour of a new level comes with its last hour only, whatever happens in
 * the meantime.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { BUILDINGS, type ResourceBundle } from '@atg/shared';
import { config } from '../../src/config.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { registerPlayer } from '../../src/services/players.js';
import { demolishBuilding, levelUpBuilding, placeBuilding, planetDetail } from '../../src/services/planets.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
let owner = '';
let starter = '';

const timeScale = 1;
const HOUR = 3_600_000;
const handlers = baseHandlers(timeScale);
const deployed = config.TIME_SCALE;
const T0 = Date.now();
const PRICE = BUILDINGS.depot.placementCost as Record<string, number>;
const GOOD = Object.keys(PRICE)[0]!;

/** What the world holds, and nothing else moves it than the works. */
async function setStock(goods: ResourceBundle, atMs: number): Promise<void> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [starter]);
    for (const [resource, tons] of Object.entries(goods)) await c.query(
      `INSERT INTO planet_stock (body_id, resource, amount_t, as_of) VALUES ($1, $2, $3, $4)
       ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = $3, rate_t_per_day = 0, as_of = $4`,
      [starter, resource, tons, new Date(atMs)]);
    await recomputePlanetRates(c, starter, atMs);
    await c.query('COMMIT');
  } finally { c.release(); }
}
const settle = async (nowMs: number) =>
  expect((await processDueEvents(pool, handlers, { nowMs, batchSize: 5000 })).failed).toBe(0);
const seen = async (id: string, atMs: number) =>
  (await planetDetail(pool, owner, starter, atMs)).buildings.find((b) => b.id === id)!;
const share = (b: Record<string, number>, n: number) =>
  Object.fromEntries(Object.entries(b).map(([r, t]) => [r, t * n]));

beforeAll(async () => {
  pool = await createTestPool();
  (config as { TIME_SCALE: number }).TIME_SCALE = timeScale;
  const a = await registerPlayer(pool, {
    email: `bp-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Foreman',
    politics: 'industrialist',
    universeSeed: `bp-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  owner = a.playerId;
  starter = a.spawn.starterPlanetId;
  // An industry of level 3 at work. Its furnace idles: it would eat the ore
  // whose bill these tests measure.
  await pool.query(
    `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce, recipe, run_pct)
     VALUES ($1, 'smelter', 3, 0, 'active', 0, 'steel_l', 0)`,
    [starter],
  );
  await pool.query("DELETE FROM buildings WHERE body_id=$1 AND key<>'smelter'", [starter]);
  await pool.query(
    `INSERT INTO tech_unlocks (body_id, node_key) VALUES ($1, 'depot')
     ON CONFLICT DO NOTHING`,
    [starter],
  );
});

afterAll(async () => {
  (config as { TIME_SCALE: number }).TIME_SCALE = deployed;
  await pool.end();
});

describe('works on a world with an industry of level 3', () => {
  it('has no instalment: the goods leave the store with the works', async () => {
    await setStock({ ore: 0, carbon: 0, steel_l: 0, ...share(PRICE, 2) }, T0);
    const { buildingId, completesAt } = await placeBuilding(pool, owner, starter, 'depot', 1, { nowMs: T0, timeScale });
    expect((await pool.query('SELECT 1 FROM work_orders WHERE body_id=$1', [starter])).rowCount).toBe(0);
    const half = Math.round((T0 + completesAt!.getTime()) / 2);
    expect((await seen(buildingId, half)).works!.taken[GOOD as 'ore']).toBeCloseTo(PRICE[GOOD]! / 2, 1);
    await settle(completesAt!.getTime() + 1);
    const { rows: [b] } = await pool.query('SELECT status, config FROM buildings WHERE id=$1', [buildingId]);
    expect(b.status).toBe('active');
    expect(b.config.investedPaid[GOOD]).toBeCloseTo(PRICE[GOOD]!, 9);
  });

  it('gives back half of what a stopped construction had taken', async () => {
    const at = T0 + 100 * HOUR;
    await setStock(share(PRICE, 0.3), at);
    const { buildingId } = await placeBuilding(pool, owner, starter, 'depot', 2, { nowMs: at, timeScale });
    await settle(at + 40 * HOUR);
    const { works } = await seen(buildingId, at + 40 * HOUR);
    expect(works).toMatchObject({ state: 'waiting' });
    const taken = works!.taken[GOOD as 'ore']!;
    expect(taken).toBeGreaterThan(PRICE[GOOD]! * 0.28);
    expect(taken).toBeLessThanOrEqual(PRICE[GOOD]! * 0.3);
    const { refunded } = await demolishBuilding(pool, owner, starter, buildingId, { nowMs: at + 40 * HOUR, timeScale });
    expect(refunded[GOOD as 'ore']).toBeCloseTo(taken / 2, 1);
    expect((await pool.query('SELECT 1 FROM works WHERE building_id=$1 AND closed_at IS NULL', [buildingId])).rowCount).toBe(0);
  });

  it('withholds the armour of a level until its last hour, damage during a stop included', async () => {
    const at = T0 + 200 * HOUR, raise = BUILDINGS.depot.levelUpCost[0]! as Record<string, number>;
    const { rows: [site] } = await pool.query(
      `INSERT INTO buildings(body_id,key,level,status,workforce,combat_hp,tile_index)
         VALUES ($1,'depot',1,'active',0,100,3),($1,'depot',2,'active',0,NULL,4) RETURNING id`, [starter]);
    await setStock(share(raise, 0.5), at);
    const { completesAt } = await levelUpBuilding(pool, owner, starter, site.id, { nowMs: at, timeScale });
    const span = completesAt!.getTime() - at;
    await settle(at + 2 * span);
    expect(await seen(site.id, at + 2 * span)).toMatchObject(
      { level: 1, upgradeTo: 2, status: 'constructing', condition: { maxHp: 1500, hp: 100 }, works: { state: 'waiting' } });
    await pool.query('UPDATE buildings SET combat_hp=80,incident_at=now(),condition_revision=condition_revision+1 WHERE id=$1', [site.id]);
    await setStock(raise, at + 2 * span);
    await settle(at + 2 * span + Math.round(span / 4));
    expect(await seen(site.id, at + 2 * span + Math.round(span / 4))).toMatchObject(
      { level: 1, upgradeTo: 2, status: 'constructing', condition: { hp: 80 }, works: { state: 'running' } });
    await settle(at + 3 * span);
    expect(await seen(site.id, at + 3 * span)).toMatchObject(
      { level: 2, upgradeTo: null, status: 'active', condition: { hp: 1580, maxHp: 3000, repairOre: 8 } });
  });
});
