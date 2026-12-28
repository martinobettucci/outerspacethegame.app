/** @verifies docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §7.1 | docs/DAT.md §14.109 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §14/19 */
/** @verifies docs/BACKLOG.md#O6-28 | docs/DAT.md §14.29 | docs/DESIGN_GUIDE.md §1 | CLAUDE.md §15 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import {visibleNews} from '../../src/services/broadcast.js';
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–7 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Settlers & colonization”; docs/GAME_BOOK.md §12/§19; docs/DESIGN_GUIDE.md §3.2-v2/§12. */
/**
 * Intégration : colonisation (GB §19/§14/§12, DG §12/§3.2/§10.3) sur
 * vraie base — colonisateur transportable (programme, don et devis), settlers
 * (spaceport, pax, manifeste C/A/S sans garde morale), équipage (liaison permanente),
 * péage de route déterministe à l'arrivée, établissement 72 h (transfert
 * de propriété, conversion de coque, gouverneur), grâce 14 j exposée,
 * refus d'autorisation par requêtes directes (CLAUDE.md §10).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import {
  STARTER_PRE_UNLOCKED,
  COLONY_SEED_STOCK,
} from '@atg/shared';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { registerPlayer } from '../../src/services/players.js';
import {
  maybeGrantFreeColonizer,
  planetDetail,
  unlockNode,
} from '../../src/services/planets.js';
import {
  colonizeShip,
  transferSettlers,
} from '../../src/services/colonization.js';
import { fabricateGear, loadItemCargo } from '../../src/services/gear.js';
import { assignCrew, fleet, listNpcs, moveShip } from '../../src/services/ships.js';
import {provisionShip} from '../../src/services/ships.js';
import { createTestPool, staffTestHull, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
let owner = '';
let starter = '';
let colonyShip = '';
let pilotId = '';
let giftId = '';
let wildId = '';
let intruder = '';

const FAST = { timeScale: 1_000_000 };

async function processAll(kind: string): Promise<void> {
  // Attend l'épuisement de TOUS les événements du type — y compris ceux
  // datés quelques centaines de ms dans le futur (échelle FAST).
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 60));
    await processDueEvents(pool, baseHandlers());
    const { rows } = await pool.query(
      `SELECT count(*)::int AS n FROM events
       WHERE processed_at IS NULL AND kind = $1`,
      [kind],
    );
    if (rows[0].n === 0) return;
  }
  throw new Error(`événements ${kind} jamais épuisés`);
}

async function ship(id: string) {
  const { rows } = await pool.query(`SELECT * FROM ships WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: `col-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Coloniser',
    politics: 'industrialist',
    universeSeed: `col-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  const b = await registerPlayer(pool, {
    email: `col-x-${run}@test.local`,
    password: 'motdepasse-solide-2',
    displayName: 'Intrus',
    politics: 'militarist',
    universeSeed: `col-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  owner = a.playerId;
  starter = a.spawn.starterPlanetId;
  intruder = b.playerId;
  // v2 : le starter naît à 350 (sous sa capacité d'emploi) — la fixture
  // le mûrit à 1 200 (pyramide stationnaire) pour pouvoir embarquer des
  // cohortes de 300 (chemin déterministe §15 ; dans le vrai jeu, la
  // natalité fait ce travail en ~J+40).
  await pool.query(
    `UPDATE bodies SET population = 1200, pop_children = 218,
        pop_seniors = 327 WHERE id = $1`,
    [starter],
  );
  // Cible sauvage DÉTERMINISTE : un wild de la poche, climat forcé non-
  // poison et tuiles garanties (le roll climatique par run rendrait le
  // test aléatoire ; l'éligibilité poison est testée séparément).
  wildId = a.spawn.wildPlanetIds[0]!;
  await pool.query(
    `UPDATE bodies SET climate = 'cold', tiles = GREATEST(tiles, 8) WHERE id = $1`,
    [wildId],
  );
  // Coque Civil M à quai (la construction navale est couverte par
  // shipyard.test.ts) + trésorerie de recherche.
  const { rows: s } = await pool.query<{ id: string }>(
    `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y, status,
                        docked_body_id, fuel, cargo)
     SELECT $1, 'civil', 'm', 'Arche', x, y, 'docked', id, '{"cold": 100}', '{}'
     FROM bodies WHERE id = $2 RETURNING id`,
    [owner, starter],
  );
  colonyShip = s[0]!.id;
  for (const [res, qty] of [
    ['ore', 200],
    ['steel_l', 200],
    ['steel_h', 20],
    ['fuel_cells', 500],
    ['crystal_temperate', 10],
    ['crystal_cold', 10],
    ['crystal_hot', 10],
    ['food_1', 60],
    ['water', 60],
    ['oxygen', 60],
  ] as const) {
    await pool.query(
      `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (body_id, resource)
       DO UPDATE SET amount_t = planet_stock.amount_t + $3`,
      [starter, res, qty],
    );
  }
  // Infrastructure requise : workshop L2 + spaceport actifs (les chemins
  // unlock/build/level-up sont couverts par leurs propres tests).
  await pool.query(
    `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce)
     VALUES ($1, 'workshop', 2, 0, 'active', 0), ($1, 'spaceport', 1, 1, 'active', 0)`,
    [starter],
  );
  // The starter stays assigned to the cargo. A new recruit has a fixed
  // draw of 2 % and two more neutral seats remain to fill.
  expect((await listNpcs(pool, owner)).find(n => n.id === a.spawn.pilotNpcId)?.boundHostId)
    .toBe(a.spawn.cargoShipId);
  const { rows: [recruit] } = await pool.query(
    `INSERT INTO npcs(gender,face,owner_id,people,role,rarity,stat_rolls)
       VALUES ('she',1,$1,'human','pilot','common','{"settler_risk_reduction": 0.02}') RETURNING id`,
    [owner],
  );
  pilotId = recruit.id;
});

afterAll(async () => {
  await pool.end();
});

describe('portable colonizer (GB §19.3)', () => {
  it('needs the programme and title, then issues one free physical item', async () => {
    await expect(fabricateGear(pool, owner, starter, 'colonizer', FAST))
      .rejects.toMatchObject({ code: 'not_unlocked' });
    await expect(fabricateGear(pool, intruder, starter, 'colonizer', FAST))
      .rejects.toMatchObject({ code: 'forbidden' });
    await unlockNode(pool, owner, starter, 'colony_program');
    const before = await planetDetail(pool, owner, starter);
    expect(before.colony).toMatchObject({ issued:true, researched:true, stored:1, port:true });
    const { rows } = await pool.query(
      "SELECT id FROM planet_items WHERE body_id=$1 AND item_key='colonizer'", [starter],
    );
    expect(rows).toHaveLength(1);
    giftId = rows[0]!.id;
    const loaded = await loadItemCargo(pool, owner, colonyShip, 'colonizer');
    expect(loaded.itemCargo).toEqual(['colonizer']);
    expect((await ship(colonyShip)).item_cargo_ids).toEqual([giftId]);
    await expect(loadItemCargo(pool, owner, colonyShip, 'colonizer'))
      .rejects.toMatchObject({ code: 'insufficient_resources' });
  });

  it('charges the two original deposits once and reserves room for the replacement', async () => {
    const { colony } = await planetDetail(pool, owner, starter);
    expect(colony.stored).toBe(0);
    expect(Object.values(colony.cost).sort((a,b) => b! - a!)).toEqual([200,100]);
    for (const resource of Object.keys(colony.cost)) {
      await pool.query(
        `INSERT INTO planet_stock(body_id,resource,amount_t,as_of)
           VALUES ($1,$2,250,now()) ON CONFLICT(body_id,resource)
           DO UPDATE SET amount_t=250,as_of=now()`, [starter,resource],
      );
    }
    await fabricateGear(pool, owner, starter, 'colonizer', FAST);
    await processAll('item_fabricated');
    const detail = await planetDetail(pool, owner, starter);
    expect(detail.colony.stored).toBe(1);
    for (const [resource,cost] of Object.entries(colony.cost)) {
      expect(detail.stock[resource]?.amount).toBeCloseTo(250-Number(cost),0);
    }
    const { rows } = await pool.query(
      "SELECT id FROM planet_items WHERE body_id=$1 AND item_key='colonizer'", [starter],
    );
    expect(rows[0]!.id).not.toBe(giftId);
    // A store too short for one more accepts the order. The work waits and
    // the store is never overdrawn.
    await fabricateGear(pool, owner, starter, 'colonizer', FAST);
    await processAll('item_fabricated');
    const short = await planetDetail(pool, owner, starter);
    expect(short.colony.stored).toBe(1);
    for (const resource of Object.keys(colony.cost))
      expect(short.stock[resource]?.amount).toBeGreaterThanOrEqual(0);
    const { rows: [job] } = await pool.query(
      "DELETE FROM works WHERE body_id=$1 AND kind='item' AND closed_at IS NULL RETURNING state", [starter]);
    expect(job?.state).toBe('waiting');
  });
});

describe('settlers & équipage (DG §3.2, GB §12)', () => {
  it('embarque 300 settlers C/A/S : population, manifeste et exode concordent', async () => {
    const popBefore = (await planetDetail(pool, owner, starter)).population;
    const { settlers, manifest } = await transferSettlers(pool, owner, colonyShip, {
      children: 60,
      actives: 180,
      seniors: 60,
      direction: 'embark',
    });
    expect(settlers).toBe(300);
    expect(manifest).toEqual({ children: 60, actives: 180, seniors: 60 });
    const popAfter = (await planetDetail(pool, owner, starter)).population;
    expect(popBefore - popAfter).toBeCloseTo(300, 0);
    const { rows: history } = await pool.query(
      `SELECT demo_counters FROM bodies WHERE id = $1`,
      [starter],
    );
    expect(history[0].demo_counters.exodus).toEqual({
      children: 60,
      actives: 180,
      seniors: 60,
    });
    // Pax civil_m = 800 : 300 + 501 dépasse (cohortes restantes suffisantes).
    await expect(
      transferSettlers(pool, owner, colonyShip, {
        children: 158,
        actives: 343,
        seniors: 0,
        direction: 'embark',
      }),
    ).rejects.toMatchObject({ code: 'not_available' });
  });

  it('liaison PERMANENTE du pilote (GB §12) — et jamais deux fois', async () => {
    await assignCrew(pool, owner, colonyShip, pilotId);
    await expect(moveShip(pool, owner, colonyShip, { bodyId: wildId }, FAST))
      .rejects.toThrow(/Crew aboard 1\/3/);
    await staffTestHull(pool, colonyShip, 1);
    await expect(moveShip(pool, owner, colonyShip, { bodyId: wildId }, FAST)).rejects.toThrow(/no food aboard/);
    const supplied=await provisionShip(pool,owner,colonyShip);
    expect(supplied.loaded.food_1 + supplied.loaded.food_2 + supplied.loaded.food_3).toBeGreaterThan(0);
    expect(supplied.loaded.water).toBeGreaterThan(0);
    expect(supplied.loaded.oxygen).toBeGreaterThan(0);
    const npcs = await listNpcs(pool, owner);
    const pilot = npcs.find((n) => n.id === pilotId)!;
    expect(pilot.boundHostType).toBe('ship');
    expect(pilot.boundHostId).toBe(colonyShip);
    await expect(assignCrew(pool, owner, colonyShip, pilotId)).rejects.toMatchObject({
      code: 'not_available',
    });
  });

  it("autorisation : l'intrus ne touche ni au vaisseau ni aux settlers (requêtes directes)", async () => {
    await expect(loadItemCargo(pool, intruder, colonyShip, 'colonizer')).rejects.toMatchObject({
      code: 'forbidden',
    });
    await expect(
      transferSettlers(pool, intruder, colonyShip, {
        children: 0,
        actives: 10,
        seniors: 0,
        direction: 'embark',
      }),
    ).rejects.toMatchObject({ code: 'forbidden' });
    await expect(colonizeShip(pool, intruder, colonyShip, FAST)).rejects.toMatchObject({
      code: 'forbidden',
    });
  });
});

describe('péage de route déterministe (DG §3.2)', () => {
  it('arrivée : morts = floor(300 × (5 % − 2 % de tirage ÷ 6)), report en route', async () => {
    // Only the crossing may add deaths here. Hold the home world's daily count.
    await pool.query(
      `UPDATE events SET due_at=due_at+interval '1 day'
         WHERE kind='pop_daily' AND processed_at IS NULL AND payload->>'bodyId'=$1`, [starter]);
    const deathsAt = async () => (await pool.query(
      'SELECT demo_counters FROM bodies WHERE id=$1', [starter])).rows[0].demo_counters.deaths;
    const earlier = await deathsAt();
    await moveShip(pool, owner, colonyShip, { bodyId: wildId }, FAST);
    await processAll('ship_arrival');
    const s = await ship(colonyShip);
    // risque = 0,05 − 0,02 ÷ 6 = 14/300 → 300 × 14/300 = 14 morts exactement.
    expect(s.settlers).toBe(286);
    expect({
      children: s.settlers_children,
      actives: s.settlers_actives,
      seniors: s.settlers_seniors,
    }).toEqual({ children: 57, actives: 172, seniors: 57 });
    expect(s.status).toBe('hovering');
    const { rows: route } = await pool.query(
      `SELECT loss_carry FROM settler_routes
       WHERE origin_body_id = $1 AND dest_body_id = $2`,
      [starter, wildId],
    );
    expect(Number(route[0].loss_carry)).toBeCloseTo(0, 9);
    const toll = await deathsAt();
    for (const [age, lost] of [['children', 3], ['actives', 8], ['seniors', 3]] as const)
      expect(toll[age] - (earlier?.[age] ?? 0)).toBeCloseTo(lost, 9);
  });

  it('settlers à bord ⇒ pas de destination dans le vide (garde v1)', async () => {
    await expect(
      moveShip(pool, owner, colonyShip, { x: 1000, y: 1000 }, FAST),
    ).rejects.toMatchObject({ code: 'not_available' });
  });
});

describe('établissement (DG §12.3, GB §19)', () => {
  it('poison/cendre inconstructibles, monde possédé refusé', async () => {
    await pool.query(
      `UPDATE bodies SET config = COALESCE(config, '{}'::jsonb)
                                  || '{"annihilated":true}'::jsonb
       WHERE id = $1`,
      [wildId],
    );
    await expect(colonizeShip(pool, owner, colonyShip, FAST)).rejects.toMatchObject({
      code: 'unbuildable',
    });
    await pool.query(`UPDATE bodies SET config = config - 'annihilated' WHERE id = $1`, [
      wildId,
    ]);

    const { rows: poison } = await pool.query<{ id: string }>(
      `INSERT INTO bodies (body_type, name, x, y, seed, size, climate, quality,
          tiles, population)
       VALUES ('planet', 'Venin', 930000, 930000, 'poison-${run}', 's', 'poison',
          'F', 0, 0) RETURNING id`,
    );
    await pool.query(
      `UPDATE ships SET hover_body_id = $2 WHERE id = $1`,
      [colonyShip, poison[0]!.id],
    );
    await expect(colonizeShip(pool, owner, colonyShip, FAST)).rejects.toMatchObject({
      code: 'unbuildable',
    });
    await pool.query(`UPDATE ships SET hover_body_id = $2 WHERE id = $1`, [
      colonyShip,
      starter,
    ]);
    await expect(colonizeShip(pool, owner, colonyShip, FAST)).rejects.toMatchObject({
      code: 'not_available',
    });
    await pool.query(`UPDATE ships SET hover_body_id = $2 WHERE id = $1`, [
      colonyShip,
      wildId,
    ]);
  });

  it('colonise : 72 h d\'établissement, anti-course, puis LA colonie', async () => {
    const { bodyId } = await colonizeShip(pool, owner, colonyShip, FAST);
    expect(bodyId).toBe(wildId);
    expect((await visibleNews(pool,owner,1)).items).toHaveLength(0);
    const spent=await ship(colonyShip);
    expect(spent.status).toBe('colonizing');
    expect(spent.survival.oxygen).toBeGreaterThan(0);
    // Anti-course : une seconde coque ne peut pas viser le même monde.
    const { rows: rival } = await pool.query<{ id: string }>(
      `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y, status,
                          hover_body_id, item_cargo, settlers,
                          settlers_children, settlers_actives, settlers_seniors,
                          settlers_origin_body_id)
       SELECT $1, 'civil', 'm', 'Rivale', x, y, 'hovering', id, '["colonizer"]',
              250, 50, 150, 50, $2
       FROM bodies WHERE id = $3 RETURNING id`,
      [owner, starter, wildId],
    );
    await staffTestHull(pool, rival[0]!.id);
    await expect(colonizeShip(pool, owner, rival[0]!.id, FAST)).rejects.toMatchObject({
      code: 'not_available',
    });

    // O1.69: some of the passengers are Vess. The report will name those who landed.
    await pool.query(`UPDATE ships SET settlers_peoples='{"vess":{"actives":40}}' WHERE id=$1`, [colonyShip]);

    await processAll('colony_established');

    // Propriété, population = settlers livrés, grâce 14 j exposée.
    // Read the world on its founding date: settlers start eating at once.
    const { rows: [founded] } = await pool.query('SELECT colonized_at FROM bodies WHERE id=$1', [wildId]);
    const detail = await planetDetail(pool, owner, wildId, founded.colonized_at.getTime());
    expect(detail.population).toBe(286);
    expect(detail.pyramid).toEqual({ children: 57, actives: 172, seniors: 57 });
    expect(detail.colonizedAt).toBeTruthy();
    expect(detail.graceUntil).toBeTruthy();
    const opening = await visibleNews(pool, owner, 1, Date.now()+86400000);
    expect(opening.items).toMatchObject([{ kind:'settled', world:detail.name, peoples:['human','vess'] }]);
    const { rows: recorded } = await pool.query("SELECT settlers FROM news_events WHERE kind='settled' AND body_id=$1", [wildId]);
    expect(recorded).toEqual([{ settlers: { human: 246, forged: 0, vess: 40 } }]);
    expect((await visibleNews(pool, intruder, 1, Date.now()+86400000)).items).toEqual([]);
    const keys = await pool.query("SELECT node_key FROM tech_unlocks WHERE body_id=$1", [wildId]);
    expect(keys.rows.map(n => n.node_key)).toEqual(expect.arrayContaining([...STARTER_PRE_UNLOCKED]));
    expect((await pool.query('SELECT id FROM planet_items WHERE id=$1', [giftId])).rowCount).toBe(0);
    // Conversion de coque : depot + spaceport L1 ACTIFS, tuiles 0 et 1.
    const converted = detail.buildings.filter((b) =>
      ['depot', 'spaceport'].includes(b.key),
    );
    expect(converted.map((b) => `${b.key}:${b.status}:L${b.level}`).sort()).toEqual([
      'depot:active:L1',
      'spaceport:active:L1',
    ]);
    // Provisions du colonisateur déchargées + reliquat fuel (1 u = 1 T).
    for(const [key,store] of [['food_1','food_1'],['food_2','food_2'],['water','water'],['oxygen','oxygen']] as const){
      const inherited=(spent.founding_supplies[key]??0)+(spent.survival[store]??0);
      expect(Math.abs((detail.stock[key]?.amount??0)-inherited)).toBeLessThan(.011);
    }
    expect(detail.stock.fuel_cold?.amount).toBeGreaterThan(0);
    // « The ship is spent » — le pilote COMMON survit NON hébergé
    // [interp amendée, chunk W] : seul un grade gouverneur (rareté ≥
    // rare) prend un siège permanent de la colonie (GB §11/§12).
    expect(await ship(colonyShip)).toBeNull();
    const pilot = (await listNpcs(pool, owner)).find((n) => n.id === pilotId)!;
    expect(pilot.boundHostType).toBeNull();
    expect(pilot.boundHostId).toBeNull();
    // La flotte ne liste plus l'Arche.
    const ships = await fleet(pool, owner);
    expect(ships.some((s) => s.id === colonyShip)).toBe(false);
  });

  /** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §11 | docs/FLIGHT.md §7 */
  it('appoints the governors that the review names: the best grade, up to the seats', async () => {
    const { rows: [world] } = await pool.query<{ id: string }>(
      `INSERT INTO bodies (body_type, name, x, y, seed, size, climate, quality, tiles, population)
       VALUES ('planet', 'Siege', 940000, 940000, 'seat-${run}', 'm', 'cold', 'F', 8, 0) RETURNING id`,
    );
    const { rows: [hull] } = await pool.query<{ id: string }>(
      `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y, status, hover_body_id,
                          item_cargo, founding_supplies, settlers, settlers_children, settlers_actives,
                          settlers_seniors, settlers_origin_body_id)
       SELECT $1, 'civil', 'm', 'Charte', x, y, 'hovering', id, '["colonizer"]', '{}', 250, 50, 150, 50, $2
       FROM bodies WHERE id = $3 RETURNING id`,
      [owner, starter, world!.id],
    );
    await staffTestHull(pool, hull!.id);
    const officer = async (rarity: string) => (await pool.query<{ id: string }>(
      `INSERT INTO npcs(gender,face,owner_id,people,role,rarity,stat_rolls,bound_host_type,bound_host_id)
         VALUES ('she',1,$1,'human','diplomat',$2,'{}','ship',$3) RETURNING id`,
      [owner, rarity, hull!.id],
    )).rows[0]!.id;
    const rare = await officer('rare'), best = await officer('legendary');
    await colonizeShip(pool, owner, hull!.id, FAST);
    await processAll('colony_established');
    const roster = await listNpcs(pool, owner);
    expect(roster.find((n) => n.id === best)).toMatchObject({ boundHostType: 'planet', boundHostId: world!.id });
    expect(roster.find((n) => n.id === rare)).toMatchObject({ boundHostType: null, boundHostId: null });
  });
});

describe('réforme colonisation anti-soft-lock (GB §19.3, décision 2026-07-24)', () => {
  it('premier colonisateur OFFERT dès spaceport L1 actif + colony_program (une fois pour toutes)', async () => {
    // The original was consumed. The only remaining copy was paid for.
    const flag = await pool.query(
      `SELECT free_colonizer_granted FROM bodies WHERE id = $1`,
      [starter],
    );
    expect(flag.rows[0].free_colonizer_granted).toBe(true);
    const items = await pool.query(
      `SELECT count(*)::int AS n FROM planet_items
       WHERE body_id = $1 AND item_key = 'colonizer'`,
      [starter],
    );
    expect(items.rows[0].n).toBe(1);
  });

  it('idempotent + survit à la propriété : jamais de re-don (« c\'est la vie »)', async () => {
    const client = await pool.connect();
    try {
      // Re-déclenchement direct : aucun nouveau don (drapeau déjà posé).
      expect(await maybeGrantFreeColonizer(client, starter)).toBe(false);
      // Transfert de propriété simulé (conquête) : le drapeau SUIT le monde →
      // le nouveau propriétaire n'obtient rien.
      await client.query(`UPDATE bodies SET owner_id = $2 WHERE id = $1`, [
        starter,
        intruder,
      ]);
      expect(await maybeGrantFreeColonizer(client, starter)).toBe(false);
      await client.query(`UPDATE bodies SET owner_id = $2 WHERE id = $1`, [
        starter,
        owner,
      ]);
    } finally {
      client.release();
    }
    const items = await pool.query(
      `SELECT count(*)::int AS n FROM planet_items
       WHERE body_id = $1 AND item_key = 'colonizer'`,
      [starter],
    );
    expect(items.rows[0].n).toBe(1);
  });

  it('coloniser exige un colonisateur en soute (item), sans booléen colony_kit', async () => {
    const { rows: w } = await pool.query(
      `SELECT id FROM bodies
       WHERE owner_id IS NULL AND body_type = 'planet' AND climate <> 'poison'
         AND tiles > 0 AND id <> $1 LIMIT 1`,
      [wildId],
    );
    expect(w[0]).toBeTruthy();
    const target = w[0].id as string;
    await pool.query(
      `UPDATE bodies SET climate = 'cold', tiles = GREATEST(tiles, 8) WHERE id = $1`,
      [target],
    );
    const { rows: s } = await pool.query<{ id: string }>(
      `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y, status,
                          hover_body_id, fuel, cargo, settlers, settlers_actives)
       SELECT $1, 'civil', 'm', 'Arche II', x, y, 'hovering', id, '{"cold": 100}',
              '{}', 200, 200
       FROM bodies WHERE id = $2 RETURNING id`,
      [owner, target],
    );
    const s2 = s[0]!.id;
    await staffTestHull(pool, s2);
    // Without a physical colonizer no reservation is made.
    await expect(colonizeShip(pool, owner, s2, FAST)).rejects.toMatchObject({
      code: 'not_available',
    });
    await pool.query(`UPDATE ships SET item_cargo = $2::jsonb WHERE id = $1`, [
      s2,
      JSON.stringify(['colonizer']),
    ]);
    // This hull never left an owned world: it has no founding supplies.
    await expect(colonizeShip(pool, owner, s2, FAST)).rejects.toMatchObject({
      code: 'not_available',
    });
    // Colonisateur en soute et provisions à bord → accepté (GB §19).
    await pool.query('UPDATE ships SET founding_supplies = $2 WHERE id = $1', [s2, COLONY_SEED_STOCK]);
    const res = await colonizeShip(pool, owner, s2, FAST);
    expect(res.bodyId).toBe(target);
    expect((await ship(s2)).status).toBe('colonizing');
  });
});
