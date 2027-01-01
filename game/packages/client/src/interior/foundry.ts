/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import { builtMs, GEAR, type ResourceId } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, WorkReading } from '../api';
import { yardSelection, type YardWorld } from '../scenes/three/architecture/yardOrders';
import { worksNow } from '../scenes/three/works/progress';
import type { RoomState } from './roomPlan';
import type { TelescopeFacts } from './telescope';

export type FoundryState = 'upgrade' | 'works' | 'repair' | 'abandoned' | 'closed' | 'unstaffed'
  | 'paused' | 'missing' | 'suspended' | 'queued' | 'delivery' | 'full' | 'idle' | 'running';
export type Assembly = 1 | 2 | 3;
export interface FoundryFacts {
  state: FoundryState;
  pace: number;
  damaged: boolean;
  queue: boolean;
  full: boolean;
  waiting: boolean;
  short: boolean;
  piece: { item: string; board: boolean; stage: Assembly } | null;
  feeds: { resource: ResourceId; amount: number; share: number; short: boolean }[];
  missing: ResourceId[];
  outside: TelescopeFacts['outside'];
}

export const patterns = Object.values(GEAR).filter(g => g.fabricator === 'weapon_foundry' && !g.design);
const goods = ['steel_l', 'steel_h', 'fuel_cells', 'silicon'] as const;
const stageOf = (done: number, total: number): Assembly =>
  total > 0 && done * 3 >= 2 * total ? 3 : total > 0 && done * 3 >= total ? 2 : 1;

const progress = (o: WorkReading, now?: number) =>
  builtMs(o, now ?? Date.parse(o.asOf));

/** Between full readings, invalidate only at the two joins, stop and delivery. */
export function foundryStep(host: string, w: PlanetDetail, time: number) {
  const now = worksNow(w, time);
  return (w.orders ?? []).filter(o => o.kind === 'item' && o.subject?.hostId === host
    && o.subject.store === 'world' && o.state === 'running').map(o => {
    const done = progress(o, now);
    return done >= Math.min(o.totalMs, o.limitMs ?? Infinity) || (o.stop && now >= Date.parse(o.stop.at))
      ? 0 : stageOf(done, o.totalMs);
  }).join(',');
}

export function foundryFacts({ building, planet, gear, load, outside }: RoomState, open: boolean, crew: number): FoundryFacts {
  const b = building as PlanetBuilding, c = b.condition;
  // A damaged structure slows no order. A repair or a ruin really closes it.
  const condition = c && c.hp > 0 ? { ...c, hp: c.maxHp } : c;
  const { reading, id, count } = yardSelection({ ...b, runPct: b.runPct ?? 100, condition }, planet as YardWorld);
  const order = id ? planet.orders?.find(o => o.id === id) : undefined;
  const summary = id && !order ? planet.machining?.find(o => o.id === id) : undefined;
  const done = order ? progress(order, planet.serverNowMs) : summary?.stepsDone ?? 0;
  const total = order ? order.totalMs : summary?.stepsTotal ?? 0;
  const paid = gear?.fabricating.filter(t => t.hostId === b.id && !t.order) ?? [];
  const waiting = paid.some(t => t.waitingForStorage);
  const full = gear?.privateFree === 0 || reading.stop === 'full' || waiting;
  const short = crew > 0 && !!b.service && b.service.present + 1e-9 < b.service.needed;
  const lacks = !crew && b.service?.standby ? b.service.lacks : [];
  const halted = order?.stop && planet.serverNowMs != null && planet.serverNowMs >= Date.parse(order.stop.at)
    ? order.stop.goods : [];
  const missing = reading.stop === 'goods'
    ? [...new Set(lacks.length ? lacks : [...(order ? order.waitingFor : []), ...halted, ...(reading.good ? [reading.good] : [])])] : [];
  const part = reading.fit.part;
  const piece = part?.kind === 'weapon' && done < total
    ? { item: part.key, board: !GEAR[part.key]!.level, stage: stageOf(done, total) } : null;
  const pace = open && crew > 0 && load !== 0 && piece ? reading.load : 0;
  const state: FoundryState =
    b.status === 'constructing' && b.upgradeTo ? 'upgrade'
    : c?.repairDueAt != null ? 'repair'
    : b.works || b.status === 'constructing' || b.status === 'demolishing' || b.status === 'retooling' ? 'works'
    : c?.abandoned ? 'abandoned' : !open ? 'closed'
    : reading.stop === 'goods' ? 'missing'
    : !crew ? 'unstaffed'
    : reading.stop === 'paused' || reading.stop === 'held' ? 'paused'
    : reading.stop === 'suspended' ? 'suspended'
    : pace > 0 ? 'running'
    : reading.stop === 'delivery' || (!count && paid.length && !full) ? 'delivery'
    : reading.stop === 'queued' || reading.stop === 'line' ? 'queued'
    : full ? 'full' : count ? 'paused' : 'idle';
  const available = patterns.filter(g => (g.fabricatorMinLevel ?? 1) <= b.level);
  return {
    pace, state, short, full, waiting, piece, missing, queue: count > 1 || state === 'queued',
    damaged: !!c && c.hp > 0 && c.hp < c.maxHp && state !== 'repair' && state !== 'abandoned',
    outside: outside ?? { daylight: 1, fall: null },
    feeds: goods.map(resource => {
      const capacity = Math.max(1, ...available.map(g => g.fabricationCost[resource] ?? 0));
      const amount = Math.max(0, planet.stock?.[resource]?.amount ?? 0);
      return { resource, amount, share: Math.min(1, amount / capacity), short: missing.includes(resource) };
    }),
  };
}
