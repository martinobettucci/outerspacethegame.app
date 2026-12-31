/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §§14.231, 14.237 */
/** What the inside of a shipyard shows, read from what its owner already sees. */
import { buildableSizes, HULLS, shipBuildCost, type EngineType, type HullCategory, type HullSize, type ResourceId } from '@atg/shared';
import type { PlanetBuilding, WorkReading } from '../api';
import { yardAt, yardOrders, type YardStop, type YardWorld } from '../scenes/three/architecture/yardOrders';
import type { RoomState } from './roomPlan';
import type { TelescopeFacts } from './telescope';

/** The stages of a hull, the share of the work at which each one starts, and the steps that can be seen in it. */
export const HULL_STAGES = [
  { stage: 'keel', from: 0, steps: 1 }, { stage: 'frames', from: 0.15, steps: 5 }, { stage: 'plates', from: 0.4, steps: 7 }, { stage: 'engine', from: 0.75, steps: 3 }, { stage: 'closed', from: 0.9, steps: 1 },
] as const;
export type HullStage = (typeof HULL_STAGES)[number]['stage'];
/** `step` counts from 1 to the steps of its stage. */
export interface HullStep { stage: HullStage; step: number }
export type YardState = 'works' | 'repair' | 'refit' | 'closed' | 'unstaffed' | 'paused' | 'missing' | 'running' | 'suspended' | 'queued' | 'delivery' | 'idle';
export interface YardFacts {
  state: YardState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** From 0 to 1, the same as on the surface: the slip, the bench, and the higher of the two. */
  main: number;
  side: number;
  pace: number;
  engine: EngineType;
  /** The hull on the slip. Null as long as no work has begun on one. */
  hull: ({ category: HullCategory; size: HullSize } & HullStep) | null;
  /** The accessory on the bench, whether its order advances, and how much of it is done. */
  bench: { item: string; making: boolean; done: number } | null;
  /** `share` is what is held against the dearest hull that this level can build. */
  feeds: { resource: ResourceId; share: number; short: boolean }[];
  /** Every good that an order of this yard waits for. */
  missing: ResourceId[];
  /** The hour of this world and what falls from its sky, as at a telescope: the slip stands in the open. */
  outside: TelescopeFacts['outside'];
}

const clip = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));
/** The stage of a hull and the step of that stage, for the share of its work that is done. */
export function stageOf(done: number): HullStep {
  // A hair above the edge: a share computed from milliseconds never falls one step short.
  const u = clip(done) + 1e-9, i = HULL_STAGES.reduce((n, s, k) => (u >= s.from ? k : n), 0), { stage, from, steps } = HULL_STAGES[i]!, to = HULL_STAGES[i + 1]?.from ?? 1;
  return { stage, step: Math.min(steps, 1 + Math.floor((steps * (u - from)) / (to - from))) };
}
/** Steel light and heavy, and fuel cells: the goods of a hull, in the order of the bays. */
export const YARD_GOODS = ['steel_l', 'steel_h', 'fuel_cells'] as const satisfies readonly ResourceId[];
/** The dearest price of each good among the hulls that this level can build. */
export function bayOf(level: number, good: ResourceId): number {
  const n = Math.min(3, Math.max(1, level)) as 1 | 2 | 3, sizes = buildableSizes(n);
  return Math.max(...Object.values(HULLS).filter((h) => sizes.includes(h.size)).map((h) => shipBuildCost(h, n)[good] ?? 0));
}

const said: Partial<Record<YardStop, YardState>> = { order: 'idle', suspended: 'suspended', queued: 'queued', line: 'queued', held: 'queued', delivery: 'delivery', paused: 'paused', crew: 'unstaffed' };

/** Damage slows no order of the world: the room keeps the true pace, and its notes tell the damage. */
const whole = (c: PlanetBuilding['condition']) => c && c.hp > 0 ? { ...c, hp: c.maxHp } : c;

/** `open` and `crew` come from the shift that every room reads the same way. */
export function yardFacts({ building, planet: w, load, outside }: RoomState, open: boolean, crew: number): YardFacts {
  const b = building as PlanetBuilding, now = w.serverNowMs, first = yardOrders({ ...b, runPct: b.runPct ?? 100, condition: whole(b.condition) }, w as YardWorld), reading = now === undefined ? first : yardAt(first, now);
  // The surface stops at the announced time, between two readings of the world.
  const served = open && crew > 0, turns = served && load !== 0, main = turns ? clip(reading.main?.speed ?? 0) : 0, side = turns ? clip(reading.bench?.speed ?? 0) : 0;
  const mine = (w.orders ?? []).filter((o) => o.subject?.hostId === b.id && o.subject.store === 'world');
  const shareOf = (o: WorkReading) => (o.doneMs + (o.state === 'running' && now !== undefined ? Math.max(0, now - Date.parse(o.asOf)) : 0)) / o.totalMs;
  /** The order that a station shows: the one at work, or else one that has begun. */
  const under = (kind: 'ship' | 'item', fits: (o: { name: string; size?: string; category?: string }) => boolean) => {
    const order = mine.filter((o) => o.kind === kind && fits(o.subject!)).sort((x, y) => Number(y.state === 'running') - Number(x.state === 'running') || y.doneMs - x.doneMs)[0];
    if (order) return shareOf(order);
    const line = (w.machining ?? []).filter((o) => o.hostId === b.id && o.kind === kind && fits(o)).sort((x, y) => Number(y.status === 'running') - Number(x.status === 'running') || y.stepsDone - x.stepsDone)[0];
    return line ? line.stepsDone / line.stepsTotal : 0;
  };
  const { part, article, engine } = reading.fit;
  const hull = part?.kind === 'hull' ? { category: part.category, size: part.size, ...stageOf(under('ship', (o) => o.category === part.category && o.size === part.size)) } : null;
  // An order that waits before its first step is on the bench by name only: the panel has the rest.
  const item = article ?? (w.machining ?? []).find((o) => o.kind === 'item' && o.hostId === b.id)?.name ?? mine.find((o) => o.kind === 'item')?.subject?.name;
  const bench = item ? { item, making: side > 0, done: Math.floor(10 * clip(under('item', (o) => o.name === item)) + 1e-9) / 10 } : null;
  // Each station waits for the goods of its own order.
  const waits = served ? [reading.main, reading.bench].flatMap((s, i) => (s && !s.speed && s.lock?.stop === 'goods'
    ? mine.filter((o) => o.kind === (i ? 'item' : 'ship') && o.waitingFor.length).flatMap((o) => o.waitingFor).concat(s.lock.good ?? []) : [])) : [];
  const missing = [...new Set(waits)], pace = Math.max(main, side), works = b.works || b.status === 'constructing' || b.status === 'demolishing';
  const state: YardState = b.status === 'retooling' ? 'refit' : works ? 'works' : b.condition?.repairDueAt != null ? 'repair' : !open ? 'closed' : !crew ? 'unstaffed'
    : missing.length ? 'missing' : pace > 0 || (!turns && reading.load > 0) ? 'running' : (reading.stop && said[reading.stop]) ?? 'queued';
  const { hp, maxHp } = b.condition ?? {}, held = (r: ResourceId) => Math.max(0, w.stock?.[r]?.amount ?? 0);
  return {
    state, main, side, pace, hull, bench, missing, engine: engine ?? 'cold', outside: outside ?? { daylight: 1, fall: null },
    damaged: state !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp,
    feeds: YARD_GOODS.map((resource) => ({ resource, share: clip(held(resource) / bayOf(b.level, resource)), short: missing.includes(resource) })),
  };
}
