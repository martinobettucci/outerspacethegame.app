/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { ARTIFICIAL_LAND, builtMs, landPlots, type BuildingKey, type ResourceId } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, WorkReading } from '../../../api';
import { storeCrew } from './stockReadings';

export const civicKeys = ['diplomatic_district', 'casino', 'faction_hq', 'terraformer',
  'artificial_planet_yard', ARTIFICIAL_LAND] as const;
export type CivicKey = (typeof civicKeys)[number];
export const isCivic = (key?: BuildingKey): key is CivicKey => civicKeys.some(k => k === key);

export type CivicWorld = Pick<PlanetDetail, 'population'> & Partial<Pick<PlanetDetail,
  'planetEfficiency' | 'shift' | 'orders' | 'civil' | 'orbital' | 'serverNowMs' | 'hibernation' | 'land'>>;
export type CivicStop = 'unavailable' | 'crew' | 'goods' | 'paused' | 'power' | 'cycle' | 'hull'
  | 'held' | 'suspended' | 'waiting' | 'core';
/** During removal only the surrendered plot comes off line. Leave one
 * stationary machine on the last building while it is being dismantled. */
export const civicLevel = (b: Pick<PlanetBuilding, 'key' | 'level' | 'status' | 'upgradeTo'>) =>
  b.key === ARTIFICIAL_LAND ? Math.max(1, landPlots(b)) : b.level;
export const keptDeck = (b: PlanetBuilding) => b.key === ARTIFICIAL_LAND &&
  (b.status === 'constructing' || b.status === 'demolishing') && landPlots(b) > 0;
type Lock = { stop: CivicStop; good?: ResourceId };
export type CivicPiece = 'field' | 'truss' | 'fitting' | 'lift';
export interface CivicState extends Partial<Lock> {
  load: number;
  piece?: CivicPiece;
  progress?: number;
  cores?: number;
  next?: number;
}
export interface CivicReading extends CivicState { at?: (now: number) => CivicState }
export const civicAt = (reading: CivicReading, now: number) => reading.at?.(now) ?? reading;
const clip = (n: number) => Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;
const idle = (stop: CivicStop): CivicState => ({ load: 0, stop, piece: undefined });
const liftAt = 2 / 3; // the nacelle hoist opens for the last third
const frame = (progress: number, cores: number): CivicPiece => progress >= liftAt ? 'lift' : cores ? 'fitting' : 'truss';

function timed(field: boolean, start: number, end: number, speed: number, lock?: Lock) {
  const empty = idle(field ? 'cycle' : 'hull');
  return (now: number): CivicState => {
    if (!(now >= start && now < end)) return lock ? { ...empty, ...lock } : empty;
    const progress = (now - start) / (end - start);
    const piece = field ? lock ? undefined : 'field' : frame(progress, 0);
    return { load: lock ? 0 : speed, ...lock, progress, piece,
      next: !field && progress < liftAt ? Math.ceil(start + liftAt * (end - start)) : end };
  };
}

/** The next module is fitted only by the service, even at the last
 * checkpoint. Prior contributions can change the spacing between fits. */
function habitat(o: WorkReading, speed: number, lock?: Lock) {
  const parts = o.subject?.parts, cores = parts?.fitted ?? 0;
  const target = Math.min(o.totalMs, o.limitMs ?? o.totalMs);
  const base = Date.parse(o.asOf) - o.doneMs;
  const until = base + target, shortage = o.stop ? Date.parse(o.stop.at) : Infinity;
  const lift = Math.ceil(base + o.totalMs * liftAt);
  const waiting: Lock | undefined = o.state === 'held' || o.state === 'suspended' ? { stop: o.state }
    : parts?.waiting ? { stop: 'core' }
    : o.waitingFor.length ? { stop: 'goods', good: o.waitingFor[0] }
    : o.state !== 'running' ? { stop: 'waiting' } : undefined;
  return (now: number): CivicState => {
    const done = waiting ? o.doneMs : builtMs(o, now);
    const progress = clip(done / o.totalMs);
    const checkpoint = done >= target;
    const complete = progress === 1 && (!parts || cores >= parts.total);
    if (complete || !(o.totalMs > 0) || !Number.isFinite(until)) return idle('hull');
    const brake = waiting ?? (checkpoint ? { stop: 'core' } as const
      : now >= shortage ? { stop: 'goods', good: o.stop?.goods[0] } as const : undefined);
    const piece = done > 0 || cores || !brake ? frame(progress, cores) : undefined;
    const next = brake ? undefined : Math.min(until, shortage, progress < liftAt ? lift : Infinity);
    return { load: lock || brake ? 0 : speed, ...(lock ?? brake), piece, progress, cores, next };
  };
}

function duty(b: PlanetBuilding, w: CivicWorld, presence: number): Lock | undefined {
  const hp = b.condition;
  const deck = b.key === ARTIFICIAL_LAND;
  if ((!keptDeck(b) && (b.status !== 'active' || b.works)) || w.hibernation?.mode === 'sealed' ||
      hp?.abandoned || hp?.repairDueAt != null || hp?.hp === 0) return { stop: 'unavailable' };
  if (deck) return w.land?.powered && w.land.plots && w.land.buildingId === b.id ? undefined : { stop: 'power' };
  if (b.limiting === 'paused' || b.limiting === 'stopped') return { stop: 'paused' };
  if (!presence || b.limiting === 'no_team' || !(w.population > 0)) {
    const good = b.workforce && b.service?.standby && b.service.lacks[0];
    return good ? { stop: 'goods', good } : { stop: 'crew' };
  }
}

/** Service rates already contain the served shift. The two offices with
 * no rate still require a real crew for the desk to be seen at work. */
export function civicWork(b: PlanetBuilding, w: CivicWorld): CivicReading {
  const health = b.condition ? clip(b.condition.hp / b.condition.maxHp) : 1;
  const presence = storeCrew(b, w.shift);
  const assigned = b.workforceU ?? b.workforce / Math.max(1, b.workforceOptimal);
  const fallback = clip(assigned * presence) * clip(w.planetEfficiency ?? 1);
  const speed = health * (b.key === ARTIFICIAL_LAND ? 1 : clip(b.service?.effective ?? b.service?.rate ?? fallback));
  const lock = duty(b, w, presence) ?? (speed ? undefined : { stop: 'unavailable' } as const);
  const stopped = lock && { load: 0, ...lock };
  const sample = (at: (now: number) => CivicState) => ({ ...at(w.serverNowMs ?? 0), at });
  if (b.key === 'terraformer') {
    const c = w.civil?.cycle;
    if (!c || c.buildingId !== b.id || w.civil?.artificial || w.civil?.completedAt) return stopped ?? idle('cycle');
    return sample(timed(true, Date.parse(c.startedAt), Date.parse(c.dueAt), speed, lock));
  }
  if (b.key === 'artificial_planet_yard') {
    const order = w.orders?.find(o => o.kind === 'habitat' && o.subject?.store === 'world' && o.subject.hostId === b.id);
    if (order) return sample(habitat(order, speed, lock));
    const h = w.orbital?.hull;
    if (!h?.startedAt || !h.readyAt || h.assembling) return stopped ?? idle('hull');
    return sample(timed(false, Date.parse(h.startedAt), Date.parse(h.readyAt), speed, lock));
  }
  if (stopped) return stopped;
  if (b.key === ARTIFICIAL_LAND && w.land?.outAt) {
    const next = Date.parse(w.land.outAt);
    if (Number.isFinite(next)) return sample(t => t < next ? { load: speed, next } : idle('power'));
  }
  return { load: speed };
}
