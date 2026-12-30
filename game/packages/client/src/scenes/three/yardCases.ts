/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import { BUILDING_LEVELS, ENGINE_TYPES, GEAR, HULLS, UNITS, buildableSizes, engineRecipe } from '@atg/shared';
import { specimen } from '../../../studies/yard/specimen';
import type { PlanetBuilding, PlanetDetail, WorkReading } from '../../api';
import { yardKeys, type YardKey } from './architecture/yardOrders';

export const yardCases = yardKeys.flatMap(key =>
  (key === 'shipyard' ? ENGINE_TYPES.map(engineRecipe) : [null]).flatMap(recipe =>
    BUILDING_LEVELS.map(level => ({ key, level, recipe }))));

export const yardPlant = (key: YardKey, level = 3, recipe: string | null = null) =>
  specimen(key, 'temperate', recipe, level, 1).building;

export const instant = Date.UTC(2026, 11, 30);
export function ticket(b: PlanetBuilding, kind: WorkReading['kind'], name: string,
  fields: Partial<NonNullable<WorkReading['subject']>> = {}): WorkReading {
  return {
    id: b.id + '/' + name, kind, subject: { store: 'world', hostId: b.id, name, ...fields },
    asOf: new Date(instant).toISOString(), doneMs: 1200, totalMs: 90000, state: 'running',
    prepaid: false, price: {}, taken: {}, perDay: {}, returns: {}, waitingFor: [], stop: null, endsAt: null,
  };
}

export function productionOrders(b: PlanetBuilding) {
  switch (b.key) {
    case 'shipyard': return Object.values(HULLS).filter(h =>
      buildableSizes(b.level as 1 | 2 | 3).includes(h.size)).map(({ category, size }) =>
        ticket(b, 'ship', 'Blue', { category, size }));
    case 'stargate_yard': return [false, true].map(shared => ticket(b, 'gate', 'gate', { shared }));
    case 'military_district': return Object.values(UNITS).flatMap(u => BUILDING_LEVELS
      .filter(level => level <= Math.min(u.levels, b.level)).map(level => ticket(b, 'unit', u.key, { level })));
    case 'weapon_foundry': return articles(b);
    default: return [];
  }
}

export function articles(b: PlanetBuilding) {
  return Object.values(GEAR).filter(g => g.fabricator === b.key && (g.fabricatorMinLevel ?? 1) <= b.level)
    .map(g => ticket(b, 'item', g.key));
}

export function loaded(b: PlanetBuilding) {
  const part = b.key === 'weapon_foundry' ? 'weapon_l3' : b.key === 'shipyard' ? 'combat' : 'tank_combined';
  const jobs = productionOrders(b);
  const primary = jobs.find(o => (o.subject?.name === part || o.subject?.category === part)
    && (o.subject?.level ?? b.level) === b.level && (o.subject?.size ?? 'l') === 'l') ?? jobs.at(-1)!;
  return b.key === 'weapon_foundry' ? [primary] : [primary, articles(b).at(-1)!];
}

export function yardWorld(b: PlanetBuilding, orders = loaded(b)): PlanetDetail {
  return { id: 'yard', name: 'Yard', climate: 'temperate', natalEngine: 'cold', tiles: 40,
    serverNowMs: instant, buildings: [b], population: 12000, planetEfficiency: 1, popCap: 15000,
    machining: [], orders } as unknown as PlanetDetail;
}
