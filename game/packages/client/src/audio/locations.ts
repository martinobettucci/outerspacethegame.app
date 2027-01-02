/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 | docs/AUDIO_PLAN.md §18 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 | docs/AUDIO_PLAN.md §17 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O1-72 | docs/DAT.md §14.82 */
/** @spec docs/BACKLOG.md#O1-45 | docs/AUDIO_PLAN.md §11.2 | docs/DAT.md §14.46 | docs/DESIGN_SYSTEM_APP.md §14.67 | docs/MANUAL_PLAN.md §10.46 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import { ARTIFICIAL_LAND, GENERIC_MINE, winchProgress } from '@atg/shared';
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { conditionAt, isActorSound, UNIT_WATCH, type ActorSound, type UnitKey } from '@atg/shared';
import type { PlanetDetail } from '../api';
import type { SurfaceWorld } from '../scenes/settlement';
import { slotsOf } from '../scenes/lots';
import { foodDemand, hasDrive, type DriveFrame } from '../scenes/three/architecture/buildingDrive';
import { siteActivity } from '../scenes/three/siteActivity';
import type { Projected } from '../scenes/three/surfaceRuntime';
import { hullService, type HullFrame, type HullReading } from '../scenes/three/hullDrive';
import type { Burn } from '../scenes/three/burn';
import { detailAt } from './aimMix';
import type { Contact } from './machineContacts';
import { civicAt, isCivic, type CivicReading } from '../scenes/three/architecture/civicWork';
import { yardSound } from './yardVoices';
import { isYard } from '../scenes/three/architecture/yardOrders';
import { isFlight } from '../scenes/three/architecture/flightService';
import { machineParts, type PartCamera } from './machineParts';
import type { Emission } from './listeningDesk';
/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14.2 | docs/DESIGN_SYSTEM_APP.md §14.143 */
type Placed = { id: string; x: number; y: number };
const STILL: Burn = {
  heat: 0, thrust: 0, brake: 0, rise: 0, roll: 0, pitch: 0, surge: 0, yaw: 0, phase: 'hover',
};
/** The units of the garrison, each at its post. An unpowered one is silent. */
export function garrisonNoise(
  units: readonly { id: string; key: UnitKey; powered: boolean }[],
  posts: readonly Placed[],
  width: number,
  height: number,
): Emission[] {
  return posts.flatMap((post) => {
    const unit = units.find((u) => u.id === post.id);
    if (!unit) return [];
    const power = unit.powered ? UNIT_WATCH : 0;
    return [{ ...project(post, width, height), id: unit.id, clip: unit.key, power, selected: false }];
  });
}
/** The hulls that stand on the colony, on the ground and at its berths. */
export function berthedNoise(
  ships: readonly Machine[],
  places: readonly Placed[],
  width: number,
  height: number,
): Emission[] {
  return places.flatMap((place) => {
    const ship = ships.find((s) => s.id === place.id);
    return ship ? engineNoise(ship, STILL, project(place, width, height), false) : [];
  });
}

export function project(p: { x: number; y: number }, w: number, h: number) {
  return { x: (p.x * 2) / Math.max(1, w) - 1, y: (p.y * 2) / Math.max(1, h) - 1 };
}
type SiteKey = PlanetDetail['buildings'][number];
type Direction = { x: number; y: number; selected: boolean };
/** One voice per part, even with a foreground monitor covering the map.
 * An emergency has its own location and its own time base. */
export function siteVoices(
  b: SiteKey,
  staffed: boolean,
  duty: number,
  building: boolean,
  at: Direction,
  service: Direction,
  ms: number,
  scale: number,
  motor?: number | DriveFrame,
  camera?: PartCamera,
  civic?: CivicReading,
) {
  const sources: Emission[] = [], contacts: Contact[] = [];
  const health = b.condition ? conditionAt(b.condition, ms, scale) : null;
  const open =
    staffed &&
    b.status === 'active' &&
    !b.condition?.abandoned &&
    b.condition?.hp !== 0 &&
    b.condition?.repairDueAt == null;
  // No activity, no sound (AUDIO_PLAN §14.2). The separator has a lower
  // motor and a lighter, quicker feed at the same spot. Equal total power.
  const power = open && duty > 0 ? (0.1 + 0.78 * duty) * (1 - 0.66 * (health?.severity ?? 0)) : 0;
  // A listener without a shaft supplies the service level before damage.
  // On both mounted machines the drive already accounts for the damage.
  // A checkpoint can precede the next paint. Keep the last joint positions
  // but cut their sound on the calendar edge, also on a held picture.
  const current = civic && civicAt(civic, ms);
  if (current) {
    if (!current.load || motor === undefined) motor = current.load;
    else if (typeof motor === 'number') motor = Math.min(motor, current.load);
    else if (motor.activity > current.load) motor = { ...motor, activity: current.load };
  }
  // Standing plots have their own cell supply through an extension.
  // The crew and its work noise still belong to the separate works.
  const deck = b.key === ARTIFICIAL_LAND && !!current?.load;
  const interlocked = isCivic(b.key) || isFlight(b.key) || isYard(b.key);
  if (hasDrive(b.key) && (!interlocked || motor !== undefined)) {
    // Fire and maintenance do not power the line. The motor already
    // includes the damage term and its last fraction of a turn on a stop.
    const cut = interlocked && !deck && (!open || !((current?.load ?? duty) > 0));
    const a = cut ? 0 : typeof motor === 'number' ? motor : motor?.activity ?? (open ? duty : 0);
    if (b.key === 'farm' && b.lines?.length) {
      for (const { recipe } of b.lines) {
        const part = typeof motor === 'object' ? motor.lines?.[recipe] : undefined;
        const level = part?.activity ?? foodDemand(b, recipe, a);
        const pitch = recipe === 'food_1' ? .82 : recipe === 'food_2' ? .86 : .9;
        sources.push({ ...at, id: b.id + '.' + recipe, clip: 'farm',
          power: .88 * level, rate: pitch + .16 * level, motor: level });
      }
    } else if (b.key === 'mine' && b.recipe === GENERIC_MINE.recipe) {
      sources.push({ ...at, id: b.id, clip: 'mine', power: .88 * a * .8, rate: .74 + .13 * a, motor: a });
      // A caller without a projected model hears both shafts at the same spot.
      if (!camera) sources.push({ ...at, id: b.id + '.sorter', clip: 'separator',
        power: .88 * a * .6, rate: .96 + .18 * a, motor: a });
    } else sources.push({ ...at, id: b.id, clip: b.key, power: .88 * a, rate: .86 + .16 * a, motor: a });
    if (camera && camera.detail > 0 && typeof motor === 'object' && a > 0 && (b.status === 'active' || deck)) {
      const parts = machineParts(b, motor, camera);
      const weight = 1 - camera.detail * (b.key === 'farm' ? .3 : .43);
      // The general loop of the building aimed at keeps its voice as its running parts do.
      for (let i = 0; i < sources.length; i++) sources[i] = { ...sources[i]!, weight, from: camera.aim, holds: !!camera.aim };
      sources.push(...parts.sources);
      contacts.push(...parts.contacts);
    }
  } else sources.push({ ...at, id: b.id, clip: b.key, power, rate: 0.86 + 0.16 * duty });
  if (health?.hot)
    sources.push({ ...service, id: b.id + '.fire', clip: 'fire', power: Math.sqrt(health.hot) * 0.86 });
  const maintenance = staffed && (health?.remainingMs ?? 0) > 0;
  if (maintenance) sources.push({ ...service, id: b.id + '.crew', clip: 'repair', power: 0.84 });
  else if (staffed && building && duty)
    sources.push({ ...service, id: b.id + '.build', clip: 'building', power: 0.64 * duty });
  return { sources, contacts, working: maintenance || !!(staffed && building && duty) };
}
export function localIndustry(
  world: SurfaceWorld,
  pins: readonly Projected[],
  width: number,
  height: number,
  selectedId: string | null,
  ms: number,
  scale: number,
  motor?: (id: string) => number | DriveFrame | undefined,
  camera?: {
    zoom: number;
    project(index: number, x: number, y: number, z: number): { x: number; y: number } | undefined;
  },
) {
  const sources: Emission[] = [], contacts: Contact[] = [];
  let working = world.machining?.some((o) => o.status === 'running') ?? false;
  let follow = false;
  const slots = slotsOf(world.buildings, world.tiles);
  const plots = world.buildings.flatMap((b) => {
    const index = slots.get(b.id)!;
    const pin = pins[index];
    return pin ? [{ b, index, pin, location: project(pin, width, height) }] : [];
  });
  // The building aimed at is the one whose plot is nearest the middle of the picture.
  const from = (p: { x: number; y: number }) => Math.hypot(p.x, p.y);
  const aimed = plots.reduce<(typeof plots)[number] | undefined>(
    (best, one) => (!best || from(one.location) < from(best.location) ? one : best), undefined)?.b;
  for (const { b, index, pin, location } of plots) {
    const common = { ...location, selected: selectedId === b.id };
    const activity = siteActivity(b, world);
    const frame = motor?.(b.id);
    const shaft = activity.yard ? yardSound(activity.yard, ms, frame) : frame ?? activity.flight?.load;
    const detail = camera && hasDrive(b.key) ? detailAt(common.x, common.y, camera.zoom) : 0;
    follow ||= detail > 0 && typeof shaft === 'object' && shaft.activity > 0 && !shaft.still;
    const view = siteVoices(
      b,
      (world.population > 0 || b.recipe === GENERIC_MINE.recipe && activity.load > 0) && world.hibernation?.mode !== 'sealed',
      activity.load,
      activity.use === 'works',
      common,
      common,
      ms,
      scale,
      shaft,
      camera && {
        inspect: false, selected: common.selected,
        detail,
        aim: b === aimed ? location : undefined,
        project: (x, y, z) => project(camera.project(index, x, y, z) ?? pin, width, height),
      },
      activity.civic,
    );
    sources.push(...view.sources);
    contacts.push(...view.contacts);
    working ||= view.working;
  }
  return { sources, contacts, working, follow };
}

type Machine = HullReading;
export function hullSound(ship: Machine): ActorSound | undefined {
  const clip =
    ship.hullSize && ship.hullCategory !== 'probe' && ship.hullCategory !== 'personal'
      ? ship.hullCategory + '_' + ship.hullSize
      : ship.hullCategory;
  return isActorSound(clip) ? clip : undefined;
}
export function engineNoise(
  ship: Machine,
  burn: Burn,
  pos: { x: number; y: number },
  selected: boolean,
  monitor = false,
  at = Date.now(),
) {
  const clip = hullSound(ship);
  if (!clip || !ship.id) return [];
  const power = 'power' in burn ? (burn as HullFrame).power : hullService(ship, at).power;
  if (!power) return monitor ? [{ ...pos, selected, id: ship.id, clip, power: 0, rate: 0.9 }] : [];
  const level = monitor ? 0.49 : ship.status === 'docked' ? 0.16 : 0.29;
  const origin = { ...pos, selected };
  const sources: Emission[] = [
    { ...origin, id: ship.id, clip, power: level + 0.4 * burn.heat, rate: 0.9 + burn.heat * 0.2 },
  ];
  if (ship.noxWork && ship.status === 'hovering' && ship.noxWork.started <= at && at < ship.noxWork.due) {
    const progress = winchProgress(ship.noxWork, at);
    // The operator hears the cable spool up, the slower cutting head
    // and finally the drum under load. This is one spatial emitter.
    const cable = Math.max(0, 1 - Math.min(progress, 1 - progress) * 5);
    sources.push({
      ...origin,
      id: ship.id + '.nox',
      clip: 'crystal_extractor',
      power: (monitor ? 0.44 : 0.29) + 0.12 * cable,
      rate: 0.76 + 0.25 * cable,
    });
  }
  if (burn.thrust > 0.01)
    sources.push({
      ...origin,
      id: ship.id + '.thrust',
      clip: 'hot',
      power: burn.thrust * 0.54,
      rate: 0.91 + 0.14 * burn.heat,
    });
  if (burn.brake > 0.01 || burn.phase === 'settle')
    sources.push({
      ...origin,
      id: ship.id + '.brake',
      clip: 'coast',
      power: 0.57 * Math.max(burn.brake, burn.heat * 0.74),
      rate: 0.76 + 0.28 * burn.heat,
    });
  return power === 1 ? sources : sources.map(point => ({
    ...point, power: point.power * power, rate: (point.rate ?? 1) * (0.65 + 0.35 * power),
  }));
}
