/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §12 */
/** @verifies docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–7 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2.pop “Extinction”; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.2-v2(k). */
/**
 * Intégration BD sur vraie PostgreSQL : embarquement C/A/S sans garde morale
 * jusqu'à P=0, extinction canonique, héritage intact, puis recolonisation du
 * même monde avec le manifeste exact et une nouvelle grâce.
 */
import { config } from '../../src/config.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { COLONY_SEED_STOCK } from '@atg/shared';
import { colonizeShip, transferSettlers } from '../../src/services/colonization.js';
import { registerPlayer } from '../../src/services/players.js';
import { planetDetail } from '../../src/services/planets.js';
import { undockShip } from '../../src/services/ships.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { createTestPool, readyTestHull, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);

beforeAll(async () => {
  pool = await createTestPool();
});

afterAll(async () => {
  await pool.end();
});

describe('extinction → monde sauvage → recolonisation (GB §10)', () => {
  it('retire propriété/gouverneurs, conserve l\'héritage et repart du manifeste', async () => {
    const account = await registerPlayer(pool, {
      email: `bd-extinction-${run}@test.local`,
      password: 'motdepasse-solide-bd',
      displayName: 'Phoenix',
      politics: 'industrialist',
      universeSeed: `bd-extinction-universe-${run}`, luckPepper: LUCK_PEPPER,
    });
    const bodyId = account.spawn.starterPlanetId;

    const { rows: [original] } = await pool.query(
      'SELECT account_bound_until FROM bodies WHERE id=$1', [bodyId],
    );
    const { rows: depositsBefore } = await pool.query(
      `SELECT id, resource FROM deposits WHERE body_id = $1 ORDER BY id`,
      [bodyId],
    );
    expect(depositsBefore.length).toBeGreaterThan(0);
    const mined = String(depositsBefore[0].resource);

    // Monde exact de 300 têtes ; tout l'emploi est actif. L'ordre d'embarquer
    // les 180 actifs doit être accepté et ramener le staff à zéro.
    await pool.query(
      `UPDATE bodies
          SET population = 300, pop_children = 60, pop_seniors = 60,
              config = '{"innateOffers":[{"sell":"water","want":"ore","price":2}]}'
        WHERE id = $1`,
      [bodyId],
    );
    const { rows: inheritedBuildings } = await pool.query<{ id: string }>(
      `INSERT INTO buildings
         (body_id, key, level, tile_index, status, recipe, workforce)
       VALUES
         ($1, 'spaceport', 1, 2, 'active', NULL, 30),
         ($1, 'mine', 2, 3, 'active', $2, 150)
       RETURNING id`,
      [bodyId, `extract:${mined}`],
    );
    await pool.query(
      `INSERT INTO tech_unlocks (body_id, node_key)
       VALUES ($1, 'colony_program') ON CONFLICT DO NOTHING`,
      [bodyId],
    );
    const { rows: governor } = await pool.query<{ id: string }>(
      `INSERT INTO npcs
         (gender,face,owner_id, people, role, rarity, stat_rolls, bound_host_type, bound_host_id)
       VALUES ('she',1,$1, 'human', 'engineer', 'rare', '{}', 'planet', $2)
       RETURNING id`,
      [account.playerId, bodyId],
    );
    const { rows: keepers } = await pool.query<{ id: string }>(
      `INSERT INTO npcs(gender,face,owner_id,people,role,rarity,bound_host_type,bound_host_id)
       SELECT 'he',2,$1,'human','engineer','rare','building',id FROM buildings
       WHERE body_id=$2 AND key='mine' RETURNING id`, [account.playerId, bodyId],
    );
    expect(keepers).toHaveLength(1);
    const { rows: ark } = await pool.query<{ id: string }>(
      `INSERT INTO ships
         (owner_id, hull_category, hull_size, name, x, y, status,
          docked_body_id, docked_at, fuel, item_cargo)
       SELECT $1, 'civil', 'm', 'Phoenix Ark', x, y, 'docked', id, now(),
              '{"cold":100}', '["colonizer"]'
         FROM bodies WHERE id = $2
       RETURNING id`,
      [account.playerId, bodyId],
    );
    await readyTestHull(pool, ark[0]!.id);
    await pool.query(
      `UPDATE planet_stock SET amount_t = 0 WHERE body_id = $1`,
      [bodyId],
    );
    // The last people to leave take the stock of their next colony.
    await pool.query(
      `INSERT INTO planet_stock(body_id,resource,amount_t,as_of)
         SELECT $1,key,value::float8+1,now() FROM jsonb_each_text($2)
         ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=EXCLUDED.amount_t`,
      [bodyId, JSON.stringify(COLONY_SEED_STOCK)],
    );
    // La comparaison doit partir d'un ledger autoritatif. Un rebase peut
    // créer une ligne à zéro pour la sortie d'une industrie héritée ; le
    // prendre après la photographie donnerait un faux « stock ajouté ».
    const baselineClient = await pool.connect();
    try {
      await baselineClient.query('BEGIN');
      await recomputePlanetRates(baselineClient, bodyId, Date.now());
      await baselineClient.query('COMMIT');
    } catch (error) {
      await baselineClient.query('ROLLBACK');
      throw error;
    } finally {
      baselineClient.release();
    }
    const { rows: stockIdsBefore } = await pool.query(
      `SELECT resource FROM planet_stock WHERE body_id = $1 ORDER BY resource`,
      [bodyId],
    );

    await pool.query("UPDATE buildings SET combat_hp=2478,incident_at=now() WHERE body_id=$1 AND key='mine'",[bodyId]);
    const moved = await transferSettlers(pool, account.playerId, ark[0]!.id, {
      children: 60,
      actives: 180,
      seniors: 60,
      direction: 'embark', abandon:bodyId,
    });
    expect(moved).toEqual({
      settlers: 300,
      manifest: { children: 60, actives: 180, seniors: 60 },
    });

    expect((await pool.query('SELECT founding_supplies FROM ships WHERE id=$1', [ark[0]!.id])).rows[0].founding_supplies)
      .toEqual(COLONY_SEED_STOCK);

    const { rows: extinctRows } = await pool.query(
      `SELECT owner_id, is_starter, account_bound_until, colonized_at,
              population, pop_children, pop_seniors, illness, pop_as_of,
              unemp_over_days, clock_deadlines, demo_counters, config
         FROM bodies WHERE id = $1`,
      [bodyId],
    );
    const extinct = extinctRows[0];
    expect(extinct.owner_id).toBeNull();
    expect(extinct.is_starter).toBe(true);
    expect(extinct.account_bound_until).toEqual(original.account_bound_until);
    expect(extinct.account_bound_until.getTime()).toBeGreaterThan(Date.now());
    expect(extinct.colonized_at).toBeNull();
    expect(Number(extinct.population)).toBe(0);
    expect(Number(extinct.pop_children)).toBe(0);
    expect(Number(extinct.pop_seniors)).toBe(0);
    expect(Number(extinct.illness)).toBe(0);
    expect(Number(extinct.unemp_over_days)).toBe(0);
    expect(extinct.clock_deadlines).toEqual({});
    expect(extinct.demo_counters.exodus).toEqual({
      children: 60,
      actives: 180,
      seniors: 60,
    });
    expect(extinct.config.innateOffers).toBeUndefined();

    const { rows: keptBuildings } = await pool.query(
      `SELECT id, workforce,abandoned_at FROM buildings WHERE id = ANY($1::uuid[]) ORDER BY id`,
      [inheritedBuildings.map((building) => building.id)],
    );
    expect(keptBuildings.every(b=>b.abandoned_at?.getTime()===extinct.pop_as_of.getTime())).toBe(true);
    expect(keptBuildings.map((building) => building.id).sort()).toEqual(
      inheritedBuildings.map((building) => building.id).sort(),
    );
    expect(keptBuildings.every((building) => Number(building.workforce) === 0)).toBe(true);
    expect(
      Number(
        (
          await pool.query(
            `SELECT count(*) FROM tech_unlocks
             WHERE body_id = $1 AND node_key = 'colony_program'`,
            [bodyId],
          )
        ).rows[0].count,
      ),
    ).toBe(1);
    expect(
      Number(
        (
          await pool.query(`SELECT count(*) FROM npcs WHERE id = $1`, [governor[0]!.id])
        ).rows[0].count,
      ),
    ).toBe(0);
    expect(
      (
        await pool.query(
          `SELECT resource FROM planet_stock WHERE body_id = $1 ORDER BY resource`,
          [bodyId],
        )
      ).rows,
    ).toEqual(stockIdsBefore);
    expect(
      (
        await pool.query(`SELECT id, resource FROM deposits WHERE body_id = $1 ORDER BY id`, [bodyId])
      ).rows,
    ).toEqual(depositsBefore);
    const { rows: liveRates } = await pool.query(
      `SELECT
         (SELECT COALESCE(max(abs(rate_t_per_day)), 0) FROM planet_stock WHERE body_id = $1) AS stock_rate,
         (SELECT COALESCE(max(abs(rate_t_per_day)), 0) FROM deposits WHERE body_id = $1) AS deposit_rate,
         (SELECT count(*) FROM events WHERE processed_at IS NULL
            AND kind IN ('pop_daily', 'pop_clock') AND payload->>'bodyId' = $1::text) AS pop_events`,
      [bodyId],
    );
    expect(Number(liveRates[0].stock_rate)).toBe(0);
    expect(Number(liveRates[0].deposit_rate)).toBe(0);
    expect(Number(liveRates[0].pop_events)).toBe(0);

    // Le même vaisseau quitte le quai devenu sauvage et lance la vraie
    // commande de colonisation ; l'événement 72 h est avancé explicitement.
    await undockShip(pool, account.playerId, ark[0]!.id);
    const colonizing = await colonizeShip(pool, account.playerId, ark[0]!.id, {
      timeScale: 1_000_000,
    });
    await processDueEvents(pool, baseHandlers(), {
      nowMs: colonizing.completesAt.getTime() + 1,
    });

    const detail = await planetDetail(pool, account.playerId, bodyId);
    expect(detail.buildings.filter(b => b.key === 'spaceport')).toHaveLength(1);
    expect(detail.buildings.filter(b => b.key === 'depot')).toHaveLength(1);
    expect((await pool.query('SELECT id FROM npcs WHERE id=$1', [keepers[0]!.id])).rowCount).toBe(0);
    expect(detail.buildings.find((b) => b.key === 'mine')?.holder).toBeNull();
    expect(detail.buildings.find(b=>b.key==='mine')?.condition).toMatchObject({abandoned:true,hp:2478,repairOre:5});
    expect(detail.buildings.find(b=>b.key==='depot')?.condition.abandoned).toBe(false);
    expect(detail.population).toBe(300);
    expect(detail.pyramid).toEqual({ children: 60, actives: 180, seniors: 60 });
    expect(detail.colonizedAt).toBeTruthy();
    expect(detail.graceUntil).toBeTruthy();
    const { rows: reborn } = await pool.query(
      `SELECT demo_counters FROM bodies WHERE id = $1`,
      [bodyId],
    );
    expect(reborn[0].demo_counters).toEqual({});
    expect(detail.buildings.some((building) => building.id === inheritedBuildings[0]!.id)).toBe(true);
    expect(detail.buildings.some((building) => building.id === inheritedBuildings[1]!.id)).toBe(true);

    // First census of the new colony, one game day after landfall.
    const landed = new Date(detail.colonizedAt!).getTime();
    const { rows: [census] } = await pool.query(
      `SELECT due_at FROM events WHERE processed_at IS NULL AND kind='pop_daily' AND payload->>'bodyId'=$1`,
      [bodyId],
    );
    expect(new Date(census.due_at).getTime() - landed).toBeCloseTo(86_400_000 / config.TIME_SCALE, -1);
    const result = await processDueEvents(pool, baseHandlers(), {
      nowMs: new Date(census.due_at).getTime(),
    });
    expect(result.failed).toBe(0);
    const { rows: [day] } = await pool.query(
      `SELECT population,pop_children,pop_seniors,demo_counters,pop_as_of,clock_deadlines,colonized_at,owner_id,
         (SELECT count(*)::int FROM events WHERE processed_at IS NULL AND kind='pop_daily'
            AND payload->>'bodyId'=$1::uuid::text) AS next
       FROM bodies WHERE id=$1::uuid`,
      [bodyId],
    );
    expect(day).toMatchObject({ owner_id: account.playerId, next: 1 });
    expect(new Date(day.pop_as_of).getTime()).toBe(new Date(census.due_at).getTime());
    // Nothing of the dead colony survives in the counters: a single day of
    // ageing cannot cost more than a small part of the settlers.
    expect(Number(day.population)).toBeGreaterThan(280);
    expect(Number(day.population)).toBeLessThanOrEqual(300);
    for (const due of Object.values(day.clock_deadlines as Record<string, number | string>)) {
      expect(new Date(due).getTime()).toBeGreaterThan(landed);
    }
    const kept = await planetDetail(pool, account.playerId, bodyId);
    for (const old of inheritedBuildings) expect(kept.buildings.some((b) => b.id === old.id)).toBe(true);
  });
});
