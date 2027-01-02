/** @spec docs/BACKLOG.md#O1-81 | docs/DAT.md §14.142 */
/** @verifies docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 | docs/SCHEMA.md §004 | CLAUDE.md §10 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BUILD_HOURS_BY_LEVEL, DEMOLISH_HOURS, projectPlanetIntel, recipesForBuilding, worksStage } from '@atg/shared';
import { config } from '../../src/config.js';
import { registerPlayer } from '../../src/services/players.js';
import { readPlanetFull } from '../../src/services/planetReading.js';
import {
  demolishBuilding, levelUpBuilding, placeBuilding, planetDetail, retoolBuilding,
} from '../../src/services/planets.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const RECIPE = recipesForBuilding('waterworks')[0]!.id;
const deployed = config.TIME_SCALE;
const setScale = (timeScale: number) => { (config as { TIME_SCALE: number }).TIME_SCALE = timeScale; };
beforeAll(async () => { pool = await createTestPool(); });
afterEach(() => setScale(deployed));
afterAll(() => pool.end());

async function colony() {
  const seed = randomUUID();
  const p = await registerPlayer(pool, {
    displayName: 'Works' + seed.slice(0, 6), politics: 'industrialist',
    email: seed + '@test.local', password: 'Test-flight-47', universeSeed: seed, luckPepper: LUCK_PEPPER,
  });
  const owner = p.playerId, home = p.spawn.starterPlanetId;
  await pool.query("DELETE FROM planet_stock WHERE body_id=$1 AND resource LIKE 'fuel_%'", [home]);
  for (const resource of ['ore', 'carbon', 'steel_l'])
    await pool.query(
      `INSERT INTO planet_stock (body_id,resource,amount_t,as_of) VALUES ($1,$2,60,now())
       ON CONFLICT (body_id,resource) DO UPDATE SET amount_t=planet_stock.amount_t+60`, [home, resource]);
  await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'waterworks') ON CONFLICT DO NOTHING", [home]);
  const seen = async (id: string, atMs: number) =>
    (await planetDetail(pool, owner, home, atMs)).buildings.find((b) => b.id === id)!;
  const row = async (id: string) => (await pool.query('SELECT * FROM buildings WHERE id=$1', [id])).rows[0];
  const settle = async (atMs: number, timeScale: number) => {
    const done = await processDueEvents(pool, baseHandlers(timeScale), { nowMs: atMs, batchSize: 300 });
    expect(done.failed).toBe(0);
  };
  return { owner, home, seen, row, settle };
}

describe.each([1, 3600])('the served start of the works at a time scale of %i', (timeScale) => {
  it('places, raises, retools and demolishes with a start that spans the real works', async () => {
    setScale(timeScale);
    const { owner, home, seen, row, settle } = await colony();
    const t0 = Date.now();
    const { buildingId: id, completesAt } = await placeBuilding(pool, owner, home, 'mine', 0, { nowMs: t0, timeScale, recipe: 'extract:ore' });
    const site = await seen(id, t0), span = completesAt.getTime() - t0;
    expect(Date.parse(site.startedAt!)).toBe(t0);
    expect(site.worksFrom).toBeNull();
    // Four stages in order, from the reading alone.
    expect([0, 0.3, 0.7].map((s) => worksStage(site, t0 + s * span))).toEqual(['grounds', 'structure', 'semi']);

    await settle(completesAt.getTime() + 1, timeScale);
    const t1 = completesAt.getTime() + 2;
    expect(await seen(id, t1)).toMatchObject({ status: 'active', startedAt: null, worksFrom: null });
    expect((await row(id)).config).not.toHaveProperty('worksMs');

    const raised = await levelUpBuilding(pool, owner, home, id, { nowMs: t1, timeScale });
    expect(await seen(id, t1)).toMatchObject({ status: 'constructing', upgradeTo: 2, startedAt: new Date(t1).toISOString() });
    const t2 = raised.completesAt.getTime() + 1;
    await settle(t2, timeScale);

    const retooled = await retoolBuilding(pool, owner, home, id, 'extract:carbon', { nowMs: t2, timeScale }).catch(() => null);
    let t3 = t2;
    if (retooled?.completesAt) {
      expect(await seen(id, t2)).toMatchObject({ status: 'retooling', startedAt: new Date(t2).toISOString() });
      t3 = retooled.completesAt.getTime() + 1;
      await settle(t3, timeScale);
      expect((await row(id)).config).not.toHaveProperty('worksMs');
    }
    await demolishBuilding(pool, owner, home, id, { nowMs: t3, timeScale });
    const falling = await seen(id, t3);
    expect(falling).toMatchObject({ status: 'demolishing', startedAt: new Date(t3).toISOString(), worksFrom: 1 });
    const end = Date.parse(falling.completesAt!);
    expect(end - t3).toBeCloseTo((DEMOLISH_HOURS * 3_600_000) / timeScale, -1);
    expect([0, 0.6, 0.9].map((s) => worksStage(falling, t3 + s * (end - t3)))).toEqual(['semi', 'structure', 'grounds']);
  });

  it('comes down from what stood, when the first works never ended', async () => {
    setScale(timeScale);
    const { owner, home, seen } = await colony();
    const t0 = Date.now();
    const { buildingId: id, completesAt } = await placeBuilding(pool, owner, home, 'waterworks', 1, { nowMs: t0, timeScale, recipe: RECIPE });
    const third = t0 + Math.round((completesAt.getTime() - t0) * 0.4);
    await demolishBuilding(pool, owner, home, id, { nowMs: third, timeScale });
    const falling = await seen(id, third);
    expect(falling.worksFrom).toBeCloseTo(0.4, 3);
    expect(worksStage(falling, third)).toBe('structure');
  });

  it('gives works of an earlier version the start of the rule, never in the future', async () => {
    setScale(timeScale);
    const { owner, home, seen } = await colony();
    const t0 = Date.now();
    const { buildingId: id } = await placeBuilding(pool, owner, home, 'waterworks', 1, { nowMs: t0, timeScale, recipe: RECIPE });
    const rule = (BUILD_HOURS_BY_LEVEL[0] * 3_600_000) / timeScale;
    await pool.query("UPDATE buildings SET config=config-'worksMs', completes_at=$2 WHERE id=$1", [id, new Date(t0 + rule / 2)]);
    expect(Date.parse((await seen(id, t0)).startedAt!)).toBeCloseTo(t0 - rule / 2, -1);
    await pool.query('UPDATE buildings SET completes_at=$2 WHERE id=$1', [id, new Date(t0 + rule * 5)]);
    expect(Date.parse((await seen(id, t0)).startedAt!)).toBe(t0);
  });

  it('says nothing more to an observer', async () => {
    setScale(timeScale);
    const { owner, home } = await colony(), stranger = await colony();
    await placeBuilding(pool, owner, home, 'waterworks', 1, { nowMs: Date.now(), timeScale, recipe: RECIPE });
    await expect(planetDetail(pool, stranger.owner, home)).rejects.toThrow();
    const body = (await pool.query('SELECT b.*, p.display_name AS owner_name FROM bodies b LEFT JOIN players p ON p.id=b.owner_id WHERE b.id=$1', [home])).rows[0];
    const full = await readPlanetFull(pool, body, Date.now(), 4 as never);
    for (const b of full.buildings) expect(Object.keys(b).sort()).toEqual(['key', 'level', 'status']);
    const text = JSON.stringify([1, 2, 3, 4].map((tier) => projectPlanetIntel(full, tier as never)));
    expect(text).not.toMatch(/startedAt|completesAt|worksMs|worksFrom|upgradeTo/);
  });
});
