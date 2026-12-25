/** @spec docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.84 */
/** @verifies docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14/25 | docs/DAT.md §14.84 */
/** A Crusader leaves with its whole orbit. Every rule is proven by a direct request. */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { COLONIZER_ITEM_KEY, COLONY_MIN_SETTLERS, CRUSADER, type CompanyHull } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import { sendExpedition } from '../../src/services/expeditions.js';
import { reviewFlight } from '../../src/services/fleetTravel.js';
import { organizeFleet } from '../../src/services/formations.js';
import { moveShip } from '../../src/services/ships.js';
import { createTestPool, readyTestHull } from './helpers.js';

const run = randomUUID().slice(0, 8);
let pool: pg.Pool;
let app: FastifyInstance;
const captains: { cookie: string; id: string }[] = [];
/** Far from every generated world, so nothing else hovers there. */
let site = 20_000;

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...loadConfig(process.env), UNIVERSE_SEED: `company-${run}` } });
  for (const name of ['admiral', 'stranger']) {
    const email = `${name}-${run}@test.local`;
    const res = await app.inject({
      method: 'POST', url: '/auth/register',
      payload: { email, password: 'motdepasse-solide-9', displayName: name, politics: 'scientific' },
    });
    expect(res.statusCode).toBe(201);
    const set = res.headers['set-cookie'];
    const { rows } = await pool.query('SELECT id FROM players WHERE email=$1', [email]);
    captains.push({ cookie: (Array.isArray(set) ? set[0] : set)!.split(';')[0]!, id: rows[0].id });
  }
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

async function hull(
  name: string, x: number,
  { owner = captains[0]!.id, category = 'cargo', size = 's', status = 'idle', settlers = 0 } = {},
) {
  const { rows: [row] } = await pool.query(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,engine_type,cargo,settlers,settlers_actives)
     VALUES($1,$2,$3,$4,$5,7000,$6,'{"cold":40}','cold','{}',$7,$7) RETURNING id`,
    [owner, category, size, name, x, status, settlers],
  );
  if (!['probe', 'personal'].includes(category)) await readyTestHull(pool, row.id);
  return row.id as string;
}

async function carrier(x: number) {
  const id = await hull('Eclipse', x, { category: 'combat', size: 'l' });
  await pool.query(
    `UPDATE ships SET crusader_infra=$2, crusader_stock='{"food_1":40,"water":40,"oxygen":40,"fuel_cold":50}',
       crusader_pop='{"children":5,"actives":50,"seniors":5}', fuel='{"cold":100}' WHERE id=$1`,
    [id, CRUSADER.infra],
  );
  return id;
}

/** A fresh scene, so that one test never sees the hulls of another. */
async function scene() {
  site += 40;
  return { x: site, host: await carrier(site) };
}

const ship = async (id: string) =>
  (await pool.query('SELECT status,follow_ship_id,x,dest_x FROM ships WHERE id=$1', [id])).rows[0];

const company = async (id: string, planet = '0', who = 0) =>
  app.inject({ method: 'GET', url: `/ships/${id}/company?planet=${planet}`, headers: { cookie: captains[who]!.cookie } });
const move = (id: string, payload: Record<string, unknown>, who = 0) =>
  app.inject({ method: 'POST', url: `/ships/${id}/move`, headers: { cookie: captains[who]!.cookie }, payload });

it('names who follows and who stays, with fuel, then takes exactly the followers', async () => {
  const { x, host } = await scene();
  const near = await hull('Alder', x);
  const kept = await hull('Birch', x);
  const edge = await hull('Cedar', x + 0.9);
  const far = await hull('Dune', x + 1.5);
  const foreign = await hull('Elm', x, { owner: captains[1]!.id });
  const probe = await hull('Fir', x, { category: 'probe' });
  const busy = await hull('Gorse', x);
  await pool.query(
    `INSERT INTO ship_programmes(ship_id,player_id,strategy,signature,anchor,period_days,phase,due_at)
     VALUES($1,$2,'patrol','{"kind":"patrol"}',now(),1,'guard',now()+interval '1 day')`,
    [busy, captains[0]!.id],
  );
  const read = await company(host);
  expect(read.statusCode).toBe(200);
  const hulls = read.json().hulls as CompanyHull[];
  const by = Object.fromEntries(hulls.map((h) => [h.id, h]));
  expect(hulls.map((h) => h.name)).toEqual(['Alder', 'Birch', 'Cedar', 'Fir', 'Gorse']);
  expect(by[near]).toMatchObject({ place: 'near', follows: true, fuel: { units: 40, grade: 'cold' } });
  expect(by[near]!.fuel.capacity).toBeGreaterThan(0);
  expect(by[near]!.reason).toBeUndefined();
  expect(by[probe]).toMatchObject({ follows: false, reason: { en: expect.stringContaining('cannot escort') } });
  expect(by[busy]).toMatchObject({ follows: false, reason: { fr: expect.stringContaining('programme') } });
  // Reading changes nothing.
  for (const id of [near, kept, edge]) expect((await ship(id)).follow_ship_id).toBeNull();

  const order = await move(host, { x: x + 6, y: 7000, keepBehind: [kept] });
  expect(order.statusCode, order.body).toBe(200);
  for (const id of [near, edge]) expect(await ship(id)).toMatchObject({ status: 'hovering', follow_ship_id: host });
  for (const id of [kept, far, foreign, probe, busy])
    expect((await ship(id)).follow_ship_id).toBeNull();
  expect((await pool.query('SELECT 1 FROM ship_programmes WHERE ship_id=$1', [busy])).rowCount).toBe(1);
});

it('detaches an ordered escort that is kept, and refuses to leave a berthed craft', async () => {
  const { x, host } = await scene();
  const escort = await hull('Alder', x);
  const guest = await hull('Birch', x);
  const post = (url: string, id: string) =>
    app.inject({ method: 'POST', url: `/ships/${id}/${url}`, headers: { cookie: captains[0]!.cookie }, payload: { crusaderId: host } });
  expect((await post('hover-crusader', escort)).statusCode).toBe(200);
  expect((await post('dock-crusader', guest)).statusCode).toBe(200);
  const refused = await move(host, { x: x + 6, y: 7000, keepBehind: [guest] });
  expect(refused.statusCode).toBe(409);
  expect(refused.json().message).toContain('berthed');
  expect((await ship(host)).status).toBe('idle');
  const hulls = (await company(host)).json().hulls as CompanyHull[];
  expect(hulls.map((h) => [h.name, h.place, h.follows])).toEqual([['Alder', 'escort', true], ['Birch', 'berth', true]]);
  expect((await move(host, { x: x + 6, y: 7000, keepBehind: [escort] })).statusCode).toBe(200);
  expect(await ship(escort)).toMatchObject({ status: 'idle', follow_ship_id: null, x });
  expect((await ship(guest)).follow_ship_id).toBe(host);
});

it('never holds the carrier for a candidate: settlers stay when no planet ends the course', async () => {
  const { x, host } = await scene();
  const settlers = await hull('Alder', x, { settlers: 4 });
  const stranded = await hull('Birch', x, { status: 'stranded' });
  const hulls = (await company(host)).json().hulls as CompanyHull[];
  expect(hulls.map((h) => [h.name, h.follows])).toEqual([['Alder', false], ['Birch', false]]);
  expect(hulls[0]!.reason!.en).toContain('settlers');
  expect(((await company(host, '1')).json().hulls as CompanyHull[])[0]!.follows).toBe(true);
  expect((await move(host, { x: x + 6, y: 7000 })).statusCode).toBe(200);
  for (const id of [settlers, stranded]) expect((await ship(id)).follow_ship_id).toBeNull();
});

it('leaves an expedition that has not taken its founding supplies', async () => {
  const { x, host } = await scene();
  const seeds = await hull('Alder', x, { category: 'civil', size: 'm', settlers: COLONY_MIN_SETTLERS });
  const { rows: [home] } = await pool.query('SELECT id FROM bodies WHERE owner_id=$1 LIMIT 1', [captains[0]!.id]);
  const first = async () => ((await company(host, '1')).json().hulls as CompanyHull[])[0]!;
  await pool.query(`UPDATE ships SET item_cargo=$2::jsonb WHERE id=$1`, [seeds, JSON.stringify([COLONIZER_ITEM_KEY])]);
  expect((await first()).follows).toBe(true);
  await pool.query(`UPDATE ships SET status='hovering',hover_body_id=$2 WHERE id=$1`, [seeds, home.id]);
  expect(await first()).toMatchObject({ follows: false, reason: { fr: expect.stringContaining('provisions') } });
  await pool.query(`UPDATE ships SET founding_supplies='{"water":1}' WHERE id=$1`, [seeds]);
  expect((await first()).follows).toBe(true);
});

it('is personal and strictly typed', async () => {
  const { x, host } = await scene();
  expect((await company(host, '0', 1)).statusCode).toBe(403);
  expect((await app.inject({ method: 'GET', url: `/ships/${host}/company` })).statusCode).toBe(401);
  expect((await company('unknown')).statusCode).toBe(400);
  expect((await company(randomUUID())).statusCode).toBe(404);
  expect((await company(host, '2')).statusCode).toBe(400);
  expect((await move(host, { x: x + 6, y: 7000, keepBehind: ['all'] })).statusCode).toBe(400);
  expect((await move(host, { x: x + 6, y: 7000 }, 1)).statusCode).toBe(403);
  const plain = await hull('Alder', x);
  expect((await company(plain)).json()).toEqual({ hulls: [] });
});

it('applies the same rule to an order without a captain at the screen', async () => {
  const { x, host } = await scene();
  const near = await hull('Alder', x);
  await moveShip(pool, captains[0]!.id, host, { x: x + 6, y: 7000 });
  expect((await ship(near)).follow_ship_id).toBe(host);
});

it('signs the company of a fleet departure and asks again when it changes', async () => {
  const me = captains[0]!.id;
  const { x, host } = await scene();
  const wing = await hull('Vanguard', x);
  const near = await hull('Alder', x);
  const kept = await hull('Birch', x);
  const group = await organizeFleet(pool, me, { name: `Carina ${run}`, members: [host, wing] });
  const at = Date.now();
  const draft = { wing: { group }, goal: { kind: 'point' as const, x: x + 6, y: 7000 }, keepBehind: [kept] };
  const first = await reviewFlight(pool, me, draft, at);
  expect(first.company!.map((h) => [h.name, h.follows])).toEqual([['Alder', true], ['Birch', true]]);
  for (const id of [near, kept]) expect((await ship(id)).follow_ship_id).toBeNull();
  const late = await hull('Cedar', x);
  await expect(sendExpedition(pool, me, draft, first.signature, at)).rejects.toMatchObject({ code: 'not_available' });
  const again = await reviewFlight(pool, me, draft, at);
  await sendExpedition(pool, me, draft, again.signature, at);
  for (const id of [near, late]) expect((await ship(id)).follow_ship_id).toBe(host);
  expect((await ship(kept)).follow_ship_id).toBeNull();
  expect(await ship(wing)).toMatchObject({ status: 'transit', follow_ship_id: null });
});
