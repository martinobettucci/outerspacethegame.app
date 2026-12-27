/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–5 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies This test file verifies: docs/BACKLOG.md §P1 “Seed contract” and §P2 “Starter spawn”; docs/GAME_BOOK.md §19/§22; docs/DESIGN_GUIDE.md §2.2. */
/**
 * Intégration : garanties du spawn starter (DG §2.2) sur vraie base,
 * via le VRAI flux d'inscription (registerPlayer) — CLAUDE.md §8/§15.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import {
  registerPlayer,
  RegistrationError,
  type RegisterInput,
  type RegisterResult,
} from '../../src/services/players.js';
import { verifyPassword } from '../../src/services/passwords.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';
import {
  POCKET_MIN_ISOLATION_PC,
  POCKET_NEIGHBOR_MAX_PC,
  POCKET_STAR_MAX_PC,
  POCKET_WILD_MAX_PC,
} from '../../src/gen/spawn.js';
import { pocketLuckStream, rollPocketLuck } from '../../src/gen/rolls.js';
import {
  STABLE_PYRAMID,
  STARTER_POP,
  STARTER_PRE_UNLOCKED,
  settlerTripRisk,
} from '@atg/shared';
import { unlockNode } from '../../src/services/planets.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
const universeSeed = `test-universe-${run}`;
const registeredAt = Date.now() - 7_200_000;
let first: RegisterResult;
let second: RegisterResult;

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

beforeAll(async () => {
  pool = await createTestPool();
  first = await registerPlayer(pool, {
    email: `first-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Premier',
    politics: 'industrialist',
    universeSeed, luckPepper: LUCK_PEPPER,
  }, registeredAt);
  second = await registerPlayer(pool, {
    email: `second-${run}@test.local`,
    password: 'motdepasse-solide-2',
    displayName: 'Second',
    politics: 'mercantile',
    universeSeed, luckPepper: LUCK_PEPPER,
  });
});

afterAll(async () => {
  await pool.end();
});

async function body(id: string) {
  const { rows } = await pool.query('SELECT * FROM bodies WHERE id = $1', [id]);
  return rows[0];
}

describe('spawn starter — garanties DG §2.2', () => {
  it('starter tempéré, qualité D–F, ≥ 10 tuiles, lié au compte 45 j, is_starter', async () => {
    for (const r of [first, second]) {
      const starter = await body(r.spawn.starterPlanetId);
      expect(starter.climate).toBe('temperate');
      expect(['D', 'E', 'F']).toContain(starter.quality);
      expect(starter.tiles).toBeGreaterThanOrEqual(10);
      expect(starter.is_starter).toBe(true);
      expect(starter.owner_id).toBe(r.playerId);
      const bindDays =
        (new Date(starter.account_bound_until).getTime() - Date.now()) /
        86_400_000;
      expect(bindDays).toBeGreaterThan(44);
      expect(bindDays).toBeLessThanOrEqual(45.01);
      // v2 (DG §3.2-v2 l, Round 9) : pop FIXE 350 à la pyramide
      // stationnaire — le starter naît SOUS sa capacité d'emploi.
      expect(Number(starter.population)).toBe(STARTER_POP);
      expect(Number(starter.pop_children)).toBe(
        Math.round(STARTER_POP * STABLE_PYRAMID.children),
      );
      expect(Number(starter.pop_seniors)).toBe(
        Math.round(STARTER_POP * STABLE_PYRAMID.seniors),
      );
    }
  });

  it('gisements garantis : ore, carbon, hydrogen, oxygen, silicon, cristal climatique, lithium|gold', async () => {
    const { rows } = await pool.query(
      'SELECT resource, amount_t FROM deposits WHERE body_id = $1',
      [first.spawn.starterPlanetId],
    );
    const resources = new Set(rows.map((r) => r.resource));
    for (const req of ['ore', 'carbon', 'hydrogen', 'oxygen', 'silicon', 'crystal_temperate']) {
      expect(resources.has(req), req).toBe(true);
    }
    expect(resources.has('lithium') || resources.has('gold')).toBe(true);
    for (const r of rows) expect(Number(r.amount_t)).toBeGreaterThan(0);
  });

  it('garantie du démarrage : valeur extractible ≥ coût télescope + sonde + 25 % (canon GB §19)', async () => {
    const { rows } = await pool.query(
      'SELECT sum(amount_t)::float AS total FROM deposits WHERE body_id = $1',
      [first.spawn.starterPlanetId],
    );
    // Télescope 20 ore + 10 silicon ; probe_pad 15+10 ; sonde 15+10 → ≈ 80 T.
    expect(rows[0].total).toBeGreaterThan(80 * 1.25);
  });

  it('stock de départ ×U(1.0–1.3) + 150 u de fuel du type de l\'étoile voisine', async () => {
    const { rows } = await pool.query(
      'SELECT resource, amount_t FROM planet_stock WHERE body_id = $1',
      [first.spawn.starterPlanetId],
    );
    const stock = Object.fromEntries(
      rows.map((r) => [r.resource, Number(r.amount_t)]),
    );
    expect(stock.ore).toBeGreaterThanOrEqual(100);
    expect(stock.ore).toBeLessThanOrEqual(130);
    expect(stock.water).toBeGreaterThanOrEqual(32);
    const star = await body(first.spawn.starId);
    expect(stock[`fuel_${star.star_fuel_type}`]).toBe(150);
  });

  it('savoir de départ (GB §19) : telescope/probe_pad/depot/mine/solar_field/wind_turbine débloqués, colony_program non', async () => {
    const { rows } = await pool.query(
      'SELECT node_key FROM tech_unlocks WHERE body_id = $1',
      [first.spawn.starterPlanetId],
    );
    const unlocked = new Set(rows.map((r) => r.node_key));
    for (const key of STARTER_PRE_UNLOCKED) expect(unlocked.has(key)).toBe(true);
    expect(unlocked.has('colony_program')).toBe(false);
    expect(unlocked.size).toBe(STARTER_PRE_UNLOCKED.length);
    // La pose reste payante : re-déverrouiller est refusé (déjà su).
    await expect(
      unlockNode(pool, first.playerId, first.spawn.starterPlanetId, 'mine'),
    ).rejects.toMatchObject({ code: 'already_unlocked' });
  });

  it('géométrie de la poche : étoile ≤ 40 pc et hors R_nova ; sauvages ≤ 60 pc (2 + luck §2.2b)', async () => {
    const starter = await body(first.spawn.starterPlanetId);
    const star = await body(first.spawn.starId);
    const d = dist(starter, star);
    expect(d).toBeLessThanOrEqual(POCKET_STAR_MAX_PC + 1e-6);
    expect(d).toBeGreaterThanOrEqual(Number(star.r_nova) - 1e-6);
    // §2.2b : la luck (déterministe par e-mail, tirée du poivre secret —
    // ici celui de la configuration) fixe le compte
    // exact — 2 par défaut, 3 à 1 %, 4 à 0,1 %.
    const luck = rollPocketLuck(
      pocketLuckStream(LUCK_PEPPER, `first-${run}@test.local`),
    );
    expect(first.spawn.wildPlanetIds).toHaveLength(luck.wilds);
    expect(first.spawn.starterPlanetIds).toHaveLength(luck.starters);
    // Les distances se mesurent au CENTRE de la poche (le starter primaire).
    for (const wid of first.spawn.wildPlanetIds) {
      const wild = await body(wid);
      expect(wild.owner_id).toBeNull();
      expect(dist(starter, wild)).toBeLessThanOrEqual(POCKET_WILD_MAX_PC);
      expect(dist(star, wild)).toBeGreaterThanOrEqual(Number(star.r_nova));
    }
  });

  it('le second joueur naît à 150–240 pc du premier (voisin garanti, jamais plus près)', async () => {
    const s1 = await body(first.spawn.starterPlanetId);
    const s2 = await body(second.spawn.starterPlanetId);
    const d = dist(s1, s2);
    expect(d).toBeGreaterThanOrEqual(POCKET_MIN_ISOLATION_PC);
    // Le centre est tiré dans l'anneau autour d'UN actif du voisin ; la
    // distance au starter précis peut légèrement dépasser 240 (l'ancrage
    // peut être une planète sauvage) — tolérance = rayon de poche.
    expect(d).toBeLessThanOrEqual(POCKET_NEIGHBOR_MAX_PC + POCKET_WILD_MAX_PC);
  });

  it('vaisseau personnel + Cargo-S dockés, pilote commun aux commandes du cargo', async () => {
    const { rows: ships } = await pool.query(
      'SELECT id, hull_category, hull_size, issued_name, status, docked_body_id, docked_at, created_at, fuel_as_of, survival_as_of, hull_as_of FROM ships WHERE owner_id = $1',
      [first.playerId],
    );
    const cats = ships.map((s) => s.hull_category).sort();
    expect(cats).toEqual(['cargo', 'personal']);
    for (const s of ships) {
      expect(s.issued_name).toBe(s.hull_category === 'personal' ? 'anchor' : 'hauler');
      expect(s.status).toBe('docked');
      expect(s.docked_body_id).toBe(first.spawn.starterPlanetId);
    }
    for (const ship of ships) {
      for (const key of ['docked_at', 'created_at', 'fuel_as_of', 'survival_as_of', 'hull_as_of']) {
        expect(ship[key].getTime()).toBe(registeredAt);
      }
    }
    const { rows: npcs } = await pool.query(
      'SELECT role, rarity, bound_host_type, bound_host_id, stat_rolls, created_at FROM npcs WHERE owner_id = $1',
      [first.playerId],
    );
    expect(npcs).toHaveLength(1);
    expect(npcs[0].role).toBe('pilot');
    expect(npcs[0].rarity).toBe('common');
    expect(npcs[0].bound_host_type).toBe('ship');
    expect(npcs[0].bound_host_id).toBe(ships.find(s => s.hull_category === 'cargo').id);
    expect(npcs[0].created_at.getTime()).toBe(registeredAt);
    const { rows: [founder] } = await pool.query(
      'SELECT p.created_at, b.colonized_at FROM players p JOIN bodies b ON b.owner_id=p.id WHERE p.id=$1 AND b.starter_primary',
      [first.playerId],
    );
    expect(founder.created_at.getTime()).toBe(registeredAt);
    expect(founder.colonized_at.getTime()).toBe(registeredAt);
    // Roll individuel présent (canon GB §12).
    const roll = npcs[0].stat_rolls.settler_risk_reduction;
    expect(roll).toBeGreaterThan(0);
    // Un pilote commun laisse entre 4 et 4,7 % de risque à ses colons.
    expect(settlerTripRisk([roll])).toBeGreaterThanOrEqual(0.05 - 0.06 / 6);
    expect(settlerTripRisk([roll])).toBeLessThanOrEqual(0.05 - 0.02 / 6);
  });

  // The call must name the pepper: there is no stand-in value to draw with.
  it('une inscription sans poivre est refusée : rien n’est tiré ni écrit', async () => {
    const email = `no-pepper-${run}@test.local`;
    const incomplete = {
      email, password: 'motdepasse-solide-4', displayName: 'Sans Poivre', politics: 'civic', universeSeed,
    } as RegisterInput;
    await expect(registerPlayer(pool, incomplete)).rejects.toThrow();
    const { rowCount } = await pool.query('SELECT 1 FROM players WHERE email=$1', [email]);
    expect(rowCount).toBe(0);
  });

  it('autorisations & intégrité : e-mail unique refusé, mot de passe haché vérifiable', async () => {
    await expect(
      registerPlayer(pool, {
        email: `first-${run}@test.local`,
        password: 'motdepasse-solide-3',
        displayName: 'Doublon',
        politics: 'civic',
        universeSeed, luckPepper: LUCK_PEPPER,
      }),
    ).rejects.toThrowError(RegistrationError);
    const { rows } = await pool.query(
      'SELECT password_hash FROM players WHERE id = $1',
      [first.playerId],
    );
    expect(rows[0].password_hash.startsWith('scrypt$')).toBe(true);
    expect(
      await verifyPassword('motdepasse-solide-1', rows[0].password_hash),
    ).toBe(true);
    expect(
      await verifyPassword('mauvais-mot-de-passe', rows[0].password_hash),
    ).toBe(false);
  });
});
