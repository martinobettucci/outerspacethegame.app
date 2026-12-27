/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DESIGN_SYSTEM_APP.md §14.149 | docs/DAT.md §14.143 */
/**
 * What a new work would take from a world and when it would run short, by the
 * shared rule and from the store that the server served. The works already open
 * count, because the oldest is served first.
 */
import {
  BUILD_HOURS_BY_LEVEL, BUILDINGS, GENERIC_MINE, newWork, outlook, resolveCost, startShortfall, workPerDay,
  type BuildingKey, type CostBundle, type ResourceBundle, type ResourceId, type ResourceLedgerEntry, type WorkOutlook,
} from '@atg/shared';
import type { PlanetDetail } from '../api';

export type WorksWorld = Pick<PlanetDetail, 'climate' | 'worksStore' | 'ledger'> & { tech: Pick<PlanetDetail['tech'], 'worksFactor'> };

export interface WorksForecast extends WorkOutlook {
  cost: CostBundle;
  /** Real length without any stop, and real length of a game day. */
  totalMs: number;
  dayMs: number;
  perDay: ResourceBundle;
  /** In the store once the reserve of the residents is put aside. */
  free: (good: ResourceId) => number;
  /** At least one of its goods is kept for the residents. */
  reserve: boolean;
  /** Goods whose first hour is missing: the works wait from the start. */
  short: ReturnType<typeof startShortfall>;
}

/** Game hours of the works that bring a building of this world to a level. */
type Stage = 1 | 2 | 3 | 'generic';
export const worksHours = (tech: WorksWorld['tech'], level: Stage) =>
  (level === 'generic' ? GENERIC_MINE.hours : BUILD_HOURS_BY_LEVEL[level - 1]!) * (tech.worksFactor ?? 1);
export const worksPrice = (key: BuildingKey, level: Stage) =>
  level === 'generic' ? GENERIC_MINE.cost : level === 1 ? BUILDINGS[key].placementCost : BUILDINGS[key].levelUpCost[level - 2]!;

interface Around {
  /** Leaves the store before the work starts, such as the price of an unlock. */
  spent?: ReadonlyMap<string, number>;
  /** Building that goes up a level: it makes and uses nothing until the end. */
  raised?: string;
}

export function forecastWorks(
  world: WorksWorld, key: BuildingKey, level: Stage, { spent = new Map(), raised }: Around = {},
): WorksForecast {
  const { queue, dayMs, ...served } = world.worksStore;
  const stock = { ...served.stock }, base = { ...served.base };
  if (raised) for (const [good, { made, used }] of Object.entries(world.ledger ?? {}) as [ResourceId, ResourceLedgerEntry][]) {
    const own = (lines: typeof made) => lines.reduce((sum, { source, tPerDay }) => sum + ('id' in source && source.id === raised ? tPerDay : 0), 0);
    base[good] = (base[good] ?? 0) - own(made) + own(used);
  }
  for (const [good, tons] of spent) stock[good as ResourceId] = Math.max(0, (stock[good as ResourceId] ?? 0) - tons);
  const store = { ...served, stock, base };
  const cost = resolveCost(worksPrice(key, level), world.climate);
  const totalMs = Math.max(1, Math.round((worksHours(world.tech, level) / 24) * dayMs));
  const work = newWork(cost, totalMs, 'new');
  return {
    ...outlook([...queue, work], store, dayMs).get('new')!,
    cost, totalMs, dayMs, perDay: workPerDay(work, dayMs),
    free: (good) => Math.max(0, (stock[good] ?? 0) - (store.kept[good] ?? 0)),
    reserve: (Object.keys(cost) as ResourceId[]).some((good) => (store.kept[good] ?? 0) > 0),
    // Conversion can be ordered even when it must wait from the start.
    short: level === 'generic' ? [] : startShortfall(work, store, dayMs),
  };
}

/** Works shorter than a day read by the hour: a daily take above the whole
 * price would mislead. */
export const paceOf = (perDay: number, totalMs: number, dayMs: number) =>
  totalMs < dayMs ? { unit: 'hour' as const, amount: perDay / 24 } : { unit: 'day' as const, amount: perDay };
