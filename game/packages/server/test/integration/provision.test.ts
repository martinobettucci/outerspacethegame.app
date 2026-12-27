/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–7 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Survival clocks & derelicts”; docs/GAME_BOOK.md §6/§7; docs/DESIGN_GUIDE.md §3.5/§8.8. */
/**
 * Intégration avitaillement & chemin stock-planète de la survie (GB §6/§7,
 * DG §3.5) sur vraie base : en survol de SON monde, le stock planétaire
 * nourrit l'équipage (familles food+water, tout-ou-rien, APRÈS la survie
 * de la population) et l'horloge de la coque est exempte ; monde à sec →
 * bascule, les provisions de la coque paient ; re-serve → re-exemption.
 * provisionShip remplit food/water jusqu'à la capacité de coque depuis le
 * stock. RÉGRESSIONS verrouillées : le recompute planétaire et l'arrivée
 * de transit conservaient une ligne `ships` PARTIELLE qui écrasait les
 * provisions à zéro (corrigé chunk AE). Refus §10 par requêtes directes.
 */
import { FOOD_VALUE, mealDays } from '@atg/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { registerPlayer } from '../../src/services/players.js';
import {
  provisionShip,
  relocateShipForTest,
  setShipSurvivalForTest,
} from '../../src/services/ships.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { enqueue, processDueEvents } from '../../src/sim/events.js';
import {config} from '../../src/config.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool, humanPilot, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
let owner = '';
let ownerStarter = '';
let cargo = '';
let other = '';
let otherStarter = '';

const handlers = baseHandlers();

async function ship(id: string) {
  const { rows } = await pool.query(`SELECT * FROM ships WHERE id = $1`, [id]);
  return rows[0];
}

async function setStock(bodyId: string, resource: string, tons: number) {
  await pool.query(
    `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (body_id, resource)
       DO UPDATE SET amount_t = $3, rate_t_per_day = 0, as_of = now()`,
    [bodyId, resource, tons],
  );
}

async function stockOf(bodyId: string, resource: string): Promise<number> {
  const { rows } = await pool.query(
    `SELECT amount_t FROM planet_stock WHERE body_id = $1 AND resource = $2`,
    [bodyId, resource],
  );
  return rows[0] ? Number(rows[0].amount_t) : 0;
}

async function recompute(bodyId: string, nowMs=Date.now()) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const snap = await recomputePlanetRates(client, bodyId, nowMs);
    await client.query('COMMIT');
    return snap;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: `pv-owner-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Steward',
    politics: 'industrialist',
    universeSeed: `pv-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  const b = await registerPlayer(pool, {
    email: `pv-other-${run}@test.local`,
    password: 'motdepasse-solide-2',
    displayName: 'Stranger',
    politics: 'mercantile',
    universeSeed: `pv-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  owner = a.playerId;
  ownerStarter = a.spawn.starterPlanetId;
  cargo = a.spawn.cargoShipId;
  await humanPilot(pool, cargo);
  other = b.playerId;
  otherStarter = b.spawn.starterPlanetId;
  const { rows: [pilot] } = await pool.query('SELECT bound_host_id FROM npcs WHERE id=$1', [a.spawn.pilotNpcId]);
  expect(pilot.bound_host_id).toBe(cargo);
  // Vivres planétaires généreux : la POPULATION mange aussi (priorité
  // canon) — le surplus sert l'équipage en survol.
  await setStock(ownerStarter, 'food_1', 500);
  await setStock(ownerStarter, 'water', 500);
});

afterAll(async () => {
  await pool.end();
});

describe('survol de SON monde : le stock planétaire nourrit (GB §7)', () => {
  it('RÉGRESSION : le recompute planétaire CONSERVE les provisions', async () => {
    await setShipSurvivalForTest(pool, owner, cargo, {
      food_2: 0.01,
      water: 0.01,
    });
    await relocateShipForTest(pool, owner, cargo, ownerStarter);
    await recompute(ownerStarter);
    const s = await ship(cargo);
    expect(Number(s.survival.food_2)).toBeCloseTo(0.01, 6);
    expect(Number(s.survival.water)).toBeCloseTo(0.01, 6);
  });

  it('servi : ration de chaque membre visible, horloge exempte, aucun bord', async () => {
    const snap = await recompute(ownerStarter);
    expect(snap?.rates.hoverSurvivalConsumption.food).toBeCloseTo(0.001, 6);
    expect(snap?.rates.hoverSurvivalConsumption.water).toBeCloseTo(0.001, 6);
    const s = await ship(cargo);
    expect(s.survival_watch).toBeNull();
    const { rows } = await pool.query(
      `SELECT kind FROM events WHERE processed_at IS NULL
         AND kind IN ('survival_low', 'survival_out')
         AND payload->>'shipId' = $1`,
      [cargo],
    );
    expect(rows).toEqual([]);
  });

  // This case covers a same-instant handover. Even a millisecond
  // spent working between two real queries costs food at high speed.
  let handover:number;
  it('monde à sec (familles vides, aucun arrivage) : la coque paie', async () => {
    for (const res of ['food_1', 'food_2', 'food_3', 'water']) {
      await setStock(ownerStarter, res, 0);
    }
    handover=Date.now();
    await recompute(ownerStarter,handover);
    const s = await ship(cargo);
    expect(s.survival_watch).not.toBeNull();
    // Les provisions ne sont PAS touchées par la bascule elle-même.
    expect(Number(s.survival.food_2)).toBeCloseTo(0.01, 6);
  });

  it('re-serve : le stock revient, l\'horloge se désarme, bords purgés', async () => {
    await setStock(ownerStarter, 'food_1', 500);
    await setStock(ownerStarter, 'water', 500);
    await recompute(ownerStarter,handover);
    const s = await ship(cargo);
    expect(s.survival_watch).toBeNull();
    const { rows } = await pool.query(
      `SELECT kind FROM events WHERE processed_at IS NULL
         AND kind IN ('survival_low', 'survival_out')
         AND payload->>'shipId' = $1`,
      [cargo],
    );
    expect(rows).toEqual([]);
  });

  it('RÉGRESSION : une VRAIE arrivée de transit conserve les provisions', async () => {
    // Transit minimal vers SON monde forgé en SQL (le vol lui-même est
    // couvert par ships.test.ts) ; l'événement ship_arrival fait le reste.
    await pool.query(
      `UPDATE ships SET status = 'transit',
         origin_x = x - 1, origin_y = y, dest_x = x, dest_y = y,
         dest_body_id = $2, hover_body_id = NULL,
         departed_at = now() - interval '1 hour', arrives_at = now()
       WHERE id = $1`,
      [cargo, ownerStarter],
    );
    const client = await pool.connect();
    try {
      await enqueue(client, 'ship_arrival', new Date(), { shipId: cargo });
    } finally {
      client.release();
    }
    const { processed } = await processDueEvents(pool, handlers);
    expect(processed).toBeGreaterThan(0);
    const s = await ship(cargo);
    expect(s.status).toBe('hovering');
    expect(s.hover_body_id).toBe(ownerStarter);
    expect(Number(s.survival.food_2)).toBeCloseTo(0.01, 6);
    expect(Number(s.survival.water)).toBeCloseTo(0.01, 6);
    expect(s.survival_watch).toBeNull(); // servi à l'arrivée
  });
});

describe('avitaillement (provisionShip)', () => {
  it('remplit food ET water à la capacité de coque depuis le stock', async () => {
    // Cargo S : 14 crew-days × 0.001 × 1 humain = 0.014 T de vrais repas. Le
    // monde n'a que des rations de base : quatre jours y pèsent plus lourd.
    // Compare both entries of the transfer at one simulation instant.
    // The persistent stock row is a lazy snapshot, not its present value.
    const {rows:[store]}=await pool.query(
      "SELECT amount_t, rate_t_per_day, as_of FROM planet_stock WHERE body_id=$1 AND resource='food_1'",[ownerStarter]);
    const nowMs=Date.now();
    const days=(nowMs-new Date(store.as_of).getTime())*config.TIME_SCALE/86_400_000;
    const foodBefore=Number(store.amount_t)+Math.max(days,0)*Number(store.rate_t_per_day);
    const res = await provisionShip(pool, owner, cargo,{nowMs});
    const staple = 0.004 / FOOD_VALUE.food_1.human;
    expect(res.loaded).toMatchObject({ food_1: expect.closeTo(staple, 6), food_2: 0, food_3: 0 });
    expect(res.loaded.water).toBeCloseTo(0.004, 6);
    expect(mealDays(res.stores, { human: 0.001, vess: 0 })).toBeCloseTo(14, 4);
    expect(res.stores.water).toBeCloseTo(0.014, 6);
    const s = await ship(cargo);
    expect(s.survival).toMatchObject({ food_2: expect.closeTo(0.01, 6), food_1: expect.closeTo(staple, 6) });
    expect(await stockOf(ownerStarter, 'food_1')).toBeCloseTo(
      foodBefore - staple,
      6,
    );
  });

  it('plein : refusé explicitement', async () => {
    await expect(provisionShip(pool, owner, cargo)).rejects.toThrow(
      /already fully provisioned/,
    );
  });

  it('stock partiel : charge ce qui existe (la nourriture fine d\'abord)', async () => {
    await setShipSurvivalForTest(pool, owner, cargo, { food_1: 0, food_2: 0, water: 0.014 });
    for (const res of ['food_1', 'food_2', 'food_3']) {
      await setStock(ownerStarter, res, 0);
    }
    await setStock(ownerStarter, 'food_2', 0.005);
    const res = await provisionShip(pool, owner, cargo);
    expect(res.loaded.food_2).toBeCloseTo(0.005, 6);
    expect(res.loaded.water).toBeCloseTo(0, 6);
    await setStock(ownerStarter, 'food_1', 500); // fixture restaurée
    await recompute(ownerStarter);
  });

  it('§10 : autrui n\'avitaille pas MA coque (vérification du propriétaire avant le port)', async () => {
    const before=(await pool.query('SELECT survival FROM ships WHERE id=$1',[cargo])).rows[0].survival;
    await expect(provisionShip(pool, other, cargo)).rejects.toMatchObject({code:'forbidden'});
    expect((await pool.query('SELECT survival FROM ships WHERE id=$1',[cargo])).rows[0].survival).toEqual(before);
  });

  it('§10 : jamais depuis le monde d\'AUTRUI', async () => {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y,
          status, hover_body_id, fuel)
       VALUES ($1, 'cargo', 's', $2,
          (SELECT x FROM bodies WHERE id = $3),
          (SELECT y FROM bodies WHERE id = $3),
          'hovering', $3, '{"cold": 5}') RETURNING id`,
      [owner, `pv-foreign-${run}`, otherStarter],
    );
    await expect(provisionShip(pool, owner, rows[0]!.id)).rejects.toThrow(
      /provisions at a world you own/,
    );
    await pool.query(`DELETE FROM ships WHERE id = $1`, [rows[0]!.id]);
  });

  it('§10 : le vaisseau personnel n\'embarque pas de vivres (GB §21)', async () => {
    const { rows } = await pool.query(
      `SELECT id FROM ships WHERE owner_id = $1 AND hull_category = 'personal'`,
      [owner],
    );
    await expect(provisionShip(pool, owner, rows[0].id)).rejects.toThrow(
      /cannot carry provisions/,
    );
  });

  it('sans équipage : capacité nulle, refus explicite', async () => {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y,
          status, docked_body_id, docked_at, fuel)
       VALUES ($1, 'cargo', 's', $2,
          (SELECT x FROM bodies WHERE id = $3),
          (SELECT y FROM bodies WHERE id = $3),
          'docked', $3, now(), '{"cold": 5}') RETURNING id`,
      [owner, `pv-nocrew-${run}`, ownerStarter],
    );
    await expect(provisionShip(pool, owner, rows[0]!.id)).rejects.toThrow(
      /no crew aboard/,
    );
    await pool.query(`DELETE FROM ships WHERE id = $1`, [rows[0]!.id]);
  });
});
