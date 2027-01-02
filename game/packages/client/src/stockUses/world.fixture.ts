/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @verifies docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** Test worlds: one complete world, and each test takes away what it needs. */
import { ALL_TECH_KEYS, ALL_RESOURCE_IDS, type BuildingKey, type TechNodeKey } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { withStore } from '../testkit/fixtures';
import type { UsesReading } from './stockUses';

export const building = (key: BuildingKey, changes: Partial<PlanetBuilding> = {}) =>
  ({
    id: 'b-' + key, key, level: 1, tileIndex: null, status: 'active', completesAt: null, recipe: null, lines: null,
    workforce: 10, runPct: 100, effBatchesPerDay: null, workforceOptimal: 10, workforceU: 1, limiting: null,
    landing: null, dwellHours: null, reservedForSelf: null, visibility: null, marketSlots: null, ...changes,
  }) as PlanetBuilding;

const project = () => ({ total: { steel: 100, cells: 100, crystal: 100, cores: 1 },
  paid: { steel: 0, cells: 0, crystal: 0, cores: 0 } });

export interface Changes {
  buildings?: PlanetBuilding[];
  tech?: Partial<PlanetDetail['tech']>;
  planet?: Record<string, unknown>;
  stock?: number;
}

export function world({ buildings = [], tech = {}, planet = {}, stock = 1_000_000 }: Changes = {}): PlanetDetail {
  return withStore({
    id: 'w', name: 'Ryne', climate: 'temperate', tiles: 40, population: 1000, quality: 'C', size: 'm',
    pyramid: { children: 200, actives: 600, seniors: 200 },
    stock: Object.fromEntries(ALL_RESOURCE_IDS.map((id) => [id, { amount: stock, ratePerDay: 0 }])),
    civil: { artificial: false, projects: { terraformer: project(), artificial_planet_yard: project() } },
    land: undefined,
    colony: { researched: true, cost: { steel_l: 9 }, issued: 0, stored: 0, port: true },
    natalEngine: 'cold',
    buildings,
    groundUnits: [],
    deposits: [],
    vehicles: { capacity: { s: 9, m: 9, l: 9 } },
    peoples: { counts: null, school: null, workshop: { capacity: 0, order: null, overhauls: [], hold: null } },
    tech: {
      unlocked: [] as string[], available: [...ALL_TECH_KEYS], maskAllowed: [...ALL_TECH_KEYS],
      governingArchetypes: [], researchCostFactor: 1, maxLevel: {}, plans: {}, ...tech,
    },
    ...planet,
  }) as unknown as PlanetDetail;
}

export const reading = (planet: PlanetDetail, changes: Partial<UsesReading> = {}): UsesReading => ({
  planet, gear: { items: [], privateFree: 5, fabricating: [] }, ships: [], gates: [], ownWorlds: [], foreignWorlds: [],
  proposals: [], offers: [], pods: null, assembly: null, ...changes,
});

export const unlocked = (...keys: string[]) => ({ unlocked: keys as TechNodeKey[] });
