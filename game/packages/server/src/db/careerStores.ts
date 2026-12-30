/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 | docs/DESIGN_GUIDE.md §§4.2, 12 */
/** The stores of the world a prepared career sends a founding party from. The
 * review of departure takes them from that world, so the history has to leave
 * them there. Everything is made by the works of the world: nothing is written
 * into a store. */
import type pg from 'pg';
import {
  BUILDINGS, depotStorageT, emptyResidents, FINE_FOOD, FOOD_VALUE, foundingSupplies, FOODS,
  HOME_RESERVE_WARNING_DAYS, PEOPLE_NEEDS,
  type BuildingKey, type Residents, type ResourceBundle,
} from '@atg/shared';
import { config } from '../config.js';
import { evalLazy } from '../sim/lazy.js';
import type { PlanetDetail } from '../services/planets.js';
import { CAREER_MARGIN } from './careerMargin.js';
import type { Settlement } from './proofIndustry.js';

export type Stores = Record<string, number>;
export interface Shortage { good: string; missing: number }
type Site = PlanetDetail['buildings'][number];

export const storesOf = (world: Pick<PlanetDetail, 'stock'>): Stores =>
  Object.fromEntries(Object.entries(world.stock).map(([key, line]) => [key, line.amount]));

/** The goods as a captain reads them. */
const NAMES: Record<string, string> = {
  food: 'real meals', food_3: 'cultured meals', water: 'water', oxygen: 'oxygen', ore: 'ore',
};

/** What a world lacks to send a party away, with the margin of the careers: the
 * founding supplies that the review takes, what the journey loads from the
 * world (`cargo`), and `days` of meals and water for the `residents` who stay. */
export function shortStores(
  stores: Readonly<Stores>, party: Residents,
  { cargo = {}, residents = 0, days = 0 }: { cargo?: ResourceBundle; residents?: number; days?: number } = {},
): Shortage[] {
  const kept: Stores = { ...stores };
  const loads: [string, number][] = [];
  for (const [good, tons] of Object.entries(cargo)) {
    const asked = tons * (1 + CAREER_MARGIN);
    const held = kept[good] ?? 0;
    loads.push([good, asked - held]);
    kept[good] = Math.max(0, held - asked);
  }
  // The founding supplies are named first; a good short twice is named once.
  const short = new Map<string, number>();
  const lacks = (good: string, missing: number) => {
    const name = NAMES[good] ?? good;
    if (missing > 1e-9) short.set(name, (short.get(name) ?? 0) + missing);
  };
  for (const line of foundingSupplies(kept, [party]).lines) {
    // The Forged wait without cells: that line never holds a departure.
    if (line.optional) continue;
    const eaten = line.key === 'food' || line.key === 'water'
      ? residents * PEOPLE_NEEDS.human[line.key] * days : 0;
    lacks(line.key, line.tons * (1 + CAREER_MARGIN) + eaten - line.available);
  }
  for (const [good, missing] of loads) lacks(good, missing);
  return [...short].map(([good, missing]) => ({ good, missing }));
}

/** What is missing, how much and where. Tonnes are rounded up, as the review does. */
export function storesRefusal(career: string, ship: string, world: string, short: readonly Shortage[]) {
  const list = short.map(({ good, missing }) => `${(Math.ceil(missing * 10) / 10).toFixed(1)} T of ${good}`);
  return `${career}: ${ship} cannot found a colony from ${world}. Missing on ${world}: ${list.join(', ')}, ` +
    `with the ${CAREER_MARGIN * 100} % margin of the careers.`;
}

/** What the played journeys of each founding history load at home before they
 * leave, besides the founding supplies (`landfall.play.ts`): a meal and a water
 * on the transport, the same again and an oxygen on the second hull of the
 * hostile view, ore on the hauler of the convoy. */
export function foundersCargo(stage: string): ResourceBundle {
  if (stage === 'supply') return { food_3: 1, water: 1, ore: 23 };
  if (stage === 'short-pier') return { food_3: 1, water: 1 };
  return { food_3: 2, water: 2, oxygen: 1 };
}

/** Whether the stores as they stand will still do at the opening, in `daysLeft`
 * game days, once the residents have eaten. Ore is not eaten and no field
 * brings it back, so it does not open a larder. */
export function needsLarder(world: PlanetDetail, cargo: ResourceBundle, daysLeft: number) {
  const eaten = { ...cargo };
  delete eaten.ore;
  return shortStores(storesOf(world), emptyResidents(), {
    cargo: eaten, residents: world.population, days: daysLeft + HOME_RESERVE_WARNING_DAYS,
  }).length > 0;
}

/** Tonnes the lines keep in store while the history waits. [TUNE] */
export const LARDER_T = { food_3: 80, water: 60, oxygen: 20, carbon: 20 } as const;
/** Under this much water the fields wait: a turn of a farm would empty the
 * drinking supply. [TUNE] */
export const WATER_FLOOR_T = 40;

export function larderGoals(stores: Readonly<Stores>): ResourceBundle {
  const { food_3, ...drink } = LARDER_T;
  return (stores.water ?? 0) >= WATER_FLOOR_T ? { food_3, ...drink } : drink;
}

/** The time over which the last lines of a larder are planned. Long enough for
 * them to run slowly and even, so no line empties the input of another while
 * the history takes its last steps and waits for its player. [TUNE] */
export const TABLE_DAYS = 100;

/** What the stores must reach in `days` for the residents to eat and drink in
 * the meantime without taking from them. */
export function tableGoals(world: PlanetDetail, days: number): ResourceBundle {
  const held = storesOf(world);
  const meals = world.population * PEOPLE_NEEDS.human.food * days;
  return {
    food_3: (held.food_3 ?? 0) + meals / FOOD_VALUE[FINE_FOOD.vess].human,
    water: (held.water ?? 0) + world.population * PEOPLE_NEEDS.human.water * days,
    oxygen: held.oxygen ?? 0,
  };
}

const MINES = ['hydrogen', 'oxygen', 'carbon', 'silicon'].map(
  (good): [BuildingKey, number, string] => ['mine', 1, 'extract:' + good]);
const WORKS: [BuildingKey, number, string][] = [['waterworks', 1, 'water'], ['farm', 1, 'food_3']];
const stands = (world: PlanetDetail, [key, , recipe]: [BuildingKey, number, string]) =>
  world.buildings.some((b) => b.key === key && b.recipe === recipe);

/** Works that have served once a founding party is ready, first to give their
 * plot first. */
const SPENT: ((site: Site) => boolean)[] = [
  (b) => b.key === 'shipyard',
  (b) => b.key === 'crystal_extractor',
  (b) => b.key === 'refinery',
  (b) => b.key === 'smelter',
  (b) => b.recipe === 'extract:uranium',
  (b) => b.recipe === 'extract:ore',
];

/** The sites to take down so that `plots` are free, or null when the world
 * cannot give them. A depot goes only if two stay and the stores, with the
 * larder, still fit. */
export function spentSites(world: PlanetDetail, plots: number): Set<string> | null {
  const spent = new Set<string>();
  let free = world.tiles - world.buildings.length;
  const give = (site: Site) => {
    if (free >= plots) return;
    spent.add(site.id);
    free++;
  };
  for (const match of SPENT) world.buildings.filter((b) => b.status === 'active' && match(b)).forEach(give);
  const depots = world.buildings.filter((b) => b.key === 'depot' && b.status === 'active');
  const larder = Object.values(LARDER_T).reduce((a, b) => a + b, 0);
  let room = world.storageCapT;
  let standing = depots.length;
  for (const depot of depots) {
    const without = room - depotStorageT(depot.level);
    if (free >= plots || standing <= 2 || world.storageUsedT + larder >= without) break;
    give(depot);
    room = without;
    standing--;
  }
  return free >= plots ? spent : null;
}

/** A waterworks and a farm, with the mines that feed them, on the plots of
 * works that have served. The hydrogen well goes to its second level, as at the
 * start of the history: at the first, water only just follows the fields. The
 * ore of these works is mined on top of the stored ore, which the played
 * journeys spend. It returns false, and changes nothing, when the world has no
 * plot for them. */
export async function openLarder(story: Pick<Settlement, 'world' | 'close' | 'build' | 'upgrade' | 'produce'>) {
  const world = await story.world;
  const mines = MINES.filter((mine) => !stands(world, mine));
  const works = WORKS.filter((work) => !stands(world, work));
  // One plot stays for the homes, which the mayor may have closed.
  const home = world.buildings.some((b) => b.key === 'residential') ? 0 : 1;
  const spent = spentSites(world, mines.length + works.length + home);
  if (!spent) return false;
  const { mine, waterworks, farm, residential } = BUILDINGS;
  // The ore of every work to come, while the ore mine still stands.
  await story.produce({ ore: (world.stock.ore?.amount ?? 0) + mines.length * mine.placementCost.ore! +
    mine.levelUpCost[0]!.ore! + waterworks.placementCost.ore! + residential.placementCost.ore! });
  if (spent.size) await story.close((b) => spent.has(b.id));
  await story.build(...mines);
  await story.upgrade((b) => b.recipe === 'extract:hydrogen' && b.level === 1);
  await story.produce({
    carbon: farm.placementCost.carbon! + residential.placementCost.carbon!,
    hydrogen: waterworks.placementCost.hydrogen! + farm.placementCost.hydrogen!,
  });
  await story.build(...works);
  return true;
}

export interface KeptStores {
  world: string;
  meals: number;
  water: number;
  oxygen: number;
  /** Whether one founding party could leave with the margin of the careers. */
  founding: 'held' | 'short';
}

/** The figures of one world, as the preparation prints them. */
export function keptStores(world: string, stores: Readonly<Stores>): KeptStores {
  const party = emptyResidents();
  const meals = foundingSupplies(stores, [party]).lines.find((line) => line.key === 'food')!.available;
  const round = (tons: number) => Math.round(tons * 10) / 10;
  return { world, meals: round(meals), water: round(stores.water ?? 0), oxygen: round(stores.oxygen ?? 0),
    founding: shortStores(stores, party).length ? 'short' : 'held' };
}

/** What every world of a preparation keeps at this instant. */
export async function preparedStores(pool: pg.Pool, nowMs: number): Promise<KeptStores[]> {
  const { rows } = await pool.query(
    `SELECT b.id, b.name, s.resource, s.amount_t, s.rate_t_per_day, s.as_of
       FROM bodies b JOIN planet_stock s ON s.body_id=b.id
      WHERE b.owner_id IS NOT NULL AND s.resource=ANY($1::text[]) ORDER BY b.name, b.id, s.resource`,
    [[...FOODS, 'water', 'oxygen']],
  );
  const worlds = new Map<string, { name: string; stores: Stores }>();
  for (const row of rows) {
    const world = worlds.get(row.id) ?? { name: row.name as string, stores: {} };
    world.stores[row.resource] = evalLazy(
      { amount: row.amount_t, ratePerDay: row.rate_t_per_day, asOfMs: new Date(row.as_of).getTime() },
      nowMs, config.TIME_SCALE, { min: 0 },
    );
    worlds.set(row.id, world);
  }
  return [...worlds.values()].map(({ name, stores }) => keptStores(name, stores));
}
