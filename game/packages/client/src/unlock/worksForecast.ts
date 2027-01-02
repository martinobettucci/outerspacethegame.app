/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.198 | docs/MANUAL_PLAN.md §10.176 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DESIGN_SYSTEM_APP.md §14.149 | docs/DAT.md §14.143 */
/**
 * What a new work would take from a world and when it would run short, by the
 * shared rule and from the store that the server served. The works already open
 * count, because the oldest is served first.
 */
import {
  BUILDINGS, GENERIC_MINE, PREFABRICATION, TECH_NODES, advanceWorks, changePace, constructionPace, newWork, outlook, resolveCost,
  startShortfall, workPerDay, type ConstructionTerms, type WorkLevel,
  type BuildingKey, type CostBundle, type ResourceBundle, type ResourceId, type ResourceLedgerEntry, type WorkOutlook, type SchoolStore,
} from '@atg/shared';
import type { PlanetDetail, WorkReading } from '../api';

export type WorksWorld = Pick<PlanetDetail, 'climate' | 'worksStore' | 'ledger'> & { tech: Pick<PlanetDetail['tech'], 'worksFactor' | 'construction'> };

export interface WorksForecast extends WorkOutlook {
  cost: CostBundle;
  /** A line may only open once an older order gets its own supplies. */
  queued?: boolean;
  /** Real length without any stop, and real length of a game day. */
  totalMs: number;
  dayMs: number;
  perDay: ResourceBundle;
  pace?: ReturnType<typeof constructionPace>;
  /** In the store once the reserve of the residents is put aside. */
  free: (good: ResourceId) => number;
  /** At least one of its goods is kept for the residents. */
  reserve: boolean;
  /** Goods whose first hour is missing: the works wait from the start. */
  short: ReturnType<typeof startShortfall>;
}

/** Learned ranks remain visible. Show another only where the current DNA,
 * government and completed studies make it available now. */
export function visibleStudies(tech: PlanetDetail['tech']) {
  return PREFABRICATION.filter(key => tech.unlocked?.includes(key) ||
    (tech.available?.includes(key) && tech.maskAllowed?.includes(key) &&
      TECH_NODES[key].prerequisites.every(parent => tech.unlocked?.includes(parent))));
}

/** A level of a building, or the permanent conversion of a mine. */
type Stage = WorkLevel | 'generic';
const termsOf = (tech: WorksWorld['tech']): ConstructionTerms =>
  tech.construction ?? { industry: tech.worksFactor ?? 1, engineer: 0, trade: 0, rank: 0, agreed: true };
/** A retool takes no goods: only its time, by the rule of a construction.
 * The full crew is that of the level the building has. */
export const forecastRetool = (world: Pick<WorksWorld, 'tech' | 'worksStore'>, level: WorkLevel, workers: number) =>
  constructionPace(level, termsOf(world.tech), workers, world.worksStore.dayMs, 'retool');
export const worksPrice = (key: BuildingKey, level: Stage) =>
  level === 'generic' ? GENERIC_MINE.cost : level === 1 ? BUILDINGS[key].placementCost : BUILDINGS[key].levelUpCost[level - 2]!;

interface Around {
  /** Leaves the store before the work starts, such as the price of an unlock. */
  spent?: ReadonlyMap<string, number>;
  /** Building that goes up a level: it makes and uses nothing until the end. */
  raised?: string;
  workers?: number;
}

export function forecastWorks(
  world: WorksWorld, key: BuildingKey, level: Stage, { spent = new Map(), raised, workers = 0 }: Around = {},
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
  const paceFor = (crew: number) => level === 'generic'
    ? constructionPace(GENERIC_MINE.level, termsOf(world.tech), crew, dayMs, 'generic')
    : constructionPace(level, termsOf(world.tech), crew, dayMs, key);
  const pace = paceFor(workers);
  const { totalMs } = pace;
  // The start is measured at the pace without workers, as on the server.
  const work = { ...newWork(cost, totalMs, 'new'), noCrewMs: paceFor(0).totalMs };
  return {
    ...outlook([...queue, work], store, dayMs).get('new')!,
    cost, pace, totalMs, dayMs, perDay: workPerDay(work, dayMs),
    free: (good) => Math.max(0, (stock[good] ?? 0) - (store.kept[good] ?? 0)),
    reserve: (Object.keys(cost) as ResourceId[]).some((good) => (store.kept[good] ?? 0) > 0),
    // Conversion can be ordered even when it must wait from the start.
    short: level === 'generic' ? [] : startShortfall(work, store, dayMs),
  };
}

/** One physical store, including earlier requests and the residents' reserve.
 * Hours are game hours. Durations round up to the millisecond as on the server. */
export function forecastOrder(store: SchoolStore, cost: CostBundle, hours: number, line?: string): WorksForecast {
  const { queue, stock, kept, dayMs } = store;
  const totalMs = Math.max(1, Math.ceil(hours * dayMs / 24));
  const work = { ...newWork(cost, totalMs, 'new'), line };
  const ahead = outlook([...queue, work], store, dayMs).get(work.id)!;
  return {
    ...ahead, cost, totalMs, dayMs, perDay: workPerDay(work, dayMs),
    queued: !!line && queue.some(w => w.line === line && w.doneMs < w.totalMs && w.state !== 'suspended'),
    free: good => Math.max(0, (stock[good] ?? 0) - (kept[good] ?? 0)),
    reserve: (Object.keys(cost) as ResourceId[]).some(good => (kept[good] ?? 0) > 0),
    short: startShortfall(work, store, dayMs),
  };
}

/** A store read before the first full account arrives. A ship's hold has
 * no resident reserve or production of its own. */
export function stockOnly(stock: ResourceBundle, scale: number): SchoolStore {
  return { stock, base: {}, kept: {}, queue: [], dayMs: 86_400_000 / scale };
}

/** Select the same least occupied line as the yard, including suspended orders. */
export function workshopLine(world: Pick<PlanetDetail, 'worksStore' | 'buildings'>) {
  const count = (id: string) => world.worksStore.queue.filter(w => w.line === id).length;
  return world.buildings.filter(b => b.status === 'active' && b.level >= 3 && BUILDINGS[b.key].batchesPerDayByLevel)
    .sort((a, b) => count(a.id) - count(b.id) || a.id.localeCompare(b.id))[0]?.id;
}

/** Bring the whole queue to the same instant, then change just this site.
 * The current operating shift has already left the flows on a level. */
export function forecastCrew(store: PlanetDetail['worksStore'], w: WorkReading, workers: number, now: number, key?: string) {
  if (!w.level || !w.terms || w.state === 'suspended' || w.state === 'held') return null;
  const { queue, dayMs } = store;
  const elapsed = Math.max(0, Math.round(now - Date.parse(w.asOf)));
  const current = advanceWorks(queue, store, elapsed, dayMs);
  const site = current.works.find(row => row.id === w.id);
  if (!site || site.doneMs >= site.totalMs) return null;
  // A retool and a conversion have their own normal time, whatever hosts them.
  const pace = constructionPace(w.level, w.terms, workers, dayMs,
    w.kind === 'retool' || w.kind === 'generic' ? w.kind : key);
  const changed = changePace(site, pace.totalMs);
  const ahead = outlook(current.works.map(row => row === site ? changed : row),
    { ...store, stock: current.stock }, dayMs).get(w.id)!;
  return { pace, ...ahead, remaining: changed.totalMs - changed.doneMs,
    perDay: w.prepaid ? {} : workPerDay(changed, dayMs) };
}

/** For short works the hourly rate helps compare the daily rate to the price. */
export const paceOf = (perDay: number, totalMs: number, dayMs: number) =>
  totalMs < dayMs ? { unit: 'hour' as const, amount: perDay / 24 } : { unit: 'day' as const, amount: perDay };
