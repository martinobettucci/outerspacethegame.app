/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/BALANCE_LOG.md Round 62 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/BALANCE_LOG.md Round 62 */
import { describe, expect, it } from 'vitest';
import {
  BASIC_RESOURCES, GENERIC_MINE, RECIPES, TRACE_MINING_T_PER_DAY, abandonReturns, advanceWorks, computeRates,
  draftShift, efficiency, emptyResidents, firstMineShortfall, gatherFlows, hasOreIncome, jobsOptimal,
  crewNeeded, linkGroundSites, openingCrews, runsAlone, newWork, outlook, settleShift, storageBrake, titleTerm, term, recipeName, refusals, type ShiftInput,
  type IndustryState, type RatesInput,
} from './index.js';

const mine: IndustryState = {
  key: 'mine', level: 3, recipe: 'generic_mine', buildingId: 'ring',
  workforce: 0, runPct: 100, baseBatchesPerDay: 40,
};
const rates = (input: Partial<RatesInput> = {}, change: Partial<IndustryState> = {}) => computeRates({
  planetMultiplier: 1, population: 0, stocks: {}, storageCapT: 1000,
  deposits: { ore: 500, silicon: 0, crystal_hot: 700 }, industries: [{ ...mine, ...change }], ...input,
});
const made = (r: ReturnType<typeof rates>) => r.flows.filter(f => f.source.kind === 'building' && f.source.id === 'ring');

describe('one Autonomous Generic Mine', () => {
  it('gives every basic good together, including dry, rich and absent seams, never crystal', () => {
    const r = rates();
    expect(made(r)).toHaveLength(12);
    expect(made(r).map(f => f.resource).sort()).toEqual([...BASIC_RESOURCES].sort());
    for (const f of made(r)) {
      expect(f.made).toBe(true);
      expect(f.tPerDay).toBe(2);
      expect(r.stockRates[f.resource]).toBe(2);
    }
    expect(r.depositRates).toEqual({});
    expect(r.industries[0]).toMatchObject({ effBatchesPerDay: 24, limiting: 'ok', workforceU: 0 });
    expect(RECIPES).not.toHaveProperty(mine.recipe);
  });

  it.each([0, 0.001, 1, 70, 87.5, 125, 175, 200, 250, 350])('ignores a stale allocation of %s without changing ordinary mines', workforce => {
    const normal = rates({}, { workforce, recipe: 'extract:ore' }).industries[0]!;
    expect(normal.workforceU).toBe(workforce / 250);
    expect(normal.effBatchesPerDay).toBeCloseTo(workforce ? 40 * efficiency(workforce / 250) : 0, 12);
    const basket = rates({}, { workforce });
    expect(basket.industries[0]).toMatchObject({ workforceU: 0, limiting: 'ok', effBatchesPerDay: 24 });
    const ledger = gatherFlows(basket.flows);
    for (const resource of BASIC_RESOURCES) expect(ledger[resource]?.made[0]?.tPerDay).toBe(2);
    expect(basket.depositRates).toEqual({});
    expect(rates({}, { workforce, recipe: 'extract:gold' }).industries[0]!.effBatchesPerDay).toBe(workforce ? 2 : 0);
  });

  it.each([['en', 'Autonomous Generic Mine'], ['fr', 'Mine générique autonome']] as const)(
    'uses the same name for ledgers, orders and refusals in %s', (lang, name) => {
      for (const label of [term, titleTerm, recipeName]) expect(label(lang, mine.recipe)).toBe(name);
      for (const note of [refusals.notices.genericMineTaken, refusals.notices.alreadyGenericMine,
        refusals.notices.autonomousMine]) expect(note[lang]).toContain(name);
      expect(refusals.notices.autonomousMine[lang]).toBe(lang === 'fr'
        ? 'Vous ne pouvez pas affecter d’équipe à la ' + name + '.'
        : 'You cannot assign a crew to the ' + name + '.');
    });

  it('reserves no jobs, opening crew, control point or garrison for the automatic site', () => {
    expect(runsAlone('mine', mine.recipe)).toBe(true);
    expect(runsAlone('mine', 'extract:ore')).toBe(false);
    expect(jobsOptimal('mine', 3, 8000, mine.recipe)).toBe(0);
    expect(crewNeeded('mine', 3, 8000, mine.recipe)).toBe(0);
    expect(openingCrews(['mine', 'mine'], 8000, 350, [3, 3], [mine.recipe, 'extract:ore'])).toEqual([0, 350]);
    const site = { key: 'mine', level: 3, status: 'active' } as const;
    const linked = linkGroundSites([{ ...site, id: 'a', recipe: mine.recipe },
      { ...site, id: 'b', recipe: 'extract:ore' }], ['gun']);
    expect(linked.map(s => s.guns)).toEqual([undefined, ['gun']]);
  });

  it('keeps producing during class and standby, and drafts only the pace', () => {
    const residents = emptyResidents();
    residents.forged.actives = 175;
    const shift: ShiftInput = {
      posts: [mine], services: [], repairs: [], assigned: 0, actives: 175,
      attending: 0, storageBaseT: 1000, depotBonusT: 0,
      world: { population: 175, residents, planetMultiplier: 1, stocks: { water: 10, silicon: 10 }, deposits: {} },
    };
    const actual = (input: ShiftInput) => settleShift(input).rates.industries[0]!;
    expect(settleShift(shift).awake).toBe(0);
    expect(actual(shift)).toMatchObject({ limiting: 'ok', effBatchesPerDay: 24 });
    expect(actual({ ...shift, attending: 175, assigned: 175 })).toEqual(actual(shift));
    expect(actual({ ...shift, actives: 0 })).toEqual(actual(shift));
    const draft = { buildingId: 'ring', workforce: 175, runPct: 50 };
    for (const input of [shift, { ...shift, posts: [] }]) {
      const proposed = draftShift(input, draft, mine);
      expect(proposed.assigned).toBe(0);
      expect(proposed.posts[0]?.workforce).toBe(0);
      expect(actual(proposed)).toMatchObject({ limiting: 'ok', effBatchesPerDay: 12 });
    }
    expect(actual(shift).effBatchesPerDay).toBe(24);
  });

  it('runs alongside both sky generators while an ordinary unstaffed smelter stays idle', () => {
    const mill = { ...mine, buildingId: 'mill', key: 'smelter', recipe: 'steel_l' };
    const r = rates({ industries: [mine, mill], generation: {
      sky: { weather: 'clear', sunMinutes: 720, windSpeed: 1 },
      sites: [{ buildingId: 'sun', level: 1, key: 'solar_field', stop: null },
        { buildingId: 'wind', level: 1, key: 'wind_turbine', stop: null }],
    } });
    expect(r.industries[0]).toMatchObject({ limiting: 'ok', effBatchesPerDay: 24 });
    expect(r.industries[1]).toMatchObject({ limiting: 'no_team', effBatchesPerDay: 0 });
    expect(made(r)).toHaveLength(BASIC_RESOURCES.length);
    expect(made(r).every(f => f.tPerDay === 2)).toBe(true);
    expect(gatherFlows(r.flows).fuel_cells?.made.map(f => f.tPerDay)).toEqual([0.25, 0.25]);
    for (const runPct of [0, 100]) {
      const idle = rates({ stocks: { ore: 1000 } }, { runPct, postBonus: 0.12 });
      expect(idle.industries[0]?.limiting).toBe('storage_full');
      expect(made(idle)).toHaveLength(12);
      expect(made(idle).every(f => !f.tPerDay)).toBe(true);
    }
  });

  it.each([0, 1, 25, 50, 100, 120])('applies run (%s) and pooled storage once, with no bonuses', runPct => {
    const r = rates({ planetMultiplier: 1.4, stocks: { ore: 600 }, pooledT: 250, team: { vess: 1, forged: 0 } },
      { workforce: 125, staffedDays: 99, postBonus: 0.25, runPct });
    const daily = TRACE_MINING_T_PER_DAY * Math.min(1, runPct / 100) * storageBrake(0.85);
    expect(made(r)).toHaveLength(12);
    for (const f of made(r)) expect(f.tPerDay).toBeCloseTo(daily, 12);
    expect(r.industries[0]!.effBatchesPerDay).toBeCloseTo(12 * daily, 12);
    expect(r.industries[0]!.limiting).toBe(runPct ? 'storage_brake' : 'paused');
    expect(r.depositRates).toEqual({});
  });

  it('caps each outlet at the trace rate, stops at capacity, on a sealed or artificial world and on invalid hosts', () => {
    expect(rates({ planetMultiplier: 0.5 }).industries[0]!.effBatchesPerDay).toBe(24);
    for (const r of [rates({ artificial: true }), rates({ planetMultiplier: 0 }), rates({ stocks: { ore: 1000 } }),
      rates({}, { level: 2 }), rates({}, { key: 'crystal_extractor' })]) {
      expect(made(r).some(f => f.tPerDay !== 0)).toBe(false);
      expect(r.depositRates).toEqual({});
    }
  });

  it('shares the stock with the real extractor and feeds a consumer immediately, conserving every good', () => {
    const ore = { ...mine, workforce: 175, buildingId: 'shaft', recipe: 'extract:ore' };
    const plant = { ...mine, workforce: 175, buildingId: 'mill', key: 'smelter', recipe: 'steel_l' };
    const r = rates({ industries: [mine, ore, plant] });
    expect(r.depositRates).toEqual({ ore: -40 });
    expect(r.stockRates.steel_l).toBeCloseTo(2);
    expect(r.stockRates.carbon).toBeCloseTo(0);
    expect(r.stockRates.ore).toBeCloseTo(38);
    for (const [resource, net] of Object.entries(r.stockRates)) {
      const accounted = r.flows.filter(f => f.resource === resource)
        .reduce((sum, f) => sum + (f.made ? 1 : -1) * f.tPerDay, 0);
      expect(accounted, resource).toBeCloseTo(net!, 10);
    }
  });

  it('recognises current and future ore without claiming the original deposit', () => {
    const world = { id: 'one', tiles: 2, buildings: [{ status: 'active', recipe: mine.recipe }],
      stock: { ore: { amount: 8 } }, deposits: [], tech: { unlocked: ['mine'] } };
    expect(hasOreIncome(world)).toBe(true);
    expect(firstMineShortfall(world, { oreT: 8 }, false)).toBeNull();
    expect(hasOreIncome({ buildings: [{ status: 'demolishing', recipe: mine.recipe }] })).toBe(false);
    const work = newWork({ ore: 48 }, 72000, 'paid');
    const pending = { ...world, worksStore: { queue: [work] }, buildings: [
      { status: 'constructing', recipe: 'extract:silicon', works: { kind: 'generic', id: work.id } },
    ] };
    expect(hasOreIncome(pending)).toBe(true);
    expect(firstMineShortfall(pending, { oreT: 1 }, false)).toMatchObject({ underWay: true, needsT: 48 });
  });
});

describe('Rounds 62 and 84', () => {
  it.each([1, 3600])('pays to the gram or waits, at clock speed %s', speed => {
    const day = 86_400_000 / speed;
    expect(GENERIC_MINE).toMatchObject({ recipe: mine.recipe, level: 3, limit: 1, hours: 72,
      cost: { ore: 48, carbon: 24, silicon: 24 } });
    const { cost, hours } = GENERIC_MINE;
    const days = hours / 24, work = newWork(cost, days * day, 'mine');
    const stock = { stock: cost, base: {}, kept: {} };
    expect(advanceWorks([work], stock, day, day).stock).toEqual({ ore: 32, carbon: 16, silicon: 16 });
    const midway = advanceWorks([work], stock, days * day / 2, day);
    expect(midway.stock).toEqual({ ore: 24, carbon: 12, silicon: 12 });
    expect(abandonReturns(midway.works[0]!)).toEqual({ ore: 12, carbon: 6, silicon: 6 });
    expect(advanceWorks([work], stock, days * day, day).stock).toEqual({ ore: 0, carbon: 0, silicon: 0 });
    expect(outlook([work], { ...stock, stock: {} }, day).get('mine')!.endMs).toBeNull();
    for (const silicon of [0, 12, 24]) {
      const preview = outlook([work], { ...stock, stock: { ...cost, silicon }, base: { silicon: 2 } }, day);
      expect(preview.get('mine')!.endMs).toBe(day * Math.max(days, (cost.silicon - silicon) / 2));
    }
    const daily = rates().industries[0]!.effBatchesPerDay;
    expect(jobsOptimal('mine', GENERIC_MINE.level, 1000)).toBe(250);
    expect(days + Object.values(cost).reduce((sum, n) => sum + n, 0) / daily).toBe(7);
    expect(days + Math.max(...Object.values(cost)) / TRACE_MINING_T_PER_DAY).toBe(27);
    expect(daily).toBeLessThan(40);
  });
});
