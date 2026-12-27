/** @verifies docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/GAME_BOOK.md §10 | docs/MANUAL_PLAN.md §10.4 */
import { CLOCK_DAYS, FOOD_VALUE } from '@atg/shared';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { config } from '../../src/config.js';
import { enqueue, processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { createTestPool } from './helpers.js';

const DAY = 86_400_000 / config.TIME_SCALE;
const RUN = `clock-${Date.now()}`;
const T = Date.now();
let pool: pg.Pool;
let owner: string;

async function transact<R>(work: (client: pg.PoolClient) => Promise<R>): Promise<R> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/** 900 heads inside their colony grace. `days` of the tested ration, ample supplies otherwise. */
async function colony(name: string, dry: 'water' | 'food', days: number): Promise<string> {
  const { rows } = await pool.query(
    `INSERT INTO bodies (body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,population,
        pop_children,pop_seniors,colonized_at,pop_as_of)
     VALUES ('planet',$1,930000+random()*1000,930000+random()*1000,$1,'m','temperate','F',8,$2,900,162,243,
        to_timestamp($3/1000.0),to_timestamp($3/1000.0)) RETURNING id`,
    [`${RUN}-${name}`, owner, T],
  );
  const id = rows[0].id as string;
  for (const [resource, amount] of [['water', 500], ['food_1', 500]] as const) {
    await pool.query(
      `INSERT INTO planet_stock (body_id,resource,amount_t,as_of) VALUES ($1,$2,$3,to_timestamp($4/1000.0))`,
      [id, resource, amount, T],
    );
  }
  const need = await transact(async (c) => (await recomputePlanetRates(c, id, T))!.rates.popNeeds[dry]);
  await supply(id, dry, tonnes(dry, need) * days, T);
  await enqueue(pool, 'pop_daily', new Date(T + DAY), { bodyId: id });
  return id;
}

/** The food of these colonies is the staple ration. */
const tonnes = (family: 'water' | 'food', ration: number) =>
  (family === 'food' ? ration / FOOD_VALUE.food_1.human : ration);

async function supply(id: string, family: 'water' | 'food', amount: number, atMs: number) {
  await transact(async (c) => {
    await recomputePlanetRates(c, id, atMs);
    await c.query(`UPDATE planet_stock SET amount_t=$3 WHERE body_id=$1 AND resource=$2`,
      [id, family === 'water' ? 'water' : 'food_1', amount]);
    await recomputePlanetRates(c, id, atMs);
  });
}

/** Handlers read the due date of each event, so every step stops just after `day`. */
const until = (day: number) => processDueEvents(pool, baseHandlers(), { nowMs: T + day * DAY + 1 });
const read = async (id: string) => (await pool.query(
  `SELECT owner_id,population::float8 AS pop,clock_deadlines,
     (SELECT count(*)::int FROM events WHERE processed_at IS NULL AND kind='pop_clock' AND payload->>'bodyId'=$1::text) AS alarms
   FROM bodies WHERE id=$1::uuid`, [id])).rows[0];

beforeAll(async () => {
  pool = await createTestPool();
  owner = (await pool.query(
    `INSERT INTO players (email,display_name,password_hash,politics) VALUES ($1,$2,'x','industrialist') RETURNING id`,
    [`${RUN}@test.local`, RUN])).rows[0].id;
});
afterAll(() => pool.end());

describe('death clocks', () => {
  it.each(['water', 'food'] as const)('%s: starts at stock-out, spares residents until the shown date', async (family) => {
    const id = await colony(`dry-${family}`, family, 0.4);
    await until(0.5);
    const armed = await read(id);
    const deadline = Date.parse(armed.clock_deadlines[family]);
    expect(armed.pop).toBe(900);
    expect(armed.alarms).toBe(1);
    expect(Math.abs(deadline - (T + (0.4 + CLOCK_DAYS[family]) * DAY))).toBeLessThan(0.02 * DAY + 2);

    // The daily count before the deadline must leave people to rescue.
    await until(CLOCK_DAYS[family]);
    const last = await read(id);
    expect(last.owner_id).toBe(owner);
    expect(last.pop).toBeGreaterThan(20);
    expect(Date.parse(last.clock_deadlines[family])).toBe(deadline);

    await until(CLOCK_DAYS[family] + 0.5);
    const lost = await read(id);
    expect(lost.owner_id).toBeNull();
    expect(lost.pop).toBe(0);
  });

  it.each(['water', 'food'] as const)('%s: a real delivery lifts the alarm and the colony outlives the old date', async (family) => {
    const id = await colony(`saved-${family}`, family, 0.4);
    await until(1.1);
    const before = await read(id);
    expect(before.clock_deadlines[family]).toBeTruthy();
    await supply(id, family, 0.01, T + 1.2 * DAY);
    expect((await read(id)).clock_deadlines).toEqual(before.clock_deadlines);
    await supply(id, family, 400, T + 1.3 * DAY);
    const saved = await read(id);
    expect(saved.clock_deadlines[family]).toBeUndefined();
    expect(saved.alarms).toBe(0);
    await until(CLOCK_DAYS[family] + 1.5);
    const alive = await read(id);
    expect(alive.owner_id).toBe(owner);
    expect(alive.pop).toBeGreaterThan(500);
  });

  it.each(['water', 'food'] as const)('%s: a crumb still in store at the deadline does not cancel it', async (family) => {
    const id = await colony(`crumb-${family}`, family, 0.4);
    await until(CLOCK_DAYS[family] + 0.3);
    const before = await read(id);
    expect(before.owner_id).toBe(owner);
    const at = T + (CLOCK_DAYS[family] + 0.35) * DAY;
    const need = await transact(async (c) => (await recomputePlanetRates(c, id, at))!.rates.popNeeds[family]);
    await supply(id, family, tonnes(family, need) * 0.3, at);
    const fed = await read(id);
    expect(fed.clock_deadlines).toEqual(before.clock_deadlines);
    await until(CLOCK_DAYS[family] + 0.5);
    expect((await read(id)).owner_id).toBeNull();
  });
});
