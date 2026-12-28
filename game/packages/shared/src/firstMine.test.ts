/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §§6.0, 17 | docs/DESIGN_SYSTEM_APP.md §14.79 */
/** @verifies docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/BALANCE_LOG.md Round 26 */
import { describe, expect, it } from 'vitest';
import { BUILDINGS } from './buildings.js';
import { discountedUnlockCost } from './diplomacy.js';
import { TECH_NODES } from './techtree.js';
import {
  firstMineShortfall, hasOreIncome, oreCargoBound, ORE_MINE_RECIPE,
  type FirstMineWorld, type OreCarrier,
} from './firstMine.js';
import { newWork } from './pacedWorks.js';

const mineOre = BUILDINGS.mine.placementCost.ore!;

function world(ore: number, change: Partial<FirstMineWorld> = {}): FirstMineWorld {
  return {
    id: 'home',
    tiles: 10,
    stock: { ore: { amount: ore } },
    buildings: [],
    deposits: [{ resource: 'ore', remainingT: 5000 }],
    tech: { unlocked: ['mine'] },
    ...change,
  };
}
const site = (recipe: string | null, status = 'active') => ({ recipe, status });
const ship = (change: Partial<OreCarrier> = {}): OreCarrier => ({
  id: 'hauler', cargo: { ore: 4 }, dockedBodyId: null, hoverBodyId: null, mission: null, ...change,
});

describe('the ore of the first mine', () => {
  it('speaks when an order leaves less than the live mine cost', () => {
    expect(firstMineShortfall(world(20), { oreT: 20 - mineOre + 1 }, false)).toEqual({
      leavesT: mineOre - 1, needsT: mineOre, research: false,
    });
  });

  it('stays silent when the order leaves exactly enough', () => {
    expect(firstMineShortfall(world(20), { oreT: 20 - mineOre }, false)).toBeNull();
    // Decimal stocks may land a rounding error below the exact cost.
    expect(firstMineShortfall(world(mineOre + 0.3), { oreT: 0.1 + 0.2 }, false)).toBeNull();
  });

  it('stays silent for an order that takes no ore or an unusable amount', () => {
    for (const oreT of [0, -3, Number.NaN])
      expect(firstMineShortfall(world(2), { oreT }, false)).toBeNull();
  });

  it('leaves an unaffordable order to the panel that already refuses it', () => {
    expect(firstMineShortfall(world(5), { oreT: 6 }, false)).toBeNull();
    expect(firstMineShortfall(world(0, { stock: {} }), { oreT: 6 }, false)).toBeNull();
    expect(firstMineShortfall(world(6), { oreT: 6 }, false)?.leavesT).toBe(0);
  });

  it('warns for instalments, which start before the stock covers them', () => {
    expect(firstMineShortfall(world(5), { oreT: 40, instalments: true }, false)?.leavesT).toBe(0);
  });

  it('counts an ore mine that is built, under construction or being retooled', () => {
    for (const status of ['active', 'constructing', 'retooling'])
      expect(firstMineShortfall(world(9, { buildings: [site(ORE_MINE_RECIPE, status)] }), { oreT: 5 }, false)).toBeNull();
    expect(hasOreIncome({ buildings: [site(ORE_MINE_RECIPE, 'demolishing')] })).toBe(false);
  });

  // Works take their ore as they go (O5.28): the store still shows it.
  describe('while works are open', () => {
    const work = (id: string, ore: number, done = 0) => ({ ...newWork({ ore }, 1000, id), doneMs: done * 1000 });
    const yard = (ore: number, queue: ReturnType<typeof work>[], mineWork?: string) => world(ore, {
      buildings: [site('extract:carbon', 'constructing'), ...(mineWork ? [{ ...site(ORE_MINE_RECIPE, 'constructing'), works: { id: mineWork } }] : [])],
      worksStore: { queue },
    });

    it('takes away what the other works will still take', () => {
      expect(firstMineShortfall(yard(30, [work('a', 20, 0.5)]), { oreT: 10 }, false)).toBeNull();
      expect(firstMineShortfall(yard(30, [work('a', 20)]), { oreT: 10 }, false)?.leavesT).toBe(0);
    });

    it('keeps suspended works out of the ore needed by the first mine still running', () => {
      const idle = { ...work('idle', mineOre), state: 'suspended' as const };
      const running = { ...work('other', mineOre, 0.75), state: 'running' as const };
      const only = yard(10 + mineOre, [idle]);
      expect(firstMineShortfall(only, { oreT: 10 }, false)).toBeNull();
      const both = yard(10 + mineOre / 4, [idle, running], 'idle');
      both.buildings = [...both.buildings, { ...site(ORE_MINE_RECIPE, 'constructing'), works: { id: 'other' } }];
      expect(firstMineShortfall(both, { oreT: 10 }, false)).toBeNull();
      expect(firstMineShortfall(both, { oreT: 11 }, false)?.needsT).toBe(mineOre / 4);
    });

    it('speaks for a mine under way until its ore is taken', () => {
      const site = (done: number) => yard(12, [work('mine', mineOre, done)], 'mine');
      expect(firstMineShortfall(site(0), { oreT: 10, instalments: true }, false))
        .toEqual({ leavesT: 2, needsT: mineOre, research: false, underWay: true });
      expect(firstMineShortfall(site(0), { oreT: 12 - mineOre }, false)).toBeNull();
      expect(firstMineShortfall(site(0.75), { oreT: 10 }, false)).toBeNull();
      expect(firstMineShortfall(yard(12, [{ ...work('mine', mineOre), prepaid: true }], 'mine'), { oreT: 12 }, false)).toBeNull();
    });
  });

  it('does not take a mine on another resource for ore income', () => {
    const other = world(9, { buildings: [site('extract:carbon'), site(null)] });
    expect(firstMineShortfall(other, { oreT: 5 }, false)).not.toBeNull();
  });

  it('never warns against the ore mine itself, but does for another mine', () => {
    expect(firstMineShortfall(world(mineOre), { oreT: mineOre, recipe: ORE_MINE_RECIPE }, false)).toBeNull();
    expect(firstMineShortfall(world(mineOre), { oreT: mineOre, recipe: 'extract:gold' }, false)).not.toBeNull();
  });

  it('adds the discounted research while the mine is still unknown there', () => {
    const tech = { unlocked: [], researchCostFactor: 0.5 };
    const research = discountedUnlockCost(TECH_NODES.mine.unlockCost, 0.5).ore!;
    expect(firstMineShortfall(world(50, { tech }), { oreT: 45 }, false)).toEqual({
      leavesT: 5, needsT: mineOre + research, research: true,
    });
    // Researching the mine leaves only its placement to keep.
    expect(firstMineShortfall(world(20, { tech }), { oreT: 15, node: 'mine' }, false)).toEqual({
      leavesT: 5, needsT: mineOre, research: false,
    });
  });

  it('says nothing where an ore mine could bring nothing in', () => {
    const silent: Partial<FirstMineWorld>[] = [
      { civil: { artificial: true } },
      { tiles: 0 },
      { deposits: [{ resource: 'ore', remainingT: 0 }] },
    ];
    for (const change of silent) expect(firstMineShortfall(world(9, change), { oreT: 5 }, false)).toBeNull();
    // Without a listed deposit the mine still works on traces.
    expect(firstMineShortfall(world(9, { deposits: [] }), { oreT: 5 }, false)).not.toBeNull();
  });

  it('stays silent once ore cargo is bound for the world', () => {
    expect(firstMineShortfall(world(9), { oreT: 5 }, true)).toBeNull();
  });
});

describe('ore cargo bound for a world', () => {
  const flying = (destBodyId: string | null) => ship({ mission: { destBodyId } });
  it('accepts a flight to the world, a berth on it and a hover above it', () => {
    for (const s of [flying('home'), ship({ dockedBodyId: 'home' }), ship({ hoverBodyId: 'home' })])
      expect(oreCargoBound('home', [s])).toBe(true);
  });
  it('ignores other destinations, open space, empty holds and other cargo', () => {
    for (const s of [
      flying('away'), flying(null), ship(),
      ship({ dockedBodyId: 'home', mission: { destBodyId: 'away' } }),
      ship({ dockedBodyId: 'home', cargo: { ore: 0 } }),
      ship({ dockedBodyId: 'home', cargo: { carbon: 9 } }),
    ])
      expect(oreCargoBound('home', [s])).toBe(false);
  });
  it('does not count the ship that the order is loading', () => {
    const s = ship({ dockedBodyId: 'home' });
    expect(oreCargoBound('home', [s], s.id)).toBe(false);
    expect(oreCargoBound('home', [s, { ...s, id: 'other' }], s.id)).toBe(true);
  });
});
