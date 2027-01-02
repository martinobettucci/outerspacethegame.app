/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @verifies docs/BACKLOG.md#O6-28 | docs/DAT.md §14.29 | docs/DESIGN_GUIDE.md §1 | CLAUDE.md §15 */
/** @verifies This test file verifies: docs/MASTER_PLAN.md §W7; docs/GAME_BOOK.md §9; docs/DESIGN_GUIDE.md §6. */
// Avec ou sans industrie de niveau trois, les deux commandes suivent le même compte.
import { combatTransaction } from '../../src/services/combatRules.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { HULLS } from '@atg/shared';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { registerPlayer } from '../../src/services/players.js';
import { fabricateGear, listPlanetGear } from '../../src/services/gear.js';
import { buildShip, fleet } from '../../src/services/ships.js';
import { createTestPool, studied, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
let owner = '';
let starter = '';

const FAST = { timeScale: 1_000_000 };

async function stock(resource: string): Promise<number> {
  const { rows } = await pool.query(
    `SELECT amount_t FROM planet_stock WHERE body_id = $1 AND resource = $2`,
    [starter, resource],
  );
  return Number(rows[0]?.amount_t ?? 0);
}

async function setStock(resource: string, tons: number): Promise<void> {
  await pool.query(
    `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (body_id, resource)
     DO UPDATE SET amount_t = $3, rate_t_per_day = 0, as_of = now()`,
    [starter, resource, tons],
  );
}

/** Run due steps and births until `done`, for at most `loops` rounds of 60 ms.
 * The caller then asserts the state it reached. */
async function pump(loops: number, done: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < loops; i++) {
    await new Promise((r) => setTimeout(r, 60));
    await processDueEvents(pool, baseHandlers());
    if (await done()) return;
  }
}

const born = (name: string) => async () => (await fleet(pool, owner)).some((s) => s.name === name);
const orders = async () => (await pool.query(
  'SELECT state AS status FROM works WHERE closed_at IS NULL AND body_id = $1', [starter])).rows as { status: string }[];

beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: `wo-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Foreman',
    politics: 'scientific',
    universeSeed: `wo-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  owner = a.playerId;
  starter = a.spawn.starterPlanetId;
  // Chantier + hôtes + warehouse (balance d'items) — l'usine L3 arrive
  // dans les tests (c'est LE déclencheur).
  for (const [key, tile, level] of [
    ['shipyard', 0, 1],
    ['workshop', 1, 2],
    ['warehouse', 2, 1],
  ] as const) {
    await pool.query(
      `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce)
       VALUES ($1, $2, $4, $3, 'active', 0)`,
      [starter, key, tile, level],
    );
  }
  await setStock('steel_l', 500);
  await setStock('fuel_cells', 200);
  await setStock('silicon', 100);
  await setStock('gold', 40);
  await setStock('fuel_cold', 100);
  await setStock('fuel_hot', 100);
  await setStock('fuel_gas', 100);
});

afterAll(async () => {
  await pool.end();
});

describe('W7 — usinage partiel (usines L3)', () => {
  it('sans usine de niveau trois, le prix est pris au fil du travail', async () => {
    const before = await stock('steel_l');
    await buildShip(
      pool,
      owner,
      starter,
      { category: 'cargo', size: 's', name: 'Classic Mule' },
      FAST,
    );
    expect(await stock('steel_l')).toBeCloseTo(before, 6);
    await pump(10, born('Classic Mule'));
    expect(before - (await stock('steel_l'))).toBeCloseTo(
      HULLS.cargo_s.buildCost.steel_l!,
      3,
    );
    const ships = await fleet(pool, owner);
    expect(ships.some((s) => s.name === 'Classic Mule')).toBe(true);
  });

  it('AVEC usine L3 : rien d\'avance, naissance à la voie existante, total = coût exact', async () => {
    await pool.query(
      `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce)
       VALUES ($1, 'smelter', 3, 3, 'active', 0)`,
      [starter],
    );
    await setStock('steel_l', 500);
    await setStock('fuel_cells', 200);
    const s0 = await stock('steel_l');
    const c0 = await stock('fuel_cells');
    await buildShip(
      pool,
      owner,
      starter,
      { category: 'cargo', size: 's', name: 'Staged Mule' },
      FAST,
    );
    // RIEN débité à la commande.
    expect(await stock('steel_l')).toBeCloseTo(s0, 6);
    expect(await stock('fuel_cells')).toBeCloseTo(c0, 6);
    // L'ordre est visible avec son avancement.
    const { rows: staged } = await pool.query(
      `SELECT done_ms,state FROM works WHERE closed_at IS NULL AND body_id = $1`,
      [starter],
    );
    expect(staged).toHaveLength(1);
    await pump(30, born('Staged Mule'));
    // Naissance par ship_built (voie existante), total débité exact.
    const ships = await fleet(pool, owner);
    expect(ships.some((s) => s.name === 'Staged Mule')).toBe(true);
    expect(s0 - (await stock('steel_l'))).toBeCloseTo(
      HULLS.cargo_s.buildCost.steel_l!,
      2,
    );
    expect(c0 - (await stock('fuel_cells'))).toBeCloseTo(
      HULLS.cargo_s.buildCost.fuel_cells!,
      2,
    );
    const { rows: left } = await pool.query(
      `SELECT 1 FROM works WHERE closed_at IS NULL AND body_id = $1`,
      [starter],
    );
    expect(left).toHaveLength(0);
  });

  it('STARVED à sec, reprise AUTO au retour du stock (item)', async () => {
    await setStock('steel_l', 0);
    await setStock('silicon', 100);
    await setStock('gold', 40);
    await studied(pool, starter, 'advanced_refueling_system');
    await fabricateGear(pool, owner, starter, 'advanced_refueling_system', FAST);
    await pump(10, async () => (await orders()).some((o) => o.status === 'waiting'));
    const { rows: starved } = await pool.query(
      `SELECT state, done_ms FROM works WHERE closed_at IS NULL AND body_id = $1 AND kind = 'item'`,
      [starter],
    );
    expect(starved).toHaveLength(1);
    expect(starved[0].state).toBe('waiting');
    expect(Number(starved[0].done_ms)).toBe(0);
    await setStock('steel_l', 100);
    await combatTransaction(pool, c => recomputePlanetRates(c, starter, Date.now()));
    await pump(30, async () => (await listPlanetGear(pool, owner, starter)).items.length > 0);
    const inv = await listPlanetGear(pool, owner, starter);
    expect(inv.items).toEqual([{ itemKey: 'advanced_refueling_system', count: 1 }]);
    expect(await stock('steel_l')).toBeCloseTo(70, 5);
    const { rows: left } = await pool.query(
      `SELECT 1 FROM works WHERE closed_at IS NULL AND body_id = $1`,
      [starter],
    );
    expect(left).toHaveLength(0);
  });
});
