/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
/** @verifies docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2 “Industry”; docs/GAME_BOOK.md §9; docs/DESIGN_GUIDE.md §3.3/§5.1/§6. */
/**
 * Intégration retool (DG §5.1 « re-targeting = 24 h retool » ; §4.1
 * Industrialist : instantané ≤ 1 switch/24 h) : chemin minuté (statut
 * retooling, production coupée, événement retool_complete), chemin
 * instantané et sa fenêtre, gisement pris par un autre, refus directs
 * (CLAUDE.md §10).
 */
import { INSTANT_RETOOL_WINDOW_HOURS, projectPlanetIntel, RETOOL_HOURS } from '@atg/shared';
import { config } from '../../src/config.js';
import { readPlanetFull } from '../../src/services/planetReading.js';
import { landShip, undockShip } from '../../src/services/ships.js';
import { orderTransaction } from '../../src/services/orderTransaction.js';
import { afterAll, beforeAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { registerPlayer } from '../../src/services/players.js';
import { demolishBuilding, planetDetail, retoolBuilding } from '../../src/services/planets.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
let indus = '';
let indusStarter = '';
let merc = '';
let mercStarter = '';

async function building(id: string) {
  const { rows } = await pool.query(
    `SELECT status, recipe, completes_at, config FROM buildings WHERE id = $1`,
    [id],
  );
  return rows[0];
}

async function newMine(bodyId: string, tile: number, recipe: string): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO buildings (body_id, key, level, tile_index, status, recipe, workforce)
     VALUES ($1, 'mine', 1, $2, 'active', $3, 20) RETURNING id`,
    [bodyId, tile, recipe],
  );
  return rows[0]!.id;
}

beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: `ret-indus-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Forgeron',
    politics: 'industrialist',
    universeSeed: `ret-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  const b = await registerPlayer(pool, {
    email: `ret-merc-${run}@test.local`,
    password: 'motdepasse-solide-2',
    displayName: 'Marchand',
    politics: 'mercantile',
    universeSeed: `ret-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  indus = a.playerId;
  indusStarter = a.spawn.starterPlanetId;
  merc = b.playerId;
  mercStarter = b.spawn.starterPlanetId;
});

afterAll(async () => {
  await pool.end();
});

describe('chemin minuté (gouvernance non-Industrialist)', () => {
  it('retool → statut retooling, recette écrite, production COUPÉE, échéance 24 h/timeScale', async () => {
    const mine = await newMine(mercStarter, 3, 'extract:ore');
    const t0 = Date.now();
    const r = await retoolBuilding(pool, merc, mercStarter, mine, 'extract:silicon', {
      nowMs: t0,
      timeScale: 7200,
    });
    expect(r.instant).toBe(false);
    expect(r.completesAt!.getTime()).toBeCloseTo(t0 + (24 * 3600e3) / 7200, -2);
    const b = await building(mine);
    expect(b.status).toBe('retooling');
    expect(b.recipe).toBe('extract:silicon');
    // Production coupée : l'industrie en retooling n'apparaît plus dans
    // les débits (le rebase ne compte que les ACTIVES).
    const detail = await planetDetail(pool, merc, mercStarter);
    const view = detail.buildings.find((x) => x.id === mine)!;
    expect(view.status).toBe('retooling');
    expect(view.effBatchesPerDay).toBeNull();
  });

  it('retool_complete : la recette s\'éveille, un second retool pendant le chantier est refusé', async () => {
    const { rows } = await pool.query(
      `SELECT id FROM buildings WHERE body_id = $1 AND status = 'retooling' LIMIT 1`,
      [mercStarter],
    );
    const mine = rows[0].id;
    await expect(
      retoolBuilding(pool, merc, mercStarter, mine, 'extract:carbon'),
    ).rejects.toMatchObject({ code: 'not_available' });
    // Échéance atteinte (l'événement est déjà en file à ~12 s réelles).
    // One whole-millisecond instant for both rows, as the service writes them.
    // Two now() calls differ by microseconds, which a JS Date drops.
    const due = new Date(Date.now() - 1000);
    await pool.query('UPDATE buildings SET completes_at = $2 WHERE id = $1', [mine, due]);
    await pool.query(
      `UPDATE events SET due_at = $2
       WHERE kind = 'retool_complete' AND processed_at IS NULL
         AND payload->>'buildingId' = $1`,
      [mine, due],
    );
    await processDueEvents(pool, baseHandlers());
    const b = await building(mine);
    expect(b.status).toBe('active');
    expect(b.recipe).toBe('extract:silicon');
    const detail = await planetDetail(pool, merc, mercStarter);
    expect(
      detail.buildings.find((x) => x.id === mine)!.effBatchesPerDay,
    ).not.toBeNull();
  });
});

describe('chemin instantané Industrialist (≤ 1 switch/24 h)', () => {
  it('instantané, puis fenêtre occupée → minuté, puis fenêtre libérée → instantané', async () => {
    const mine = await newMine(indusStarter, 3, 'extract:ore');
    const t0 = Date.now();
    const r1 = await retoolBuilding(pool, indus, indusStarter, mine, 'extract:silicon', {
      nowMs: t0,
    });
    expect(r1.instant).toBe(true);
    let b = await building(mine);
    expect(b.status).toBe('active');
    expect(b.recipe).toBe('extract:silicon');
    expect(b.config.lastInstantRetoolMs).toBeUndefined();
    expect((await planetDetail(pool, indus, indusStarter, t0)).nextInstantRetoolMs)
      .toBe(t0 + INSTANT_RETOOL_WINDOW_HOURS * 3600e3 / config.TIME_SCALE);

    // 23 h plus tard : la fenêtre est occupée → retool STANDARD.
    const r2 = await retoolBuilding(pool, indus, indusStarter, mine, 'extract:carbon', {
      nowMs: t0 + 23 * 3600e3 / config.TIME_SCALE,
    });
    expect(r2.instant).toBe(false);
    b = await building(mine);
    expect(b.status).toBe('retooling');
    // Remise active pour isoler le contrôle de la fenêtre du monde.
    await pool.query(
      `UPDATE buildings SET status = 'active', completes_at = NULL WHERE id = $1`,
      [mine],
    );
    await pool.query(
      `DELETE FROM events WHERE kind = 'retool_complete' AND processed_at IS NULL
         AND payload->>'buildingId' = $1`,
      [mine],
    );

    // 25 h après le premier switch : fenêtre libre → instantané à nouveau.
    const r3 = await retoolBuilding(pool, indus, indusStarter, mine, 'extract:hydrogen', {
      nowMs: t0 + 25 * 3600e3 / config.TIME_SCALE,
    });
    expect(r3.instant).toBe(true);
  });
});

describe('refus directs (§10) et gisements', () => {
  it('étranger, non-industrie, même recette, recette invalide', async () => {
    const mine = await newMine(indusStarter, 4, 'extract:oxygen');
    await expect(
      retoolBuilding(pool, merc, indusStarter, mine, 'extract:carbon'),
    ).rejects.toMatchObject({ code: 'forbidden' });
    const { rows: port } = await pool.query<{ id: string }>(
      `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce)
       VALUES ($1, 'spaceport', 1, 5, 'active', 0) RETURNING id`,
      [indusStarter],
    );
    await expect(
      retoolBuilding(pool, indus, indusStarter, port[0]!.id, 'extract:ore'),
    ).rejects.toMatchObject({ code: 'not_available' });
    await expect(
      retoolBuilding(pool, indus, indusStarter, mine, 'extract:oxygen'),
    ).rejects.toMatchObject({ code: 'recipe_invalid' });
    await expect(
      retoolBuilding(pool, indus, indusStarter, mine, 'extract:unobtainium'),
    ).rejects.toMatchObject({ code: 'recipe_invalid' });
  });

  it('un gisement pris par UNE AUTRE mine reste interdit au retool', async () => {
    // La mine du test précédent (tile 3) détient extract:hydrogen ; si un
    // gisement d'hydrogène existe, une seconde mine ne peut pas s'y
    // rééquiper — sinon la règle ne s'applique qu'aux gisements réels :
    // on force un gisement déterministe.
    await pool.query(
      `INSERT INTO deposits (body_id, resource, initial_t, amount_t, as_of)
       VALUES ($1, 'hydrogen', 1000, 1000, now())
       ON CONFLICT (body_id, resource) DO NOTHING`,
      [indusStarter],
    );
    const other = await newMine(indusStarter, 6, 'extract:carbon');
    await expect(
      retoolBuilding(pool, indus, indusStarter, other, 'extract:hydrogen'),
    ).rejects.toMatchObject({ code: 'deposit_taken' });
  });
});

const defaultScale = config.TIME_SCALE;
describe.each([1, 3600])('one privilege for the whole world at ×%i', timeScale => {
  const hour = 3_600_000 / timeScale;
  const windowMs = INSTANT_RETOOL_WINDOW_HOURS * hour;
  const duration = RETOOL_HOURS * 0.75 * hour;
  let owner: string, home: string, first: string, second: string;
  const view = (nowMs: number) => planetDetail(pool, owner, home, nowMs);
  const change = (buildingId: string, recipe: string, nowMs: number) =>
    retoolBuilding(pool, owner, home, buildingId, recipe, { nowMs, timeScale });

  // Run only this building's queued event. Other careers in the file
  // have their own clocks and may be days apart.
  const finish = (buildingId: string, kind: 'demolition_complete' | 'retool_complete') =>
    orderTransaction(pool, async client => {
      const { rows: [event] } = await client.query(
        `UPDATE events SET processed_at = due_at
         WHERE payload->>'buildingId'=$1 AND kind=$2 AND processed_at IS NULL
         RETURNING id, payload, due_at`, [buildingId, kind]);
      await baseHandlers(timeScale)[kind]!(client, {
        kind, id: event.id, payload: event.payload, dueAt: event.due_at,
      });
    });

  beforeEach(async () => {
    Object.assign(config, { TIME_SCALE: timeScale });
    const seed = randomUUID();
    const player = await registerPlayer(pool, {
      email: seed + '@test.local', displayName: 'Forge' + seed.slice(0, 6), politics: 'industrialist',
      password: 'Test-flight-47', universeSeed: seed, luckPepper: LUCK_PEPPER,
    });
    owner = player.playerId;
    home = player.spawn.starterPlanetId;
    first = await newMine(home, 0, 'extract:ore');
    second = await newMine(home, 1, 'extract:carbon');
  });
  afterEach(() => { Object.assign(config, { TIME_SCALE: defaultScale }); });

  it('stops the second mine until delivery, even after the first is gone, then reopens exactly', async () => {
    const now = Date.now(), opens = now + windowMs;
    expect((await view(now)).nextInstantRetoolMs).toBe(now);
    expect(await change(first, 'extract:silicon', now)).toEqual({ instant: true, completesAt: null });
    expect((await view(now)).nextInstantRetoolMs).toBe(opens);
    const stop = await change(second, 'extract:lithium', now + 1);
    const end = now + 1 + duration;
    expect(stop).toEqual({ instant: false, completesAt: new Date(end) });
    await demolishBuilding(pool, owner, home, first, { nowMs: now + 2, timeScale });
    await finish(first, 'demolition_complete');
    const stopped = await view(end - 1);
    expect(stopped.buildings.some(b => b.id === first)).toBe(false);
    expect(stopped.nextInstantRetoolMs).toBe(opens);
    expect(stopped.buildings.find(b => b.id === second)).toMatchObject({
      status: 'retooling', completesAt: new Date(end).toISOString(), effBatchesPerDay: null,
    });
    expect(stopped.shift!.posts.some(p => p.buildingId === second)).toBe(false);
    expect(stopped.idle.some(p => p.buildingId === second)).toBe(false);
    expect(stopped.stock.lithium?.ratePerDay ?? 0).toBe(0);
    await finish(second, 'retool_complete');
    expect((await view(end)).buildings.find(b => b.id === second)?.effBatchesPerDay).toBeGreaterThan(0);
    expect((await view(opens - 1)).nextInstantRetoolMs).toBe(opens);
    expect((await change(second, 'extract:ore', opens)).instant).toBe(true);
    expect((await view(opens)).nextInstantRetoolMs).toBe(opens + windowMs);
  });

  it('serializes competing orders and keeps the reading private', async () => {
    const now = Date.now();
    const orders = await Promise.all([
      change(first, 'extract:silicon', now), change(second, 'extract:lithium', now),
    ]);
    expect(orders.filter(o => o.instant)).toHaveLength(1);
    expect(orders.find(o => !o.instant)?.completesAt?.getTime()).toBe(now + duration);
    expect((await view(now)).nextInstantRetoolMs).toBe(now + windowMs);
    await expect(planetDetail(pool, merc, home, now)).rejects.toMatchObject({ code: 'forbidden' });
    const { rows: [world] } = await pool.query('SELECT * FROM bodies WHERE id=$1', [home]);
    const full = await readPlanetFull(pool, world, now, 4);
    for (const tier of [1, 2, 3, 4] as const) {
      const reading = projectPlanetIntel(tier, full);
      expect(reading.id).toBe(home);
      expect(JSON.stringify(reading)).not.toMatch(/lastInstantRetoolMs|nextInstantRetoolMs/);
    }
  });

  it('honours the latest old mine mark even after its demolition', async () => {
    const now = Date.now();
    await pool.query(`UPDATE bodies SET config=config || jsonb_build_object('lastInstantRetoolMs',$2::bigint)
      WHERE id=$1`, [home, now - 2 * hour]);
    for (const [id, at] of [[first, now], [second, now - hour]]) {
      await pool.query(`UPDATE buildings SET config=config || jsonb_build_object('lastInstantRetoolMs',$2::bigint)
        WHERE id=$1`, [id, at]);
    }
    expect((await view(now)).nextInstantRetoolMs).toBe(now + windowMs);
    const gone = await demolishBuilding(pool, owner, home, first, { nowMs: now, timeScale });
    await finish(first, 'demolition_complete');
    const at = gone.completesAt.getTime();
    expect((await view(at)).nextInstantRetoolMs).toBe(now + windowMs);
    expect((await change(second, 'extract:silicon', at)).instant).toBe(false);
  });

  it('follows a departing and returning ship and denies instant changes to a mixed government', async () => {
    const { rows: [ship] } = await pool.query(
      "SELECT id FROM ships WHERE owner_id=$1 AND hull_category='personal'", [owner]);
    const now = Date.now();
    expect((await change(first, 'extract:silicon', now)).instant).toBe(true);
    await undockShip(pool, owner, ship.id);
    expect((await view(Date.now())).nextInstantRetoolMs).toBeNull();
    await landShip(pool, owner, ship.id, { timeScale });
    expect((await view(Date.now())).nextInstantRetoolMs).toBe(now + windowMs);
    await pool.query(`INSERT INTO npcs (gender, face, owner_id, people, role, rarity, stat_rolls, bound_host_type, bound_host_id)
      VALUES ('she', 1, $1, 'human', 'scientist', 'rare', '{}', 'planet', $2)`, [owner, home]);
    const open = now + windowMs;
    expect((await view(open)).nextInstantRetoolMs).toBeNull();
    expect((await change(second, 'extract:lithium', open)).completesAt?.getTime()).toBe(open + duration);
  });

  it('shares a farm replacement with the yard, but fitting an empty line is free', async () => {
    const { rows: [farm, yard] } = await pool.query(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,recipe)
       VALUES ($1,'farm',2,2,'active','food_1'), ($1,'shipyard',1,3,'active','engine_hot') RETURNING id`, [home]);
    const now = Date.now();
    expect((await retoolBuilding(pool, owner, home, farm.id, 'food_2', { nowMs: now, timeScale, line: 1 })).instant).toBe(true);
    expect((await view(now)).nextInstantRetoolMs).toBe(now);
    expect((await change(farm.id, 'food_3', now)).instant).toBe(true);
    expect((await change(yard.id, 'engine_cold', now)).completesAt?.getTime()).toBe(now + duration);
  });
});
