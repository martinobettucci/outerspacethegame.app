/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 */
/** @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/BALANCE_LOG.md Round 43 */
/** @verifies docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/BALANCE_LOG.md Round 43 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 */
import { describe, expect, it } from 'vitest';
import { BUILDINGS } from './buildings.js';
import { COLONIZER_ITEM_KEY } from './colonization.js';
import { berthlessExit, canAcceptLanding, nextBerthUpgrade, yardExitOf } from './docks.js';
import { HOME_RESERVE_WARNING_DAYS, foundingSupplies, homeAfterLaunch, isExpedition, stockRunway, shareFoundingSupplies, takenLines } from './founding.js';
import { residentsOf } from './residents.js';
import { PEOPLE_NEEDS } from './crewSupplies.js';
import { COLONY_MIN_SETTLERS, COLONY_SEED_STOCK } from './recipes.js';
import { HULLS } from './ships.js';

const { food_2: food, water, oxygen } = COLONY_SEED_STOCK as Record<string, number>;

describe('founding supplies', () => {
  it('takes exactly the seed stock of the game book', () => {
    const { draw, lines } = foundingSupplies({ food_2: 100, water: 100, oxygen: 100 });
    expect(draw).toEqual({ food_2: 12, water: 12, oxygen: 8 });
    expect(lines.map((line) => line.missing)).toEqual([0, 0, 0]);
  });

  it('completes the fine food with staple rations, then with cultured meals', () => {
    const { draw } = foundingSupplies({ food_1: 8, food_2: 4, food_3: 50, water, oxygen });
    expect(draw).toEqual({ food_1: 8, food_2: 4, food_3: (food! - 4 - 6) / 0.5, water, oxygen });
  });

  it('names what is missing on each line and never offers a partial load', () => {
    const { draw, lines } = foundingSupplies({ food_1: 8, food_2: 4, water: water! - 0.5 });
    expect(draw).toBeNull();
    expect(Object.fromEntries(lines.map((line) => [line.key, line.missing])))
      .toEqual({ food: food! - 10, water: 0.5, oxygen });
  });

  it('counts one load per expedition', () => {
    const pair = { food_2: 2 * food!, water: 2 * water!, oxygen: 2 * oxygen! };
    expect(foundingSupplies({ ...pair, food_2: pair.food_2 - 1 }, 2).draw).toBeNull();
    expect(foundingSupplies(pair, 2).draw).toEqual(pair);
  });

  it('recognises an expedition by its hull, its colonizer and its settlers', () => {
    const ship = { category: 'civil', size: 'm', items: [COLONIZER_ITEM_KEY], settlers: COLONY_MIN_SETTLERS };
    expect(isExpedition(ship)).toBe(true);
    expect(isExpedition({ ...ship, settlers: COLONY_MIN_SETTLERS - 1 })).toBe(false);
    expect(isExpedition({ ...ship, items: [] })).toBe(false);
    expect(isExpedition({ ...ship, size: 's' })).toBe(false);
    expect(isExpedition({ ...ship, category: 'cargo' })).toBe(false);
  });
});

describe('founding supplies of several expeditions', () => {
  const people = (vess: number) => residentsOf({ children: 0, actives: 250, seniors: 0 }, { vess: { actives: vess } });
  const humans = people(0), vessAboard = people(250);
  const summed = (parts: readonly object[]) => parts.reduce<Record<string, number>>((sum, part) => {
    for (const [good, tons] of Object.entries(part) as [string, number][]) sum[good] = (sum[good] ?? 0) + tons;
    return sum;
  }, {});

  it('serves each people its fine food first and hands out exactly what left the world', () => {
    const groups = [humans, vessAboard];
    const { draw } = foundingSupplies({ food_1: 8, food_3: 21.6, water: 100, oxygen: 100 }, groups);
    const parts = shareFoundingSupplies(draw!, groups);
    expect(parts[1]!.food_3).toBeCloseTo(9.6, 9);
    expect(parts[1]!.food_1).toBeUndefined();
    expect(parts[0]!.food_1).toBeCloseTo(8, 9);
    // The last six tonnes of meals weigh twelve tonnes of cultured meals.
    expect(parts[0]!.food_3).toBeCloseTo(12, 9);
    for (const [good, tons] of Object.entries(draw!)) expect(summed(parts)[good]).toBeCloseTo(tons, 9);
  });

  it('shares staple rations by what each group still lacks', () => {
    const groups = [vessAboard, humans, people(100)];
    const { draw } = foundingSupplies({ food_1: 200, food_3: 12, water: 200, oxygen: 200, fuel_cells: 1 }, groups);
    const parts = shareFoundingSupplies(draw!, groups);
    for (const [good, tons] of Object.entries(draw!)) expect(summed(parts)[good]).toBeCloseTo(tons, 9);
    for (const part of parts) for (const tons of Object.values(part)) expect(tons).toBeGreaterThan(0);
    expect(parts[1]!.food_3).toBeUndefined();
    expect(parts[1]!.food_1).toBeCloseTo(12 / 0.75, 9);
    expect(parts[0]!.food_3! / parts[2]!.food_3!).toBeCloseTo(2.5, 9);
  });

  it('gives a lone ship the whole draw, and two equal ships a half each', () => {
    const { draw } = foundingSupplies({ food_1: 40, food_2: 12, water: 100, oxygen: 100 }, 2);
    expect(shareFoundingSupplies(draw!, [humans, humans]))
      .toEqual([{ food_1: 8, food_2: 6, water: 12, oxygen: 8 }, { food_1: 8, food_2: 6, water: 12, oxygen: 8 }]);
    const alone = foundingSupplies({ food_1: 7, food_3: 90, water: 90, oxygen: 90 }, [people(100)]).draw!;
    expect(shareFoundingSupplies(alone, [people(100)])).toEqual([alone]);
  });
});

describe('what a launch leaves at home', () => {
  const line = (amount: number, ratePerDay: number) => ({ amount, ratePerDay });
  /** Every line holds one day more than the margin once the load is aboard. */
  const days = HOME_RESERVE_WARNING_DAYS + 1;
  const table = { needs: { human: 1, vess: 0 }, arrivals: {} };
  const safe = { table, stock: { food_2: line(food! + days, -1), water: line(water! + days, -1), oxygen: line(oxygen! + days, -1) }, breathes: true };

  it('reads the days before a stock is empty, and none for a stock that holds', () => {
    expect(stockRunway(10, -2)).toBe(5);
    expect(stockRunway(0, -2)).toBe(0);
    expect(stockRunway(10, 0)).toBeNull();
    expect(stockRunway(0, 3)).toBeNull();
  });

  it('says nothing when each reserve outlasts the margin or does not fall', () => {
    expect(homeAfterLaunch(safe, { expeditions: 1 })).toEqual([]);
    expect(homeAfterLaunch({ ...safe, stock: { ...safe.stock, water: line(water! + 0.5, 0.2) } }, { expeditions: 1 })).toEqual([]);
  });

  it('names each reserve that the load brings under the margin, with what stays and how long', () => {
    const short = homeAfterLaunch({ breathes: true, table: { needs: { human: 0.5, vess: 0 }, arrivals: {} }, stock: {
      food_2: line(food! + 4, -0.5), water: line(water!, -1), oxygen: line(oxygen! + days, -1),
    } }, { expeditions: 1 });
    expect(short).toEqual([{ key: 'food', left: 4, days: 8 }, { key: 'water', left: 0, days: 0 }]);
  });

  it('counts a finite school bill once and keeps the ordinary reserve when a cargo leaves', () => {
    const training = { charged: { food_2: 1 }, kept: { food_2: 3 }, cellsPerDay: 0 };
    const after = (left: number) => homeAfterLaunch({
      breathes: false, table: { needs: { human: 1, vess: 0 }, arrivals: {}, training },
      stock: { food_2: line(food! + left, -2), water: line(water! + days, -1), oxygen: line(oxygen! + days, -1) },
    }, { expeditions: 1 });
    expect(after(15)).toEqual([]);
    expect(after(14)).toEqual([{ key: 'food', left: 14, days: 13 }]);
    expect(after(3)).toEqual([{ key: 'food', left: 3, days: 3 }]);
  });

  it('counts every expedition of the departure', () => {
    const pair = { breathes: true, table, stock: { food_2: line(2 * food! + days, -1), water: line(2 * water! + 3, -1), oxygen: line(2 * oxygen! + days, -1) } };
    expect(homeAfterLaunch(pair, { expeditions: 1 })).toEqual([]);
    expect(homeAfterLaunch(pair, { expeditions: 2 }).map((low) => low.key)).toEqual(['water']);
  });

  it('leaves the air out where the residents breathe the sky', () => {
    const thin = { ...safe.stock, oxygen: line(oxygen!, -1) };
    expect(homeAfterLaunch({ table, stock: thin, breathes: true }, { expeditions: 1 }).map((low) => low.key)).toEqual(['oxygen']);
    expect(homeAfterLaunch({ table, stock: thin, breathes: false }, { expeditions: 1 })).toEqual([]);
  });

  it('warns about fuel only when this launch empties the port or shortens a falling reserve', () => {
    const port = (amount: number, rate = 0) => ({ breathes: false, table, stock: { fuel_cold: line(amount, rate) } });
    const taking = (tons: number) => ({ expeditions: 0, fuel: { cold: tons } });
    expect(homeAfterLaunch(port(80), taking(80))).toEqual([{ key: 'fuel', fuelType: 'cold', left: 0, days: null }]);
    expect(homeAfterLaunch(port(80), taking(30))).toEqual([]);
    expect(homeAfterLaunch(port(80, -10), taking(30))).toEqual([{ key: 'fuel', fuelType: 'cold', left: 50, days: 5 }]);
    expect(homeAfterLaunch(port(0), taking(0))).toEqual([]);
  });

  it('never judges a load that the stock cannot give', () => {
    expect(homeAfterLaunch({ breathes: true, table, stock: { food_2: line(food! - 1, -1) } }, { expeditions: 1 })).toEqual([]);
  });
});

describe('leaving the yard', () => {
  const full = { s: null, m: null, l: null } as const;
  it('keeps the exceptions of the game book', () => {
    expect(berthlessExit('combat', 'l')).toBe('orbit');
    expect(berthlessExit('combat', 's')).toBe('field');
    expect(berthlessExit('civil', 'm')).toBe('deployment');
    for (const [category, size] of [['cargo', 's'], ['cargo', 'm'], ['civil', 's'], ['civil', 'l'], ['combat', 'm']] as const)
      expect(berthlessExit(category, size)).toBeNull();
  });

  it('announces the berth, the private place or the refusal', () => {
    expect(yardExitOf('cargo', 's', { s: 'berth', m: 'vault', l: null })).toBe('berth');
    expect(yardExitOf('cargo', 'm', { s: 'berth', m: 'vault', l: null })).toBe('vault');
    expect(yardExitOf('cargo', 'l', { s: 'berth', m: 'vault', l: null })).toBe('none');
    expect(yardExitOf('civil', 'm', full)).toBe('deployment');
  });

  it('gives the deployment berth of a medium hull no place in a small port', () => {
    const port = [{ level: 1, reservedForSelf: 0 }];
    const ark = { size: 'm' as const, isOwner: true }, small = { size: 's' as const, isOwner: true };
    expect(canAcceptLanding(port, [ark, small], small).ok).toBe(true);
    expect(canAcceptLanding(port, [ark, small, small], small).ok).toBe(false);
    // A port with a medium berth counts the hull that stands on it.
    expect(canAcceptLanding([{ level: 2, reservedForSelf: 0 }], [ark, ark], ark).ok).toBe(false);
  });

  it('keeps the small berths open when more medium hulls wait than a port can dock', () => {
    const port = [{ level: 2, reservedForSelf: 0 }];
    const ark = { size: 'm' as const, isOwner: true }, small = { size: 's' as const, isOwner: true };
    const visitor = { size: 's' as const, isOwner: false };
    const arks = [ark, ark, ark];
    expect(canAcceptLanding(port, arks, small).ok).toBe(true);
    expect(canAcceptLanding(port, arks, visitor).ok).toBe(true);
    expect(canAcceptLanding(port, [...arks, small, small], small).ok).toBe(false);
    expect(canAcceptLanding(port, arks, ark).ok).toBe(false);
    // Hulls of a guest never wait on a deployment berth.
    expect(canAcceptLanding(port, [ark, { size: 'm', isOwner: false }, ark], small).ok).toBe(true);
    // A large hull still finds its own berth, and only a free one.
    const large = { size: 'l' as const, isOwner: true };
    expect(canAcceptLanding([{ level: 3, reservedForSelf: 0 }], arks, large).ok).toBe(true);
    expect(canAcceptLanding([{ level: 3, reservedForSelf: 0 }], [...arks, ark, ark], large).ok).toBe(false);
  });

  it('names the next berth upgrade only within the reach of the world', () => {
    expect(nextBerthUpgrade(0, 3)).toBeNull();
    expect(nextBerthUpgrade(1, 1)).toBeNull();
    expect(nextBerthUpgrade(1, 3)).toEqual({ level: 2, size: 'm' });
    expect(nextBerthUpgrade(2, 3)).toEqual({ level: 3, size: 'l' });
    expect(nextBerthUpgrade(3, 3)).toBeNull();
  });
});

describe('the first shipyard is within reach of a founding world', () => {
  it('asks half of its former price, for the plans and for the site', () => {
    expect(BUILDINGS.shipyard.unlockCost).toEqual({ ore: 75, steel_l: 40, fuel_cells: 10 });
    expect(BUILDINGS.shipyard.placementCost).toEqual({ ore: 38, steel_l: 20, fuel_cells: 5 });
  });

  it('keeps the price of its two improvements and of the first founding hull', () => {
    expect(BUILDINGS.shipyard.levelUpCost).toEqual([
      { ore: 225, steel_l: 120, fuel_cells: 30 },
      { steel_l: 400, steel_h: 100, fuel_cells: 50 },
    ]);
    expect(HULLS.civil_m.buildCost).toEqual({ steel_l: 110, fuel_cells: 30 });
  });
});

/** A founding group of 200, of one people or shared between peoples. */
const party = (forged: number, vess: number) =>
  residentsOf({ children: 0, actives: 200, seniors: 0 }, { forged: { actives: forged }, vess: { actives: vess } });

describe('the founding load of each people', () => {
  const plenty = { food_1: 100, food_2: 100, food_3: 100, fuel_cells: 100, water: 100, oxygen: 100 };
  const load = (group: ReturnType<typeof party>) => Object.fromEntries(
    foundingSupplies(plenty, [group]).lines.map((line) => [line.key, +line.tons.toFixed(6)]));
  /** Days that a line lasts 200 heads of one people. */
  const days = (tons: number, perHead: number) => +(tons / (200 * perHead)).toFixed(6);

  it('keeps the days of the load measured for humans', () => {
    const human = load(party(0, 0)), forged = load(party(200, 0)), vess = load(party(0, 200));
    expect(human).toEqual({ food: 12, water: 12, oxygen: 8 });
    expect(forged).toEqual({ cells: 3, water: 3.6 });
    expect(vess).toEqual({ food: 9.6, water: 9.6, oxygen: 4 });
    const need = PEOPLE_NEEDS;
    for (const meals of [days(human.food!, need.human.food), days(forged.cells!, need.forged.cells), days(vess.food!, need.vess.food)])
      expect(meals).toBe(60);
    for (const water of [days(human.water!, need.human.water), days(forged.water!, need.forged.water), days(vess.water!, need.vess.water)])
      expect(water).toBe(60);
    expect(days(vess.oxygen!, need.vess.oxygen)).toBe(days(human.oxygen!, need.human.oxygen));
  });

  it('keeps the same days with staple rations, which weigh a third more', () => {
    const { lines, draw } = foundingSupplies({ ...plenty, food_2: 0, food_3: 0 }, [party(0, 100)]);
    expect(lines[0]).toMatchObject({ key: 'food', tons: expect.closeTo(10.8, 9), missing: 0 });
    expect(draw!.food_1).toBeCloseTo(10.8 / 0.75, 9);
  });
});

describe('what a launch leaves at home, people by people', () => {
  const line = (amount: number, ratePerDay: number) => ({ amount, ratePerDay });
  /** A home of mixed residents: every reserve falls, and none is wide. */
  const home = (stock: Record<string, number>) => ({ breathes: true, table: { needs: { human: 0.5, vess: 0.25 }, arrivals: {} },
    stock: Object.fromEntries(Object.entries(stock).map(([key, amount]) => [key, line(amount, -0.5)])) });
  const read = (stock: Record<string, number>, ...groups: ReturnType<typeof party>[]) =>
    homeAfterLaunch(home(stock), { expeditions: groups }).map(({ key, left, days }) => [key, +left.toFixed(6), days === null ? null : +days.toFixed(6)]);

  it('reads the cells and the water of a Forged expedition, and neither food nor air', () => {
    expect(read({ food_1: 1, fuel_cells: 5, water: 40, oxygen: 1 }, party(200, 0))).toEqual([['cells', 2, 4]]);
    expect(read({ fuel_cells: 40, water: 6 }, party(200, 0))).toEqual([['water', 2.4, 4.8]]);
  });

  it('says that the cells are gone when the travellers take the last ones', () => {
    expect(read({ fuel_cells: 1, water: 40 }, party(200, 0))).toEqual([['cells', 0, 0]]);
  });

  it('counts the food left in real meals, for those who stay', () => {
    // 2.4 T of cultured meals and 3 T of staple rations: the humans finish the second first,
    // then share the cultured meals, worth half for them.
    expect(read({ food_1: 3, food_3: 12, water: 40, oxygen: 40 }, party(0, 200))).toEqual([['food', 4.14, 5.52]]);
    expect(read({ food_1: 40, food_2: 12, food_3: 9.6, water: 40, oxygen: 40 }, party(0, 200))).toEqual([]);
  });

  it('adds up every people of a mixed departure', () => {
    // Half humans, a quarter Forged, a quarter Vess: 6 T and 2.4 T of meals, 0.75 T cells, 9.3 T water, 5 T air.
    expect(read({ food_2: 12, food_3: 5, fuel_cells: 1.75, water: 12, oxygen: 10 }, party(50, 50)))
      .toEqual([['food', 8.4, 11.2], ['cells', 1, 2], ['water', 2.7, 5.4], ['oxygen', 5, 10]]);
    // The same stock holds for humans alone: no line of cells.
    expect(read({ food_2: 40, food_3: 5, fuel_cells: 1.75, water: 40, oxygen: 40 }, party(0, 0))).toEqual([]);
  });

  it('says nothing of a good that the residents at home do not use', () => {
    const idle = { breathes: true, table: { needs: { human: 0, vess: 0 }, arrivals: {} }, stock: { fuel_cells: line(3, 0), water: line(40, -0.5) } };
    expect(homeAfterLaunch(idle, { expeditions: [party(200, 0)] })).toEqual([]);
  });
});

/** @verifies docs/BACKLOG.md#O6-49 | docs/DAT.md §14.98 */
describe('the lines that each expedition takes', () => {
  const plenty = { food_1: 100, food_2: 100, food_3: 100, fuel_cells: 100, water: 100, oxygen: 100 };
  const lines = (stock: Record<string, number>, groups: ReturnType<typeof party>[]) => {
    const { draw } = foundingSupplies(stock, groups);
    return shareFoundingSupplies(draw!, groups).map((part, i) =>
      takenLines(part, groups[i]!).map(({ key, tons }) => [key, +tons.toFixed(6)]));
  };

  it('names the human load for humans', () => {
    expect(lines(plenty, [party(0, 0)])).toEqual([[['food', 12], ['water', 12], ['oxygen', 8]]]);
  });

  it('names every good of one mixed group', () => {
    expect(lines(plenty, [party(50, 50)]))
      .toEqual([[['food', 8.4], ['cells', 0.75], ['water', 9.3], ['oxygen', 5]]]);
  });

  it('halves cultured meals that suffice for one expedition only', () => {
    const groups = [party(0, 200), party(0, 200)];
    const { draw } = foundingSupplies({ ...plenty, food_3: 9.6 }, groups);
    for (const [i, part] of shareFoundingSupplies(draw!, groups).entries()) {
      expect(part.food_3).toBeCloseTo(4.8, 9);
      expect(part.food_1).toBeCloseTo(4.8 / 0.75, 9);
      expect(takenLines(part, groups[i]!)[0]).toMatchObject({ key: 'food', tons: expect.closeTo(9.6, 9) });
    }
  });
});
