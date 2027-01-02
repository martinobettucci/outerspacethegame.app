/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import {
  CRYSTAL_RESOURCES, GEAR, HULLS, UNITS, buildableSizes, recipeEngine, type BuildingKey,
  type EngineType, type HullCategory, type HullSize, type ResourceId, type UnitKey, type WorkSubject,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, WorkReading } from '../../../api';
import { storeCrew } from './stockReadings';

export const yardKeys = ['shipyard', 'stargate_yard', 'weapon_foundry', 'military_district'] as const;
export type YardKey = typeof yardKeys[number];
export const isYard = (key?: BuildingKey): key is YardKey => yardKeys.some(k => k === key);

export type Workpiece =
  | { kind: 'hull'; category: HullCategory; size: HullSize }
  | { kind: 'sector'; crystal?: ResourceId }
  | { kind: 'unit'; key: UnitKey; level: number }
  | { kind: 'weapon'; key: string };
export interface YardFit {
  engine?: EngineType;
  part?: Workpiece;
  article?: string;
}
export type YardStop = 'order' | 'crew' | 'goods' | 'held' | 'suspended' | 'paused' | 'unavailable'
  | 'queued' | 'line' | 'partner' | 'delivery' | 'full';
type Reason = { stop: YardStop; good?: ResourceId };
type Station = { speed: number; until?: number; lock?: Reason };
export interface YardReading extends Partial<Reason> {
  fit: YardFit;
  load: number;
  main?: Station;
  bench?: Station;
  next?: number;
}
export type YardWorld = Pick<PlanetDetail, 'population'> & Partial<Pick<PlanetDetail,
  'planetEfficiency' | 'shift' | 'orders' | 'machining' | 'natalEngine' | 'serverNowMs' | 'hibernation'>>;

const clip = (n: number) => Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;
const goods = (good?: ResourceId): Reason => ({ stop: 'goods', good });

/** The host sets the limit on a unit, including small units of higher
 * grades. An upgrade's grade, by contrast, is independent of its foundry. */
function piece(b: PlanetBuilding, kind: WorkReading['kind'], s: WorkSubject, order?: WorkReading): Workpiece | string | undefined {
  if (kind === 'item') {
    const g = GEAR[s.name];
    if (g?.fabricator !== b.key || (g.fabricatorMinLevel ?? 1) > b.level) return;
    return b.key === 'weapon_foundry' ? { kind: 'weapon', key: g.key } : g.key;
  }
  if (b.key === 'stargate_yard' && kind === 'gate')
    return { kind: 'sector', crystal: CRYSTAL_RESOURCES.find(r => (order?.price[r] ?? 0) > 0) };
  if (b.key === 'shipyard' && kind === 'ship') {
    const hull = Object.values(HULLS).find(h => h.category === s.category && h.size === s.size);
    if (hull && buildableSizes(b.level as 1 | 2 | 3).includes(hull.size))
      return { kind: 'hull', category: hull.category, size: hull.size };
  }
  if (b.key === 'military_district' && kind === 'unit' && s.level && Number.isInteger(s.level)) {
    const unit = UNITS[s.name as UnitKey];
    if (unit && s.level > 0 && s.level <= Math.min(b.level, unit.levels))
      return { kind: 'unit', key: unit.key, level: s.level };
  }
}

function lock(b: PlanetBuilding, world: YardWorld, presence: number): Reason | undefined {
  const hp = b.condition;
  if (b.status !== 'active' || b.works || hp?.abandoned || hp?.hp === 0 || hp?.repairDueAt != null
      || world.hibernation?.mode === 'sealed') return { stop: 'unavailable' };
  if (b.limiting === 'storage_full') return { stop: 'full' };
  if (!(b.runPct > 0) || b.limiting === 'paused' || b.limiting === 'stopped') return { stop: 'paused' };
  if (!(world.population > 0) || !(presence > 0) || b.limiting === 'no_team') {
    const good = b.workforce > 0 && b.service?.standby && b.service.lacks[0];
    return good ? goods(good) : { stop: 'crew' };
  }
}

type Job = { id: string; payload: Workpiece | string; seated: boolean; until?: number; reason?: Reason; end?: Reason };
function orderJob(o: WorkReading, payload: Workpiece | string, now?: number): Job {
  const target = Math.min(o.limitMs ?? o.totalMs, o.totalMs);
  const end: Reason = { stop: o.kind === 'gate' && o.subject?.shared ? 'partner' : 'delivery' };
  const reached = Date.parse(o.asOf) + target - o.doneMs;
  const halt = o.stop && Date.parse(o.stop.at);
  const dries = halt != null && halt < reached;
  const until = dries ? halt : reached;
  const reason = o.doneMs >= target ? end
    : o.state === 'suspended' || o.state === 'held' ? { stop: o.state } as const
    : o.subject?.missingLine ? { stop: 'line' } as const
    : o.waitingFor.length ? goods(o.waitingFor[0])
    : o.state !== 'running' ? { stop: 'queued' } as const
    : undefined;
  const atEnd = dries ? goods(o.stop?.goods[0]) : end;
  return { id: o.id, payload, seated: o.doneMs > 0 || !reason, until, end: atEnd,
    reason: reason ?? (now !== undefined && now >= until ? atEnd : undefined) };
}

// A stopped part already on its seat takes precedence over a future
// delivery. Running work wins even when an older job is suspended.
const rank = (job: Job) => !job.reason ? 3 : job.seated ? 2 : job.reason.stop === 'queued' ? 0 : 1;
function choose(first: Job | undefined, job: Job) {
  if (!first || rank(job) > rank(first)) return job;
  // All gate sectors have the same seat. It stays in use as long as
  // any paid local share is still advancing on this yard.
  if (!first.reason && !job.reason && typeof job.payload !== 'string' && job.payload.kind === 'sector'
      && (job.until ?? 0) > (first.until ?? 0)) return job;
  return first;
}

function station(job: Job | undefined, rate: number, off?: Reason): Station | undefined {
  if (!job) return;
  const block = off ?? job.reason;
  return block || !rate ? { speed: 0, lock: block ?? { stop: 'unavailable' } }
    : { speed: rate, until: job.until, lock: job.end };
}

function read(fit: YardFit, main?: Station, bench?: Station): YardReading {
  const load = Math.max(main?.speed ?? 0, bench?.speed ?? 0);
  const next = Math.min(main?.until ?? Infinity, bench?.until ?? Infinity);
  return { fit, main, bench, load, next: Number.isFinite(next) ? next : undefined,
    ...(!load && (main?.lock ?? bench?.lock ?? { stop: 'order' })) };
}

/** A sampled price has already been paid up to this point. Only the
 * announced checkpoint can cut a running clock between two readings. */
export function yardAt(reading: YardReading, now: number) {
  if (reading.next === undefined || now < reading.next) return reading;
  const current = (s?: Station) => s?.until !== undefined && now >= s.until ? { speed: 0, lock: s.lock } : s;
  return read(reading.fit, current(reading.main), current(reading.bench));
}

// Damage dims the surface machinery but does not slow an order on the server.
export function yardService(b: PlanetBuilding, world: Partial<YardWorld>) {
  const health = b.condition;
  const condition = health && health.hp > 0 ? { ...health, hp: health.maxHp } : health;
  const reading = yardOrders({ ...b, runPct: b.runPct ?? 100, condition }, { ...world, population: world.population ?? 0 });
  return world.serverNowMs === undefined ? reading : yardAt(reading, world.serverNowMs);
}

export function yardOrders(b: PlanetBuilding, world: YardWorld): YardReading {
  return yardSelection(b, world).reading;
}

/** Keep the identity of the selected job for the view from inside. Matching
 * a part by name alone loses its stage when two tickets ask for the same part. */
export function yardSelection(b: PlanetBuilding, world: YardWorld) {
  let main: Job | undefined, bench: Job | undefined, count = 0;
  const accept = (job: Job) => {
    if (typeof job.payload === 'string') bench = choose(bench, job);
    else {
      main = choose(main, job);
      count++;
    }
  };
  for (const o of world.orders ?? []) {
    const s = o.subject;
    if (s?.hostId !== b.id || s.store !== 'world') continue;
    const payload = piece(b, o.kind, s, o);
    if (payload) accept(orderJob(o, payload, world.serverNowMs));
  }
  // An allocated L3 factory is a source of inputs, never a second host.
  for (const o of world.machining ?? []) {
    if (o.hostId !== b.id || world.orders?.some(w => w.id === o.id)) continue;
    const payload = piece(b, o.kind, { ...o, hostId: b.id, targetId: undefined, store: 'world' });
    if (!payload) continue;
    const reason: Reason | undefined = o.stepsDone >= o.stepsTotal ? { stop: 'delivery' }
      : o.status === 'running' ? undefined : o.status === 'no_line' ? { stop: 'line' }
      : o.status === 'starved' ? goods() : { stop: o.status };
    accept({ id: o.id, payload, reason, seated: o.stepsDone > 0 || !reason });
  }
  const fit: YardFit = {};
  if (b.key === 'shipyard') fit.engine = recipeEngine(b.recipe) ?? world.natalEngine;
  if (main?.seated && typeof main.payload !== 'string') fit.part = main.payload;
  if (bench?.seated && typeof bench.payload === 'string') fit.article = bench.payload;
  const presence = storeCrew(b, world.shift), off = lock(b, world, presence);
  const selected = (reading: YardReading) => ({ reading, id: main?.id, count });
  if (!main && !bench && off) return selected({ fit, load: 0, ...off });
  const health = b.condition ? clip(b.condition.hp / b.condition.maxHp) : 1;
  const fallback = clip((b.workforceU ?? b.workforce / Math.max(1, b.workforceOptimal)) * presence)
    * clip(world.planetEfficiency ?? 1);
  const rate = b.service?.rate ?? fallback;
  return selected(read(fit, station(main, clip(b.service?.effective ?? rate) * health, off),
    station(bench, clip(b.service?.articleRate ?? rate) * health, off)));
}

/** The two tools can stop independently during the same camera frame. */
export class YardShafts {
  main = 0;
  bench = 0;
  // Only medium plating drives the rolls, only a large hull drives
  // the upper gauge. An empty slip keeps the last pose of each head.
  medium = 0;
  large = 0;
  mainOn = 0;
  benchOn = 0;
  size?: HullSize;
  private held = false;
  advance(dt: number, held: boolean, reading?: YardReading) {
    const main = reading?.main?.speed ?? 0, bench = reading?.bench?.speed ?? 0;
    const size = reading?.fit.part?.kind === 'hull' ? reading.fit.part.size : undefined;
    if (!this.held && !held) {
      const travel = main ? dt * this.mainOn : 0;
      this.main += travel;
      if (size === 'm' && this.size === size) this.medium += travel;
      if (size === 'l' && this.size === size) this.large += travel;
      if (bench) this.bench += dt * this.benchOn;
    }
    const change = main !== this.mainOn || bench !== this.benchOn || size !== this.size;
    this.size = size;
    this.mainOn = main;
    this.benchOn = bench;
    this.held = held;
    return change;
  }
}
