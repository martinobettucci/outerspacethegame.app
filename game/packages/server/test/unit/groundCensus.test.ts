/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 */
import { advanceSchool, advanceWorks, residentsOf, schoolWork, tradeTotal } from '@atg/shared';
import type pg from 'pg';
import { expect, it, vi } from 'vitest';
import { localReserve, writeReserve } from '../../src/services/groundCensus.js';
import { schoolDuringOccupation, type ProductionSnapshot } from '../../src/sim/rebase.js';

const pyramid = { children: 13, actives: 50, seniors: 8 };
const snap = { bodyId:'b', pyramid, residents:residentsOf(pyramid, {}), trades:{ active:{ soldier:10 } },
  demoCounters:{} } as ProductionSnapshot;

it('leaves the live census untouched for a battle hour with no new call', async () => {
  const query = vi.fn();
  await writeReserve({ query } as unknown as pg.PoolClient, snap, localReserve(snap));
  expect(query).not.toHaveBeenCalled();
});

it('preserves the date of the last population day when survivors arrive', async () => {
  const query = vi.fn();
  await writeReserve({ query } as unknown as pg.PoolClient, snap, {
    residents:residentsOf({ ...pyramid, actives: 57 }, {}), trades:{active:{ soldier:17 }},
  }, {deaths:4});
  expect(query).toHaveBeenCalledTimes(1);
  const [sql,args] = query.mock.calls[0]!;
  expect(sql).not.toContain('pop_as_of');
  expect(args[1]).toBe(78);
  expect(args[4].deaths.actives).toBe(4);
});

it.each([1,3600])('suspends the lesson at a contested school without losing time or paying twice at ×%i', scale => {
  const day = 86_400_000 / scale;
  const store = {stock:{food_2:2},base:{},kept:{}};
  const lesson = schoolWork(snap.residents,4,day);
  const started = advanceWorks([lesson],store,day/4,day);
  const stopped = schoolDuringOccupation(started.works[0]!,true);
  const waiting = advanceWorks([stopped],{ ...store,stock:started.stock },day/2,day);
  expect(waiting.works[0]).toMatchObject({state:'suspended', doneMs:day/4});
  expect(waiting.stock).toEqual(started.stock);
  const released = schoolDuringOccupation(waiting.works[0]!,false);
  const next = advanceWorks([released],{ ...store,stock:waiting.stock },3*day/4,day);
  expect(next.works[0]!.doneMs).toBe(day);
  expect(next.stock.food_2).toBeCloseTo(advanceWorks([lesson],store,day,day).stock.food_2!,9);
  const count = advanceSchool({ training:{ soldier:4 } },snap.residents,false,day,waiting.works[0]);
  expect(tradeTotal(count.trades.training)).toBe(0);
  expect(tradeTotal(count.trades.active)).toBe(0);
});
