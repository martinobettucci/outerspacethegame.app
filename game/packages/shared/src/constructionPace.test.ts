/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 */
import { describe, expect, it } from 'vitest';
import { constructionPace, constructionTerms, freeWorkers, assignableAdults, PREFABRICATION, prefabricationRank,
  WORK_CREWS, FIXED_WORK_HOURS, type ConstructionTerms } from './constructionPace.js';
import { RETOOL_HOURS } from './buildings.js';
import { GENERIC_MINE } from './genericMine.js';
import { advanceWorks, abandonReturns, begunGram, changePace, newWork, outlook, serveWorks, usedGrams,
  workDone, workPerDay, type PacedWork } from './pacedWorks.js';
import { ALL_TECH_KEYS, councilNode, effectiveMask, planetTechAvailability, TECH_NODES } from './techtree.js';

const plain: ConstructionTerms = { industry: 1, engineer: 0, trade: 0, rank: 0 };
const day = 86_400_000;
const empty = { stock: {}, kept: {}, base: {} };

describe('construction and levels, Round 63', () => {
  it('uses the crew of the target level, with diminishing returns', () => {
    expect(WORK_CREWS).toEqual([20, 50, 100]);
    for (const level of [1, 2, 3] as const) {
      const crew = WORK_CREWS[level - 1]!;
      const quote = (workers: number) => constructionPace(level, plain, workers);
      expect(quote(0).factor).toBe(1);
      expect(quote(crew / 2).factor).toBeCloseTo(0.8);
      expect(quote(crew).factor).toBeCloseTo(0.7);
      expect(quote(crew + 1).factor).toBeCloseTo(0.7);
      expect(quote(crew).normalHours).toBe([6, 24, 72][level - 1]);
    }
    expect(freeWorkers(41.8, 24, 8, 5)).toBe(12);
    expect(freeWorkers(5, 0, 7, 0)).toBe(0);
  });

  it('only lets awake adults take a new building post while a crew is reserved', () => {
    // At rest a Forged can keep an ordinary post. Filling it must never displace a site.
    expect(assignableAdults(55.2, 39.9, 0)).toBe(55);
    expect(assignableAdults(55.2, 39.9, 7)).toBe(39);
    expect(assignableAdults(55.2, 55.2, 7)).toBe(55);
  });

  it('shows the bound even when the terms meet it exactly', () => {
    expect(constructionPace(1, { ...plain, industry: 0.25 }, 0)).toMatchObject({ limited: true, hours: 1.5 });
  });

  it('multiplies each line, with no free trade bonus for an empty site', () => {
    const terms = constructionTerms(0.75, 0.2, 1200, 4000, PREFABRICATION.slice(0, 2));
    const q = constructionPace(2, terms, 25);
    expect(q.factor).toBeCloseTo(0.75 * 0.8 * 0.8 * (1 - 0.05 * 2 / 3) * 0.9, 12);
    expect(q.lines.map(line => line.kind)).toEqual(['industry', 'engineer', 'workers', 'trade', 'study']);
    expect(q.lines.reduce((a, line) => a * (1 - line.saving), 1)).toBeCloseTo(q.factor, 12);
    expect(constructionPace(2, terms, 0).factor).toBeCloseTo(0.75 * 0.8 * 0.9, 12);
    expect(constructionPace(1, { ...plain, trade: 0.1 }, 0).lines).toEqual([]);
    expect(constructionPace(1, terms, 0, 24_000).totalMs).toBe(3240);
  });

  it('stops at a quarter and does not add the ranks', () => {
    const terms = constructionTerms(0.5, 0.3, 4000, 4000, PREFABRICATION);
    expect(constructionPace(3, terms, 100)).toMatchObject({ limited: true, factor: 0.25, hours: 18 });
    expect(constructionPace(2, { ...terms, industry: 0.6, engineer: 0.2 }, 50).factor).toBeCloseTo(0.25704);
    expect(constructionPace(3, { ...plain, rank: 3 }, 0).factor).toBeCloseTo(0.85);
    expect(prefabricationRank([PREFABRICATION[2]])).toBe(0);
  });

  it('keeps the existing council and sale disclosure separate from local studies', () => {
    const publicKeys = ALL_TECH_KEYS.filter(councilNode);
    expect(publicKeys).toHaveLength(39);
    expect(publicKeys).toContain('smelter');
    for (const key of PREFABRICATION) {
      expect(effectiveMask([]).has(key)).toBe(true);
      expect(publicKeys).not.toContain(key);
    }
    expect(publicKeys.some(key => TECH_NODES[key].kind === 'accessory')).toBe(false);
  });

  it('has three common successive studies on exactly the smelter branch', () => {
    expect(PREFABRICATION).toHaveLength(3);
    PREFABRICATION.forEach((key, i) => {
      expect(TECH_NODES[key]).toMatchObject({ tier: i + 2, politics: null, kind: 'study',
        prerequisites: [PREFABRICATION[i - 1] ?? 'smelter'],
        unlockCost: { ore: [24, 60, 120][i], steel_l: [8, 20, 40][i] } });
    });
    const cases = new Set<boolean>();
    for (let i = 0; i < 256; i++) {
      const { available } = planetTechAvailability('round63:wild:' + i);
      cases.add(available.has('smelter'));
      for (const key of PREFABRICATION) expect(available.has(key)).toBe(available.has('smelter'));
    }
    expect(cases.size).toBe(2);
  });
});

describe.each([1, 3600])('conservation at ×%i', scale => {
  const d = day / scale;
  const price = { ore: 47.123459, steel_l: 120.000001 };
  const full = { ...empty, stock: price };
  const quote = (n: number) => constructionPace(3, { ...plain, trade: 0.098, rank: 2 }, n, d);
  it('keeps every gram and its fraction through a change at an odd instant', () => {
    const start = newWork(price, quote(0).totalMs, 'w');
    const first = advanceWorks([start], full, 1319, d);
    const old = first.works[0]!, next = changePace(old, quote(73).totalMs);
    expect(usedGrams(next)).toEqual(usedGrams(old));
    expect(begunGram(next, 'ore')).toBeCloseTo(begunGram(old, 'ore'), 12);
    expect(next.totalMs - next.doneMs).toBe(Math.ceil((1 - 1319 / start.totalMs) * quote(73).totalMs));
    expect(workPerDay(next, d).ore!).toBeGreaterThan(workPerDay(old, d).ore!);
    expect(changePace(next, next.totalMs)).toEqual(next);
    let loop = next;
    for (let i = 0; i < 200; i++) loop = changePace(loop, quote(i % 101).totalMs);
    expect(usedGrams(loop)).toEqual(usedGrams(old));
    const back = changePace(loop, start.totalMs);
    expect(back.doneMs).toBe(1319);
    expect(workPerDay(back, d)).toEqual(workPerDay(old, d));
  });

  it('pays exactly the quoted price even with repeated changes and pauses on a just-full store', () => {
    let w: PacedWork = newWork(price, quote(0).totalMs, 'work');
    let stock = full.stock;
    for (let i = 0; i < 38; i++) {
      const step = advanceWorks([w], { ...empty, stock }, 51 + i, d);
      const built = step.works[0]!;
      w = changePace(built, quote((i * 13) % 101).totalMs);
      expect(usedGrams(w)).toEqual(usedGrams(built));
      expect(abandonReturns(w)).toEqual(abandonReturns(built));
      const pause = advanceWorks([{ ...w, state: 'suspended' }], { ...empty, stock: step.stock }, d, d);
      expect(pause.stock).toEqual(step.stock);
      w = { ...pause.works[0]!, state: 'waiting' };
      stock = pause.stock as typeof stock;
    }
    const last = advanceWorks([w], { ...empty, stock }, w.totalMs - w.doneMs, d);
    expect(workDone(last.works[0]!)).toBe(true);
    expect(usedGrams(last.works[0]!)).toEqual(w.price);
    expect(last.stock.ore).toBeCloseTo(0, 8);
    expect(last.stock.steel_l).toBeCloseTo(0, 8);
  });
});

describe('manual suspension', () => {
  it('does not resume on a delivery or another completion and leaves the next work its goods', () => {
    const a = { ...newWork({ ore: 8 }, 6000, 'old'), state: 'suspended' as const, doneMs: 2000 };
    const b = newWork({ ore: 8 }, 6000, 'next');
    const store = { base: {}, kept: {}, stock: { ore: 8 } };
    expect(serveWorks([a, b], store, 24000).works.map(w => w.state)).toEqual(['suspended', 'running']);
    const after = advanceWorks([a, b], store, day, 24000);
    expect(after.works[0]).toEqual(a);
    expect(after.stock.ore).toBeCloseTo(0);
    expect(after.turns.every(t => t.id === 'next')).toBe(true);
    expect(outlook([a], store, 24000).get('old')).toEqual({ endMs: null, startMs: null, stop: null });
    expect(advanceWorks([a], store, day, 24000).stock.ore).toBe(8);
    expect(abandonReturns(a)).toEqual({ ore: 1.333333 });
  });
});

describe('a retool takes a crew like a construction, O5.46', () => {
  it('starts from 24 h for a retool and 72 h for a generic mine, at any building level', () => {
    expect(FIXED_WORK_HOURS).toEqual({ retool: RETOOL_HOURS, generic: GENERIC_MINE.hours });
    for (const level of [1, 2, 3] as const) {
      expect(constructionPace(level, plain, 0, day, 'retool')).toMatchObject({ normalHours: 24, factor: 1, totalMs: day });
    }
    expect(constructionPace(GENERIC_MINE.level, plain, 0, day, 'generic')).toMatchObject({ normalHours: 72, totalMs: 3 * day });
  });

  it('takes the full crew of the building level', () => {
    for (const level of [1, 2, 3] as const) {
      const crew = WORK_CREWS[level - 1]!;
      expect(constructionPace(level, plain, crew, day, 'retool').factor).toBeCloseTo(0.7);
      expect(constructionPace(level, plain, crew / 2, day, 'retool').factor).toBeCloseTo(0.8);
      expect(constructionPace(level, plain, crew + 9, day, 'retool').factor).toBeCloseTo(0.7);
    }
  });

  it('never goes below a quarter of the normal time', () => {
    const terms = constructionTerms(0.5, 0.3, 4000, 4000, PREFABRICATION);
    expect(constructionPace(1, terms, 20, day, 'retool')).toMatchObject({ limited: true, factor: 0.25, hours: 6 });
    expect(constructionPace(3, terms, 100, day, 'generic')).toMatchObject({ limited: true, factor: 0.25, hours: 18 });
  });

  it('keeps the former time of a government without a crew', () => {
    expect(constructionPace(2, { ...plain, industry: 0.6 }, 0, day, 'retool').totalMs)
      .toBe(Math.round(RETOOL_HOURS * 0.6 * 3_600_000));
  });

  it('does not count again the ranks already studied when the terms were written', () => {
    const rank = (learned: number, studied: number) =>
      constructionTerms(1, 0, 0, 0, PREFABRICATION.slice(0, learned), studied).rank;
    expect([rank(2, 0), rank(2, 2), rank(3, 2), rank(1, 2)]).toEqual([2, 0, 1, 0]);
  });
});

describe.each([1, 3600])('a crew sent half way to a retool at ×%i', scale => {
  const d = day / scale;
  const quote = (n: number) => constructionPace(2, plain, n, d, 'retool').totalMs;
  const store = { stock: {}, kept: {}, base: {} };
  it('keeps what is done, shortens only the rest and reads the same at once or a hundred times', () => {
    const half = advanceWorks([newWork({}, quote(0), 'r')], store, quote(0) / 2, d).works[0]!;
    const crewed = changePace(half, quote(50));
    expect(crewed.totalMs - crewed.doneMs).toBe(Math.ceil((1 - half.doneMs / half.totalMs) * quote(50)));
    const span = crewed.totalMs - crewed.doneMs;
    const once = advanceWorks([crewed], store, span, d);
    let many = [crewed];
    for (let i = 0, spent = 0; i < 100; i++) {
      const step = i === 99 ? span - spent : Math.floor(span / 100);
      spent += step;
      many = advanceWorks(many, store, step, d).works as typeof many;
    }
    expect(workDone(once.works[0]!)).toBe(true);
    expect(many[0]).toEqual(once.works[0]);
  });
});
