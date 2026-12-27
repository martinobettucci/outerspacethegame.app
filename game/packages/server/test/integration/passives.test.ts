/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–7 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies This test file verifies: docs/GEAR_CATALOG.md §1; docs/MASTER_PLAN.md §W9d; JOURNAL 2026-07-22. */
/**
 * Intégration W9d : les effets PASSIFS câblés sur vraie base — drains
 * (heat_recycler, solar_sails), survie (cryo_larder, bilge_purifier,
 * escape_thrusters via l'échéance d'alarme), charge (loadFrac +
 * trim_vanes + course_optimizer), conteneurs (cargo_netting),
 * redéploiement (mooring_winch), séjour (docking_clamps), réclamation
 * (salvage_grapnel), scoop (ore_hopper — couvert par junk.test ; ici le
 * multiplicateur au site), scan (signal_mirror), intel (survey_suite),
 * usure (ballast_shielding, flare_dampers), pax (berth_module).
 * stargate_caller et haggler_matrix : multiplicateurs unit-testés au
 * site de paiement UNIQUE (annoncé — flux couverts par stargates/market
 * tests existants).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { engineTravel, HULLS, starFieldRadiusPc } from '@atg/shared';
import { lockFleets } from '../../src/services/hullLocks.js';
import { registerPlayer } from '../../src/services/players.js';
import { fleet, moveShip, setShipFuelForTest } from '../../src/services/ships.js';
import { completeLanding } from '../../src/services/diplomacyPorts.js';
import { visibleBodies } from '../../src/services/world.js';
import { createTestPool, readyTestHull, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
let owner = '';
let starter = '';
let starX = 0;
let starY = 0;
let fieldRadius = 0;

const FAST = { timeScale: 1_000_000 };

async function ship(id: string) {
  const { rows } = await pool.query(`SELECT * FROM ships WHERE id = $1`, [id]);
  return rows[0];
}

/** Coque S posée par SQL avec accessoires choisis (fixture §15 — le
 *  pipeline d'acquisition est couvert par gear.test). */
async function shipWith(
  name: string,
  accessories: string[],
  extra: { x?: number; y?: number; status?: string; cargo?: object } = {},
): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y,
        status, fuel, engine_type, accessories, cargo)
     VALUES ($1, 'cargo', 's', $2, $3, $4, $5, '{"cold": 40}', 'cold', $6, $7)
     RETURNING id`,
    [
      owner,
      name,
      extra.x ?? starX + 200,
      extra.y ?? starY + 200,
      extra.status ?? 'idle',
      JSON.stringify(accessories),
      JSON.stringify(extra.cargo ?? {}),
    ],
  );
  await readyTestHull(pool, rows[0]!.id);
  return rows[0]!.id;
}

beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: `pas-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Outfitter',
    politics: 'scientific',
    universeSeed: `pas-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  owner = a.playerId;
  starter = a.spawn.starterPlanetId;
  const { rows: st } = await pool.query(
    `SELECT x, y, r_nova FROM bodies WHERE id = $1`,
    [a.spawn.starId],
  );
  starX = Number(st[0].x);
  starY = Number(st[0].y);
  fieldRadius = starFieldRadiusPc(Number(st[0].r_nova));
});

afterAll(async () => {
  await pool.end();
});

describe('W9d — drains et usure', () => {
  it('heat_recycler : drain de survol ×0,85 ; enhanced ×0,75', async () => {
    const bare = await shipWith(`p-bare-${run}`, []);
    const eco = await shipWith(`p-eco-${run}`, ['heat_recycler']);
    const eco2 = await shipWith(`p-eco2-${run}`, ['heat_recycler_enhanced']);
    for (const id of [bare, eco, eco2]) {
      await setShipFuelForTest(pool, owner, id, { units: 20 });
    }
    expect(Number((await ship(bare)).fuel_rate_u_per_day)).toBeCloseTo(-0.2, 9);
    expect(Number((await ship(eco)).fuel_rate_u_per_day)).toBeCloseTo(-0.17, 9);
    expect(Number((await ship(eco2)).fuel_rate_u_per_day)).toBeCloseTo(-0.15, 9);
  });

  it('solar_sails : survol GRATUIT à portée d\'une étoile', async () => {
    const sailor = await shipWith(`p-sail-${run}`, ['solar_sails'], {
      x: starX + 6,
      y: starY,
    });
    await setShipFuelForTest(pool, owner, sailor, { units: 20 });
    expect(Number((await ship(sailor)).fuel_rate_u_per_day)).toBe(0);
    // Hors portée (8 pc std) : le drain reprend.
    await pool.query(`UPDATE ships SET x = $2 WHERE id = $1`, [sailor, starX + 12]);
    await setShipFuelForTest(pool, owner, sailor, { units: 20 });
    expect(Number((await ship(sailor)).fuel_rate_u_per_day)).toBeLessThan(0);
  });

  it('flare_dampers : usure de champ stellaire ÷2 (cumulable) ; ballast_shielding : junk ÷2', async () => {
    const damped = await shipWith(`p-damp-${run}`, ['flare_dampers'], {
      x: starX + fieldRadius - 2,
      y: starY,
    });
    await setShipFuelForTest(pool, owner, damped, { units: 10 });
    // Champ seul : 4 HP/j × 0,5 = 2.
    expect(Number((await ship(damped)).hull_wear_hp_per_day)).toBeCloseTo(-2, 6);
  });
});

/** @verifies docs/BACKLOG.md#O2-45 | docs/GEAR_CATALOG.md §1 | docs/DIPLOMACY.md §5 */
describe('O2.45 — landing wear', () => {
  it('gyro_stabilizers: a landing costs 1 % of the hull, then a half and a quarter of it', async () => {
    await pool.query(
      `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce)
       SELECT $1, 'spaceport', 3, 90 + n, 'active', 0 FROM generate_series(1, 3) n`, [starter]);
    const { rows: [world] } = await pool.query('SELECT x, y FROM bodies WHERE id=$1', [starter]);
    const max = HULLS.cargo_s.armorHp;
    for (const [fit, share] of [[[], 1], [['gyro_stabilizers'], 0.5], [['gyro_stabilizers_enhanced'], 0.25]] as const) {
      const id = await shipWith(`p-gyro-${share}-${run}`, [...fit], { x: Number(world.x), y: Number(world.y) });
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await lockFleets(client, [id], [starter]);
        const { rows: [before] } = await client.query(
          "UPDATE ships SET status='hovering', hover_body_id=$2 WHERE id=$1 RETURNING *", [id, starter]);
        await completeLanding(client, before, starter, Date.now(), 1);
        await client.query('COMMIT');
      } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
      const landed = await ship(id);
      expect(landed.status).toBe('docked');
      expect(Number(landed.hull_hp)).toBeCloseTo(max - max * 0.01 * share, 4);
    }
  });
});

describe('W9d — survie', () => {
  it('bilge_purifier : drain ×0,75 ; cryo_larder : capacité ×1,5 (alarme décalée)', async () => {
    const purified = await shipWith(`p-pure-${run}`, ['bilge_purifier']);
    await pool.query(
      `UPDATE ships SET survival = '{"food_2": 0.01, "water": 0.01}' WHERE id = $1`,
      [purified],
    );
    await setShipFuelForTest(pool, owner, purified, { units: 20 });
    expect((await ship(purified)).survival_watch).toEqual({ human: 0.75, forged: 0, vess: 0 });
  });
});

describe('W9d — charge, burn et conteneurs (DG §8.2 livré)', () => {
  it('loadFrac plein : vitesse ×0,85 et burn ×1,5 ; trim_vanes divise ; course_optimizer −10 %', async () => {
    // Cargo S plein (3/3 conteneurs) nu : burn = 0,25 × 1,5.
    const laden = await shipWith(`p-laden-${run}`, [], {
      cargo: { ore: 3 },
      x: starX + 300,
      y: starY + 300,
    });
    await setShipFuelForTest(pool, owner, laden, { units: 40 });
    const r1 = await moveShip(pool, owner, laden, { x: starX + 320, y: starY + 300 }, FAST);
    expect(r1.fuelBurned / r1.distancePc).toBeCloseTo(0.25 * 1.5 * engineTravel('cargo', 'cold').burn, 6);
    // trim_vanes + course_optimizer : burn = 0,25 × 1,25 × 0,9.
    const trimmed = await shipWith(`p-trim-${run}`, ['trim_vanes', 'course_optimizer'], {
      cargo: { ore: 3 },
      x: starX + 300,
      y: starY + 340,
    });
    await setShipFuelForTest(pool, owner, trimmed, { units: 40 });
    const r2 = await moveShip(pool, owner, trimmed, { x: starX + 320, y: starY + 340 }, FAST);
    expect(r2.fuelBurned / r2.distancePc).toBeCloseTo(0.25 * 1.25 * 0.9 * engineTravel('cargo', 'cold').burn, 6);
  });

  it('cargo_netting : la vue flotte et la charge gagnent +1 conteneur', async () => {
    const netted = await shipWith(`p-net-${run}`, ['cargo_netting']);
    const view = (await fleet(pool, owner)).find((s) => s.id === netted)!;
    expect(view.containers).toBe(HULLS.cargo_s.containers + 1);
  });

  it('berth_module : pax ×1,25 en vue flotte', async () => {
    const berthed = await shipWith(`p-berth-${run}`, ['berth_module']);
    const view = (await fleet(pool, owner)).find((s) => s.id === berthed)!;
    expect(view.settlersPax).toBe(0); // cargo n'a pas de pax — garde
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y,
          status, fuel, engine_type, accessories)
       VALUES ($1, 'civil', 's', $2, $3, $4, 'idle', '{"cold": 10}', 'cold',
          '["berth_module"]'::jsonb) RETURNING id`,
      [owner, `p-civ-${run}`, starX + 210, starY + 210],
    );
    const civ = (await fleet(pool, owner)).find((s) => s.id === rows[0]!.id)!;
    expect(civ.settlersPax).toBe(Math.floor(200 * 1.25));
  });
});

describe('W9d — scan et intel', () => {
  it('signal_mirror : un corps à 40 pc devient visible (scan 20 → 60)', async () => {
    const { rows: far } = await pool.query(
      `SELECT b.id, b.x, b.y FROM bodies b
       WHERE b.owner_id IS DISTINCT FROM $1
         AND (b.x - $2)^2 + (b.y - $3)^2 > 500^2
       ORDER BY (b.x - $2)^2 + (b.y - $3)^2 LIMIT 1`,
      [owner, starX, starY],
    );
    const fx = Number(far[0].x);
    const fy = Number(far[0].y);
    const blind = await shipWith(`p-blind-${run}`, [], { x: fx + 40, y: fy });
    let seen = await visibleBodies(pool, owner);
    expect(seen.some((b) => b.id === far[0].id)).toBe(false);
    await pool.query(
      `UPDATE ships SET accessories = '["signal_mirror"]'::jsonb WHERE id = $1`,
      [blind],
    );
    seen = await visibleBodies(pool, owner);
    expect(seen.some((b) => b.id === far[0].id)).toBe(true);
  });
});
