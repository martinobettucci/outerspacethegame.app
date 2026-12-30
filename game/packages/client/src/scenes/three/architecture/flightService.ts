/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { BUILDING_LEVELS, probeBuildCost, type BuildingKey } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../../../api';
import type { BerthPlan } from '../../berthPlan';
import { storeCrew } from './stockReadings';

export const flightKeys = ['spaceport', 'probe_pad', 'telescope', 'obs_station'] as const;
export type FlightKey = typeof flightKeys[number];
export const isFlight = (key?: BuildingKey): key is FlightKey =>
  key === 'spaceport' || key === 'probe_pad' || key === 'telescope' || key === 'obs_station';

export type FlightStop = 'crew' | 'water' | 'cells' | 'paused' | 'allowance' | 'ore' | 'silicon' | 'unavailable';
export interface FlightReading {
  /** The highest probe that could be ordered now. No pending launch is inferred. */
  grade: number;
  /** One bit per physical berth, including covered visitors. */
  occupied: number;
  load: number;
  stop?: FlightStop;
  /** Fraction of the first accessory in progress on this post. */
  article?: number;
  /** The next more expensive test is on hold. */
  waiting?: 'ore' | 'silicon';
}
type World = Pick<PlanetDetail, 'population'> & Partial<Pick<PlanetDetail, 'probes' | 'stock' | 'shift' | 'machining' | 'planetEfficiency'>>;
const clip = (n: number) => Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;

/** Called on the accepted colony reading, never from a render loop. The
 * service rate already includes attendance and the benefit of the post.
 * Even a positive pooled rate says nothing about an empty local desk. */
export function flightService(b: PlanetBuilding, world: World, plan?: BerthPlan): FlightReading {
  let occupied = 0;
  if (b.key === 'spaceport' && plan) for (const berth of plan.berths)
    if (berth.portId === b.id && berth.guest) occupied |= 1 << berth.index;
  const off = (stop: FlightStop): FlightReading => ({ grade: 0, occupied, load: 0, stop });
  const hp = b.condition;
  if (b.status !== 'active' || b.works || hp?.abandoned || hp?.repairDueAt != null || hp?.hp === 0)
    return off('unavailable');
  if (!(b.runPct > 0) || b.limiting === 'paused' || b.limiting === 'stopped') return off('paused');
  const present = storeCrew(b, world.shift);
  if (!(world.population > 0) || b.limiting === 'no_team' || !(present > 0)) {
    const lack = b.workforce > 0 && b.service?.standby ? b.service.lacks[0] : undefined;
    return off(lack === 'water' ? 'water' : lack === 'fuel_cells' ? 'cells' : 'crew');
  }
  const ratio = b.workforceU ?? b.workforce / Math.max(1, b.workforceOptimal);
  // A partial colony reading can lack the service card. Only this
  // estimate uses the world mean. A service card gives its own rate.
  const served = b.service?.effective ?? b.service?.rate ??
    clip(ratio * present) * clip(world.planetEfficiency ?? 1);
  const load = clip(served) * (hp ? clip(hp.hp / hp.maxHp) : 1);
  if (!(load > 0)) return off('unavailable');
  const order = world.machining?.find(o => o.kind === 'item' && o.hostId === b.id && o.status === 'running');
  const article = order && order.stepsTotal > 0 ? clip(order.stepsDone / order.stepsTotal) : undefined;
  if (b.key !== 'probe_pad') return { load, occupied, grade: 0, article };
  const quota = world.probes;
  if (!quota?.maxLevel || !world.stock) return off('unavailable');
  if (quota.built >= quota.capacity) return off('allowance');
  let grade = 0;
  for (const level of BUILDING_LEVELS) {
    if (level > Math.min(quota.maxLevel, b.level)) break;
    const cost = probeBuildCost(level, quota.materialDiscount);
    const missing = (['ore', 'silicon'] as const).find(id => !((world.stock?.[id]?.amount ?? 0) >= (cost[id] ?? 0)));
    if (missing) {
      return grade ? { load, occupied, grade, article, waiting: missing } : off(missing);
    }
    grade = level;
  }
  return { load, occupied, grade, article };
}

/** A free berth holds its safe pose. A new guest cannot borrow the time
 * before it arrived. The optical and tanker benches obey the same clutch. */
export class FlightShafts {
  readonly berths = Array.from({ length: 6 }, () => 0);
  article?: number;
  optics = 0;
  coupling = 0;
  occupied = 0;
  grade = 0;
  advance(distance: number, reading?: FlightReading) {
    const occupied = reading?.occupied ?? 0, grade = reading?.grade ?? 0;
    for (let i = 0; i < this.berths.length; i++)
      if (this.occupied & occupied & (1 << i)) this.berths[i] = this.berths[i]! + distance;
    if (grade >= 2 && this.grade >= 2) this.optics += distance;
    if (grade >= 3 && this.grade >= 3) this.coupling += distance;
    this.article = reading?.article;
    this.occupied = occupied;
    this.grade = grade;
  }
}
