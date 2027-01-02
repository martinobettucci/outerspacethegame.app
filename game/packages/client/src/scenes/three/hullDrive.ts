/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
import { occupiesDock, totalFuelUnits } from '@atg/shared';
import type { ShipView } from '../../api';
import { sampleBurn, type Burn } from './burn';
import { EngineLog, type DriveRecord } from './exhaust';
import { seedOf } from './seedOf';

/** A projection of the readings already visible in this view. A portrait
 * may have only a shape. No lookup of a missing crew or of a target. */
export type HullReading = DriveRecord & Partial<Pick<ShipView,
  'withoutPort' | 'dockedBodyId' | 'hoverBodyId' | 'custody' | 'fuel' | 'fuelType' | 'fuelRatePerDay' |
  'engineType' | 'crewCount' | 'crewPeople' | 'survival' | 'conversions' | 'quayOpensAt' | 'cargo' |
  'settlers' | 'vehicleContainers' | 'installingItem' | 'aboard' | 'transponderOn' | 'transfer' |
  'anchoredProbeId' | 'probeLevel' | 'noxWork' | 'meetingAway' | 'harvestRig' | 'harvestingStarId' |
  'claimRig' | 'claimingTargetId' | 'claimsAt'
>> & {
  hullCategory: string;
  hullSize?: string | null;
  hull?: Pick<ShipView['hull'], 'hp' | 'maxHp'>;
  crusader?: Pick<NonNullable<ShipView['crusader']>, 'docks'> &
    Partial<Pick<NonNullable<ShipView['crusader']>, 'shift' | 'pop'>> | null;
  itemCargo?: readonly string[];
  /** A combat sight has no itinerary or tank ledger. */
  activeStation?: boolean;
  sighting?: { condition?: number; watch?: boolean; empty?: boolean };
};

function remaining(s: DriveRecord, now: number) {
  const m = s.mission;
  if (s.status !== 'transit' || !m) return -Infinity;
  const start = Date.parse(m.departedAt), end = Date.parse(m.flightEndsAt ?? m.arrivesAt);
  return start <= now && end > start ? end - now : -Infinity;
}

export const onLeg = (s: DriveRecord, now: number) => remaining(s, now) > 0;

export function hullService(ship: HullReading, now: number, leader?: DriveRecord) {
  const { status, hullCategory: cat, hullSize, hull, fuel, conversions } = ship;
  const guest = status === 'docked' && !!ship.followShipId;
  const landed = !guest && (status === 'docked' || status === 'colonizing');
  const berthed = landed && status === 'docked' && !ship.withoutPort && occupiesDock(cat, hullSize ?? null);
  const course = status === 'hovering' && ship.followShipId && leader ? leader : ship;
  const left = remaining(course, now);
  const reported = !!ship.sighting && status === 'transit';
  const flight = reported || left > 0;
  const paid = reported || left > -5000;
  const free = status === 'idle' || status === 'hovering' || flight;
  const health = hull && hull.maxHp > 0 ? Math.max(0, Math.min(1, hull.hp / hull.maxHp)) : ship.sighting?.condition ?? 1;
  const cryo = (conversions?.cryo_stasis_pod?.processEndsAtMs ?? 0) > now ||
    (conversions?.cryo_stasis_pod_enhanced?.processEndsAtMs ?? 0) > now;
  const automatic = cat === 'personal' || cat === 'probe';
  const crew = automatic || cryo ? 0 :
    Math.max(0, (ship.crewCount ?? 0) - (ship.survival?.standby ? ship.crewPeople?.forged ?? 0 : 0));
  // A contact can report a working service without naming a watch.
  const watch = !automatic && (crew > 0 || !!ship.sighting?.watch);
  // A Crusader has a separate working population. It can keep its
  // services without lighting an empty bridge.
  const shift = ship.crusader?.shift;
  const working = !!shift && (ship.crusader?.pop?.actives ?? 0) > 0 &&
    shift.human + shift.vess + (ship.survival?.standby ? 0 : shift.forged) > 0;
  const reportedHover = ship.sighting && ship.sighting.watch === undefined && status === 'hovering';
  const staffed = automatic || watch || working || !!ship.activeStation || reportedHover;
  const supplied = status === 'hovering' && !!ship.hoverBodyId && ship.fuelRatePerDay === 0;
  // Travel is paid at departure. A planet can pay for station keeping.
  const paying = !landed && !paid && !supplied && cat !== 'personal';
  const dry = paying && (ship.sighting?.empty || (fuel && (cat === 'probe' ? totalFuelUnits(fuel) :
    fuel[ship.engineType ?? ship.fuelType ?? ''] ?? 0) <= 0));
  // A meeting removes remote commands and sight. The Sovereign is on
  // board for the journey out, the rendezvous and the return.
  const power = !ship.custody && !guest && !dry &&
    (paid || ((landed || free) && staffed)) ? health : 0;
  const transfer = !!power && free && cat === 'probe' && ship.probeLevel === 3 &&
    !!ship.transfer?.targetId && (!ship.transfer.endsAt || Date.parse(ship.transfer.endsAt) > now);
  return { landed, berthed, free, power, windows: watch ? power : 0, flight, transfer };
}
type Service = ReturnType<typeof hullService>;
export const berthSizes = ['s', 'm', 'l'] as const;
export type HullFrame = Burn & Service & {
  time: number;
  held: boolean;
  /** A finite sound, light or service deadline still needs sampling on hold. */
  changing: boolean;
  gear: number;
  lock: number;
  clamps: readonly number[];
  deployment: number;
  coupling: number;
  freight: number;
  passage: number;
  handling: number;
  crane: number;
  collecting: boolean;
  claiming: boolean;
  pumpAngle: number;
  cableAngle: number;
  contactMoving: boolean;
  clampMoving: boolean;
  freightMoving: boolean;
  passageMoving: boolean;
  armMoving: boolean;
  hatchMoving: boolean;
  probeMoving: boolean;
  coverMoving: boolean;
  craneMoving: boolean;
  beacon: boolean;
  receiving: boolean;
};

/** A miniature uses exactly the same jet controls as the full hull. */
export function jetSignal(f: HullFrame, power = f.power): Burn {
  return power === 1 ? f : { ...f, heat: f.heat * power, thrust: f.thrust * power, brake: f.brake * power };
}

const step = (x: number, target: number, by: number) => x + Math.sign(target - x) * Math.min(by, Math.abs(target - x));
const ease = (x: number) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const stroke = (t: number) => ease(t) * ease(4 - t);
const cold = sampleBurn(0, 0, 0, 0, 'parked', true);
const observed: Burn = { ...cold, phase: 'cruise', heat: .9, thrust: .68 };

function atQuay(s: HullReading, now: number) {
  return s.status === 'docked' && s.dockedBodyId && !s.followShipId && !s.custody &&
    (!s.quayOpensAt || Date.parse(s.quayOpensAt) <= now);
}

function freightChange(before: HullReading, after: HullReading) {
  if (before.installingItem || after.installingItem) return 0;
  for (const s of [before, after]) {
    if (s.aboard?.works.some(w => w.subject?.store === 'hold') ||
      (s.conversions && Object.values(s.conversions).some(c => c.runPct > 0 || c.processEndsAtMs))) return 0;
  }
  let sign = 0;
  if (before.cargo && after.cargo) {
    for (const key of new Set([...Object.keys(before.cargo), ...Object.keys(after.cargo)])) {
      const diff = (after.cargo[key] ?? 0) - (before.cargo[key] ?? 0);
      if (Math.abs(diff) <= 1e-8) continue;
      if (sign && sign !== Math.sign(diff)) return 0;
      sign = Math.sign(diff);
    }
  }
  const items = before.itemCargo && after.itemCargo ? after.itemCargo.length - before.itemCargo.length : 0;
  const vehicles = before.vehicleContainers != null && after.vehicleContainers != null
    ? after.vehicleContainers - before.vehicleContainers : 0;
  for (const diff of [items, vehicles]) {
    if (sign * diff < 0) return 0;
    sign ||= Math.sign(diff);
  }
  return sign;
}

/** One drive per ship in a viewport. Seconds are the visible clock, now
 * is the server date. Holding a picture does not extend an order. */
export class HullDrive {
  private engine?: EngineLog;
  private pose?: HullFrame;
  private previous?: HullReading;
  private last = 0;
  private held = false;
  private time = 0;
  private gear = 0;
  private lock = 0;
  private clamps = [0, 0, 0];
  private deployment = 0;
  private coupling = 0;
  private pumpAngle = 0;
  private cableAngle = 0;
  private direction = 0;
  private freight = 4;
  private passage = 4;

  sample(s: HullReading, now: number, seconds: number, held: boolean, leader?: DriveRecord, connected = true): HullFrame {
    const service = hullService(s, now, leader);
    if (!connected) service.power = service.windows = 0;
    const { power, landed, berthed, free, transfer } = service;
    const old = this.previous;
    const gap = seconds - this.last;
    const first = !old || (s.id ?? s.name) !== (old.id ?? old.name);
    const skip = first || gap > 2 || gap < 0;
    const dt = skip ? 0 : gap * power;
    const probe = s.hullCategory === 'probe';
    const gear = Number(landed && !probe), lock = Number(berthed);
    const deploy = Number(probe && free && !!power);
    if (first) {
      this.engine = this.pose = undefined;
      this.time = seedOf(s.id ?? s.name ?? '') / 2 ** 32 * 12;
      this.pumpAngle = this.cableAngle = 0;
      this.gear = gear;
      this.lock = lock;
      this.deployment = deploy;
      this.coupling = Number(transfer);
      this.clamps = berthSizes.map(size => s.crusader?.docks[size] ?? 0);
    }
    if (skip || !landed || !power) this.freight = this.passage = 4;
    const collecting = !!power && !!s.harvestRig && s.status === 'idle' && !!s.harvestingStarId;
    const pulling = !!power && s.status === 'hovering' && s.noxWork && s.noxWork.started <= now && now < s.noxWork.due;
    const claiming = !!power && !!s.claimRig && !!s.claimingTargetId && !!s.claimsAt &&
      !s.followShipId && (s.status === 'hovering' || s.status === 'idle') && now < Date.parse(s.claimsAt);
    if (!this.held && !held) {
      this.time += dt;
      if (collecting || pulling) this.pumpAngle = (this.pumpAngle + 2.4 * dt) % (2 * Math.PI);
      if (claiming) this.cableAngle = (this.cableAngle + 1.8 * dt) % (2 * Math.PI);
    }
    this.freight = Math.min(4, this.freight + dt);
    this.passage = Math.min(4, this.passage + dt);
    if (!skip && power && old !== s && atQuay(s, now) && atQuay(old, now) && s.dockedBodyId === old.dockedBodyId) {
      const sign = freightChange(old, s);
      if (sign) {
        this.direction = sign;
        this.freight = 0;
      }
      if ((old.settlers != null && s.settlers != null && old.settlers !== s.settlers) ||
          (old.crewCount != null && s.crewCount != null && old.crewCount !== s.crewCount)) this.passage = 0;
    }

    this.previous = s;
    this.last = seconds;
    this.held = held;
    if (dt) {
      this.gear = step(this.gear, gear, dt);
      this.lock = step(this.lock, lock, dt * 2);
      this.deployment = step(this.deployment, deploy, dt / 4);
      this.coupling = step(this.coupling, Number(transfer), dt / 1.5);
    }
    const moving = this.gear !== gear || this.lock !== lock;
    let clampMoving = false;
    if (s.crusader) {
      this.clamps = berthSizes.map((size, i) => {
        const target = s.crusader!.docks[size];
        const position = step(this.clamps[i]!, target, dt * 2);
        clampMoving ||= target !== position;
        return position;
      });
    }
    const change = (t: number) => t < 1 || (t > 3 && t < 4);
    // Reset the remembered ETA on a loss, instead of releasing an old
    // coast when service returns.
    if (!power) this.engine = undefined;
    const course = s.status === 'hovering' && s.followShipId ? leader : undefined;
    const state = !power ? cold : s.sighting && service.flight ? observed :
      (this.engine ??= new EngineLog()).sample(s, now, this.time, held, course);
    const freight = stroke(this.freight);
    const crane = ease(this.freight - 1) * ease(3 - this.freight);
    const probeMoving = !!power && probe && (this.deployment !== deploy || this.coupling !== Number(transfer));
    const changing = (service.flight && !s.sighting) || state.phase === 'settle' || probeMoving || claiming ||
      (transfer && !!s.transfer?.endsAt) || (!!power && ((s.noxWork?.due ?? 0) > now ||
        moving || clampMoving || this.freight < 4 || this.passage < 4));
    const frame: HullFrame = {
      ...state, ...service, time: this.time, held, changing, gear: ease(this.gear), lock: ease(this.lock), clamps: this.clamps,
      deployment: this.deployment, coupling: ease(this.coupling), freight, passage: stroke(this.passage),
      handling: this.freight < 4 ? this.direction : 0, crane: this.direction < 0 ? -crane : crane,
      collecting, claiming, pumpAngle: this.pumpAngle, cableAngle: this.cableAngle,
      contactMoving: !!power && moving, clampMoving: !!power && clampMoving,
      hatchMoving: !!power && (change(this.freight) || change(this.passage)),
      freightMoving: !!power && change(this.freight), passageMoving: !!power && change(this.passage),
      armMoving: !!power && probe && (transfer || this.coupling !== Number(transfer)),
      probeMoving,
      coverMoving: !!power && probe && this.deployment !== deploy && this.deployment > 0.65,
      craneMoving: !!power && this.freight > 1 && this.freight < 3,
      beacon: !!power && !!s.transponderOn, receiving: !!power && !!s.anchoredProbeId,
    };
    // A held picture retains its bearings. Keep the service clock running
    // so that a finite sound still reaches the end of its travel.
    const pose = this.pose;
    if (held && pose) {
      frame.rise = pose.rise;
      frame.surge = pose.surge;
      frame.roll = pose.roll;
      frame.pitch = pose.pitch;
      frame.yaw = pose.yaw;
      frame.gear = pose.gear;
      frame.lock = pose.lock;
      frame.clamps = pose.clamps;
      frame.deployment = pose.deployment;
      frame.coupling = pose.coupling;
      frame.freight = pose.freight;
      frame.passage = pose.passage;
      frame.crane = pose.crane;
    }
    this.pose = frame;
    return frame;
  }
}
