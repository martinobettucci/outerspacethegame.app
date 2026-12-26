/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 */
import { describe, expect, it } from 'vitest';
import { COLONIZER_ITEM_KEY } from './colonization.js';
import { berthlessExit, canAcceptLanding, nextBerthUpgrade, yardExitOf } from './docks.js';
import { foundingSupplies, isExpedition, shareFoundingSupplies } from './founding.js';
import { residentsOf } from './residents.js';
import { COLONY_MIN_SETTLERS, COLONY_SEED_STOCK } from './recipes.js';

const { food_1: food, water, oxygen } = COLONY_SEED_STOCK as Record<string, number>;

describe('founding supplies', () => {
  it('takes exactly the seed stock of the game book', () => {
    const { draw, lines } = foundingSupplies({ food_1: 100, water: 100, oxygen: 100 });
    expect(draw).toEqual({ food_1: 30, water: 30, oxygen: 20 });
    expect(lines.map((line) => line.missing)).toEqual([0, 0, 0]);
  });

  it('completes the food with richer meals, the simplest first', () => {
    const { draw } = foundingSupplies({ food_1: 12, food_2: 8, food_3: 50, water, oxygen });
    expect(draw).toEqual({ food_1: 12, food_2: 8, food_3: food! - 20, water, oxygen });
  });

  it('names what is missing on each line and never offers a partial load', () => {
    const { draw, lines } = foundingSupplies({ food_1: 10, water: 29.5 });
    expect(draw).toBeNull();
    expect(Object.fromEntries(lines.map((line) => [line.key, line.missing])))
      .toEqual({ food: 20, water: 0.5, oxygen: 20 });
  });

  it('counts one load per expedition', () => {
    expect(foundingSupplies({ food_1: 59, water: 60, oxygen: 40 }, 2).draw).toBeNull();
    expect(foundingSupplies({ food_1: 60, water: 60, oxygen: 40 }, 2).draw)
      .toEqual({ food_1: 60, water: 60, oxygen: 40 });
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

  it('serves the Vess their meals first and hands out exactly what left the world', () => {
    // Food_1 is short of the human ship, food_3 covers the rest and the Vess, no silicon.
    const groups = [humans, vessAboard];
    const { draw } = foundingSupplies({ food_1: 10, food_3: 44, water: 100, oxygen: 100 }, groups);
    const parts = shareFoundingSupplies(draw!, groups);
    expect(parts[1]!.food_3).toBeCloseTo(24, 9);
    expect(parts[1]!.food_1).toBeUndefined();
    expect(parts[0]!.food_1).toBeCloseTo(10, 9);
    expect(parts[0]!.food_3).toBeCloseTo(20, 9);
    for (const [good, tons] of Object.entries(draw!)) expect(summed(parts)[good]).toBeCloseTo(tons, 9);
  });

  it('shares emergency food and silicon between the Vess who lack meals', () => {
    const groups = [vessAboard, humans, people(100)];
    const { draw } = foundingSupplies({ food_1: 200, food_3: 12, silicon: 9, water: 200, oxygen: 200, fuel_cells: 1 }, groups);
    const parts = shareFoundingSupplies(draw!, groups);
    for (const [good, tons] of Object.entries(draw!)) expect(summed(parts)[good]).toBeCloseTo(tons, 9);
    for (const part of parts) for (const tons of Object.values(part)) expect(tons).toBeGreaterThan(0);
    expect(parts[1]!.silicon).toBeUndefined();
    expect(parts[1]!.food_3).toBeUndefined();
    expect(parts[0]!.silicon! / parts[2]!.silicon!).toBeCloseTo(2.5, 9);
  });

  it('gives a lone ship the whole draw, and two equal ships a half each', () => {
    const { draw } = foundingSupplies({ food_1: 40, food_2: 40, water: 100, oxygen: 100 }, 2);
    expect(shareFoundingSupplies(draw!, [humans, humans]))
      .toEqual([{ food_1: 20, food_2: 10, water: 30, oxygen: 20 }, { food_1: 20, food_2: 10, water: 30, oxygen: 20 }]);
    const alone = foundingSupplies({ food_1: 7, food_3: 90, silicon: 9, water: 90, oxygen: 90 }, [people(100)]).draw!;
    expect(shareFoundingSupplies(alone, [people(100)])).toEqual([alone]);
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
