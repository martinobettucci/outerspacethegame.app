/** @spec docs/BACKLOG.md#O4-23 | docs/DAT.md §14.166 | docs/SCHEMA.md §155
 * @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§1, 5, 29–30 | docs/DESIGN_GUIDE.md §4.4 | docs/MANUAL_PLAN.md §10.146 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { GROUND, tradeCounts, tradeTotal } from '@atg/shared';
import { config } from '../../src/config.js';
import { enqueue, processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { groundTime } from '../../src/services/groundSteps.js';
import { createTestPool } from './helpers.js';
import { district, ordered, review } from './groundFixtures.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

it('drains a stopped worker through the daily count and the old deadline exactly as separate hours', async () => {
  const scale = config.TIME_SCALE;
  const start = Date.now();
  const clock = vi.spyOn(Date,'now').mockReturnValue(start);
  async function run(oneByOne: boolean) {
    const d = await district(pool);
    const {s,bodyId,b} = d;
    await d.order({action:'standing',bodyId,version:0,instructions:ordered(3)},s.now,b);
    const {id,touch} = await d.first();
    const at = (h: number) => groundTime(touch,h,scale);
    const initial = (await d.state(id))!.battle;
    const pending = await s.edge('ground_hour',{id},false);
    // Duplicate receipt after restart, plus a future hour with the wrong timestamp.
    await enqueue(pool,pending.kind,pending.dueAt,pending.payload);
    await enqueue(pool,pending.kind,pending.dueAt,{id,hour:3});
    const drain = async (nowMs: number) => {
      clock.mockReturnValue(nowMs);
      const result = await processDueEvents(pool,baseHandlers(scale),{nowMs,batchSize:oneByOne ? 1 : 7});
      expect(result.failed).toBe(0);
    };
    if (oneByOne) for (let h=1; h<GROUND.absentHours; h++) {
      await drain(at(h));
      expect((await d.state(id))!.battle.hour).toBe(h);
      expect((await d.census())!.owner_id).toBe(b);
    }
    await drain(at(GROUND.absentHours)-1);
    expect((await d.state(id))!.phase).toBe('fighting');
    await drain(at(GROUND.absentHours));
    const end = (await d.state(id))!;
    expect(end.phase).toBe('taken');
    expect(end.battle.defenceDead.trades.soldier).toBe(3);
    const site = (await s.row('SELECT post FROM ground_sites WHERE operation_id=$1',[id]))!.post;
    const world = await d.census();
    expect(world!.owner_id).toBe(d.a);
    expect(world!.population).not.toBe(5000 + initial.attacker.trades.soldier - 3);
    await drain(at(GROUND.absentHours+GROUND.restart));
    await s.apply(pending);
    expect(await d.census()).toEqual(world);
    expect(await s.count("SELECT FROM events WHERE kind LIKE 'ground_%' AND payload->>'id'=$1 AND processed_at IS NULL",[id])).toBe(0);
    const stock = await s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='gold'",[bodyId]);
    return { outcome:end.phase, elapsed:end.ended_at.getTime()-touch, hour:end.battle.hour,
      people:world!.peoples, population:world!.population, trades:world!.trades,
      attacker:end.battle.attacker, attackDead:end.battle.attackDead, defenceDead:end.battle.defenceDead,
      control:site.control, carry:site.attackCarry, cost:site.idleHours, stock };
  }
  try {
    const stepped = await run(true);
    clock.mockReturnValue(groundTime(start,48,scale));
    expect(await run(false)).toEqual(stepped);
  } finally { clock.mockRestore(); }
}, 120_000);

it('previews loss of pupils and actual jobs, and rejects a signature after a change of shift', async () => {
  const d = await district(pool);
  const {s,base,shipId} = d;
  await s.building(base,'residential');
  const adults = 4530;
  await pool.query('UPDATE bodies SET trades=$2 WHERE id=$1',
    [base,{active:{soldier:adults-70},training:{engineer:40}}]);
  const work = (await s.row(`INSERT INTO buildings(body_id,key,tile_index,status)
    VALUES($1,'mine',9,'constructing') RETURNING id`,[base]))!;
  const site = (await s.row(`INSERT INTO works(body_id,building_id,kind,price,workers,requested_workers,terms,total_ms,
    as_of,started_at) VALUES($1,$2,'build','{}',100,100,$3,86400000,$4,$4) RETURNING id`,
    [base,work.id,{level:1,industry:1,engineer:0,dayMs:86_400_000/config.TIME_SCALE},new Date(s.now)]))!;
  const draft = {...d.draft(),trades:tradeCounts({soldier:60},120)};
  const preview = async () => review(await d.order({action:'review',draft}));
  const r = await preview();
  expect(r.pupilsLost).toBe(30);
  expect(r.vacancies.some(v => v.workId===site.id)).toBe(true);
  expect(r.vacancies.some(v => v.buildingId)).toBe(true);
  expect(tradeTotal((await d.census(base))!.trades.training)).toBe(40);
  await pool.query('UPDATE buildings SET workforce=workforce+1 WHERE id=$1',[d.authority]);
  const sign = (reviewId: string) => d.order({action:'confirm',shipId,reviewId});
  await expect(sign(r.reviewId)).rejects.toMatchObject({code:'not_available'});
  expect((await d.ship())!.settlers).toBe(0);
  const sameCount = await preview();
  await pool.query('UPDATE buildings SET run_pct=50 WHERE id=$1',[d.authority]);
  await expect(sign(sameCount.reviewId)).rejects.toMatchObject({code:'not_available'});
  const fresh = await preview();
  await sign(fresh.reviewId);
  const after = (await d.census(base))!;
  expect(tradeTotal(after.trades.training)).toBe(10);
  expect(after.population).toBe(4880);
  expect(after.trades.active.soldier).toBe(adults-130);
  const crew = await s.row('SELECT workers FROM works WHERE id=$1',[site.id]);
  expect(crew!.workers).toBe(100-fresh.vacancies.find(v => v.workId===site.id)!.count);
  await expect(pool.query(`UPDATE ships SET ground_party=jsonb_set(ground_party,'{aboard,trades,soldier}','0.5')
    WHERE id=$1`,[shipId])).rejects.toMatchObject({code:'23514'});
});
