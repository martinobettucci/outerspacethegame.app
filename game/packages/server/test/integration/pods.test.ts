/** @verifies docs/BACKLOG.md#O1-115 | docs/DAT.md §14.196 */
/** @spec docs/BACKLOG.md#O1-113 | docs/DAT.md §14.195 */
/** @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_GUIDE.md §11.4 | docs/DAT.md §14.195 */
/** @verifies docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §13 | docs/DAT.md §14.100 */
/** @verifies docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1/§11.4 */
/** @verifies This test file verifies: docs/BACKLOG.md §P4 “Recruitment pods”; docs/GAME_BOOK.md §12/§13/§19; docs/DESIGN_GUIDE.md §11.4. */
/**
 * Intégration : pods de recrutement (GB §12/§13, DG §11.4) sur vraie
 * base — barème dérivé du census, un seul prix entre deux recensements,
 * prix d'avant payé une minute réelle,
 * âge de compte 45 j (refus direct), cap quotidien 10, paiement physique
 * depuis un monde possédé (refus monde d'autrui / stock insuffisant),
 * PNJ lié au compte 60 j, déterminisme du roll (seed = index d'achat).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import {
  ALL_RESOURCE_IDS,
  GAME_DAY_SECONDS,
  POD_DAILY_CAP,
  POD_MIN_ACCOUNT_AGE_DAYS,
  POD_NPC_ACCOUNT_BIND_DAYS,
  POD_PRICE_FLOOR_T,
  POD_COUNT_GRACE_MS,
  podPrices,
  podEligibleAtMs,
  rollPodNpc,
  SeededStream,
  type ResourceId,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers, censusRun } from '../../src/sim/handlers.js';
import { registerPlayer } from '../../src/services/players.js';
import { openPod, podDay, podEligibility, podPricing } from '../../src/services/pods.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
const UNIVERSE = `pods-universe-${run}`;
let buyer = '';
let starter = '';
let stranger = '';
let strangerStarter = '';

async function ageAccount(playerId: string, days: number): Promise<void> {
  await pool.query(
    `UPDATE players SET created_at = created_at - make_interval(days => $2)
     WHERE id = $1`,
    [playerId, days],
  );
}

async function takeCensus(): Promise<void> {
  await pool.query(
    `INSERT INTO events (due_at, kind, payload)
     VALUES (now() - interval '1 second', 'census_run', '{}')`,
  );
  await processDueEvents(pool, {
    ...baseHandlers(),
    census_run: censusRun(3_600_000),
  });
}

beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: `pods-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Recruteur',
    politics: 'industrialist',
    universeSeed: UNIVERSE, luckPepper: LUCK_PEPPER,
  });
  const b = await registerPlayer(pool, {
    email: `pods-x-${run}@test.local`,
    password: 'motdepasse-solide-2',
    displayName: 'Étranger',
    politics: 'militarist',
    universeSeed: UNIVERSE, luckPepper: LUCK_PEPPER,
  });
  buyer = a.playerId;
  starter = a.spawn.starterPlanetId;
  stranger = b.playerId;
  strangerStarter = b.spawn.starterPlanetId;
  // Trésorerie : de quoi payer plusieurs pods en ore.
  await pool.query(
    `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
     VALUES ($1, 'ore', 2000, now())
     ON CONFLICT (body_id, resource)
     DO UPDATE SET amount_t = 2000, as_of = now()`,
    [starter],
  );
  await takeCensus();
}, 30_000);

afterAll(async () => {
  await pool.end();
});

describe('pods de recrutement (DG §11.4)', () => {
  it('barème : exhaustif, basé sur le dernier census, plancher 5', async () => {
    const p = await podPricing(pool);
    expect(p.censusTakenAt).toBeTruthy();
    expect(Object.keys(p.prices).sort()).toEqual([...ALL_RESOURCE_IDS].sort());
    for (const price of Object.values(p.prices)) {
      expect(price).toBeGreaterThanOrEqual(POD_PRICE_FLOOR_T);
    }
    // L'ore est massivement sur-approvisionné dans cet univers de test.
    expect(p.prices.ore).toBeGreaterThan(POD_PRICE_FLOOR_T);
  });

  it('âge de compte : < 45 jours de JEU ⇒ refus (requête directe)', async () => {
    const eligibility = await podEligibility(pool, buyer);
    expect(eligibility.eligible).toBe(false);
    expect(eligibility.minAccountAgeDays).toBe(POD_MIN_ACCOUNT_AGE_DAYS);
    const { rows: born } = await pool.query(`SELECT created_at FROM players WHERE id = $1`, [buyer]);
    // O6.54 : l'attente est en temps de jeu, divisée par la vitesse en vigueur.
    expect(new Date(eligibility.eligibleAt).getTime()).toBe(
      podEligibleAtMs(new Date(born[0].created_at).getTime(), config.TIME_SCALE),
    );
    const threshold = new Date(eligibility.eligibleAt).getTime();
    expect((await podEligibility(pool, buyer, threshold - 1)).eligible).toBe(false);
    expect((await podEligibility(pool, buyer, threshold)).eligible).toBe(true);
    await expect(
      openPod(pool, buyer, { planetId: starter, resource: 'ore' }, {
        universeSeed: UNIVERSE,
      }),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('le seuil réel suit la vitesse : une minute avant, refus ; une minute après, admis', async () => {
    const waitS = (POD_MIN_ACCOUNT_AGE_DAYS * GAME_DAY_SECONDS) / config.TIME_SCALE;
    const born = async (ageS: number) =>
      pool.query(`UPDATE players SET created_at = now() - make_interval(secs => $2) WHERE id = $1`, [stranger, ageS]);
    await born(waitS - 60);
    expect((await podEligibility(pool, stranger)).eligible).toBe(false);
    await expect(
      openPod(pool, stranger, { planetId: strangerStarter, resource: 'ore' }, { universeSeed: UNIVERSE }),
    ).rejects.toMatchObject({ code: 'forbidden' });
    await born(waitS + 60);
    expect((await podEligibility(pool, stranger)).eligible).toBe(true);
    // Remis à neuf pour les cas suivants.
    await born(0);
  });

  it('ouverture : payé du stock, PNJ lié 60 j, roll DÉTERMINISTE, prix inchangé', async () => {
    await ageAccount(buyer, 46);
    expect((await podEligibility(pool, buyer)).eligible).toBe(true);
    const before = await podPricing(pool);
    const { rows: stockBefore } = await pool.query(
      `SELECT amount_t FROM planet_stock WHERE body_id = $1 AND resource = 'ore'`,
      [starter],
    );
    const opened = await openPod(
      pool,
      buyer,
      { planetId: starter, resource: 'ore' },
      { universeSeed: UNIVERSE },
    );
    expect(opened.paid.tons).toBeCloseTo(before.prices.ore, 2);
    // Roll reproductible : même seed (universe:pod:joueur:1) ⇒ même PNJ.
    const expected = rollPodNpc(new SeededStream(UNIVERSE, `pod:${buyer}:1`));
    expect(opened.npc.role).toBe(expected.role);
    expect(opened.npc.rarity).toBe(expected.rarity);
    expect(opened.npc.people).toBe(expected.people);
    expect(opened.npc.statRolls).toEqual(expected.statRolls);
    // Lié au compte 60 jours.
    const boundMs = new Date(opened.npc.accountBoundUntil).getTime();
    expect(boundMs - Date.now()).toBeGreaterThan(
      (POD_NPC_ACCOUNT_BIND_DAYS - 1) * GAME_DAY_SECONDS * 1000,
    );
    // Stock réellement débité + taux rebasés.
    const { rows: stockAfter } = await pool.query(
      `SELECT amount_t FROM planet_stock WHERE body_id = $1 AND resource = 'ore'`,
      [starter],
    );
    expect(Number(stockAfter[0].amount_t)).toBeCloseTo(
      Number(stockBefore[0].amount_t) - opened.paid.tons,
      1,
    );
    // Un seul prix entre deux recensements : le pod payé n'en bouge aucun.
    expect((await podPricing(pool)).prices).toEqual(before.prices);
    // Le PNJ existe, possédé, non lié à un hôte.
    const { rows: npcs } = await pool.query(
      `SELECT owner_id, bound_host_type, account_bound_until FROM npcs WHERE id = $1`,
      [opened.npc.id],
    );
    expect(npcs[0].owner_id).toBe(buyer);
    expect(npcs[0].bound_host_type).toBeNull();
    expect(npcs[0].account_bound_until).not.toBeNull();
  });

  const oreAboard = async () => Number((await pool.query(
    `SELECT amount_t FROM planet_stock WHERE body_id = $1 AND resource = 'ore'`, [starter],
  )).rows[0].amount_t);
  const opened = async () => (await pool.query(
    `SELECT count(*)::int AS n FROM pod_openings WHERE player_id = $1`, [buyer],
  )).rows[0].n as number;
  const order = (maxT: number) => openPod(
    pool, buyer, { planetId: starter, resource: 'ore', expected: { maxT } }, { universeSeed: UNIVERSE },
  );

  it('le prix lu est une limite : plus haut, la commande est refusée avec le nouveau prix', async () => {
    const price = (await podPricing(pool)).prices.ore;
    const stock = await oreAboard();
    const before = await opened();
    // Below the floor, so below the price of every count.
    await expect(order(1)).rejects.toMatchObject({
      code: 'not_available',
      message: expect.stringContaining(`${price} T`),
    });
    expect(await oreAboard()).toBeCloseTo(stock, 2);
    expect(await opened()).toBe(before);
  });

  it('prix égal ou plus bas que celui lu : le joueur paie le prix du moment', async () => {
    for (const above of [0, 5]) {
      const price = (await podPricing(pool)).prices.ore;
      const stock = await oreAboard();
      const paid = (await order(price + above)).paid.tons;
      expect(paid).toBe(price);
      expect(await oreAboard()).toBeCloseTo(stock - price, 1);
    }
  });

  it('en HTTP : le champ est accepté et la limite s’applique ; une forme inconnue est refusée', async () => {
    const app: FastifyInstance = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: UNIVERSE } });
    try {
      const email = `pods-http-${run}@test.local`;
      const joined = await app.inject({ method: 'POST', url: '/auth/register',
        payload: { displayName: 'Guichet', email, password: 'testing-new-account-321', politics: 'industrialist' } });
      expect(joined.statusCode, joined.body).toBe(201);
      const header = joined.headers['set-cookie'];
      const cookie = (Array.isArray(header) ? header[0] : header)!.split(';')[0]!;
      const { rows: [row] } = await pool.query(
        `SELECT p.id, b.id AS world FROM players p JOIN bodies b ON b.owner_id = p.id WHERE p.email = $1`, [email]);
      await ageAccount(row.id, 46);
      await pool.query(
        `INSERT INTO planet_stock (body_id, resource, amount_t, as_of) VALUES ($1, 'ore', 100000, now())
         ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = 100000, as_of = now()`, [row.world]);
      const price = (await podPricing(pool)).prices.ore;
      const send = async (expected: unknown) => {
        const reply = await app.inject({ method: 'POST', url: '/pods/open', headers: { cookie },
          payload: { planetId: row.world, resource: 'ore', expected } });
        return { status: reply.statusCode, body: reply.json() };
      };
      expect(await send({ maxT: 1 })).toMatchObject({ status: 409, body: { error: 'not_available' } });
      expect(await send({ maxT: 'ten' })).toMatchObject({ status: 400 });
      expect(await send({ maxT: price, minT: 1 })).toMatchObject({ status: 400 });
      expect(await send({ maxT: price })).toMatchObject({ status: 200, body: { paid: { tons: price } } });
    } finally {
      await app.close();
    }
  });

  /** @verifies docs/BACKLOG.md#O1-115 | docs/DAT.md §14.196 */
  it('un monde scellé est signalé au compte, et l’ouverture y reste refusée', async () => {
    const app: FastifyInstance = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: UNIVERSE } });
    try {
      const email = `pods-sealed-${run}@test.local`;
      const joined = await app.inject({ method: 'POST', url: '/auth/register',
        payload: { displayName: 'Scellé', email, password: 'testing-new-account-321', politics: 'civic' } });
      expect(joined.statusCode, joined.body).toBe(201);
      const header = joined.headers['set-cookie'];
      const cookie = (Array.isArray(header) ? header[0] : header)!.split(';')[0]!;
      const { rows: [player] } = await pool.query(`SELECT id FROM players WHERE email = $1`, [email]);
      await ageAccount(player.id, 46);
      const { rows: [asleep] } = await pool.query(
        `INSERT INTO bodies (body_type,name,x,y,seed,owner_id,size,climate,quality,tiles,population,pop_as_of,colonized_at)
         VALUES ('planet','Beryl',613,455,$1,$2,'m','temperate','C',24,201,now(),now()) RETURNING id`,
        [randomUUID(), player.id]);
      const worlds = async () => (await app.inject({ method: 'GET', url: '/me', headers: { cookie } }))
        .json().planets as { id: string; sealed?: boolean }[];
      expect((await worlds()).every((planet) => planet.sealed === undefined)).toBe(true);
      await pool.query(
        `INSERT INTO custody_receipts
           (universe,owner_id,request_id,kind,subject_id,host_id,label,phase,revision,ordered_ms,due_ms,sealed_ms,unlock_ms)
         SELECT universe,$1,$2,'world',$3,$3,'Beryl','sealed',1,0,1,1,5184000001
           FROM observation_origin WHERE singleton`,
        [player.id, randomUUID(), asleep.id]);
      const listed = await worlds();
      expect(listed.find((planet) => planet.id === asleep.id)?.sealed).toBe(true);
      expect(listed.filter((planet) => planet.sealed)).toHaveLength(1);
      const refused = await app.inject({ method: 'POST', url: '/pods/open', headers: { cookie },
        payload: { planetId: asleep.id, resource: 'ore', expected: { maxT: (await podPricing(pool)).prices.ore } } });
      expect(refused.statusCode, refused.body).toBe(409);
      expect(refused.json()).toMatchObject({ error: 'not_available' });
    } finally {
      await app.close();
    }
  });

  /** A count of chosen tonnes, taken this many real seconds ago. */
  async function count(totals: Partial<Record<ResourceId, number>>, agoS: number) {
    await pool.query(
      `INSERT INTO census_snapshots (taken_at, totals, meta)
       VALUES (now() - make_interval(secs => $1), $2, '{}')`,
      [agoS, JSON.stringify(Object.fromEntries(Object.entries(totals).map(([r, t]) => [r, { totalT: t }])))],
    );
    return podPrices(totals).ore;
  }
  const forgetCounts = () => pool.query(`DELETE FROM census_snapshots`);
  const scarce = { ore: 100, sulfur: 100 };
  // The mean of the catalogue follows the ore too: far above 150 T the price falls again.
  const middle = { ore: 150, sulfur: 100 };
  const plenty = { ore: 400, sulfur: 100 };
  const graceS = POD_COUNT_GRACE_MS / 1000;

  it('un prix lu juste avant un recensement est payé, une minute réelle durant', async () => {
    await forgetCounts();
    const seen = await count(scarce, 3600);
    const now = await count(plenty, graceS / 2);
    expect(now).toBeGreaterThan(seen);
    expect((await podPricing(pool)).prices.ore).toBe(now);
    expect((await order(seen)).paid.tons).toBe(seen);
  });

  it('passé la minute, le prix d’avant est refusé avec le nouveau, sans rien prendre', async () => {
    await forgetCounts();
    const seen = await count(scarce, 3600);
    const now = await count(plenty, graceS + 5);
    const [stock, before] = [await oreAboard(), await opened()];
    await expect(order(seen)).rejects.toMatchObject({
      code: 'not_available',
      message: expect.stringContaining(`${now} T`),
    });
    expect(await oreAboard()).toBeGreaterThanOrEqual(stock - 0.1);
    expect(await opened()).toBe(before);
  });

  it('seul le recensement d’avant compte : un prix plus ancien est refusé', async () => {
    await forgetCounts();
    const older = await count(scarce, 7200);
    const before = await count(middle, 3600);
    const now = await count(plenty, 5);
    expect(older).toBeLessThan(before);
    expect(before).toBeLessThan(now);
    await expect(order(older)).rejects.toMatchObject({ code: 'not_available' });
    expect((await order(before)).paid.tons).toBe(before);
  });

  it('un prix tombé est payé tel quel', async () => {
    await forgetCounts();
    const seen = await count(plenty, 3600);
    const now = await count(scarce, 5);
    expect(now).toBeLessThan(seen);
    expect((await order(seen)).paid.tons).toBe(now);
  });

  it('la liste sert l’heure du recensement suivant, les pods du jour et l’horloge', async () => {
    await forgetCounts();
    await takeCensus();
    const { rows: [event] } = await pool.query(
      `SELECT min(due_at) AS due FROM events WHERE kind = 'census_run' AND processed_at IS NULL`);
    expect((await podPricing(pool)).nextCensusAt).toBe(new Date(event.due).toISOString());
    const app: FastifyInstance = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: UNIVERSE } });
    try {
      const email = `pods-list-${run}@test.local`;
      const joined = await app.inject({ method: 'POST', url: '/auth/register',
        payload: { displayName: 'Liste', email, password: 'testing-new-account-321', politics: 'industrialist' } });
      expect(joined.statusCode, joined.body).toBe(201);
      const header = joined.headers['set-cookie'];
      const cookie = (Array.isArray(header) ? header[0] : header)!.split(';')[0]!;
      const reply = await app.inject({ method: 'GET', url: '/pods/prices', headers: { cookie } });
      expect(reply.statusCode, reply.body).toBe(200);
      const body = reply.json();
      expect(body.nextCensusAt).toBe(new Date(event.due).toISOString());
      expect(Math.abs(body.serverNowMs - Date.now())).toBeLessThan(10_000);
      expect(body.day).toEqual({ cap: POD_DAILY_CAP, left: POD_DAILY_CAP, freeInMs: null });
      expect(body.eligibility).toMatchObject({ eligible: false });
      expect((await app.inject({ method: 'GET', url: '/pods/prices' })).statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });

  it('deux ordres à la fois au dernier pod du jour : un seul passe', async () => {
    const email = `pods-cap-${run}@test.local`;
    const joined = await registerPlayer(pool, {
      email, password: 'motdepasse-solide-3', displayName: 'Dernier', politics: 'industrialist',
      universeSeed: UNIVERSE, luckPepper: LUCK_PEPPER,
    });
    const world = joined.spawn.starterPlanetId;
    await ageAccount(joined.playerId, 46);
    await pool.query(
      `INSERT INTO planet_stock (body_id, resource, amount_t, as_of) VALUES ($1, 'ore', 1000000, now())
       ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = 1000000, as_of = now()`, [world]);
    const open = () => openPod(pool, joined.playerId, { planetId: world, resource: 'ore' }, { universeSeed: UNIVERSE });
    for (let i = 0; i < POD_DAILY_CAP - 1; i++) await open();
    const both = await Promise.allSettled([open(), open()]);
    expect(both.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const day = await podDay(pool, joined.playerId);
    expect(day.left).toBe(0);
    expect(day.freeInMs).toBeGreaterThan(86_400_000 - 120_000);
    expect(day.freeInMs).toBeLessThanOrEqual(86_400_000);
  });

  it('cap quotidien : 10 pods/jour, le 11e est refusé', async () => {
    // Robustesse de sweep (flaky famille R5, consigné 2026-07-22) : le
    // PRIX dérive du census GLOBAL — les stocks des AUTRES suites le
    // font varier. Un stock d'ore surdimensionné rend le cap testable
    // quel que soit le barème du moment (le contrat testé est le CAP).
    await pool.query(
      `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
       VALUES ($1, 'ore', 1000000, now())
       ON CONFLICT (body_id, resource)
       DO UPDATE SET amount_t = 1000000, rate_t_per_day = 0, as_of = now()`,
      [starter],
    );
    const { rows } = await pool.query(
      `SELECT count(*)::int AS n FROM pod_openings WHERE player_id = $1`,
      [buyer],
    );
    for (let i = rows[0].n; i < POD_DAILY_CAP; i++) {
      await openPod(pool, buyer, { planetId: starter, resource: 'ore' }, {
        universeSeed: UNIVERSE,
      });
    }
    await expect(
      openPod(pool, buyer, { planetId: starter, resource: 'ore' }, {
        universeSeed: UNIVERSE,
      }),
    ).rejects.toMatchObject({ code: 'not_available' });
  });

  it("refus : monde d'autrui, ressource inconnue, stock insuffisant", async () => {
    await ageAccount(stranger, 46);
    // L'étranger ne paie pas depuis MON monde.
    await expect(
      openPod(pool, stranger, { planetId: starter, resource: 'ore' }, {
        universeSeed: UNIVERSE,
      }),
    ).rejects.toMatchObject({ code: 'forbidden' });
    await expect(
      openPod(pool, stranger, { planetId: strangerStarter, resource: 'pas_une_ressource' }, {
        universeSeed: UNIVERSE,
      }),
    ).rejects.toMatchObject({ code: 'not_found' });
    // Stock insuffisant : gold n'existe pas dans le stock du starter.
    await pool.query(
      `DELETE FROM planet_stock WHERE body_id = $1 AND resource = 'gold'`,
      [strangerStarter],
    );
    await expect(
      openPod(pool, stranger, { planetId: strangerStarter, resource: 'gold' }, {
        universeSeed: UNIVERSE,
      }),
    ).rejects.toMatchObject({ code: 'insufficient_resources' });
  });

  it('sans census : refus explicite (jamais de prix inventé)', async () => {
    await pool.query(`DELETE FROM census_snapshots`);
    await expect(podPricing(pool)).rejects.toMatchObject({
      code: 'not_available',
    });
    await expect(
      openPod(pool, buyer, { planetId: starter, resource: 'ore' }, {
        universeSeed: UNIVERSE,
      }),
    ).rejects.toMatchObject({ code: 'not_available' });
    await takeCensus(); // restaure pour les fichiers suivants
  });
});
