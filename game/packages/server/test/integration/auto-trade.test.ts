/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O6-28 | docs/DAT.md §14.29 | docs/DESIGN_GUIDE.md §1 | CLAUDE.md §15 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–6 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
import {config} from '../../src/config.js';
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–7 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3, §5 | docs/DESIGN_GUIDE.md §11
 * @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3, §5, §7 | docs/DESIGN_GUIDE.md §11 */
/** @verifies This test file verifies: docs/BACKLOG.md §P4 “Hover auto-trade”; docs/GAME_BOOK.md §7; docs/DESIGN_GUIDE.md §3.5. */
/**
 * Intégration auto-trade du survol étranger (GB §7, DG §3.5) sur vraie
 * base : règles par coque (§10, validation), déclenchement PARESSEUX
 * (auto_trade_check au whenReaches, check immédiat sous le seuil),
 * exécution best-effort au PREMIER slot fixe dont le monde DONNE la
 * ressource — contrepartie depuis la soute, borne 3:1 [TUNE-v1],
 * physique intégrale (soute→stock, stock→provisions/tank/soute),
 * journal des trades (slot −3). Monde possédé/sans marché : no-op.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { registerPlayer } from '../../src/services/players.js';
import { setAutoTrade } from '../../src/services/hoverTrade.js';
import { setMarketSlot } from '../../src/services/market.js';
import {
  relocateShipForTest,
  setShipFuelForTest,
  setShipSurvivalForTest,
} from '../../src/services/ships.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool, humanPilot, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
let alice = '';
let cargo = '';
let bob = '';
let bobStarter = '';
let marketId = '';

const handlers = baseHandlers(config.TIME_SCALE);

async function ship(id: string) {
  const { rows } = await pool.query(`SELECT * FROM ships WHERE id = $1`, [id]);
  return rows[0];
}

async function stock(bodyId: string, resource: string): Promise<number> {
  const { rows } = await pool.query(
    `SELECT amount_t FROM planet_stock WHERE body_id = $1 AND resource = $2`,
    [bodyId, resource],
  );
  return rows[0] ? Number(rows[0].amount_t) : 0;
}

beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: `at-alice-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Roamer',
    politics: 'industrialist',
    universeSeed: `at-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  const b = await registerPlayer(pool, {
    email: `at-bob-${run}@test.local`,
    password: 'motdepasse-solide-2',
    displayName: 'Grocer',
    politics: 'mercantile',
    universeSeed: `at-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  alice = a.playerId;
  cargo = a.spawn.cargoShipId;
  await humanPilot(pool, cargo);
  bob = b.playerId;
  bobStarter = b.spawn.starterPlanetId;
  const { rows: [pilot] } = await pool.query('SELECT bound_host_id FROM npcs WHERE id=$1', [a.spawn.pilotNpcId]);
  expect(pilot.bound_host_id).toBe(cargo);
  // L'épicerie de Bob : marché ACTIF qui VEND food_1 contre ore (1:1) et
  // du stock food_1 à revendre.
  const { rows: m } = await pool.query<{ id: string }>(
    `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce)
     VALUES ($1, 'market', 1, 0, 'active', 0) RETURNING id`,
    [bobStarter],
  );
  marketId = m[0]!.id;
  await pool.query(
    `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
     VALUES ($1, 'food_1', 300, now())
     ON CONFLICT (body_id, resource)
       DO UPDATE SET amount_t = 300, as_of = now()`,
    [bobStarter],
  );
  await setMarketSlot(pool, bob, bobStarter, marketId, 0, {
    give: 'ore',
    get: 'food_1',
    rate: 1,
    dailyLimitT: 0,
    absoluteLimitT: 0,
    whitelist: [],
  });
});

afterAll(async () => {
  await pool.end();
});

describe('règles (§10, validation)', () => {
  it('autrui ne configure pas MA coque ; 4 règles refusées', async () => {
    await expect(
      setAutoTrade(pool, bob, cargo, [
        { resource: 'food_1', belowT: 1, buyT: 1 },
      ]),
    ).rejects.toThrow(/do not command this ship/);
    await expect(
      setAutoTrade(pool, alice, cargo, [
        { resource: 'ore', belowT: 1, buyT: 1 },
        { resource: 'gold', belowT: 1, buyT: 1 },
        { resource: 'water', belowT: 1, buyT: 1 },
        { resource: 'food_1', belowT: 1, buyT: 1 },
      ]),
    ).rejects.toThrow(/Set at most/);
  });
});

describe('rachat de provisions en survol étranger (canon « if food < 20 »)', () => {
  it('refuses a rule at an unauthorized market with no landing, contact or alliance',async()=>{
    await setShipFuelForTest(pool,alice,cargo,{units:30});
    await setShipSurvivalForTest(pool,alice,cargo,{food_2:0.002,water:0.01});
    await pool.query(`UPDATE ships SET cargo='{"ore":3}' WHERE id=$1`,[cargo]);
    await setAutoTrade(pool,alice,cargo,[{resource:'food_1',belowT:.005,buyT:.01}]);
    await relocateShipForTest(pool,alice,cargo,bobStarter);
    const {failed}=await processDueEvents(pool,handlers,{nowMs:Date.now()+10});
    expect(failed).toBe(0);
    expect((await ship(cargo)).cargo.ore).toBe(3);
    expect((await pool.query('SELECT id FROM trades WHERE trader=$1',[alice])).rows).toHaveLength(0);
    await pool.query(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config)
       VALUES($1,'spaceport',1,1,'active',0,'{"landing":"everyone"}')`,[bobStarter]);
  });

  it('sous le seuil : le check immédiat rachète — provisions ↑, soute ore ↓, stock du monde ajusté, trade journalisé', async () => {
    // Provisions basses + contrepartie en soute, puis survol du monde de
    // Bob (relocate §15 arme l'auto-trade comme les vraies entrées).
    await setShipFuelForTest(pool, alice, cargo, { units: 30 });
    await setShipSurvivalForTest(pool, alice, cargo, { food_2: 0.002, water: 0.01 });
    await pool.query(`UPDATE ships SET cargo = '{"ore": 3}' WHERE id = $1`, [
      cargo,
    ]);
    await setAutoTrade(pool, alice, cargo, [
      { resource: 'food_1', belowT: 0.005, buyT: 0.01 },
    ]);
    const arrived = Date.now();
    await relocateShipForTest(pool, alice, cargo, bobStarter,arrived);
    const {rows:[wake]}=await pool.query(
      "SELECT due_at FROM events WHERE kind='auto_trade_check' AND processed_at IS NULL AND payload->>'shipId'=$1",
      [cargo]);
    const nowMs=new Date(wake.due_at).getTime();
    expect(nowMs-arrived).toBe(2);
    // Compare both ledgers at the posted trade time. Food has continued
    // to feed the port between the stock snapshot and the wake, even at ×3600.
    const {rows:before}=await pool.query(
      'SELECT resource,amount_t,rate_t_per_day,as_of FROM planet_stock WHERE body_id=$1',[bobStarter]);
    const atWake=(key:string)=>{
      const v=before.find(r=>r.resource===key);
      if(!v)return 0;
      const elapsed=Math.max(0,nowMs-new Date(v.as_of).getTime())*config.TIME_SCALE/86_400_000;
      return Math.max(0,Number(v.amount_t)+elapsed*Number(v.rate_t_per_day));
    };
    const foodBefore=atWake('food_1'),oreBefore=atWake('ore');
    // The pilot has eaten since the ration was set. The arrival settled that meal.
    const aboard=Number((await ship(cargo)).survival.food_2);
    expect(aboard).toBeLessThanOrEqual(0.002);
    // The purchase bound follows the latest census. Fix parity for this trade,
    // since an earlier suite can leave a census that refuses it.
    const { rows: [parity] } = await pool.query(
      `INSERT INTO census_snapshots(taken_at,totals)
       SELECT greatest(now(),max(taken_at)+interval '1 millisecond'),
              '{"ore":{"totalT":100},"food_1":{"totalT":100}}'::jsonb FROM census_snapshots RETURNING id`);
    const { processed, failed } = await processDueEvents(pool, handlers,{nowMs})
      .finally(() => pool.query('DELETE FROM census_snapshots WHERE id=$1', [parity.id]));
    expect(failed).toBe(0);
    expect(processed).toBeGreaterThan(0);
    const s = await ship(cargo);
    // Cargo S, 1 pilote : 14 jours de vrais repas. L'achat de 0,01 T de rations
    // de base en vaut 7,5 et tient à côté des 2 jours restants.
    expect(Number(s.survival.food_1)).toBeCloseTo(0.01, 6);
    expect(Number(s.survival.food_2)).toBeCloseTo(aboard, 6);
    expect(Number(s.cargo.ore)).toBeCloseTo(2.99, 6);
    expect(await stock(bobStarter, 'food_1')).toBeCloseTo(foodBefore - 0.01, 7);
    expect(await stock(bobStarter, 'ore')).toBeCloseTo(oreBefore + 0.01, 7);
    const { rows: trades } = await pool.query(
      `SELECT * FROM trades WHERE trader = $1 AND slot_index = 0 AND orbital`,
      [alice],
    );
    expect(trades.length).toBe(1);
    expect(trades[0].got_resource).toBe('food_1');
    expect(new Date(trades[0].created_at).getTime()).toBe(nowMs);
    expect(Number(trades[0].got_t)).toBeCloseTo(.01,9);
  });

  it('borne 3× au census à parité : un taux abusif est refusé (aucun achat)', async () => {
    // Bob re-price : 1 food_1 contre 4 ore (rate 0,25 → coût 4/T > 3).
    await pool.query(
      `UPDATE buildings SET config = jsonb_set(config, '{slots,0,rate}', '0.25')
       WHERE id = $1`,
      [marketId],
    );
    await setShipSurvivalForTest(pool, alice, cargo, { food_1: 0, food_2: 0.001, water: 0.01 });
    const client = await pool.connect();
    try {
      // The worker calls the order and its settlement savepoint inside one transaction.
      await client.query('BEGIN');
      const { runAutoTrade } = await import('../../src/services/hoverTrade.js');
      // Snapshots survive the test helper's planet reset. Fix a 1:1 benchmark locally
      // so a stock imbalance inherited from an earlier suite cannot authorize a 4:1 price.
      await client.query(
        `INSERT INTO census_snapshots(taken_at,totals)
         SELECT greatest(now(),max(taken_at)+interval '1 millisecond'),
                '{"ore":{"totalT":100},"food_1":{"totalT":100}}'::jsonb FROM census_snapshots`,
      );
      const s = await ship(cargo);
      const n = await runAutoTrade(client, s, Date.now());
      expect(n).toBe(0);
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
    expect(Number((await ship(cargo)).survival.food_2)).toBeCloseTo(0.001, 4);
  });

  it('soute sans contrepartie : skip propre (aucun débit)', async () => {
    await pool.query(
      `UPDATE buildings SET config = jsonb_set(config, '{slots,0,rate}', '1')
       WHERE id = $1`,
      [marketId],
    );
    await pool.query(`UPDATE ships SET cargo = '{}' WHERE id = $1`, [cargo]);
    const client = await pool.connect();
    try {
      // The worker calls the order and its settlement savepoint inside one transaction.
      await client.query('BEGIN');
      const { runAutoTrade } = await import('../../src/services/hoverTrade.js');
      const n = await runAutoTrade(client, await ship(cargo), Date.now());
      expect(n).toBe(0);
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  });

  it('monde POSSÉDÉ ou sans marché : no-op structurel', async () => {
    const client = await pool.connect();
    try {
      // The worker calls the order and its settlement savepoint inside one transaction.
      await client.query('BEGIN');
      const { runAutoTrade } = await import('../../src/services/hoverTrade.js');
      // Sur SON propre starter (relocate) : le canon réserve l'auto-trade
      // au survol d'AUTRUI.
      const { rows } = await pool.query(
        `SELECT starter.id FROM bodies starter
         WHERE starter.owner_id = $1 AND starter.is_starter LIMIT 1`,
        [alice],
      );
      await pool.query(`UPDATE ships SET cargo = '{"ore": 5}' WHERE id = $1`, [
        cargo,
      ]);
      await relocateShipForTest(pool, alice, cargo, rows[0].id);
      const n = await runAutoTrade(client, await ship(cargo), Date.now());
      expect(n).toBe(0);
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  });

  it('planification paresseuse : au-dessus du seuil, le check se pose au whenReaches', async () => {
    // Retour chez Bob avec des provisions AU-DESSUS du seuil : le drain
    // de survie (−0,001/j) mène au seuil → un auto_trade_check est posé
    // dans le futur, pas immédiat.
    await setShipSurvivalForTest(pool, alice, cargo, { food_2: 0.012, water: 0.012 });
    await relocateShipForTest(pool, alice, cargo, bobStarter);
    const { rows: ev } = await pool.query(
      `SELECT due_at FROM events WHERE processed_at IS NULL
         AND kind = 'auto_trade_check' AND payload->>'shipId' = $1`,
      [cargo],
    );
    expect(ev.length).toBe(1);
    expect(new Date(ev[0].due_at).getTime()).toBeGreaterThan(Date.now() + 1000);
  });
});
