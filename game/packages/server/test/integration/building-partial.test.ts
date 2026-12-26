/** @verifies docs/BACKLOG.md#O6-28 | docs/DAT.md §14.29 | docs/DESIGN_GUIDE.md §1 | CLAUDE.md §15 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @verifies This test file verifies: docs/MASTER_PLAN.md §W7 (reste : bâtiments en usinage partiel); JOURNAL 2026-07-22 (plan W7-bâtiments persisté); docs/SCHEMA.md (migration 040). */
/**
 * Intégration W7-bâtiments — usinage partiel du PLACEMENT et de la
 * MONTÉE de niveau : sur un monde à industrie L3 active, rien n'est
 * payé d'avance ; 20 paliers de 5 % débitent le stock, chaque palier
 * CUMULE investedPaid (PATCH 10-4) ; starved à sec, reprise auto ;
 * activation au 20e par construction_complete (voie existante) ;
 * démolition en cours d'ordre = ordre annulé, remboursement 50 % du
 * DÉJÀ-payé seulement.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { BUILDINGS } from '@atg/shared';
import { config } from '../../src/config.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { registerPlayer } from '../../src/services/players.js';
import { demolishBuilding, placeBuilding,levelUpBuilding,planetDetail } from '../../src/services/planets.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
let owner = '';
let starter = '';

const FAST = { timeScale: 1_000_000 };
const handlers = baseHandlers(1_000_000);

async function stock(resource: string): Promise<number> {
  const { rows } = await pool.query(
    `SELECT amount_t, rate_t_per_day, as_of FROM planet_stock
     WHERE body_id = $1 AND resource = $2`,
    [starter, resource],
  );
  if (!rows[0]) return 0;
  return (
    Number(rows[0].amount_t) +
    (Number(rows[0].rate_t_per_day) * (Date.now() - new Date(rows[0].as_of).getTime())) *
      config.TIME_SCALE / 86_400_000
  );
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

async function drainSteps(maxLoops = 80): Promise<void> {
  for (let i = 0; i < maxLoops; i++) {
    // Observe the next deadline, including submillisecond scaled orders,
    // instead of sleeping through an unbounded number of retries.
    const { rows: [edge] } = await pool.query(
      `SELECT min(due_at) AS instant FROM events WHERE processed_at IS NULL
         AND kind IN ('work_step', 'construction_complete')`,
    );
    if (!edge.instant) return;
    await processDueEvents(pool, handlers, { nowMs: edge.instant.getTime() });
    const { rows } = await pool.query(
      `SELECT count(*)::int AS n FROM events
       WHERE processed_at IS NULL
         AND kind IN ('work_step', 'construction_complete')`,
    );
    if (rows[0].n === 0) return;
  }
}

beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: `bp-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Foreman',
    politics: 'industrialist',
    universeSeed: `bp-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  owner = a.playerId;
  starter = a.spawn.starterPlanetId;
  // Industrie L3 ACTIVE (fixture §15) + unlock du depot.
  // Its furnace idles: it would eat the ore whose bill these tests measure.
  await pool.query(
    `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce, recipe, run_pct)
     VALUES ($1, 'smelter', 3, 0, 'active', 0, 'steel_l', 0)`,
    [starter],
  );
  await pool.query(
    `INSERT INTO tech_unlocks (body_id, node_key) VALUES ($1, 'depot')
     ON CONFLICT DO NOTHING`,
    [starter],
  );
});

afterAll(async () => {
  await pool.end();
});

describe('W7-bâtiments — usinage partiel', () => {
  it('placement : rien d\'avance, paliers débités, investedPaid cumulé, actif au 20e', async () => {
    const cost = BUILDINGS.depot.placementCost as Record<string, number>;
    const res = Object.keys(cost)[0]!;
    await setStock(res, (cost[res] ?? 0) + 100);
    const before = await stock(res);
    const r = await placeBuilding(pool, owner, starter, 'depot', 1, FAST);
    // Rien d'avance : le stock n'a pas bougé à la commande.
    expect(before - (await stock(res))).toBeLessThan(0.5);
    const { rows: order } = await pool.query(
      `SELECT id FROM work_orders WHERE kind = 'building'
         AND payload->>'buildingId' = $1`,
      [r.buildingId],
    );
    expect(order[0]).toBeTruthy();
    await drainSteps();
    const { rows: b } = await pool.query(
      `SELECT status, config FROM buildings WHERE id = $1`,
      [r.buildingId],
    );
    expect(b[0].status).toBe('active');
    // investedPaid = coût INTÉGRAL cumulé par les 20 paliers.
    expect(Number(b[0].config.investedPaid[res])).toBeCloseTo(cost[res]!, 6);
    expect(before - (await stock(res))).toBeCloseTo(cost[res]!, 1);
  });

  it('starved à sec, reprise ; démolition EN COURS d\'ordre : annulé, 50 % du déjà-payé', async () => {
    const cost = BUILDINGS.depot.placementCost as Record<string, number>;
    const res = Object.keys(cost)[0]!;
    // Détruit le depot précédent pour libérer maxInstances/tuile ? depot
    // est MULTIPLE — on en pose un second, à sec.
    await setStock(res, 0);
    const r = await placeBuilding(pool, owner, starter, 'depot', 2, FAST);
    await drainSteps(15); // retries à vide
    const { rows: o1 } = await pool.query(
      `SELECT status, steps_done FROM work_orders
       WHERE kind = 'building' AND payload->>'buildingId' = $1`,
      [r.buildingId],
    );
    expect(o1[0].status).toBe('starved');
    expect(Number(o1[0].steps_done)).toBe(0);
    // Réapprovisionne JUSTE 5 paliers, laisse tourner, puis démolit.
    await setStock(res, (cost[res]! / 20) * 5 + 0.01);
    await drainSteps(20);
    const { rows: b1 } = await pool.query(
      `SELECT config, status FROM buildings WHERE id = $1`,
      [r.buildingId],
    );
    expect(b1[0].status).toBe('constructing');
    const paidSoFar = Number(b1[0].config.investedPaid?.[res] ?? 0);
    expect(paidSoFar).toBeCloseTo(cost[res]! * 5 / 20, 6);
    expect(paidSoFar).toBeLessThan(cost[res]!);
    const d = await demolishBuilding(pool, owner, starter, r.buildingId, FAST);
    // Remboursement : 50 % du DÉJÀ-payé uniquement (PATCH 10-4).
    expect(Number(d.refunded[res] ?? 0)).toBeCloseTo(paidSoFar * 0.5, 3);
    const { rows: o2 } = await pool.query(
      `SELECT 1 FROM work_orders WHERE kind = 'building'
         AND payload->>'buildingId' = $1`,
      [r.buildingId],
    );
    expect(o2.length).toBe(0); // ordre annulé
  });
it('withholds armour until all bills clear, including damage while stalled',async()=>{
   const {rows:[site]}=await pool.query(
     `INSERT INTO buildings(body_id,key,level,status,workforce,combat_hp,tile_index)
        VALUES ($1,'depot',1,'active',0,100,3),($1,'depot',2,'active',0,NULL,4) RETURNING id`,[starter]);
   const price=BUILDINGS.depot.levelUpCost[0]! as Record<string,number>;
   for(const resource of Object.keys(price))await setStock(resource,0);
   const detail=async()=> (await planetDetail(pool,owner,starter)).buildings.find(b=>b.id===site.id)!;
   await levelUpBuilding(pool,owner,starter,site.id,FAST);
   await drainSteps(5);
   expect((await detail())).toMatchObject({level:1,upgradeTo:2,status:'constructing',condition:{maxHp:1500,hp:100}});
   expect((await pool.query("SELECT steps_done FROM work_orders WHERE payload->>'buildingId'=$1",[site.id])).rows[0].steps_done).toBe(0);
   await pool.query("UPDATE buildings SET combat_hp=80,incident_at=now(),condition_revision=condition_revision+1 WHERE id=$1",[site.id]);
   for(const [resource,tons] of Object.entries(price))await setStock(resource,tons*0.955);
   await drainSteps(23);
   expect(await detail()).toMatchObject({level:1,upgradeTo:2,status:'constructing',condition:{hp:80}});
   expect((await pool.query("SELECT steps_done FROM work_orders WHERE payload->>'buildingId'=$1",[site.id])).rows[0].steps_done).toBe(19);
   for(const [resource,tons] of Object.entries(price))await setStock(resource,tons);
   await drainSteps();
   expect(await detail()).toMatchObject({level:2,upgradeTo:null,status:'active',condition:{hp:1580,maxHp:3000,repairOre:8}});
 });
});
