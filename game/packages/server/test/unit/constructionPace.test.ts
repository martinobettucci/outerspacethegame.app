/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 */
/** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/SCHEMA.md §170 */
import type pg from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { constructionComplete } from '../../src/sim/handlers.js';
import * as rebase from '../../src/sim/rebase.js';
import * as works from '../../src/services/works.js';
import { checkCrew, worksStart } from '../../src/services/planets.js';
import { constructionPace, newWork, PREFABRICATION, usedGrams, workClock, workPerDay } from '@atg/shared';
import { config } from '../../src/config.js';
import { bringWorks, dayMs, paceSites, serveSites, worksReadings, workRow, type SiteWork } from '../../src/services/works.js';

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

/** A retool is an order: its row has no building and its own reading key. */
const retool = (id: string, workers: number, level: 1 | 2 | 3 = 1, learned: string[] = []): SiteWork => ({
  ...newWork({}, dayMs(), id), buildingId: id, kind: 'retool', learned,
  order: { kind: 'retool', bodyId: 'home', hostId: 'farm', cargo: false, payload: { line: id } },
  asOfMs: 0, turnAtMs: null, wasRunning: true, startedAtMs: 0, toldAtMs: null, endsAtMs: dayMs(),
  workers, requestedWorkers: workers, signed: { ...plain, key: 'retool', level, dayMs: dayMs() },
});
const row = (kind: string, terms: unknown, extra: Record<string, unknown> = {}) => ({
  id: 'w', kind, building_id: kind === 'retool' ? null : 'site', body_id: 'home', host_id: 'site', payload: {},
  price: {}, prepaid: false, total_ms: String(dayMs()), done_ms: '0', state: 'running', waiting_for: [],
  as_of: new Date(0), turn_at: null, started_at: new Date(0), told_at: null, due_at: null, completes_at: null,
  terms, workers: 0, requested_workers: 0, learned: [], ...extra,
});

describe.each([1, 3600])('a retool takes a crew, O5.46, at ×%i', speed => {
  it('reads the crew of a retool and of a generic mine only when their terms were written', () => {
    config.TIME_SCALE = speed;
    for (const [kind, key, level] of [['retool', 'retool', 2], ['generic', 'generic', 3]] as const) {
      const terms = { ...plain, key, level, dayMs: dayMs() };
      expect(workRow(row(kind, terms, { workers: 5, requested_workers: 7 })))
        .toMatchObject({ workers: 5, requestedWorkers: 7, signed: terms });
      expect(workRow(row(kind, null)).signed).toBeUndefined();
    }
  });

  it('shortens each farm line with its own crew, the oldest served first', () => {
    config.TIME_SCALE = speed;
    const [a, b] = paceSites([retool('water', 20), retool('algae', 20)], adults) as SiteWork[];
    expect([a!.workers, b!.workers]).toEqual([20, 10]);
    expect(a!.totalMs).toBe(Math.round(dayMs() * 0.7));
    expect(b!.totalMs).toBe(constructionPace(1, { ...plain, trade: 0, rank: 0 }, 10, dayMs(), 'retool').totalMs);
    expect(a!.noCrewMs).toBe(dayMs());
    const read = worksReadings(serve([a!, b!]), {}, 0);
    expect(read.get('water')).toMatchObject({ workers: 20, level: 1, state: 'running' });
    expect(read.get('algae')!.terms).toMatchObject({ industry: 1, rank: 0 });
  });

  it('gives a generic mine its 72 hours and the crew of level 3', () => {
    config.TIME_SCALE = speed;
    const mine: SiteWork = { ...site('mine', 100), kind: 'generic', ...newWork({ ore: 8 }, 3 * dayMs(), 'mine'),
      signed: { ...plain, key: 'generic', level: 3, dayMs: dayMs() } };
    const [paced] = paceSites([mine], { ...adults, available: 100 }) as SiteWork[];
    expect(paced!.totalMs).toBe(Math.round(3 * dayMs() * 0.7));
    expect(paced!.noCrewMs).toBe(3 * dayMs());
  });

  it('keeps the date of a running retool until a crew or a new study counts', () => {
    config.TIME_SCALE = speed;
    const old = retool('water', 0, 1, PREFABRICATION.slice(0, 2));
    old.signed = { ...old.signed!, industry: 0.6, agreed: true, studied: 2 };
    old.totalMs = Math.round(dayMs() * 0.6);
    const [same] = paceSites([old], adults) as SiteWork[];
    expect(same!.totalMs).toBe(old.totalMs);
    expect(same!.terms).toMatchObject({ agreed: true, rank: 0 });
    const [studied] = paceSites([{ ...old, learned: [...PREFABRICATION] }], adults) as SiteWork[];
    expect(studied!.totalMs).toBe(Math.round(dayMs() * 0.6 * 0.95));
  });

  it('frees the crew of a suspended or finished retool', () => {
    config.TIME_SCALE = speed;
    const paused: SiteWork = { ...retool('a', 20), workers: 0, state: 'suspended' };
    const done: SiteWork = { ...retool('b', 20), doneMs: dayMs() };
    const [held, over, next] = paceSites([paused, done, retool('c', 20)], { ...adults, available: 20 }) as SiteWork[];
    expect([held!.workers, held!.requestedWorkers]).toEqual([0, 20]);
    expect([over!.workers, over!.requestedWorkers]).toEqual([0, 0]);
    expect(next!.workers).toBe(20);
  });
});

describe('the crew a world can give', () => {
  it('refuses more than the free adults or than a full crew, a part of a person and a negative number', () => {
    for (const [wanted, spare, max] of [[21, 90, 20], [1, 0, 0], [6, 5, 5], [2.5, 90, 20], [-1, 90, 20]] as const) {
      expect(() => checkCrew(1, wanted, spare)).toThrow(expect.objectContaining({
        code: 'workforce_invalid', refusal: expect.objectContaining({ args: [max] }) }));
    }
    expect(() => checkCrew(1, 20, 20)).not.toThrow();
    expect(() => checkCrew(3, 0, 0)).not.toThrow();
  });
});
