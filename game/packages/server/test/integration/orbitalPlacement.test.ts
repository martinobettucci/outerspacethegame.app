/** @verifies docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2/§3 | docs/GAME_BOOK.md §4/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.104 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { driftQuote, FOOD_VALUE, HABITAT, habitatManifest, type Plot } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { moveHabitat } from '../../src/services/orbitalDrive.js';
import { planetDetail } from '../../src/services/planets.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

/** A captain places a habitat far from the yard, by direct request. What the
 * captain cannot know must never change the answer. */
let pool: pg.Pool;
let app: Awaited<ReturnType<typeof buildServer>>;
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config });
});
afterAll(async () => { await app.close(); await pool.end(); });

type Reply = Awaited<ReturnType<typeof app.inject>>;
/** Everything a refusal carries: status, headers and body. The date is the
 * clock of the server and the request number is drawn for every request. */
const heard = (reply: Reply) => {
  const { date: _date, 'x-request-id': _request, ...headers } = reply.headers;
  return { status: reply.statusCode, body: reply.body, headers };
};
const SURVEY = { en: 'Survey this place first.', fr: 'Explorez d’abord cet endroit.' };

async function captain() {
  const reply = await app.inject({ method: 'POST', url: '/auth/register', payload: {
    email: `${randomUUID()}@test.local`, password: 'motdepasse-solide-9', displayName: 'Founder', politics: 'industrialist',
  } });
  expect(reply.statusCode).toBe(201);
  const raw = reply.headers['set-cookie'];
  const cookie = (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]!;
  return { id: reply.json().playerId as string, cookie };
}

/** A finished hull at a living yard world. Its own sky is 60 pc wide. */
async function site() {
  const s = new CombatSite(pool), { id: owner, cookie } = await captain(), other = await s.player('Neighbour');
  const world = await s.planet(owner), yard = await s.building(world, 'artificial_planet_yard');
  await s.npc(owner, world, 'planet', 'engineer');
  await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'artificial_planet_yard')", [world]);
  for (const [key, tons] of [['fuel_cells', 900], ['water', 500], ['food_1', 500]] as const) await s.stock(world, key, tons);
  const { price } = HABITAT;
  const hull = await s.row(
    `INSERT INTO orbital_projects(body_id,revision,paid_steel,paid_cells,paid_crystal,paid_cores,started_at,ready_at)
     VALUES ($1,1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [world, price.steel, price.cells, price.crystal, price.cores, new Date(s.now - 9e6), new Date(s.now - 1000)]);
  const { residents } = habitatManifest(
    { children: 350, actives: 4530, seniors: 120 }, { food_1: 500, water: 500, fuel_cells: 900 }, 'temperate');
  const post = (path: string, payload: object, language = 'en') => app.inject({
    method: 'POST', url: path, headers: { cookie, 'x-atg-language': language }, payload });
  const launch = (dx: number, dy = 0, language?: string) => post(`/planets/${world}/orbital-launch`,
    { buildingId: yard, id: hull!.id, name: 'Far Reach', x: s.x + dx, y: s.y + dy, residents }, language);
  const at = (body: string, dx: number, dy = 0) =>
    pool.query('UPDATE bodies SET x=$2,y=$3 WHERE id=$1', [body, s.x + dx, s.y + dy]);
  /** A habitat afloat, with its hull and cells, as a commissioned one. */
  const habitat = async (player: string, dx: number, dy = 0) => {
    const body = await s.planet(player);
    await at(body, dx, dy);
    await pool.query(`UPDATE bodies SET config='{"artificial":true}' WHERE id=$1`, [body]);
    await s.stock(body, 'fuel_cells', 5000);
    return body;
  };
  const drift = (player: string, body: string, from: Plot, to: Plot, clock?: number) =>
    moveHabitat(pool, player, body, { ...to, from, cells: driftQuote(from, to)!.cells }, clock);
  const point = (dx: number, dy = 0) => ({ x: s.x + dx, y: s.y + dy });
  return { s, owner, other, cookie, world, yard, post, launch, at, habitat, drift, point };
}

describe('commissioning at any distance', () => {
  it('accepts a place seen by a distant probe, with the same supplies, settlers and gate', async () => {
    const { s, owner, world, launch } = await site();
    await s.ship(owner, 'Far eye', { category: 'probe', dx: 900 });
    const reply = await launch(930);
    expect(reply.statusCode).toBe(200);
    const { habitatId, gateId } = reply.json();
    const far = await planetDetail(pool, owner, habitatId);
    expect(far).toMatchObject({ x: s.x + 930, y: s.y, population: HABITAT.population });
    expect(far.stock.fuel_cells?.amount).toBe(HABITAT.cells);
    expect(far.stock.water?.amount).toBeCloseTo(HABITAT.water, 1);
    expect(far.stock.food_1?.amount).toBeCloseTo(HABITAT.food / FOOD_VALUE.food_1.human, 1);
    expect(await s.row('SELECT a_body_id,b_body_id,status FROM stargates WHERE id=$1', [gateId]))
      .toEqual({ a_body_id: world, b_body_id: habitatId, status: 'active' });
    expect((await planetDetail(pool, owner, world)).stock.fuel_cells?.amount).toBe(900 - HABITAT.cells);
  });

  it('joins two sights that cover the disc together, and refuses the half of one', async () => {
    const { s, owner, launch } = await site();
    await s.ship(owner, 'West eye', { category: 'probe', dx: 400 });
    // The edge of the first sky crosses the place.
    expect((await launch(460)).json().message).toBe(SURVEY.en);
    await s.ship(owner, 'East eye', { category: 'probe', dx: 519 });
    expect((await launch(460)).statusCode).toBe(200);
  });

  it('gives one answer to an unseen place and to every obstacle the captain cannot see', async () => {
    const { s, owner, other, launch, at, habitat, drift, point } = await site();
    const empty = await launch(700);
    expect(empty.statusCode).toBe(409);
    expect(empty.json()).toMatchObject({ error: 'not_available', message: SURVEY.en });

    // An unknown world at the very place, then an unknown black hole beside it.
    const hidden = await s.planet(other);
    await at(hidden, 1500);
    expect(heard(await launch(1500))).toEqual(heard(empty));
    await pool.query("INSERT INTO bodies(body_type,name,x,y,seed) VALUES('black_hole','Unlit',$1,$2,$3)",
      [s.x + 1600, s.y + 0.5, randomUUID()]);
    expect(heard(await launch(1600))).toEqual(heard(empty));

    // A body just past the edge of a sky that holds the centre of the disc.
    await s.ship(owner, 'Eye', { category: 'probe', dx: 1200 });
    const edge = await s.planet(other);
    await at(edge, 1260.4);
    expect(heard(await launch(1259.8))).toEqual(heard(empty));

    // The course of another captain, in a sky that is wholly seen.
    const rover = await habitat(other, 1180);
    await drift(other, rover, point(1180), point(1189));
    expect(heard(await launch(1186))).toEqual(heard(empty));
    expect((await launch(1186, 0, 'fr')).json().message).toBe(SURVEY.fr);

    // The same body, once seen, is named as an obstacle.
    expect((await launch(1180.5)).json().message).toMatch(/clearance/);
    expect(await s.count("SELECT FROM bodies WHERE name='Far Reach' AND owner_id=$1", [owner])).toBe(0);
  });

  it('keeps the same place in the order of the checks for both answers', async () => {
    const { s, world, other, launch, at } = await site();
    await at(await s.planet(other), 1500);
    // Short stores come after the place, and say nothing about it.
    await s.stock(world, 'water', 1);
    expect(heard(await launch(700))).toEqual(heard(await launch(1500)));
    expect((await launch(700)).json().message).toBe(SURVEY.en);
    expect((await launch(30)).json().message).toMatch(/water/);
    // The hull comes before it.
    await pool.query('UPDATE orbital_projects SET ready_at=$2 WHERE body_id=$1', [world, new Date(s.now + 9e6)]);
    expect((await launch(700)).json().message).toMatch(/not ready/);
    expect(heard(await launch(700))).toEqual(heard(await launch(1500)));
  });

  it('refuses a place against the yard world or out of the galaxy for what it is', async () => {
    const { launch } = await site();
    expect((await launch(0.5)).json().message).toMatch(/at least 1 pc/);
    expect((await launch(-2e6)).json().message).toMatch(/inside the galaxy/);
  });
});

describe('the course of a habitat', () => {
  it('names a known body and keeps the course of another captain unknown', async () => {
    const { s, owner, other, post, habitat, drift, point } = await site();
    const body = await habitat(owner, 200), from = point(200);
    const order = (to: Plot) => post(`/planets/${body}/orbital-course`, { ...to, from, cells: driftQuote(from, to)!.cells });
    const rock = await s.planet(other);
    await pool.query('UPDATE bodies SET x=$2 WHERE id=$1', [rock, s.x + 205]);
    expect((await order(point(204.5))).json().message).toMatch(/clearance/);
    // Its position is on the chart, its destination is not.
    const rover = await habitat(other, 200, 9);
    await drift(other, rover, point(200, 9), point(200, 3));
    const refusal = await order(point(200, 4));
    expect(refusal.statusCode).toBe(409);
    expect(refusal.json()).toMatchObject({ error: 'not_available', message: SURVEY.en });
    expect((await order(point(200, -4))).statusCode).toBe(200);
  });

  it('tells its owner, and nobody else, that an obstacle stopped it', async () => {
    const { s, owner, other, habitat, drift, point } = await site();
    const body = await habitat(owner, 200), clock = s.now;
    await drift(owner, body, point(200), point(204), clock);
    await s.edge('orbital_step', { bodyId: body });
    const rock = await s.planet(other);
    await pool.query('UPDATE bodies SET x=$2 WHERE id=$1', [rock, s.x + 203]);
    const stop = await s.edge('orbital_step', { bodyId: body });
    const seen = async (player: string) => (await planetDetail(pool, player, body)).orbital;
    expect(await seen(owner)).toMatchObject({ course: null, stoppedAt: stop.dueAt.toISOString() });
    // A new owner does not inherit the note.
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [body, other]);
    expect((await seen(other))!.stoppedAt).toBeNull();
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [body, owner]);
    // The next departure clears it.
    const { x, y } = (await s.row('SELECT x,y FROM bodies WHERE id=$1', [body]))!;
    await drift(owner, body, { x, y }, { x, y: y - 2 }, stop.dueAt.getTime());
    expect((await seen(owner))!.stoppedAt).toBeNull();
  });

  it('leaves no note when the world changed hands or arrived', async () => {
    const { s, owner, other, habitat, drift, point } = await site();
    const lost = await habitat(owner, 200), safe = await habitat(owner, 220);
    await drift(owner, lost, point(200), point(204), s.now);
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [lost, other]);
    await s.edge('orbital_step', { bodyId: lost });
    expect((await planetDetail(pool, other, lost)).orbital).toMatchObject({ course: null, stoppedAt: null });
    await drift(owner, safe, point(220), point(220.1), s.now);
    await s.edge('orbital_step', { bodyId: safe });
    await s.edge('orbital_step', { bodyId: safe });
    expect((await planetDetail(pool, owner, safe)).orbital).toMatchObject({ course: null, stoppedAt: null });
  });
});

describe('the sight of the captain', () => {
  it('returns the circles of that captain only, without the source', async () => {
    const { s, owner, other, cookie } = await site();
    await s.ship(owner, 'Eye', { category: 'probe', dx: 900 });
    await s.ship(other, 'Spy', { category: 'probe', dx: 4000 });
    expect((await app.inject({ url: '/galaxy/sight' })).statusCode).toBe(401);
    const reply = await app.inject({ url: '/galaxy/sight', headers: { cookie } });
    expect(reply.statusCode).toBe(200);
    expect(reply.headers['cache-control']).toBe('private, no-store');
    const { circles } = reply.json();
    expect(circles).toContainEqual({ x: s.x, y: s.y, radius: 60 });
    expect(circles).toContainEqual({ x: s.x + 900, y: s.y, radius: 60 });
    expect(circles.some((c: Plot) => c.x === s.x + 4000)).toBe(false);
    for (const c of circles) expect(Object.keys(c).sort()).toEqual(['radius', 'x', 'y']);
  });
});
