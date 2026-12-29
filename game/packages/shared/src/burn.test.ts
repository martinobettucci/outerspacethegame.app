/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 */
/** @verifies docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 */
import { describe, expect, it } from 'vitest';
import {
  advanceWorks, BURN_FUEL_PER_T, BURN_T_PER_DAY, burnable, burnFuel, burnFuels, burnPrice, burnRefusal, burnSmelters,
  burnTotalMs, changePace, computeRates, efficiency, emptyResidents, serveWorks, jobsOptimal, newWork, settleShift, storageBrake, usedGrams,
  workDone, type IndustryState, type PacedWork, type RatesInput, type ResourceBundle, type ResourceId, type WorkStore,
} from './index.js';

const DAY = 86_400_000;
const smelter: IndustryState = {
  key: 'smelter', level: 1, recipe: 'steel_l', buildingId: 'hearth', workforce: 70, runPct: 100, baseBatchesPerDay: 10,
};
const input = (over: Partial<RatesInput> = {}, change: Partial<IndustryState> = {}): RatesInput => ({
  planetMultiplier: 1, population: 0, stocks: { ore: 100, carbon: 100 }, storageCapT: 1000, deposits: {},
  industries: [{ ...smelter, ...change }], ...over,
});
/** The team that gives the bottom of the bell no help: exactly the best crew. */
const best = () => jobsOptimal('smelter', 1, 0) * 0.7;

describe('what a burning costs', () => {
  it('burns 40, 80 and 160 T a day by level and a tenth of it in star fuel', () => {
    expect(BURN_T_PER_DAY).toEqual([40, 80, 160]);
    expect(BURN_FUEL_PER_T).toBe(0.1);
    expect(burnPrice('steel_l', 'fuel_hot', 500)).toEqual({ steel_l: 500, fuel_hot: 50 });
    expect(burnFuel(3)).toBe(0.3);
  });

  it('keeps the reserve of the people and counts whole tonnes only', () => {
    expect(burnable('water', { water: 120.9 }, { water: 20 })).toBe(100);
    expect(burnable('water', { water: 19 }, { water: 20 })).toBe(0);
    expect(burnable('ore', {}, {})).toBe(0);
    // A store read a hair under its whole tonnes.
    expect(burnable('ore', { ore: 3.9999999999999996 }, {})).toBe(4);
  });

  it('offers the other star fuels, the most plentiful first', () => {
    const stock = { fuel_cold: 3, fuel_hot: 40, fuel_gas: 12 };
    expect(burnFuels('steel_l', stock, {})).toEqual(['fuel_hot', 'fuel_gas', 'fuel_cold']);
    expect(burnFuels('fuel_hot', stock, {})).toEqual(['fuel_gas', 'fuel_cold']);
    expect(burnFuels('ore', {}, {})).toEqual(['fuel_cold', 'fuel_hot', 'fuel_gas']);
  });

  it('refuses what is no resource, its own fuel, part of a tonne and more than the free store', () => {
    const order = { resource: 'ore' as ResourceId, fuel: 'fuel_cold' as ResourceId, tonnes: 10, stock: { ore: 30 }, kept: {} };
    expect(burnRefusal(order)).toBeNull();
    expect(burnRefusal({ ...order, resource: 'engine_basic' as ResourceId })).toBe('resource');
    expect(burnRefusal({ ...order, fuel: 'fuel_cells' })).toBe('fuel');
    expect(burnRefusal({ ...order, resource: 'fuel_cold', stock: { fuel_cold: 30 } })).toBe('fuel');
    for (const tonnes of [0, -1, 1.5, Number.NaN, Infinity]) expect(burnRefusal({ ...order, tonnes })).toBe('tonnes');
    expect(burnRefusal({ ...order, tonnes: 31 })).toBe('stock');
    expect(burnRefusal({ ...order, kept: { ore: 25 } })).toBe('stock');
    // Missing fuel is a warning, never a refusal.
    expect(burnRefusal({ ...order, tonnes: 30 })).toBeNull();
  });

  it('offers the highest level first, then the first plot', () => {
    const list = [
      { id: 'b', level: 2, tileIndex: 4 }, { id: 'a', level: 3, tileIndex: 6 }, { id: 'c', level: 3, tileIndex: 2 },
    ];
    expect(burnSmelters(list).map((s) => s.id)).toEqual(['c', 'a', 'b']);
    expect(burnSmelters([])).toEqual([]);
  });
});

describe('a burning smelter', () => {
  const lines = (r: ReturnType<typeof computeRates>) => r.flows.filter((f) => f.source.kind === 'building' && f.source.id === 'hearth');

  it('makes and takes nothing and says how fast its team burns', () => {
    const at = computeRates(input({}, { workforce: best(), burning: true }));
    expect(at.industries[0]).toMatchObject({ effBatchesPerDay: 0, limiting: 'burning', burnPace: 1 });
    expect(lines(at).every((f) => f.tPerDay === 0)).toBe(true);
    expect(at.stockRates.steel_l ?? 0).toBe(0);
    expect(at.stockRates.ore ?? 0).toBe(0);
    // Its lines stay in the account, on their side.
    expect(lines(at).map((f) => f.resource)).toContain('steel_l');
    const idle = computeRates(input({}, { workforce: best() }));
    expect(idle.industries[0]).not.toHaveProperty('burnPace');
    expect(idle.stockRates.steel_l).toBeGreaterThan(0);
  });

  it('slows by the bell of its team and stops with nobody', () => {
    for (const share of [0.1, 0.35, 0.7, 1, 1.6]) {
      const workforce = jobsOptimal('smelter', 1, 0) * share;
      expect(computeRates(input({}, { workforce, burning: true })).industries[0]!.burnPace).toBeCloseTo(efficiency(share), 12);
    }
    expect(computeRates(input({}, { workforce: 0, burning: true })).industries[0]!.burnPace).toBe(0);
  });

  it('counts the team alone: not the full store, the run setting, the governors or the holder', () => {
    const pace = (over: Partial<RatesInput>, change: Partial<IndustryState> = {}) =>
      computeRates(input(over, { workforce: best(), burning: true, ...change })).industries[0]!.burnPace;
    expect(storageBrake(1.2)).toBe(0);
    expect(pace({ storageCapT: 10 })).toBe(1);
    expect(pace({}, { runPct: 0 })).toBe(1);
    expect(pace({ planetMultiplier: 0.5 })).toBe(1);
    expect(pace({}, { postBonus: 0.2 })).toBe(1);
  });

  it('keeps a new mixed team slower, as in production', () => {
    const mixed = { team: { forged: 0.5, vess: 0 } };
    const fresh = computeRates(input(mixed, { workforce: best(), burning: true, staffedDays: 0 })).industries[0]!;
    expect(fresh.burnPace).toBeLessThan(1);
  });

  it('is read by the shift forecast like the server reads it', () => {
    const shift = settleShift({
      world: { planetMultiplier: 1, population: 0, residents: emptyResidents(), stocks: { ore: 100, carbon: 100 }, deposits: {} },
      posts: [{ ...smelter, workforce: best(), burning: true }], services: [], repairs: [],
      storageBaseT: 1000, depotBonusT: 0, actives: 500, assigned: best(), attending: 0,
    });
    expect(shift.rates.industries[0]).toMatchObject({ limiting: 'burning' });
    expect(shift.rates.industries[0]!.burnPace).toBeGreaterThan(0);
  });
});

describe('the clock of a burning', () => {
  it('lasts the tonnes over the pace of its level and team', () => {
    expect(burnTotalMs(80, 1, 1, DAY)).toBe(2 * DAY);
    expect(burnTotalMs(80, 2, 1, DAY)).toBe(DAY);
    expect(burnTotalMs(80, 3, 0.5, DAY)).toBe(DAY);
    expect(burnTotalMs(80, 1, 0, DAY)).toBeNull();
  });

  const burning = (tonnes: number): PacedWork =>
    newWork(burnPrice('ore', 'fuel_cold', tonnes), burnTotalMs(tonnes, 2, 1, DAY)!, 'burn');
  const world = (ore: number, fuel: number): WorkStore => ({ stock: { ore, fuel_cold: fuel }, base: {}, kept: {} });
  const gone = (before: ResourceBundle, after: ResourceBundle, r: ResourceId) => Math.round(((before[r] ?? 0) - (after[r] ?? 0)) * 1e6);

  it('destroys what it takes and a tenth in fuel, and gives nothing', () => {
    const store = world(1000, 100);
    const done = advanceWorks([burning(333)], store, 30 * DAY, DAY);
    expect(workDone(done.works[0]!)).toBe(true);
    expect(gone(store.stock, done.stock, 'ore')).toBe(333e6);
    expect(gone(store.stock, done.stock, 'fuel_cold')).toBe(33.3e6);
    expect(Object.keys(done.stock).sort()).toEqual(['fuel_cold', 'ore']);
  });

  it('takes no gram twice, however late or often it is read', () => {
    let seed = 7;
    const cut = () => { seed = (seed * 48271) % 2147483647; return seed % (DAY / 3) + 1; };
    const store = world(1000, 100);
    const late = advanceWorks([burning(333)], store, 2 * DAY + 123_456, DAY);
    let now: PacedWork[] = [burning(333)], stock = store.stock, at = 0;
    while (at < 2 * DAY + 123_456) {
      const step = Math.min(cut(), 2 * DAY + 123_456 - at);
      const next = advanceWorks(now, { ...store, stock }, step, DAY);
      at += step; now = next.works; stock = next.stock;
    }
    expect(usedGrams(now[0]!)).toEqual(usedGrams(late.works[0]!));
    expect(gone(store.stock, stock, 'ore')).toBe(gone(store.stock, late.stock, 'ore'));
    expect(gone(store.stock, stock, 'fuel_cold')).toBe(gone(store.stock, late.stock, 'fuel_cold'));
  });

  it('burns goods and fuel in step, so a stop leaves the rest in the store', () => {
    let work = burning(700);
    let stock: ResourceBundle = { ore: 1000, fuel_cold: 100 };
    const start = stock;
    for (let n = 0; n < 12; n++) {
      // The team changes on the way: the built share stays.
      work = changePace(work, burnTotalMs(700, 2, 0.3 + (n % 4) * 0.2, DAY)!);
      const next = advanceWorks([work], { stock, base: {}, kept: {} }, 3_777_001, DAY);
      work = next.works[0]!; stock = next.stock;
      const used = usedGrams(work);
      expect(Math.abs(used.fuel_cold! - used.ore! / 10)).toBeLessThanOrEqual(1);
      expect(gone(start, stock, 'ore')).toBe(used.ore);
      expect(gone(start, stock, 'fuel_cold')).toBe(used.fuel_cold);
    }
  });

  it('waits for fuel and starts again by itself', () => {
    const dry = advanceWorks([burning(80)], world(1000, 0), DAY, DAY);
    expect(dry.works[0]).toMatchObject({ state: 'waiting', waitingFor: ['fuel_cold'], doneMs: 0 });
    expect(dry.stock.ore).toBe(1000);
    const fed = advanceWorks(dry.works, { stock: { ...dry.stock, fuel_cold: 100 }, base: {}, kept: {} }, DAY, DAY);
    expect(workDone(fed.works[0]!)).toBe(true);
  });

  it('never takes the reserve of the people', () => {
    const run = advanceWorks([burning(80)], { stock: { ore: 90, fuel_cold: 20 }, base: {}, kept: { ore: 30 } }, 10 * DAY, DAY);
    expect(run.stock.ore).toBeGreaterThanOrEqual(30);
    expect(run.works[0]).toMatchObject({ state: 'waiting', waitingFor: ['ore'] });
  });
});

describe('destroying never takes before building', () => {
  const burn = (over: Partial<PacedWork> = {}): PacedWork =>
    ({ ...newWork(burnPrice('ore', 'fuel_cold', 80), DAY, 'burn'), yields: true, ...over });
  const build: PacedWork = newWork({ ore: 40 }, DAY, 'build');

  it('is the first to wait when the store runs short, whatever their order', () => {
    const world = { stock: { ore: 2, fuel_cold: 100 }, base: { ore: 40 }, kept: {} };
    expect(serveWorks([burn(), build], world, DAY).works.map((w) => `${w.id} ${w.state}`)).toEqual(['burn waiting', 'build running']);
    expect(serveWorks([build, burn()], world, DAY).works.map((w) => w.state)).toEqual(['running', 'waiting']);
    const run = advanceWorks([burn(), build], world, DAY, DAY);
    expect(usedGrams(run.works[1]!).ore).toBe(40e6);
    expect(usedGrams(run.works[0]!).ore).toBe(0);
    expect(run.turns.find((t) => t.id === 'build' && t.turn === 'finished')?.atMs).toBe(DAY);
  });

  it('takes nothing while it is blocked, and says of no good that it waits for it', () => {
    const served = serveWorks([burn({ blocked: true })], { stock: { ore: 100, fuel_cold: 100 }, base: {}, kept: {} }, DAY);
    expect(served.works[0]).toMatchObject({ state: 'waiting', waitingFor: [], doneMs: 0 });
    expect(served.rates).toEqual({});
  });
});
