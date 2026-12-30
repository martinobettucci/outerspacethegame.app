/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 */
/** @verifies docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 */
import { describe, expect, it, vi } from 'vitest';
import { BUILDINGS } from '@atg/shared';
import type { PlanetDetail } from '../../src/services/planets.js';

type Site = {
  id: string; key: string; recipe: string | null; status: string; level: number;
  workforce: number; runPct: number; workforceOptimal: number; works?: { endsAt: string };
};

/** A small owner projection: the sites the orders create, and nothing else. */
const fake = vi.hoisted(() => ({
  now: 1_000_000,
  sites: [] as Site[],
  /** Recipe lines that could draw on the reserve while time passed. */
  drew: new Set<string>(),
}));

vi.mock('../../src/services/planets.js', async (original) => {
  const order = (site: Site, level: number) => Object.assign(site,
    { status: 'constructing', level, works: { endsAt: new Date(fake.now + 1000).toISOString() } });
  return {
    ...await original<object>(),
    unlockNode: vi.fn(async () => {}),
    placeBuilding: vi.fn(async (_pool, _player, _body, key: string, _tile, opts: { recipe?: string }) => {
      const site: Site = { id: `${key}-${fake.sites.length}`, key, recipe: opts.recipe ?? null,
        status: 'constructing', level: 1, workforce: 10, runPct: 100, workforceOptimal: 50 };
      fake.sites.push(order(site, 1));
      return { buildingId: site.id, completesAt: null };
    }),
    levelUpBuilding: vi.fn(async (_pool, _player, _body, id: string) => {
      const site = fake.sites.find((s) => s.id === id)!;
      order(site, site.level + 1);
    }),
    setBuildingSettings: vi.fn(async (_pool, _player, _body, id: string, settings: Partial<Site>) => {
      Object.assign(fake.sites.find((s) => s.id === id)!, settings);
    }),
  };
});

vi.mock('../../src/services/players.js', () => ({
  registerPlayer: vi.fn(async () => ({ playerId: 'p', spawn: { starterPlanetId: 'b' } })),
}));
vi.mock('../../src/sim/events.js', async (original) => ({
  ...await original<object>(), enqueue: vi.fn(async () => {}),
}));

const { careers, keepTown, seedIndustry, Settlement } = await import('../../src/db/proofIndustry.js');
const { harvestRysh, provision } = await import('../../src/db/orbitalProof.js');
const { gateTown, gateCarbon, gateVoyageDays } = await import('../../src/db/gateProof.js');

const world = () => ({
  size: 'small', population: 500, popCap: 1000, workforceAssignable: 400, workforceAssigned: 0,
  storageUsedT: 0, storageCapT: 5000, tiles: 20, deposits: [], machining: [], clockDeadlines: {},
  illness: 0, embarkable: {}, demographics: { birthsPerDay: 0, residentialLevel: 1 },
  tech: { unlocked: [] },
  stock: Object.fromEntries(Object.keys(careers.flight.reserve).map((key) => [key, { amount: 1000 }])),
  buildings: fake.sites.map((s) => ({ ...s })),
}) as unknown as PlanetDetail;

describe('the mayor of a prepared career', () => {
  const town = async (population: number, housed: boolean) => {
    const orders: string[] = [];
    const story = {
      world: Promise.resolve({ population, buildings: housed ? [{ key: 'residential' }] : [] }),
      close: async () => { orders.push('close'); },
      build: async () => { orders.push('build'); },
    };
    await keepTown(story as never, () => ({ low: 300, high: 552 }))();
    return orders;
  };

  it('closes the homes of a town that is large enough and opens them for a small one', async () => {
    expect(await town(553, true)).toEqual(['close']);
    expect(await town(299, false)).toEqual(['build']);
  });

  it('leaves the homes as they are between the two sizes', async () => {
    expect(await town(552, true)).toEqual([]);
    expect(await town(300, false)).toEqual([]);
    expect(await town(200, true)).toEqual([]);
    expect(await town(900, false)).toEqual([]);
  });
});

describe('a long production of a prepared career', () => {
  it('lets its mayor look after the town before every shift', async () => {
    let ore = 0;
    const shifts: number[] = [];
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const host = {
      playerId: 'p', bodyId: 'b', registeredAtMs: 0,
      get nowMs() { return fake.now; },
      async tick(until: number) { fake.now = until; ore += 10; },
      detail: async () => ({
        ...world(), deposits: [{ resource: 'ore' }], stock: { ore: { amount: ore } },
        buildings: [{ id: 'mine', key: 'mine', recipe: 'extract:ore', status: 'active', level: 1,
          workforce: 0, runPct: 100, workforceOptimal: 50 }],
      }) as unknown as PlanetDetail,
    };
    fake.sites.push({ id: 'mine', key: 'mine', recipe: 'extract:ore', status: 'active', level: 1,
      workforce: 0, runPct: 100, workforceOptimal: 50 });
    const story = new Settlement(null as never, host as never, 'gate', fake.now + 1e12);
    await story.produce({ ore: 30 }, [], async () => { shifts.push(ore); });
    log.mockRestore();
    fake.sites.length = 0;
    expect(shifts).toEqual([0, 10, 20, 30]);
  });
});

describe('the town of a long plan', () => {
  const quiet = () => [
    vi.spyOn(Settlement.prototype, 'mark').mockResolvedValue(),
    vi.spyOn(Settlement.prototype, 'start').mockResolvedValue(),
    vi.spyOn(Settlement.prototype, 'present').mockResolvedValue(),
  ];
  const pool = {
    options: { connectionString: 'postgres://u@127.0.0.1/atg_dev_proof_test', host: '127.0.0.1' },
    query: async () => ({ rows: [{ name: 'atg_dev_proof_test', occupied: false }] }),
  } as never;

  it('has a mayor while the plan is financed when its captain sets a size', async () => {
    const mayors: unknown[] = [];
    const spies = [...quiet(), vi.spyOn(Settlement.prototype, 'finance')
      .mockImplementation(async (_extra, everyShift) => { mayors.push(typeof everyShift); })];
    await seedIndustry(pool, 'commerce', Date.now(), 'fresh', undefined,
      { ...careers.commerce, town: { low: 370, high: 575 } });
    await seedIndustry(pool, 'commerce');
    spies.forEach((spy) => spy.mockRestore());
    expect(mayors).toEqual(['function', 'undefined']);
  });

  it('gives that mayor to the long production', async () => {
    const produce = vi.spyOn(Settlement.prototype, 'produce').mockResolvedValue();
    const mark = vi.spyOn(Settlement.prototype, 'mark').mockResolvedValue();
    const mayor = async () => {};
    await new Settlement(null as never, {} as never, 'commerce', 0).finance({}, mayor);
    expect(produce.mock.calls[0]![2]).toBe(mayor);
    produce.mockRestore();
    mark.mockRestore();
  });
});

describe('the ore of a short history', () => {
  it('stocks the bill of the third level of the ore mine, then raises that mine only', async () => {
    const orders: unknown[] = [];
    const story = {
      produce: async (goal: unknown) => { orders.push(goal); },
      upgrade: async (match: (site: { recipe: string; level: number }) => boolean) => {
        orders.push([{ recipe: 'extract:ore', level: 1 }, { recipe: 'extract:ore', level: 2 },
          { recipe: 'extract:carbon', level: 2 }].filter(match));
      },
    };
    await Settlement.prototype.raiseOreMine.call(story as never);
    expect(orders).toEqual([BUILDINGS.mine.levelUpCost[1], [{ recipe: 'extract:ore', level: 2 }]]);
  });

  it('raises the foundry once the uranium is mined, when the combat plan asks for it', async () => {
    const orders: string[] = [];
    const story = new Settlement(null as never, {} as never, 'combat', 0);
    vi.spyOn(story, 'build').mockImplementation(async (...works) => { orders.push(...works.map((w) => w[2]!)); });
    vi.spyOn(story, 'raiseFoundry').mockImplementation(async () => { orders.push('foundry'); throw Error('seen'); });
    await expect(story.finance({}, undefined, true)).rejects.toThrow('seen');
    expect(orders).toEqual(['extract:uranium', 'extract:uranium', 'foundry']);
  });
});

describe('the first works of the second world', () => {
  const opening = async (short: boolean) => {
    const orders: string[] = [];
    const goods: Record<string, number>[] = [];
    const sites = [{ key: 'mine', recipe: 'extract:hydrogen', level: 1 }, { key: 'depot', recipe: '', level: 1 }];
    const story = {
      produce: async (goal: Record<string, number>) => { goods.push(goal); },
      build: async (...works: [string, number?, string?][]) => {
        orders.push(works.map((w) => (w[2] ?? w[0]).replace('extract:', '')).join(' '));
      },
      upgrade: async (match: (site: { key: string; recipe: string; level: number }) => boolean) => {
        for (const site of sites.filter(match)) {
          orders.push(`upgrade ${site.recipe.replace('extract:', '') || site.key} ${++site.level}`);
        }
      },
      mark: async () => {}, close: async () => {},
    };
    await harvestRysh(story as never, short);
    return { orders, goods, ore: goods[0]!.ore!, level: sites[0]!.level, depot: sites[1]!.level };
  };

  it('doubles the silicon on traces and raises the hydrogen well first when the window is short', async () => {
    const short = await opening(true);
    expect(short.orders.slice(0, 2)).toEqual(['carbon hydrogen oxygen silicon silicon', 'upgrade hydrogen 2']);
    // Both plots and the upgrade are paid before the works.
    expect(short.ore).toBeGreaterThanOrEqual(
      5 * BUILDINGS.mine.placementCost.ore! + BUILDINGS.mine.levelUpCost[0]!.ore!);
    // The later round of upgrades does not ask for a third level.
    expect(short.level).toBe(2);
  });

  it('stops the depots at their second level when the window is short', async () => {
    const short = await opening(true);
    const long = await opening(false);
    expect(short.depot).toBe(2);
    expect(short.goods.some((g) => g.steel_l === 108)).toBe(false);
    expect(long.depot).toBe(3);
    expect(long.goods.some((g) => g.steel_l === 108)).toBe(true);
  });

  it('keeps the usual order elsewhere', async () => {
    const long = await opening(false);
    expect(long.orders[0]).toBe('carbon hydrogen oxygen silicon');
    expect(long.orders[1]).toBe('water food_3');
    expect(long.ore).toBe(32);
    expect(long.level).toBe(2);
  });
});

describe('the last works of a prepared career', () => {
  it('leave their lines stopped, so the reserve is not drawn while they rise', async () => {
    fake.sites.push({ id: 'home', key: 'residential', recipe: null, status: 'active', level: 1,
      workforce: 0, runPct: 100, workforceOptimal: 0 });
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const host = {
      playerId: 'p', bodyId: 'b', registeredAtMs: 0,
      get nowMs() { return fake.now; },
      async tick(until: number) {
        for (const s of fake.sites) if (s.recipe && s.runPct > 0) fake.drew.add(s.key);
        fake.now = until;
        for (const s of fake.sites) if (s.works && Date.parse(s.works.endsAt) <= until) s.status = 'active';
      },
      detail: async () => world(),
    };
    const story = new Settlement(null as never, host as never, 'flight', fake.now + 60_000);
    await story.present();
    log.mockRestore();
    expect(fake.sites.map((s) => s.recipe).filter(Boolean)).toEqual(['food_3', 'water']);
    expect([...fake.drew]).toEqual([]);
  });
});

describe('the opening of the orbital career', () => {
  it('only waits once its departure reserves are stored, which its margin measures', async () => {
    const steps: string[] = [];
    const full = new Proxy({}, { get: () => ({ amount: 10_000 }) });
    const world = {
      storageU: 0, storageUsedT: 0, clockDeadlines: {}, population: 600, orders: [],
      buildings: [{ key: 'residential' }], stock: full,
    };
    const story = {
      get world() { return Promise.resolve(world); },
      run: async () => 1,
      mark: async (phase: string) => { steps.push(phase); },
      host: { nowMs: 0, arrived: () => { steps.push('arrived'); } },
      end: 0,
    };
    await expect(provision(story as never, false)).rejects.toThrow('Not enough time');
    expect(steps).toEqual(['departure reserves', 'arrived']);
  });
});

describe('the town of a gate history', () => {
  it('is larger for the carrier and the home link, larger again than usual for a convoy', () => {
    expect(gateTown(true, 'link')).toEqual({ low: 500, high: 800 });
    expect(gateTown(false, 'link')).toEqual({ low: 500, high: 800 });
    expect(gateTown(false, 'supply')).toEqual({ low: 480, high: 720 });
    expect(gateTown(false, 'short-pier')).toEqual({ low: 375, high: 642 });
  });

  it('is larger still for the histories that pay more than the home link from one home', () => {
    for (const stage of ['lost', 'founders', 'freight'])
      expect(gateTown(false, stage)).toEqual({ low: 720, high: 1050 });
  });

  it('keeps more days for the last voyage of the lost gate, which also builds and harvests', () => {
    expect(gateVoyageDays('lost')).toBe(18);
    expect(gateVoyageDays('link')).toBe(12);
    expect(gateVoyageDays('supply')).toBe(12);
  });
});

describe('the carbon a gate history stores before its second harvest', () => {
  const home = BUILDINGS.residential.placementCost.carbon!;
  it('pays the home of that harvest on top of the fields', () => {
    expect(gateCarbon(true, 'link')).toBe(265 + home);
    expect(gateCarbon(false, 'short-pier')).toBe(265 + home);
  });

  it('adds the larger harvest of the home link and one home its mayor opens late', () => {
    expect(gateCarbon(false, 'link')).toBe(265 + 65 + 2 * home);
    for (const stage of ['lost', 'founders', 'freight'])
      expect(gateCarbon(false, stage)).toBe(265 + 65 + 2 * home);
  });
});
