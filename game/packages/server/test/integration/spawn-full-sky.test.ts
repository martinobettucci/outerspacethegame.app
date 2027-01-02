/** @verifies docs/BACKLOG.md#O6-44 | docs/DESIGN_GUIDE.md §2.2 */
/** @verifies docs/BACKLOG.md#O6-43 | docs/BACKLOG.md#O6-26 | docs/MVP.md §1 | docs/DESIGN_GUIDE.md §2.2/§2.2b | docs/GAME_BOOK.md §19/§22 */
/**
 * Hulls around the only inhabited world never refuse a newcomer. Worlds and
 * stars still do, and nothing of a refused attempt is kept. Hulls and stars
 * are inserted where the case needs them, the registrations are the real ones.
 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import {
  isPointVisibleToAnyPlayer,
  POCKET_MIN_ISOLATION_PC,
  POCKET_NEIGHBOR_MAX_PC,
  POCKET_STAR_MAX_PC,
  POCKET_WILD_MAX_PC,
} from '../../src/gen/spawn.js';
import { registerPlayer, type RegisterResult } from '../../src/services/players.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';

interface Point {
  x: number;
  y: number;
}
const run = randomUUID().slice(0, 8);
/** Blast radius of a large star. Eight of them on a 195 pc circle, 47° apart,
 * cover 150–240 pc. Without the first or the last, one gap 119 pc wide is left. */
const LARGE_NOVA = 40 * Math.cbrt(16);
const STARS = 8;
const STAR_STEP = 47 / 360;
let pool: pg.Pool;
let host = '';
let homeId = '';
let home: Point = { x: 0, y: 0 };
let turn = 0;

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const enrol = (name: string) =>
  registerPlayer(pool, {
    email: `${name}-${run}-${turn}@test.local`,
    password: 'Watch-bridge-47',
    displayName: 'Lior',
    politics: 'scientific',
    universeSeed: `full-sky-${run}`, luckPepper: LUCK_PEPPER,
  });
const points = async (sql: string, args: unknown[] = []) => (await pool.query<Point & { id: string }>(sql, args)).rows;
/** Every table that a founding writes to. */
async function census() {
  const { rows } = await pool.query(`SELECT (SELECT count(*) FROM players)::int AS players,
    (SELECT count(*) FROM bodies)::int AS bodies, (SELECT count(*) FROM ships)::int AS ships,
    (SELECT count(*) FROM npcs)::int AS npcs, (SELECT count(*) FROM planet_stock)::int AS stocks,
    (SELECT count(*) FROM events)::int AS events`);
  return rows[0];
}
/** A point at `pc` from the only inhabited world, `turns` around it. */
const around = (turns: number, pc: number): Point => ({
  x: home.x + pc * Math.cos(2 * Math.PI * turns),
  y: home.y + pc * Math.sin(2 * Math.PI * turns),
});

async function pickets(craft: number, category = 'probe', status = 'hovering') {
  for (let i = 0; i < craft; i++) {
    const { x, y } = around(i / 5, 187);
    await pool.query(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status) VALUES ($1,$2,'s','Picket',$3,$4,$5)`,
      [host, category, x, y, status],
    );
  }
}
async function stars(count: number) {
  for (let i = 0; i < count; i++) {
    const { x, y } = around(i * STAR_STEP, 195);
    await pool.query(
      `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,star_fuel_stock,star_fuel_initial,r_nova)
       SELECT 'star','Wall',$1,$2,$3,'l',star_fuel_type,1e6,1e6,$4 FROM bodies WHERE body_type='star' LIMIT 1`,
      [x, y, `wall-${run}-${turn}-${i}`, LARGE_NOVA],
    );
  }
}

/** All that §2.2 and §2.2b promise, except the distance to hulls. */
async function checkPocket({ playerId, spawn }: RegisterResult) {
  const center = spawn.pocketCenter;
  // A rare extra founding world of a later neighbour may stand closer.
  const others = await points('SELECT id,x,y FROM bodies WHERE owner_id<>$1 AND starter_primary', [playerId]);
  const gaps = others.map((world) => dist(world, center));
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(POCKET_MIN_ISOLATION_PC);
  expect(Math.min(...gaps)).toBeLessThanOrEqual(POCKET_NEIGHBOR_MAX_PC);
  const { rows: suns } = await pool.query<Point & { id: string; r_nova: number }>(
    `SELECT id,x,y,r_nova FROM bodies WHERE body_type='star'`,
  );
  expect(suns.every((sun) => dist(sun, center) >= Number(sun.r_nova) - 1e-6)).toBe(true);
  expect(dist(suns.find((sun) => sun.id === spawn.starId)!, center)).toBeLessThanOrEqual(POCKET_STAR_MAX_PC + 1e-6);
  const wilds = await points('SELECT id,x,y FROM bodies WHERE id=ANY($1) AND owner_id IS NULL', [spawn.wildPlanetIds]);
  expect(wilds.length).toBeGreaterThanOrEqual(2);
  for (const wild of wilds) expect(dist(wild, center)).toBeLessThanOrEqual(POCKET_WILD_MAX_PC);
  // Nobody sees the far worlds, the pickets included.
  expect(spawn.bonusPlanetIds.length).toBeGreaterThan(0);
  const client = await pool.connect();
  try {
    for (const far of await points('SELECT id,x,y FROM bodies WHERE id=ANY($1)', [spawn.bonusPlanetIds]))
      expect(await isPointVisibleToAnyPlayer(client, far.x, far.y)).toBe(false);
  } finally {
    client.release();
  }
}
const nearestHull = async ({ playerId, spawn }: RegisterResult) =>
  Math.min(
    ...(await points(`SELECT id,x,y FROM ships WHERE owner_id<>$1 AND name='Picket'`, [playerId])).map((hull) =>
      dist(hull, spawn.pocketCenter),
    ),
  );

beforeAll(async () => {
  pool = await createTestPool();
  const first = await enrol('host');
  host = first.playerId;
  homeId = first.spawn.starterPlanetId;
  home = (await points('SELECT id,x,y FROM bodies WHERE id=$1', [homeId]))[0]!;
});
/** Back to one inhabited world under an empty sky. All else moves far away. */
beforeEach(async () => {
  turn++;
  await pool.query(`DELETE FROM ships WHERE name='Picket'`);
  await pool.query(`DELETE FROM bodies WHERE name IN ('Wall','Old world')`);
  await pool.query('UPDATE bodies SET owner_id=NULL,x=x+1000000 WHERE id<>$1', [homeId]);
});
afterAll(() => pool.end());

describe('O6.43 · hulls cannot close the universe to newcomers', () => {
  it.each([
    ['probe', 'hovering'],
    ['probe', 'stranded'],
    ['cargo', 'idle'],
  ] as const)('opens a founding world behind five hulls, %s %s', async (category, status) => {
    await pickets(5, category, status);
    const late = await enrol('late');
    await checkPocket(late);
    expect(await nearestHull(late)).toBeLessThan(POCKET_MIN_ISOLATION_PC);
  });

  it('still keeps 150 pc from every hull while one station is free', async () => {
    await pickets(4);
    const late = await enrol('late');
    await checkPocket(late);
    expect(await nearestHull(late)).toBeGreaterThanOrEqual(POCKET_MIN_ISOLATION_PC);
  });

  it('gives two simultaneous newcomers two pockets when one place is left', async () => {
    // The only gap between the stars is too narrow for both, so the second
    // pocket must open around the first.
    await stars(STARS - 1);
    await pickets(5);
    // Wait for both, so that a refusal cannot leave the other one running into the next case.
    const answers = await Promise.allSettled([enrol('left'), enrol('right')]);
    const pair = answers.map((answer) => {
      if (answer.status === 'rejected') throw answer.reason;
      return answer.value;
    });
    for (const each of pair) await checkPocket(each);
    expect(dist(pair[0]!.spawn.pocketCenter, pair[1]!.spawn.pocketCenter)).toBeGreaterThanOrEqual(POCKET_MIN_ISOLATION_PC);
  });

  it.each([0, 5])('refuses when stars leave no place, with %i hulls, and writes nothing', async (craft) => {
    await stars(STARS);
    await pickets(craft);
    const before = await census();
    await expect(enrol('late')).rejects.toMatchObject({ code: 'universe_saturated' });
    expect(await census()).toEqual(before);
    // The same address is welcome once a place opens.
    await pool.query(`DELETE FROM bodies WHERE seed=$1`, [`wall-${run}-${turn}-0`]);
    await checkPocket(await enrol('late'));
  });

  it('answers 503 from the public form when there is no place, 201 behind hulls alone', async () => {
    const app = await buildServer({ pool, config });
    const send = () =>
      app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: {
          email: `form-${run}@test.local`,
          password: 'Watch-bridge-47',
          displayName: 'Lior',
          politics: 'scientific',
        },
      });
    try {
      await pickets(5);
      await stars(STARS);
      const refused = await send();
      expect(refused.statusCode).toBe(503);
      expect(refused.json().error).toBe('universe_saturated');
      await pool.query(`DELETE FROM bodies WHERE name='Wall'`);
      expect((await send()).statusCode).toBe(201);
    } finally {
      await app.close();
    }
  });
});

describe('O6.44 · a free place is always found', () => {
  /** Founding worlds 150 pc apart on three hexagonal rings, then colonies in
   * the central pocket. A draw almost never starts from the outer ring.
   *
   * These worlds get no probe journal. Writing it took most of the time of
   * the insertion, and a founding reads no journal row of another captain's
   * world. The trigger is off inside this transaction only, so the newcomers
   * write theirs. */
  async function packed(crowd: number) {
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query('ALTER TABLE bodies DISABLE TRIGGER probe_body');
      await c.query(
        `INSERT INTO bodies(body_type,name,x,y,seed,owner_id)
         SELECT 'planet','Old world',$1+150*(q+r/2.0),$2+150*r*sqrt(3)/2,'old-'||q||'/'||r,$3::uuid
           FROM generate_series(-3,3) q, generate_series(-3,3) r WHERE abs(q+r)<=3 AND (q,r)<>(0,0)
         UNION ALL SELECT 'planet','Old world',$1+(i%100)/10.0,$2+(i/100)/100.0,'crowd-'||i,$3::uuid
           FROM generate_series(1,$4::int) i`,
        [home.x, home.y, host, crowd],
      );
      await c.query('ALTER TABLE bodies ENABLE TRIGGER probe_body');
      await c.query('COMMIT');
    } catch (error) {
      await c.query('ROLLBACK');
      throw error;
    } finally {
      c.release();
    }
  }

  it('answers 201 from the public form at the edge of a crowded universe', async () => {
    await packed(100_000);
    const app = await buildServer({ pool, config });
    const names = [0, 1, 2].map((i) => `edge-${i}-${run}@test.local`);
    try {
      // Together, so that each search has to see the worlds just founded.
      const answers = await Promise.all(names.map((email) => app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: { email, password: 'Watch-bridge-47', displayName: 'Lior', politics: 'scientific' },
      })));
      for (const answer of answers) expect(answer.statusCode, answer.body).toBe(201);
    } finally {
      await app.close();
    }
    const founded = await points(
      `SELECT b.id,b.x,b.y FROM bodies b JOIN players p ON p.id=b.owner_id WHERE b.starter_primary AND p.email=ANY($1)`,
      [names],
    );
    expect(founded).toHaveLength(3);
    for (const world of founded) {
      const { rows } = await pool.query<{ pc: number }>(
        `SELECT min(sqrt((b.x-$2)^2+(b.y-$3)^2))::float8 AS pc FROM bodies b JOIN bodies own ON own.id=$1
         WHERE b.owner_id<>own.owner_id`,
        [world.id, world.x, world.y],
      );
      // A rare extra founding world of a neighbour may stand closer.
      expect(rows[0]!.pc).toBeGreaterThanOrEqual(POCKET_MIN_ISOLATION_PC - POCKET_WILD_MAX_PC);
      expect(rows[0]!.pc).toBeLessThanOrEqual(POCKET_NEIGHBOR_MAX_PC + 1e-6);
    }
  }, 60_000);
});
