/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.143 */
/** @verifies docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 */
import { describe, expect, it } from 'vitest';
import {
  abandonReturns, advanceWorks, begunGram, firstHour, keptForPeople, newWork, outlook, serveWorks, startShortfall, toGrams, usedGrams, workDone, workPerDay,
  WORK_CREW_RUN_MINUTES, type PacedWork, type WorkStore,
} from './pacedWorks.js';
import { constructionPace } from './constructionPace.js';
import type { ResourceBundle, ResourceId } from './resources.js';

const DAY = 86_400_000, HOUR = DAY / 24;
const work = (id: string, price: ResourceBundle, hours: number, over: Partial<PacedWork> = {}): PacedWork =>
  ({ id, price: toGrams(price), totalMs: hours * HOUR, doneMs: 0, state: 'waiting', waitingFor: [], ...over });
const store = (stock: ResourceBundle, base: ResourceBundle = {}, kept: ResourceBundle = {}): WorkStore => ({ stock, base, kept });
const grams = (b: ResourceBundle, r: ResourceId) => Math.round((b[r] ?? 0) * 1e6);
const states = (works: readonly PacedWork[]) => works.map((w) => w.state).join(' ');

/** One world for a run of days, cut into steps of the given lengths. */
function run(works: PacedWork[], world: WorkStore, spanMs: number, cuts: () => number, dayMs = DAY) {
  let at = 0, now = works, stock = world.stock;
  const turns: string[] = [];
  while (at < spanMs) {
    const step = Math.min(spanMs - at, Math.max(1, Math.round(cuts())));
    const next = advanceWorks(now, { ...world, stock }, step, dayMs);
    turns.push(...next.turns.map((t) => `${at + t.atMs} ${t.id} ${t.turn} ${t.goods.join('+')}`));
    at += step; now = next.works; stock = next.stock;
  }
  return { works: now, stock, turns };
}
const usedGramsTonnes = (w: PacedWork): ResourceBundle =>
  Object.fromEntries(Object.entries(usedGrams(w)).map(([r, g]) => [r, g! / 1e6]));
/** Same sequence at each run. */
function seeded(seed: number) {
  return () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
}

describe('a work takes its goods as it progresses', () => {
  it('takes the whole price in its whole length, at an even pace', () => {
    const w = work('a', { steel: 24, copper: 6 }, 6);
    expect(workPerDay(w, DAY)).toEqual({ steel: 96, copper: 24 });
    expect(firstHour(w, DAY)).toEqual({ steel: 4, copper: 1 });
    const half = advanceWorks([w], store({ steel: 30, copper: 10 }), 3 * HOUR, DAY);
    expect(half.stock).toEqual({ steel: 18, copper: 7 });
    const end = advanceWorks(half.works, store(half.stock), 3 * HOUR, DAY);
    expect(end.stock).toEqual({ steel: 6, copper: 4 });
    expect(end.turns).toEqual([{ atMs: 3 * HOUR, id: 'a', turn: 'finished', goods: [] }]);
  });

  it('counts the gram begun of its own goods only', () => {
    const w = work('a', { steel: 24 }, 6, { doneMs: 1 });
    expect(begunGram(w, 'steel')).toBeGreaterThan(0);
    expect(begunGram(w, 'copper')).toBe(0);
  });

  it('plans no change when only the dust of a rounding feeds the store', () => {
    // Made and used cancel out, but floating numbers leave 5e-17 T a day:
    // the store would fill in millions of years, past any date.
    const dust = 0.1 + 0.2 - 0.3;
    expect(dust).toBeGreaterThan(0);
    const { works, nextMs } = serveWorks([work('a', { steel: 24 }, 6)], store({ steel: 3 }, { steel: dust }), DAY);
    expect(works[0]).toMatchObject({ state: 'waiting', waitingFor: ['steel'] });
    expect(nextMs).toBeNull();
    // A slow but real flow still announces its change.
    expect(serveWorks([work('a', { steel: 24 }, 6)], store({ steel: 3 }, { steel: 0.001 }), DAY).nextMs).toBeGreaterThan(900 * DAY);
  });

  it('starts with less than the price, and not with less than its first hour', () => {
    const w = work('a', { steel: 24 }, 6);
    expect(states(serveWorks([w], store({ steel: 4 }), DAY).works)).toBe('running');
    const none = serveWorks([w], store({ steel: 3.9 }), DAY);
    expect(none.works[0]).toMatchObject({ state: 'waiting', waitingFor: ['steel'], doneMs: 0 });
    expect(none.nextMs).toBeNull();
  });

  it('stops on a missing good, keeps its progress and starts again alone', () => {
    const w = work('a', { steel: 24, copper: 6 }, 6);
    // Steel for three hours, then two tonnes an hour come in.
    const dry = advanceWorks([w], store({ steel: 12, copper: 10 }), 5 * HOUR, DAY);
    expect(dry.works[0]).toMatchObject({ state: 'waiting', waitingFor: ['steel'] });
    expect(dry.works[0]!.doneMs / HOUR).toBeCloseTo(3 - 1 / 60, 4);
    expect(dry.turns.map((t) => t.turn)).toEqual(['started', 'stopped']);
    const back = advanceWorks(dry.works, { stock: dry.stock, base: { steel: 48 }, kept: {} }, 12 * HOUR, DAY);
    expect(workDone(back.works[0]!)).toBe(true);
    expect(back.turns.filter((t) => t.turn === 'started').length).toBeGreaterThan(0);
  });

  it('never leaves a store below what the people keep', () => {
    const world = store({ water: 10, steel: 100 }, { water: -1 }, { water: 6 });
    const w = work('a', { water: 9, steel: 5 }, 24);
    let stock = world.stock, works = [w];
    for (let i = 0; i < 200; i++) {
      const next = advanceWorks(works, { ...world, stock }, HOUR / 5, DAY);
      works = next.works; stock = next.stock;
      if (works[0]!.state === 'running') expect(stock.water!).toBeGreaterThanOrEqual(6);
    }
    expect(works[0]!.state).toBe('waiting');
  });

  it('keeps food, water, air and parts of the people for three days', () => {
    const none = { meals: { human: 0, vess: 0 }, food: 0, water: 0, oxygen: 0, medicine: 0, cells: 0, coolant: 0, parts: 0 };
    expect(keptForPeople(none)).toEqual({});
    expect(keptForPeople({ ...none, water: 3, oxygen: 1, cells: 0.5, parts: 0.1 }))
      .toEqual({ water: 9, oxygen: 3, fuel_cells: 1.5, silicon: expect.closeTo(0.3) });
  });
  // @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §6.0
  it('keeps of each food what feeds both peoples for three days, at its value for each', () => {
    const none = { meals: { human: 3, vess: 1.5 }, food: 4.5, water: 0, oxygen: 0, medicine: 0, cells: 0, coolant: 0, parts: 0 };
    expect(keptForPeople(none)).toEqual({ food_1: expect.closeTo(18), food_2: expect.closeTo(18), food_3: expect.closeTo(22.5) });
  });
});

describe('several works on one store', () => {
  it('serves the oldest first, the others with what is left', () => {
    const works = ['a', 'b', 'c'].map((id) => work(id, { steel: 24 }, 6));
    // Eight tonnes an hour for three works that take four each.
    const { works: now } = advanceWorks(works, store({ steel: 0.5 }, { steel: 192 }), 5 * HOUR, DAY);
    expect(now[0]!.state).toBe('running');
    expect(now[0]!.doneMs).toBeGreaterThanOrEqual(now[1]!.doneMs);
    expect(now[1]!.doneMs).toBeGreaterThan(now[2]!.doneMs);
  });

  it('lets a younger work go on when it needs nothing the older one lacks', () => {
    const [a, b, c] = serveWorks([work('a', { steel: 24, copper: 6 }, 6), work('b', { concrete: 5 }, 6), work('c', { steel: 1 }, 6)],
      store({ steel: 2, copper: 9, concrete: 9 }), DAY).works;
    expect([a!.state, b!.state, c!.state]).toEqual(['waiting', 'running', 'waiting']);
    expect(c!.waitingFor).toEqual(['steel']);
  });

  it('does not let a younger work eat the start of a waiting one', () => {
    const works = [work('a', { steel: 24, copper: 6 }, 6), work('b', { copper: 12 }, 6)];
    const later = advanceWorks(works, store({ copper: 9 }), 24 * HOUR, DAY);
    expect(later.stock.copper!).toBeGreaterThanOrEqual(1);
    expect(later.stock.copper!).toBeLessThan(1.1);
    expect(states(later.works)).toBe('waiting waiting');
    const back = advanceWorks(later.works, store({ ...later.stock, steel: 4 }), 1, DAY);
    expect(back.works[0]!.state).toBe('running');
  });
});

describe('one long step equals many short ones', () => {
  const goods: ResourceId[] = ['steel', 'copper', 'concrete'];
  it.each(Array.from({ length: 40 }, (_, i) => i + 1))('world %i', (seed) => {
    const rnd = seeded(seed * 7919);
    const bundle = (max: number, low = 0) => Object.fromEntries(goods.map((g) => [g, Math.round((low + rnd() * (max - low)) * 100) / 100]));
    const world = store(bundle(30), bundle(60, -8), bundle(3));
    const dayMs = seed % 2 ? DAY : DAY / 3600;
    const works = [6, 24, 72, 6].map((h, i) => {
      const w = work(`w${i}`, bundle(60), h);
      return { ...w, totalMs: Math.round((h / 24) * dayMs) };
    });
    const span = 6 * dayMs;
    const once = run(works, world, span, () => span, dayMs);
    const many = run(works, world, span, () => (0.001 + rnd() * 0.4) * dayMs, dayMs);
    expect(many.works).toEqual(once.works);
    expect(many.turns).toEqual(once.turns);
    for (const g of goods) expect(many.stock[g]!).toBeCloseTo(once.stock[g]!, 5);
    // No storm of events: two changes an hour for each work and each good at most.
    expect(once.turns.length).toBeLessThan(2 * 24 * 6 * works.length);
  });
});

describe('goods are conserved to the gram', () => {
  it('counts what is taken, left and given back', () => {
    const price = { steel: 10.000001, copper: 3.333333 };
    const start = { steel: 40, copper: 20 };
    const w = work('a', price, 7);
    const rnd = seeded(42);
    const cut = run([w], store(start), 5 * HOUR, () => rnd() * 9_000_000);
    const used = usedGrams(cut.works[0]!);
    for (const g of ['steel', 'copper'] as const)
      expect(grams(cut.stock, g) + used[g]!).toBe(grams(start, g));
    const back = abandonReturns(cut.works[0]!);
    for (const g of ['steel', 'copper'] as const) {
      expect(grams(back, g)).toBeLessThanOrEqual(used[g]! / 2);
      expect(grams(back, g)).toBeGreaterThan(used[g]! / 2 - 10_000);
    }
  });

  it('gives nothing back for what was never taken', () => {
    expect(abandonReturns(work('a', { steel: 24 }, 6))).toEqual({});
  });

  it('gives a work paid before the rule its unused goods and half of the rest', () => {
    const w = work('a', { steel: 24 }, 6, { prepaid: true, doneMs: 1.5 * HOUR });
    expect(abandonReturns(w)).toEqual({ steel: 18 + 3 });
    const end = advanceWorks([w], store({ steel: 0 }), 6 * HOUR, DAY);
    expect(end.stock.steel ?? 0).toBe(0);
    expect(workDone(end.works[0]!)).toBe(true);
  });

  it('never wins by starting and giving up again', () => {
    let stock: ResourceBundle = { steel: 50 };
    for (let i = 0; i < 20; i++) {
      const next = advanceWorks([work('a', { steel: 24 }, 6)], store(stock), HOUR, DAY);
      const back = abandonReturns(next.works[0]!);
      const after = (next.stock.steel ?? 0) + (back.steel ?? 0);
      expect(after).toBeLessThanOrEqual(stock.steel!);
      stock = { steel: after };
    }
  });
});

describe('what the player is told before a work starts', () => {
  it('names the first stop, its goods and the end', () => {
    const w = work('a', { steel: 24, copper: 6 }, 6);
    const enough = outlook([w], store({ steel: 24, copper: 6 }), DAY).get('a')!;
    expect(enough).toEqual({ endMs: 6 * HOUR, startMs: null, stop: null });
    const never = outlook([w], store({ steel: 12, copper: 6 }), DAY).get('a')!;
    expect(never.endMs).toBeNull();
    expect(never.stop!.goods).toEqual(['steel']);
    expect(never.stop!.atMs / HOUR).toBeCloseTo(3 - 1 / 60, 4);
    const late = outlook([w], store({ steel: 8, copper: 6 }, { steel: 48 }), DAY).get('a')!;
    expect(late.stop!.atMs / HOUR).toBeCloseTo(4 - 1 / 60, 3);
    expect(late.endMs!).toBeGreaterThan(6 * HOUR);
  });

  it('names what keeps a new work waiting from its start, once the people are served', () => {
    const w = newWork({ steel: 24, copper: 6 } as never, 6 * HOUR);
    expect(startShortfall(w, { stock: { steel: 4, copper: 1 }, kept: {} }, DAY)).toEqual([]);
    expect(startShortfall(w, { stock: { steel: 9, copper: 1 }, kept: { steel: 6 } }, DAY)).toEqual([{ good: 'steel', have: 3, need: 4 }]);
    expect(startShortfall(w, { stock: {}, kept: {} }, DAY).map((s) => s.good)).toEqual(['steel', 'copper']);
  });

  it('a world that nobody runs lets its works wait', () => {
    const w = work('a', { steel: 24 }, 6, { state: 'held' });
    expect(advanceWorks([w], store({ steel: 99 }), DAY, DAY).works[0]).toEqual(w);
  });
});

describe('a crew never delays a start (O5.42)', () => {
  const terms = { industry: 1, engineer: 0, trade: 0, rank: 0 };
  const noCrewMs = constructionPace(1, terms, 0, DAY).totalMs;
  /** A level 1 spaceport, 20 T of ore, with the crew given. */
  const port = (workers: number, over: Partial<PacedWork> = {}): PacedWork => ({
    ...newWork({ ore: 20 }, constructionPace(1, terms, workers, DAY).totalMs, 'port'), noCrewMs, ...over,
  });
  /** One hour of ore without a crew: 20 T over 6 h. */
  const hourT = 20 / 6;
  const state = (w: PacedWork, ore: number, perDay = 0) => serveWorks([w], store({ ore }, { ore: perDay }), DAY).works[0]!;

  it('asks the same store with 20 workers as with none', () => {
    expect(port(20).totalMs).toBeLessThan(noCrewMs);
    for (const workers of [0, 7, 20]) {
      expect(state(port(workers), hourT + 1e-3).state).toBe('running');
      const short = state(port(workers), hourT - 1e-3);
      expect(short).toMatchObject({ state: 'waiting', waitingFor: ['ore'] });
      expect(short.toStart!.ore).toBeCloseTo(hourT, 9);
      expect(firstHour(port(workers), DAY).ore).toBeCloseTo(hourT, 9);
    }
  });

  it('starts the spaceport seen in play: 0.8 T of ore a day and less than its crewed hour', () => {
    const crewedHour = 20 / (port(20).totalMs / HOUR);
    const stock = (hourT + crewedHour) / 2;
    expect(state(port(20), stock, 0.8).state).toBe('running');
    // Production counts over that hour, the same with and without a crew.
    const need = hourT - 0.8 / 24;
    for (const workers of [0, 20]) {
      expect(state(port(workers), need - 1e-3, 0.8).toStart!.ore).toBeCloseTo(need, 9);
      expect(state(port(workers), need + 1e-3, 0.8).state).toBe('running');
      expect(startShortfall(port(workers), { stock: { ore: need - 1e-3 }, kept: {}, base: { ore: 0.8 } }, DAY))
        .toEqual([{ good: 'ore', have: need - 1e-3, need: expect.closeTo(need, 9) }]);
      expect(startShortfall(port(workers), { stock: { ore: need + 1e-3 }, kept: {}, base: { ore: 0.8 } }, DAY)).toEqual([]);
    }
  });

  it('measures what is left by the hours it would take without a crew', () => {
    const half = port(20);
    half.doneMs = half.totalMs - Math.round(half.totalMs / 12);
    // A twelfth of the work: half an hour without a crew.
    expect(state(half, 20 / 12 - 1e-3).toStart!.ore).toBeCloseTo(20 / 12, 6);
    expect(state(half, 20 / 12 + 1e-3).state).toBe('running');
  });

  it('keeps the stop of the crew pace, and says nothing to start once at work', () => {
    const running = port(20, { state: 'running' });
    const minute = 20 / (running.totalMs / 60_000);
    expect(state(running, minute + 1e-4).state).toBe('running');
    expect(state(running, minute + 1e-4).toStart).toBeUndefined();
    expect(state(running, minute - 1e-4).state).toBe('waiting');
  });

  it('names no figure for a good that an older work waits for while the store holds enough', () => {
    const elder = work('elder', { ore: 200 }, 6);
    const [, young] = serveWorks([elder, port(20, { id: 'young' })], store({ ore: 10 }), DAY).works;
    expect(young).toMatchObject({ state: 'waiting', waitingFor: ['ore'] });
    expect(young!.toStart).toEqual({});
  });

  it('foresees when the store reaches the amount, and nothing when it never does', () => {
    const need = hourT - 0.8 / 24;
    const at = (perDay: number) => outlook([port(20)], store({ ore: need - 0.4 }, { ore: perDay }), DAY).get('port')!.startMs;
    expect(at(0.8)! / DAY).toBeCloseTo(0.5, 3);
    expect(at(0)).toBeNull();
  });

  it('does not turn at each reading when the store refills between the two paces', () => {
    // 20 T over 6 h is 80 T a day without a crew, about 114 with 20 workers.
    // A hundredfold work keeps the rate and does not end within ten days.
    const long = (workers: number) => ({ ...port(workers), price: toGrams({ ore: 2000 }),
      totalMs: port(workers).totalMs * 100, noCrewMs: noCrewMs * 100 });
    for (const perDay of [0.8, 40, 72, 80, 90, 110, 114]) {
      for (const workers of [0, 20]) {
        const { turns, works, stock } = advanceWorks([long(workers)], store({}, { ore: perDay }), 10 * DAY, DAY);
        // Each run lasts at least what the start gives, less the minute of the stop.
        const runs = turns.flatMap((turn, i) => turn.turn === 'stopped' && i ? [turn.atMs - turns[i - 1]!.atMs] : []);
        if (runs.length) expect(Math.min(...runs), `${perDay} ${workers}`)
          .toBeGreaterThanOrEqual((WORK_CREW_RUN_MINUTES - 1) * 60_000 - 100);
        expect(turns.length, `${perDay} ${workers}`)
          .toBeLessThanOrEqual(Math.ceil(2 * 10 * 1440 / (WORK_CREW_RUN_MINUTES - 1)));
        // Nothing is ever taken from an empty store.
        expect(grams(usedGramsTonnes(works[0]!), 'ore')).toBeLessThanOrEqual(Math.round((perDay * 10 - (stock.ore ?? 0)) * 1e6) + 1);
      }
    }
  });
});
