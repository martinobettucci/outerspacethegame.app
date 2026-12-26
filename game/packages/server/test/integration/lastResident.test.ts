/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { registerPlayer } from '../../src/services/players.js';
import { transferSettlers } from '../../src/services/colonization.js';
import { planetDetail } from '../../src/services/planets.js';
import { popDaily } from '../../src/sim/handlers.js';
import { config } from '../../src/config.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { createTestPool, readyTestHull, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(async () => pool.end());

async function settlement(children: number, actives: number, seniors: number) {
  const key = randomUUID();
  const player = await registerPlayer(pool, {
    email: 'last-' + key + '@test.local',
    password: 'resettlement-local',
    displayName: 'Harbor',
    politics: 'industrialist',
    universeSeed: key, luckPepper: LUCK_PEPPER,
  });
  const body = player.spawn.starterPlanetId;
  const at = Date.now();
  await pool.query('UPDATE bodies SET population=$2,pop_children=$3,pop_seniors=$4 WHERE id=$1', [
    body,
    children + actives + seniors,
    children,
    seniors,
  ]);
  await pool.query(
    `INSERT INTO buildings(body_id,key,level,tile_index,status,recipe,workforce)
 VALUES($1,'mine',1,0,'active','extract:uranium',0),($1,'spaceport',1,1,'active',NULL,0)`,
    [body],
  );
  await pool.query(
    `INSERT INTO npcs(gender,face,owner_id,people,role,rarity,stat_rolls,bound_host_type,bound_host_id)
 VALUES('she',1,$1,'human','engineer','rare','{}','planet',$2)`,
    [player.playerId, body],
  );
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await recomputePlanetRates(c, body, at);
    await c.query('COMMIT');
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
  const state = async () =>
    (
      await pool.query(
        `SELECT owner_id,population, demo_counters,
 (SELECT count(*)::int FROM npcs WHERE bound_host_id=b.id) AS officials,
 (SELECT count(*)::int FROM buildings WHERE body_id=b.id AND abandoned_at IS NOT NULL) AS ruins,
 (SELECT COALESCE(sum(abs(rate_t_per_day)),0) FROM planet_stock WHERE body_id=b.id) AS rate,
 (SELECT count(*)::int FROM events WHERE kind IN ('pop_clock','pop_daily') AND processed_at IS NULL AND payload->>'bodyId'=b.id::text) as ticks
 FROM bodies b WHERE id=$1`,
        [body],
      )
    ).rows[0];
  const tick = async (n: number) => {
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await popDaily(c, {
        kind: 'pop_daily',
        payload: { bodyId: body },
        dueAt: new Date(at + gameDaysToRealMs(n, config.TIME_SCALE)),
        id: '0',
      });
      await c.query('COMMIT');
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
  };
  return { state, tick, body, playerId: player.playerId };
}
describe('The last whole resident', () => {
  it.each([
    [0, 0, 0.014],
    [0.026, 0.05, 0.025],
    [0.3, 0.699, 0],
  ])('resolves %f / %f / %f once at the dated census', async (c, a, s) => {
    const w = await settlement(c, a, s);
    expect(Number((await w.state()).rate)).toBeGreaterThan(0);
    await w.tick(1);
    const lost = await w.state();
    expect(lost).toMatchObject({ owner_id: null, population: 0, officials: 0, ruins: 2, ticks: 0 });
    expect(Number(lost.rate)).toBe(0);
    const d = lost.demo_counters.deaths;
    expect(d.children + d.actives + d.seniors).toBeCloseTo(c + a + s, 7);
    await w.tick(8);
    expect(await w.state()).toEqual(lost);
  });
  it('keeps the split total at exactly one', async () => {
    const w = await settlement(0.31, 0.69, 0);
    await w.tick(1);
    const living = await w.state();
    expect(living).toMatchObject({ owner_id: w.playerId, population: 1, officials: 1, ruins: 0 });
  });
});

describe('Last sailing', () => {
  it.each([0, 0.014, 0.999, 1])(
    'balances a residual of %f with the exact confirmed world',
    async (fraction) => {
      const w = await settlement(10, 25, 5 + fraction);
      const {
        rows: [ship],
      } = await pool.query(
        `INSERT INTO ships
   (owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,docked_at,fuel)
   SELECT $1,'civil','m','Sunset',x,y,'docked',id,now()-interval '1 day','{"cold":100}' FROM bodies WHERE id=$2 RETURNING id`,
        [w.playerId, w.body],
      );
      await readyTestHull(pool, ship.id);
      const snapshot = await planetDetail(pool, w.playerId, w.body);
      expect(snapshot.embarkable).toEqual({
        children: 10,
        actives: 25,
        seniors: 5 + Number(fraction === 1),
      });
      const cast = (abandon?: string) =>
        transferSettlers(pool, w.playerId, ship.id, {
          direction: 'embark',
          children: 10,
          actives: 25,
          seniors: 5,
          abandon,
        });
      await expect(cast(randomUUID())).rejects.toThrow(/abandon/);
      if (fraction < 1) await expect(cast()).rejects.toThrow(/abandon/);
      else await expect(cast(w.body)).rejects.toThrow(/abandon/);
      const before = await w.state();
      expect(before.population).toBeCloseTo(40 + fraction, 7);
      const manifest = await cast(fraction < 1 ? w.body : undefined);
      expect(manifest.settlers).toBe(40);
      const tail = await w.state();
      expect(tail.owner_id).toBe(fraction < 1 ? null : w.playerId);
      expect(tail.population).toBe(fraction < 1 ? 0 : 1);
      expect(tail.demo_counters.exodus).toEqual({ children: 10, actives: 25, seniors: 5 });
      const d = tail.demo_counters.deaths;
      expect(d.actives + d.seniors + d.children).toBeCloseTo(fraction < 1 ? fraction : 0, 7);
    },
  );
});
