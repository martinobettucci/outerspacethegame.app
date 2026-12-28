/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 */
import type pg from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { constructionComplete } from '../../src/sim/handlers.js';
import * as rebase from '../../src/sim/rebase.js';
import * as works from '../../src/services/works.js';
import { worksStart } from '../../src/services/planets.js';
import { constructionPace, newWork, PREFABRICATION, usedGrams, workClock, workPerDay } from '@atg/shared';
import { config } from '../../src/config.js';
import { bringWorks, dayMs, paceSites, serveSites, worksReadings, type SiteWork } from '../../src/services/works.js';

const deployed = config.TIME_SCALE;
afterEach(() => { config.TIME_SCALE = deployed; vi.restoreAllMocks(); });
const plain = { industry: 1, engineer: 0 };
const adults = { available: 30, engineers: 0, adults: 100 };
const site = (id: string, workers: number): SiteWork => ({
  ...newWork({ ore: 8 }, dayMs() / 4, id), buildingId: id, kind: 'build', state: 'running',
  asOfMs: 0, turnAtMs: null, wasRunning: true, startedAtMs: 0, toldAtMs: null, endsAtMs: null,
  workers, requestedWorkers: workers, signed: { ...plain, level: 1, dayMs: dayMs() },
});
const serve = (works: SiteWork[], open = true) => serveSites(works, { ore: 100 }, {}, { stockRates: {}, flows: [] }, open);

describe.each([1, 3600])('world account at ×%i', speed => {
  it('keeps the first signed instant even when a shorter or longer quote moves the end', () => {
    config.TIME_SCALE = speed;
    const start = 10_000, now = start + 38, length = dayMs() / 4;
    for (const end of [null, new Date(now + length / 2), new Date(now + 2 * length)]) {
      const row = { status: 'constructing', completes_at: end, config: { worksMs: length } };
      expect(worksStart(row, now, start)).toBe(new Date(start).toISOString());
    }
  });

  it('does not wind other works back when an order has overtaken a completion', async () => {
    config.TIME_SCALE = speed;
    const dueAt = new Date(dayMs() / 4);
    const asOf = new Date(dueAt.getTime() + 57);
    const client = {
      query: async () => ({ rows: [{ body_id: 'home', as_of: asOf }] }),
    } as unknown as pg.PoolClient;
    const update = vi.spyOn(rebase, 'recomputePlanetRates').mockResolvedValue(null);
    const finish = vi.spyOn(works, 'finishSite').mockResolvedValue('depot');
    await constructionComplete(client, { id: 'event', dueAt, kind: 'construction_complete', payload: { buildingId: 'site' } });
    expect(update.mock.calls.map(call => call[2])).toEqual([asOf.getTime(), asOf.getTime()]);
    expect(finish).toHaveBeenCalledWith(client, 'site', dueAt);
  });

  it('keeps waiting workers, cuts younger crews first and never silently hires again', () => {
    config.TIME_SCALE = speed;
    const queue: SiteWork[] = [{ ...site('a', 20), state: 'waiting' }, site('b', 20), site('c', 10)];
    const reduced = paceSites(queue, adults);
    expect(reduced.map(w => w.workers)).toEqual([20, 10, 0]);
    expect(reduced.map(w => w.requestedWorkers)).toEqual([20, 20, 10]);
    expect(reduced.map(w => w.totalMs)).toEqual([0.7, 0.8, 1].map(f => Math.round(dayMs() / 4 * f)));
    expect(serve(reduced).works.map(w => w.state)).toEqual(['running', 'running', 'running']);
    expect(paceSites(reduced, { ...adults, available: 90 })).toEqual(reduced);
    const finished = { ...queue[0]!, doneMs: queue[0]!.totalMs };
    const relieved = paceSites([finished, ...queue.slice(1)], adults);
    expect(relieved.map(w => w.workers)).toEqual([0, 20, 10]);
    expect(relieved[0]!.requestedWorkers).toBe(0);
  });

  it('remembers the crew of a suspended site, and asks the hour without a crew of every site', () => {
    config.TIME_SCALE = speed;
    const paused: SiteWork = { ...site('a', 20), workers: 0, state: 'suspended' };
    const [held, busy] = paceSites([paused, site('b', 20)], adults);
    // Nobody is reserved: the next site gets all the hands it asked for.
    expect(held).toMatchObject({ workers: 0, requestedWorkers: 20, noCrewMs: dayMs() / 4 });
    expect(busy).toMatchObject({ workers: 20, noCrewMs: dayMs() / 4 });
    expect(busy!.totalMs).toBeLessThan(busy!.noCrewMs!);
    const read = worksReadings(serve([held as SiteWork]), { ore: 100 }, 0).get('a')!;
    expect(read).toMatchObject({ state: 'suspended', workers: 0, requestedWorkers: 20 });
    // Eight tonnes over six hours: one hour without a crew, whatever the crew.
    const short = serveSites([{ ...busy as SiteWork, state: 'waiting' }], { ore: 1 }, {},
      { stockRates: {}, flows: [] }, true);
    expect(worksReadings(short, { ore: 1 }, 0).get('b')!.toStart!.ore).toBeCloseTo(8 / 6, 9);
    expect(works.worksStore(short, { ore: 1 }).queue[0]!.noCrewMs).toBe(dayMs() / 4);
  });

  it('keeps an explicit suspension during a seal and on waking, across new studies and deliveries', () => {
    config.TIME_SCALE = speed;
    const frozen: SiteWork = { ...site('a', 0), doneMs: 931, state: 'suspended' };
    const sealed = serve([frozen, site('b', 1)], false);
    expect(sealed.works.map(w => w.state)).toEqual(['suspended', 'held']);
    const after = serve(paceSites(sealed.works.map(w => ({ ...w, learned: [...PREFABRICATION] })), adults));
    expect(after.works.map(w => w.state)).toEqual(['suspended', 'running']);
    const read = worksReadings(after, { ore: 100 }, 0).get('a')!;
    expect(read).toMatchObject({ state: 'suspended', perDay: {}, endsAt: null, stop: null, workers: 0 });
    expect(usedGrams(after.works[0]!)).toEqual(usedGrams(frozen));
  });

  it('does not turn a finished site into a producer while its event is pending', () => {
    config.TIME_SCALE = speed;
    const turnAtMs = dayMs() / 4;
    const delivered = { ...site('finished', 0), doneMs: turnAtMs, turnAtMs };
    const second = { ...site('second', 0), turnAtMs };
    const ledger = { ore: { amount: 16, ratePerDay: -32, asOfMs: 0 } };
    const stocks = { ore: 4 };
    const after = bringWorks([delivered, second], ledger, stocks, {}, turnAtMs + dayMs() / 8);
    expect(after.every(w => w.doneMs === w.totalMs)).toBe(true);
    expect(stocks.ore).toBe(8);
  });

  it('settles the old line first, then uses local engineers and studies only on the rest', () => {
    config.TIME_SCALE = speed;
    const start = site('a', 0), at = 1373;
    const elapsed = at / start.totalMs;
    const store = { ore: 8 - 8 * elapsed };
    const [before] = bringWorks([start], {}, store, {}, at);
    const [now] = paceSites([{ ...before!, workers: 20, requestedWorkers: 20, learned: [...PREFABRICATION] }],
      { ...adults, engineers: 60 });
    expect(usedGrams(now!)).toEqual(usedGrams(before!));
    expect(8 - store.ore).toBeCloseTo(usedGrams(before!).ore! / 1e6, 11);
    const quote = constructionPace(1, { ...plain, rank: 3, trade: 0.1 }, 20, dayMs());
    expect(now!.totalMs).toBe(quote.totalMs);
    const left = Math.ceil(quote.totalMs * (1 - elapsed));
    const clock = workClock(now!);
    expect(clock.doneMs / clock.totalMs).toBeCloseTo(elapsed, 14);
    expect(clock.totalMs - clock.doneMs).toBeCloseTo(left, 7);
    const served = serve([now!]);
    expect(served.nextMs).toBe(left);
    const line = { amount: store.ore, asOfMs: at, ratePerDay: -workPerDay(now!, dayMs()).ore! };
    const stock = { ore: 0 };
    const [done] = bringWorks([{ ...now!, turnAtMs: at + left }], { ore: line }, stock, {}, at + left + 123);
    expect(stock.ore).toBeCloseTo(0, 9);
    expect(usedGrams(done!)).toEqual(start.price);
  });
});
