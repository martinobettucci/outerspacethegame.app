/** @verifies docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §2.1 | docs/SCHEMA.md §118 | docs/DAT.md §14.95 */
/** Each star draws its own secret flare threshold, and no direct request of
 * the owner of a world, of a harvester or of a stranger gives it away. */
import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { starFlareAtMs, starIsFlaring } from '@atg/shared';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { rollStarFlareFraction } from '../../src/gen/rolls.js';
import { setStarStockForTest, settleStarHarvest } from '../../src/services/harvest.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool } from './helpers.js';

const SRC = new URL('../../src/', import.meta.url);
const run = randomUUID().slice(0, 8);
let pool: pg.Pool;
let app: FastifyInstance;

type Actor = { name: string; id: string; cookie: string; starter: string; ship: string };

async function captain(name: string, politics = 'industrialist'): Promise<Actor> {
  const reply = await app.inject({ method: 'POST', url: '/auth/register', payload: {
    email: `${name}-${run}@test.local`, password: 'motdepasse-solide-9', displayName: name, politics,
  } });
  expect(reply.statusCode, reply.body).toBe(201);
  const raw = reply.headers['set-cookie'];
  const id = reply.json().playerId as string;
  const { rows: [ship] } = await pool.query(
    "SELECT id FROM ships WHERE owner_id=$1 AND hull_category='cargo'", [id]);
  return {
    name, id, cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]!,
    starter: reply.json().starterPlanetId as string, ship: ship.id,
  };
}

const body = async (id: string) => (await pool.query('SELECT * FROM bodies WHERE id=$1', [id])).rows[0];

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config });
});
afterAll(async () => {
  vi.useRealTimers();
  await app.close();
  await pool.end();
});

describe('the draw', () => {
  it('gives every star its own threshold at birth, behind the luck secret', async () => {
    for (let i = 0; i < 6; i++) await captain(`born${i}`);
    const { rows: stars } = await pool.query(
      "SELECT seed,star_flare_fraction AS f FROM bodies WHERE body_type='star'");
    // Six pocket suns and at least one far bonus sun.
    expect(stars.length).toBeGreaterThan(6);
    expect(stars.some((s) => !s.seed.includes(':star:born'))).toBe(true);
    for (const s of stars) expect(Number(s.f)).toBe(rollStarFlareFraction(config.LUCK_PEPPER, s.seed));
    expect(new Set(stars.map((s) => s.f)).size).toBe(stars.length);
  });

  it('migration 118 queues one draw for every star that predates it', async () => {
    const sql = await readFile(new URL('../migrations/118_star_thresholds.sql', SRC), 'utf8');
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      // Later migrations watch this column. The rollback restores them.
      await c.query('ALTER TABLE bodies DROP COLUMN star_flare_fraction CASCADE');
      await c.query(sql);
      const { rows: [n] } = await c.query(`SELECT
        (SELECT count(*) FROM bodies WHERE body_type='star')::int AS stars,
        (SELECT count(DISTINCT payload->>'bodyId') FROM events e WHERE kind='star_threshold'
          AND EXISTS (SELECT 1 FROM bodies b WHERE b.id::text=e.payload->>'bodyId'
            AND b.body_type='star' AND b.star_flare_fraction IS NULL))::int AS queued,
        (SELECT count(*) FROM events WHERE kind='star_threshold')::int AS events`);
      expect(n.queued).toBe(n.stars);
      expect(n.events).toBe(n.stars);
      await expect(c.query(`UPDATE bodies SET star_flare_fraction=0.3 WHERE body_type='star'`))
        .rejects.toThrow(/check constraint/);
    } finally {
      await c.query('ROLLBACK');
      c.release();
    }
  });

  it('keeps a flare alight, draws the others once and never backdates a new one', async () => {
    const at = Date.now() - 1_000;
    const scale = config.TIME_SCALE;
    let k = 0;
    const seedDrawing = () => {
      for (;;) {
        const seed = `older:${run}:${k++}`;
        const share = rollStarFlareFraction(config.LUCK_PEPPER, seed);
        if (share > 0.1) return { seed, share };
      }
    };
    const older = async (
      seed: string, stock: number, rate = 0, flareAt: number | null = null,
    ) => (await pool.query(`INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,r_nova,
        star_fuel_initial,star_fuel_stock,star_fuel_rate_u_per_day,star_fuel_as_of,star_flare_at)
      VALUES ('star','Older Sun',$1,0,$2,'s','cold',40,1000000,$3,$4,$5,$6) RETURNING id`,
      [900_000 + 1_000 * ++k, seed, stock, rate, new Date(at - 3_600_000),
        flareAt === null ? null : new Date(flareAt)])).rows[0].id as string;

    const lit = await older(`lit:${run}`, 40_000, 0, at - 500_000);
    const full = seedDrawing(), dim = seedDrawing(), drawn = seedDrawing();
    const whole = await older(full.seed, 1_000_000);
    const below = await older(dim.seed, 1_000_000 * dim.share * 0.9);
    const rate = -100;
    const pumped = await older(drawn.seed, 1_000_000 * drawn.share * 1.5, rate, at + 9e11);

    // A hull beside the sun that the draw ignites.
    const host = await captain('neighbour');
    const { rows: [sun] } = await pool.query('SELECT x,y FROM bodies WHERE id=$1', [below]);
    await pool.query(`UPDATE ships SET status='idle',docked_body_id=NULL,docked_at=NULL,x=$2,y=$3,
        hull_wear_hp_per_day=0,hull_hp=50,hull_as_of=$4 WHERE id=$1`,
      [host.ship, Number(sun.x) + 3, sun.y, new Date(at - 86_400_000)]);

    const queue = () => pool.query(`INSERT INTO events(kind,due_at,payload)
      SELECT 'star_threshold',$1,jsonb_build_object('bodyId',id) FROM unnest($2::uuid[]) id`,
      [new Date(at), [lit, whole, below, pumped]]);
    await queue();
    await processDueEvents(pool, baseHandlers());

    const onsetEvents = async (id: string) => (await pool.query(
      `SELECT due_at FROM events WHERE kind='star_flare' AND processed_at IS NULL AND payload->>'bodyId'=$1`,
      [id])).rows.map((r) => r.due_at.getTime());
    expect(Number((await body(lit)).star_flare_fraction)).toBe(0.05);
    expect((await body(lit)).star_flare_at.getTime()).toBe(at - 500_000);
    expect(Number((await body(whole)).star_flare_fraction)).toBe(full.share);
    expect((await body(whole)).star_flare_at).toBeNull();
    expect(await onsetEvents(whole)).toEqual([]);

    expect(Number((await body(below)).star_flare_fraction)).toBe(dim.share);
    expect((await body(below)).star_flare_at.getTime()).toBe(at);
    const { rows: [hull] } = await pool.query(
      'SELECT hull_hp,hull_as_of,hull_wear_hp_per_day AS wear FROM ships WHERE id=$1', [host.ship]);
    expect(hull.hull_as_of.getTime()).toBe(at);
    // A negative rate is a toll: the hull now stands in the flare.
    expect(Number(hull.wear)).toBeLessThan(0);
    // No toll for the day before the sun ignited.
    expect(Number(hull.hull_hp)).toBe(50);

    // Projected from the last checkpoint, an hour before the draw.
    const onset = starFlareAtMs(1_000_000 * drawn.share * 1.5, 1_000_000, drawn.share, rate, at - 3_600_000, scale)!;
    expect((await body(pumped)).star_flare_at.getTime()).toBe(onset);
    expect(await onsetEvents(pumped)).toEqual([onset]);

    // A second delivery of the same order moves nothing.
    const kept = await Promise.all([lit, whole, below, pumped].map(body));
    await queue();
    await processDueEvents(pool, baseHandlers());
    expect(await Promise.all([lit, whole, below, pumped].map(body))).toEqual(kept);
  });
});

/** Every GET route the server declares, read from its own sources. */
async function getRoutes() {
  const routes = new Set<string>();
  for (const file of await readdir(new URL('api/', SRC))) {
    const text = await readFile(new URL('api/' + file, SRC), 'utf8');
    for (const [, path] of text.matchAll(/\.get\(\s*'(\/[^']*)'/g)) if (!path!.endsWith('/')) routes.add(path!);
    for (const [, path] of text.matchAll(/\bread\('([a-z]+)'/g)) routes.add('/diplomacy/' + path);
    for (const [, path] of text.matchAll(/\breadOne\('([a-z]+)'/g)) routes.add(`/diplomacy/${path}/:id`);
  }
  return [...routes].sort();
}

type Reply = { who: string; call: string; status: number; text: string };

/** The hidden figures of the sun: original reserve, flare threshold, share left. */
type Secrets = [initial: number, fraction: number, share: number];

// Every point of these universes lies in this span: pockets are drawn in the
// belt of gen/spawn.ts (480 000 to 520 000) with their neighbours and bonus
// worlds a few thousand parsecs around, and the older suns stand past 900 000.
// No figure may come within the scanner's margin of it, or a public coordinate
// could pass for a leak.
const SKY = [400_000, 1_000_000] as const;
const MARGIN = 2e-4;

// Two flaring suns: 13.7 % of 7.6 M with 5 % left, 2.3 % of 61 M with 1.7 % left.
const LIT: [Secrets, Secrets] = [[7_654_321.375, 0.137291, 0.0512], [61_234_567.625, 0.023417, 0.0171]];
// Two quiet suns, one a hair above its threshold, one untouched.
const QUIET: [Secrets, Secrets] = [[9_876_543.125, 0.181913, 0.18192], [44_332_211.875, 0.031719, 0.9731]];
// The sun that falls.
const FALLEN = { initial: 33_221_144.375, fraction: 0.149731 };

const figuresOf = ([initial, fraction, share]: Secrets) =>
  [initial, initial * share, fraction, fraction * 100, initial * fraction, initial * (share - fraction)];
const FALLEN_FIGURES = [FALLEN.initial, FALLEN.fraction, FALLEN.fraction * 100, FALLEN.initial * FALLEN.fraction];

/** Figures and instants that no reply may carry. */
function leaks(replies: Reply[], figures: number[], instants: number[]) {
  const found: string[] = [];
  const near = (n: number) =>
    figures.some((s) => Math.abs(n - s) <= Math.abs(s) * MARGIN) ||
    instants.some((t) => Math.abs(n - t) < 2_000);
  const walk = (value: unknown, where: string) => {
    if (typeof value === 'number') {
      if (near(value)) found.push(`${where} = ${value}`);
    } else if (typeof value === 'string') {
      if (/^\d{4}-\d\d-\d\dT/.test(value)) walk(Date.parse(value), where);
      else for (const [n] of value.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '').matchAll(/\d+(\.\d+)?/g))
        walk(Number(n), where);
    } else if (value && typeof value === 'object') {
      for (const [key, v] of Object.entries(value)) {
        if (/threshold.*(star|flare)|flare_?(at|fraction)|star_?(fuel_?)?(stock|initial)|fuel(Stock|Initial)/i.test(key))
          found.push(`${where}.${key}`);
        walk(v, `${where}.${key}`);
      }
    }
  };
  for (const r of replies) walk(JSON.parse(r.text || 'null'), `${r.who} ${r.call}`);
  return found;
}

describe('the scanner', () => {
  const carrying = (value: unknown): Reply[] =>
    [{ who: 'probe', call: 'x', status: 200, text: JSON.stringify({ value }) }];

  it('finds a planted figure as a number, rounded, written, in a text or scaled', () => {
    const [initial, fraction] = QUIET[1];
    const threshold = initial * fraction;
    for (const planted of [
      threshold, Math.round(threshold), String(threshold), `${Math.round(threshold)} u left`,
      fraction, fraction * 100, `flare under ${(fraction * 100).toFixed(4)} %`,
    ]) expect(leaks(carrying(planted), figuresOf(QUIET[1]), []), String(planted)).not.toEqual([]);
  });

  it('finds no figure in a public coordinate', () => {
    const figures = [...[...LIT, ...QUIET].flatMap(figuresOf), ...FALLEN_FIGURES];
    // Body coordinates of a run that failed by chance.
    const points = [519472.804137397, 519453.7057856641, 519484.34468736156, 519443.6520947724,
      519429.511517559, 519496.1472930714, 519443.74650381826].map((x) => ({ x }));
    expect(leaks(carrying(points), figures, [])).toEqual([]);
    // And no other point of the sky can be one.
    expect(figures.filter((s) => s * (1 + MARGIN) >= SKY[0] && s * (1 - MARGIN) <= SKY[1])).toEqual([]);
  });
});

describe('direct requests', () => {
  it('answer alike whatever the hidden threshold and reserve of a star are', async () => {
    // A frozen clock an hour old: every reading is the same instant, and the
    // queued edges are already due for the database.
    const now = Date.now() - 3_600_000;
    vi.useFakeTimers({ toFake: ['Date'], now });
    const owner = await captain('owner');
    const harvester = await captain('harvester', 'mercantile');
    const stranger = await captain('stranger', 'militarist');
    const actors = [owner, harvester, stranger];
    const { rows: [sun] } = await pool.query(
      `SELECT * FROM bodies WHERE body_type='star' AND seed LIKE $1`, [`%:star:owner-${run}@test.local`]);
    // A strategic telescope, so the owner also reads who is pumping.
    await pool.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
      VALUES ($1,'telescope',3,0,'active',0)`, [owner.starter]);
    await pool.query(`UPDATE ships SET status='idle',docked_body_id=NULL,docked_at=NULL,x=$2,y=$3,
        engine_type=$4,harvest_rig=true,accessories=accessories||'["harvest_rig"]'::jsonb,
        fuel=$5,fuel_rate_u_per_day=0,fuel_as_of=$6,hull_as_of=$6 WHERE id=$1`,
      [harvester.ship, Number(sun.x) + 4, sun.y, sun.star_fuel_type,
        JSON.stringify({ [sun.star_fuel_type]: 5 }), new Date(now)]);

    const ask = async (who: Actor, method: 'GET' | 'POST', url: string, payload?: object): Promise<Reply> => {
      const r = await app.inject({ method, url, headers: { cookie: who.cookie }, payload });
      expect(r.statusCode, `${method} ${url} ${r.body}`).toBeLessThan(500);
      return { who: who.name, call: `${method} ${url}`, status: r.statusCode, text: r.body };
    };
    const started = await ask(harvester, 'POST', `/ships/${harvester.ship}/harvest`, { starId: sun.id });
    expect(started.status, started.text).toBe(200);

    const routes = await getRoutes();
    for (const expected of ['/galaxy', '/fleet', '/news', '/comms', '/combat/reports', '/bodies/:id/intel',
      '/diplomacy/history/:id']) expect(routes).toContain(expected);

    const readAll = async () => {
      const replies: Reply[] = [];
      for (const who of actors) {
        for (const route of routes) {
          const targets = route.includes('/:')
            ? [sun.id, who.starter, who.ship, owner.starter, harvester.ship] : [''];
          for (const target of new Set(targets))
            replies.push(await ask(who, 'GET', route.replace(/:\w+/, target)));
        }
      }
      // Orders that are refused, and so change nothing.
      for (const who of actors)
        replies.push(await ask(who, 'POST', `/ships/${who.ship}/harvest`, { starId: sun.id }));
      for (const who of [owner, stranger]) {
        replies.push(await ask(who, 'POST', `/ships/${who.ship}/harvest/stop`));
        replies.push(await ask(who, 'POST', `/ships/${harvester.ship}/harvest/stop`));
      }
      for (const r of replies) if (r.call.startsWith('POST')) expect(r.status, r.text).toBeGreaterThanOrEqual(400);
      return replies;
    };

    /** Rewrite the three secrets of the sun, then let the server redate its own edges. */
    const universe = async (secrets: Secrets) => {
      const [initial, fraction, share] = secrets;
      const flaring = starIsFlaring(initial * share, initial, fraction);
      await pool.query(`UPDATE bodies SET star_fuel_initial=$2,star_fuel_stock=$3,star_flare_fraction=$4,
          star_fuel_as_of=$5,star_flare_at=$6 WHERE id=$1`,
        [sun.id, initial, initial * share, fraction, new Date(now), flaring ? new Date(now - 60_000) : null]);
      await pool.query(`DELETE FROM events WHERE processed_at IS NULL AND kind='star_flare'
          AND payload->>'bodyId'=$1`, [sun.id]);
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const { rows: [star] } = await c.query('SELECT * FROM bodies WHERE id=$1 FOR UPDATE', [sun.id]);
        if (flaring) await c.query(`INSERT INTO events(kind,due_at,payload) VALUES ('star_flare',$1,$2)`,
          [new Date(now - 60_000), { bodyId: sun.id }]);
        await settleStarHarvest(c, star, now, 0);
        await c.query('COMMIT');
      } finally {
        c.release();
      }
      if (flaring) await processDueEvents(pool, baseHandlers());
      const { rows: edges } = await pool.query(`SELECT due_at FROM events WHERE processed_at IS NULL
          AND kind IN ('star_flare','star_supernova') AND payload->>'bodyId'=$1`, [sun.id]);
      expect(edges.length).toBe(flaring ? 1 : 2);
      return {
        flaring,
        figures: figuresOf(secrets),
        instants: edges.map((e) => e.due_at.getTime() as number),
      };
    };

    const compare = async ([first, second]: [Secrets, Secrets], flaring: boolean) => {
      const a = await universe(first);
      expect(a.flaring).toBe(flaring);
      await readAll(); // first-read bookkeeping, if any
      const seenA = await readAll();
      expect(leaks(seenA, a.figures, a.instants)).toEqual([]);
      const b = await universe(second);
      expect(b.flaring).toBe(flaring);
      const seenB = await readAll();
      expect(leaks(seenB, b.figures, b.instants)).toEqual([]);
      // `unlocked` lists a set of buildings read without an order of its own.
      const comparable = (seen: Reply[]) => seen.map((r) => ({ ...r, text: JSON.stringify(
        JSON.parse(r.text || 'null', (key, value) => (key === 'unlocked' && Array.isArray(value) ? [...value].sort() : value))) }));
      expect(comparable(seenB)).toEqual(comparable(seenA));
      for (const r of seenB) {
        expect(r.text).not.toContain(':star:');
        expect(r.text).not.toContain(config.UNIVERSE_SEED);
      }
      return seenB;
    };

    const lit = await compare(LIT, true);
    const quiet = await compare(QUIET, false);

    // The harness does see the sun: the flare is the one thing that shows.
    const chart = (seen: Reply[], who: Actor) => JSON.parse(
      seen.find((r) => r.who === who.name && r.call === 'GET /galaxy')!.text,
    ).bodies.find((b: { id: string }) => b.id === sun.id);
    for (const who of [owner, harvester]) {
      expect(chart(lit, who).flaring).toBe(true);
      expect(chart(quiet, who).flaring).toBe(false);
    }
    expect(chart(lit, owner).harvesters).toHaveLength(1);
    expect(chart(lit, stranger)).toBeUndefined();
    expect(lit.find((r) => r.who === 'stranger' && r.call === `GET /bodies/${sun.id}/intel`)!.status)
      .toBeGreaterThanOrEqual(400);
    // And the scanner does find a figure when one is there.
    expect(leaks([{ who: 'probe', call: 'x', status: 200, text: '{"note":"7654321 u left"}' }],
      [7_654_321.375], [])).not.toEqual([]);

    // Starfall, then every reading again: reports and history included.
    await pool.query('UPDATE bodies SET star_fuel_initial=$2,star_flare_fraction=$3 WHERE id=$1',
      [sun.id, FALLEN.initial, FALLEN.fraction]);
    await setStarStockForTest(pool, sun.id, 1e-4, { nowMs: now });
    vi.setSystemTime(now + 60_000);
    for (let i = 0; i < 4 && await body(sun.id); i++) await processDueEvents(pool, baseHandlers());
    expect(await body(sun.id)).toBeUndefined();
    const after = await readAll();
    expect(after.find((r) => r.who === 'harvester' && r.call === 'GET /combat/reports')!.text)
      .toContain('supernova');
    expect(leaks(after, FALLEN_FIGURES, [])).toEqual([]);
    vi.useRealTimers();
  }, 120_000);
});
