/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
import { CLOCK_DAYS, GAME_DAY_SECONDS } from '@atg/shared';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { config } from '../../src/config.js';
import { orderTransaction } from '../../src/services/orderTransaction.js';
import { planetDetail } from '../../src/services/planets.js';
import type { GameEvent } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool, stockRecord } from './helpers.js';

let pool: pg.Pool;
const speed = config.TIME_SCALE;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
afterEach(() => { config.TIME_SCALE = speed; });

/** Dispatch only this world's queued counts and stock edges, each at its
 * own saved time. No clock change or event of another test is required. */
async function nextEvent(id: string) {
  return orderTransaction(pool, async client => {
    const { rows: [event] } = await client.query<GameEvent>(`SELECT id, due_at AS "dueAt", kind, payload FROM events
      WHERE processed_at IS NULL AND kind IN ('pop_daily','stock_edge') AND payload->>'bodyId'=$1
      ORDER BY due_at,id LIMIT 1 FOR UPDATE`, [id]);
    if (!event) throw Error('A populated world must have a count pending');
    await baseHandlers()[event.kind]!(client, event);
    await client.query('UPDATE events SET processed_at=$2 WHERE id=$1', [event.id, event.dueAt]);
    return event;
  });
}

describe.each([1, 3600])('supply alarm at ×%i', scale => {
  it('warns while water rises, then agrees with the pump stopping and the thirst clock starting', async () => {
    config.TIME_SCALE = scale;
    const site = new CombatSite(pool), owner = await site.player(), home = await site.planet(owner, { size: 's' });
    const start = site.now, day = GAME_DAY_SECONDS * 1000 / scale;
    const days = (at: string) => (Date.parse(at) - start) / day;
    await pool.query(`UPDATE bodies SET population=1700, pop_children=630, pop_seniors=150,
      pop_as_of=$2, colonized_at=$2 WHERE id=$1`, [home, new Date(start)]);
    await pool.query(`INSERT INTO buildings(body_id,key,level,status,tile_index,workforce,recipe,run_pct,staffed_at)
      VALUES ($1,'waterworks',2,'active',0,84,'water',10,$2), ($1,'residential',2,'active',1,26,NULL,100,$2)`,
      [home, new Date(start)]);
    for (const [id, amount] of Object.entries({ water: 4, hydrogen: 160, oxygen: 18, food_2: 200, med_2: 30 }))
      await site.stock(home, id, amount);
    await orderTransaction(pool, c => recomputePlanetRates(c, home, start));
    const first = await planetDetail(pool, owner, home, start);
    const { water, oxygen } = first.survivalForecasts;
    expect(oxygen).toBeNull();
    expect(water?.ratePerDay).toBeGreaterThan(0);
    expect(water).toMatchObject({ state: 'projected', cause: { resource: 'oxygen' } });
    expect(days(water!.cause!.at)).toBeCloseTo(9, 0);
    expect(days(water!.dryAt!)).toBeCloseTo(12.7, 0);
    expect(first.clockDeadlines.water).toBeUndefined();
    expect(first.peoples.next).toMatchObject({ supply: 'water', at: water!.dryAt, cause: water!.cause });

    let stopped: number | undefined, thirst: number | undefined;
    for (let step = 0; step < 40 && thirst === undefined; ++step) {
      const { dueAt } = await nextEvent(home);
      const at = dueAt.getTime(), elapsed = (at - start) / day;
      const view = await planetDetail(pool, owner, home, at);
      if (elapsed === 9) expect(view.population).toBeCloseTo(2460, -2);
      if (stopped === undefined && (await stockRecord(pool, home, 'oxygen')).amount <= 1e-6) {
        stopped = elapsed;
        expect(view.stock.water!.amount).toBeGreaterThan(0);
        expect(view.stock.water!.ratePerDay).toBeLessThan(0);
        expect(view.clockDeadlines.water).toBeUndefined();
      }
      if (view.clockDeadlines.water) {
        thirst = elapsed;
        expect(view.survivalForecasts.water).toMatchObject({ state: 'countdown', deathAt: view.clockDeadlines.water });
        expect(days(view.clockDeadlines.water) - thirst).toBeCloseTo(CLOCK_DAYS.water, 4);
      }
    }
    expect(stopped).toBeDefined();
    expect(thirst).toBeDefined();
    expect(Math.abs(days(water!.cause!.at) - stopped!)).toBeLessThan(.1);
    expect(Math.abs(days(water!.dryAt!) - thirst!)).toBeLessThan(1);
    expect(thirst! - stopped!).toBeCloseTo(3.5, 0);
  });
});
