/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 */
/** @verifies docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 | docs/DESIGN_GUIDE.md §§4.2, 12 */
/** The history of a founding party, played by the real preparation on a small
 * world: twelve plots, residents who eat and drink, lines that make goods. The
 * services of the game are stood in for; the order of the works is the real one. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { foundingSupplies, residentsOf, type Residents } from '@atg/shared';
import { config } from '../../src/config.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import type { PlanetDetail } from '../../src/services/planets.js';

const DAY = gameDaysToRealMs(1, config.TIME_SCALE);
const TILES = 12;
const WINDOW_DAYS = 970;

type Site = { id: string; key: string; recipe: string | null; status: string; level: number;
  workforce: number; runPct: number; workforceOptimal: number; tileIndex: number };

/** The world of the test. `barren` is a good whose mine gives nothing. */
const world = vi.hoisted(() => ({
  now: 0, serial: 0, population: 0, crew: 0, settlers: 0,
  sites: [] as unknown[],
  stock: {} as Record<string, number>,
  arrived: [] as { day: number; fixedDays: number }[],
  party: undefined as unknown,
  start: 0, barren: '' as string,
}));
const sites = () => world.sites as Site[];
const has = (key: string) => world.stock[key] ?? 0;
const take = (key: string, tons: number) => {
  const taken = Math.min(has(key), tons);
  world.stock[key] = has(key) - taken;
  return taken;
};

/** Production first, then the table of the residents: meals in real value,
 * the cultured ones counting half for Humans. */
function live(days: number) {
  const running = sites().filter((s) => s.recipe && s.runPct > 0 && s.status === 'active');
  const most = (s: Site) => [10, 20, 40][s.level - 1]! * (s.runPct / 100) * days;
  for (const s of running.filter((x) => x.recipe!.startsWith('extract:'))) {
    const good = s.recipe!.slice(8);
    if (good !== world.barren) world.stock[good] = has(good) + most(s);
  }
  for (const s of running.filter((x) => x.recipe === 'water')) {
    const made = Math.min(most(s), has('hydrogen') / 2, has('oxygen'));
    take('hydrogen', 2 * made); take('oxygen', made);
    world.stock.water = has('water') + made;
  }
  for (const s of running.filter((x) => x.recipe === 'food_3')) {
    const made = Math.min(most(s), has('carbon'), has('water'), has('silicon'));
    for (const input of ['carbon', 'water', 'silicon']) take(input, made);
    world.stock.food_3 = has('food_3') + made;
  }
  take('water', world.population / 1000 * days);
  let meals = world.population / 1000 * days;
  meals -= take('food_2', meals);
  meals -= take('food_1', meals * 4 / 3) * 3 / 4;
  take('food_3', meals * 2);
}
function advance(untilMs: number) {
  if (untilMs <= world.now) return;
  // One day at a time, so a long wait cannot eat what a line would have made.
  while (world.now < untilMs) {
    const step = Math.min(DAY, untilMs - world.now);
    live(step / DAY);
    world.now += step;
  }
}

const detail = () => ({
  id: 'b', name: 'Ormir', x: 0, y: 0, size: 'm', climate: 'temperate', tiles: TILES,
  population: world.population, popCap: 2000,
  pyramid: { children: world.population * 0.3, actives: world.population * 0.6, seniors: world.population * 0.1 },
  workforceAssignable: Math.floor(world.population * 0.6), workforceAssigned: 0,
  storageUsedT: Object.values(world.stock).reduce((a, b) => a + b, 0), storageCapT: 100_000, storageU: 0.1,
  deposits: ['ore', 'carbon', 'silicon', 'hydrogen', 'oxygen', 'uranium', 'lithium', 'gold', 'crystal_temperate']
    .map((resource) => ({ resource })),
  machining: [], clockDeadlines: {}, colony: { stored: 1 }, tech: { unlocked: ['stargate_yard'], maxLevel: 3 },
  stock: Object.fromEntries(Object.entries(world.stock).map(([key, amount]) => [key, { amount, ratePerDay: 0 }])),
  buildings: sites().map((s) => ({ ...s })),
}) as unknown as PlanetDetail;

function place(key: string, recipe: string | null = null, level = 1, tileIndex?: number) {
  const free = Array.from({ length: TILES }, (_v, i) => i).find((i) => !sites().some((s) => s.tileIndex === i));
  const tile = tileIndex ?? free;
  if (tile === undefined || sites().some((s) => s.tileIndex === tile)) throw Error('No free tile for ' + key);
  const site: Site = { id: `${key}-${world.serial++}`, key, recipe, status: 'active', level,
    workforce: 0, runPct: 100, workforceOptimal: 50, tileIndex: tile };
  world.sites.push(site);
  return site;
}
const site = (id: string) => sites().find((s) => s.id === id)!;

vi.mock('../../src/services/planets.js', async (original) => ({
  ...await original<object>(),
  unlockNode: vi.fn(async () => {}),
  placeBuilding: vi.fn(async (_p, _o, _b, key: string, tile: number, opts: { recipe?: string }) =>
    ({ buildingId: place(key, opts.recipe ?? null, 1, tile).id, completesAt: null })),
  levelUpBuilding: vi.fn(async (_p, _o, _b, id: string) => { site(id).level++; }),
  demolishBuilding: vi.fn(async (_p, _o, _b, id: string) => {
    world.sites = sites().filter((s) => s.id !== id);
    return { completesAt: new Date(world.now), refunded: {} };
  }),
  setBuildingSettings: vi.fn(async (_p, _o, _b, id: string, settings: Partial<Site>) => {
    Object.assign(site(id), settings);
  }),
  retoolBuilding: vi.fn(async (_p, _o, _b, id: string, recipe: string) => {
    site(id).recipe = recipe;
    return { completesAt: null };
  }),
}));

const hull = (name: string, category: string) => ({
  id: name, name, hullCategory: category, status: 'docked', engineType: 'gas',
  crewCount: name === 'Invitation' ? world.crew : 0,
  settlers: name === 'Invitation' ? world.settlers : 0,
  settlerPeoples: world.party as Residents,
});
vi.mock('../../src/services/ships.js', async (original) => ({
  ...await original<object>(),
  buildShip: vi.fn(async () => ({ completesAt: world.now })),
  fleet: vi.fn(async () => [hull('Invitation', 'civil'), hull('First hauler', 'cargo'), hull('Freightline', 'cargo')]),
  refuelShip: vi.fn(async () => {}), warehouseShip: vi.fn(async () => {}), retrieveShip: vi.fn(async () => {}),
  /** The crew takes its pantry from the stores. */
  provisionShip: vi.fn(async () => { take('water', 0.6); take('food_3', 1.2); }),
  assignCrew: vi.fn(async (_p, _o, ship: string) => { if (ship === 'Invitation') world.crew++; }),
  listNpcs: vi.fn(async () => Array.from({ length: 20 }, (_v, i) => ({ id: 'n' + i, boundHostId: null }))),
  moveShip: vi.fn(async () => { throw Error('A founding history never leaves by itself.'); }),
}));
vi.mock('../../src/services/pods.js', () => ({
  podPricing: vi.fn(async () => ({ prices: { ore: 5 } })),
  openPod: vi.fn(async () => ({ paid: 5, npc: { role: 'engineer' } })),
}));
vi.mock('../../src/services/gear.js', async (original) => ({
  ...await original<object>(), loadItemCargo: vi.fn(async () => {}),
}));
vi.mock('../../src/services/colonization.js', () => ({
  colonizeShip: vi.fn(),
  transferSettlers: vi.fn(async (_p, _o, _s, move: { children: number; actives: number; seniors: number }) => {
    world.settlers = move.children + move.actives + move.seniors;
    world.party = residentsOf(move, null);
    world.population -= world.settlers;
  }),
}));
vi.mock('../../src/services/world.js', async (original) => ({
  ...await original<object>(),
  visibleBodies: vi.fn(async () => [{ id: 't', name: 'Draliv', bodyType: 'planet', climate: 'temperate',
    ownerId: null, annihilated: false, x: 20, y: 0 }]),
}));

/** The history until the second harvest is not the subject: its works and its
 * goods arrive as ordered, two days after each order. */
vi.mock('../../src/db/proofIndustry.js', async (original) => {
  const real = await original<typeof import('../../src/db/proofIndustry.js')>();
  class Short extends real.Settlement {
    override async start() {
      for (const good of ['ore', 'carbon', 'silicon']) place('mine', 'extract:' + good);
      for (let i = 0; i < 3; i++) place('depot', null, 3);
      place('smelter', 'steel_l');
      place('residential');
      place('crystal_extractor', 'extract:crystal_temperate');
      place('refinery', 'cells_from_temperate');
    }
    override async mark() {}
    override async produce(reserve: Record<string, number>) {
      await this.pass(2 * DAY);
      for (const [key, tons] of Object.entries(reserve)) world.stock[key] = Math.max(has(key), tons);
      for (const s of sites()) if (s.recipe) s.runPct = 0;
    }
  }
  return {
    ...real,
    Settlement: Short,
    beginLocalCareer: vi.fn(async (_pool, _career, endMs: number, days: number) => {
      world.now = world.start = endMs - days * DAY;
      return {
        playerId: 'p', bodyId: 'b', registeredAtMs: world.start,
        spawn: { cargoShipId: 'First hauler' },
        get nowMs() { return world.now; },
        tick: async (until: number) => advance(until),
        detail: async () => detail(),
        arrived: (fixedMs = 0) => {
          world.arrived.push({ day: (world.now - world.start) / DAY, fixedDays: fixedMs / DAY });
        },
      };
    }),
  };
});

const { seedGate } = await import('../../src/db/gateProof.js');
const { keptStores, openLarder, shortStores, spentSites, tableGoals } = await import('../../src/db/careerStores.js');

beforeEach(() => {
  Object.assign(world, { now: 0, serial: 0, population: 1000, crew: 0, settlers: 0, sites: [], stock: {},
    arrived: [], party: undefined, start: 0, barren: '' });
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'info').mockImplementation(() => {});
});

/** What the review of departure asks for the party aboard, with the tenth that
 * every prepared career keeps to spare. */
function lacking() {
  const { lines } = foundingSupplies(world.stock, [world.party as Residents]);
  return lines.filter((line) => !line.optional && line.available < line.tons * 1.1)
    .map((line) => `${line.key} ${line.available.toFixed(1)} of ${(line.tons * 1.1).toFixed(1)}`);
}
const play = (stage: string) => seedGate(null as never, false, false, stage);

describe('the careers that send a founding party', () => {
  it.each(['founders', 'short-pier', 'supply'])(
    'gate %s ends with what the departure review asks, and a tenth more', async (stage) => {
      await play(stage);
      expect(world.settlers).toBeGreaterThanOrEqual(200);
      expect(lacking()).toEqual([]);
      // The journeys that start here load cultured meals and water at home.
      expect(has('food_3')).toBeGreaterThanOrEqual(1);
      expect(has('water')).toBeGreaterThanOrEqual(1);
    });

  it('keeps a tenth of its window after the stores are full', async () => {
    await play('founders');
    const last = world.arrived.at(-1)!;
    expect(last.day + last.fixedDays).toBeLessThanOrEqual(WINDOW_DAYS * 0.9);
  });

  it('leaves its farm and its well at work, so a late visit still finds the stores', async () => {
    await play('founders');
    advance(world.now + 40 * DAY);
    expect(lacking()).toEqual([]);
  });

  it('stops and names what is missing, how much and where', async () => {
    world.barren = 'silicon';
    await expect(play('founders')).rejects.toThrow(
      /^gate founders: Invitation cannot found a colony from Ormir\. Missing on Ormir: [\d.]+ T of real meals/);
  });

  it('builds nothing more when its stores already hold', async () => {
    world.stock.food_1 = 5_000;
    world.stock.water = 5_000;
    world.stock.oxygen = 100;
    world.stock.food_3 = 10;
    await play('founders');
    expect(sites().some((s) => s.key === 'farm')).toBe(false);
    expect(sites().some((s) => s.key === 'shipyard')).toBe(true);
  });
});

/** A home at the end of its industry: ten works on twelve plots. */
const industrial = (storageUsedT: number) => ({
  tiles: 12, population: 1000, storageUsedT, storageCapT: 3_400, stock: { ore: { amount: 90 } },
  buildings: ['mine:extract:ore', 'depot', 'depot', 'depot', 'depot', 'shipyard', 'telescope', 'spaceport',
    'residential', 'crystal_extractor'].map((work, i) => {
    const [key, ...recipe] = work.split(':');
    return { id: work + i, key, recipe: recipe.join(':') || null, status: 'active', level: 3 };
  }),
}) as unknown as PlanetDetail;

describe('the stores of a founding world', () => {
  it('names a good once, the founding supplies before the loads', () => {
    const short = shortStores({ food_2: 100, water: 100 }, residentsOf({ children: 0, actives: 0, seniors: 0 }, null),
      { cargo: { oxygen: 1, ore: 10 } });
    expect(short.map((line) => line.good)).toEqual(['oxygen', 'ore']);
    expect(short[0]!.missing).toBeCloseTo(8 * 1.1 + 1.1);
  });

  it('prints what a world keeps, and whether a party could leave it', () => {
    expect(keptStores('Ormir', { food_3: 40, water: 20, oxygen: 9 }))
      .toEqual({ world: 'Ormir', meals: 20, water: 20, oxygen: 9, founding: 'held' });
    expect(keptStores('Ormir', { water: 20 }).founding).toBe('short');
  });

  it('frees the plots of works that have served, and keeps two depots', () => {
    const spent = [...spentSites(industrial(1_900), 7)!].map((id) => id.replace(/\d+$/, ''));
    expect(spent).toEqual(['shipyard', 'crystal_extractor', 'mine:extract:ore', 'depot', 'depot']);
    expect(spentSites(industrial(1_900), 8)).toBeNull();
  });

  it('keeps a depot that the stored goods still need', () => {
    expect(spentSites(industrial(2_100), 6)!.size).toBe(4);
    expect(spentSites(industrial(2_100), 7)).toBeNull();
  });

  it('mines the ore of its works on top of the ore already stored', async () => {
    const orders: Record<string, number>[] = [];
    await openLarder({
      world: Promise.resolve(industrial(1_900)), close: async () => {}, build: async () => {},
      upgrade: async () => {}, produce: async (goods: Record<string, number>) => { orders.push(goods); },
    } as never);
    expect(orders[0]!.ore).toBeGreaterThan(90);
  });

  it('asks its lines for what the residents eat and drink, meals of the Vess counting half', () => {
    const goals = tableGoals(industrial(1_900), 100);
    expect(goals).toEqual({ food_3: 200, water: 100, oxygen: 0 });
  });
});
