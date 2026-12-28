/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import type { PlanetBuilding } from '../../../api';
import { BUILDINGS, type BuildingKey } from '@atg/shared';
import { seedOf } from '../seedOf';

export type DriveFrame = Readonly<{
  phase: number;
  seconds: number;
  activity: number;
  /** The operator can hold a photograph while the other view stays live. */
  still?: boolean;
  /** Pressure held on the photographed instrument, even when the ear stays live. */
  pressure: number;
  /** A spring return uses the same ramp but the full travel at any working speed. */
  engaged: number;
}>;

export const unit = (value: number) => Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;

/** Only commissioned processes opt in. Other families can provide their
 * own reading (storage, crew, dispatch) with the same clock and brakes. */
type Demand = (site: PlanetBuilding, staffing: number) => number;
const processes: Partial<Record<BuildingKey, Demand>> = {
  waterworks(b, staffing) {
    // The served batches include labour and supply losses. A job running on
    // the same host cannot pump water. The local damage term is applied once.
    if (!(b.runPct > 0) || b.limiting === 'paused' || !(b.workforce > 0) || !staffing) return 0;
    const nominal = BUILDINGS[b.key].batchesPerDayByLevel?.[b.level - 1] ?? 0;
    return Math.sqrt(unit((b.effBatchesPerDay ?? 0) / nominal));
  },
};

export function driveDemand(b: PlanetBuilding, staffing: number) {
  const reading = processes[b.key];
  if (!reading) return;
  const health = b.condition;
  if (b.status !== 'active' || health?.abandoned || health?.repairDueAt != null) return 0;
  return unit(reading(b, staffing)) * (health ? unit(health.hp / health.maxHp) : 1);
}

/** Sky bearings and powered machinery use the same visible seconds. Two
 * canvases may read the same animation frame. A missing frame is never a debt. */
export class VisibleClock {
  private last?: number;
  reset() { this.last = undefined; }
  step(time: number, hold: boolean, gap = .25) {
    const previous = this.last;
    if (hold) { this.reset(); return 0; }
    if (!Number.isFinite(time) || (previous !== undefined && time <= previous)) return 0;
    this.last = time;
    const dt = time - (previous ?? time);
    return dt <= gap ? dt : 0;
  }
}

// Integral of smoothstep over [0,u], extended at unit speed after u = 1.
const area = (u: number) => u < 1 ? u * u * u * (1 - u / 2) : u - .5;

export class BuildingDrive implements DriveFrame {
  private clock = new VisibleClock();
  private held = false;
  private initial = 0;
  private initialStroke = 0;
  private stroke = 0;
  private target = 0;
  private duration = 1;
  private age = 0;
  seconds = 0;
  activity = 0;
  pressure = 0;
  engaged = 0;
  /** Still on the site camera holds this building on the map too. */
  still = false;

  constructor(readonly phase: number) {}
  suspend() { this.clock.reset(); }
  get changing() { return this.target !== this.activity; }
  sample(time: number, demand: number, reduced: boolean): DriveFrame {
    const hold = reduced || this.still;
    // Visibility changes reset the clock explicitly. Allow slow frames on
    // a busy screen, but do not integrate a suspended computer's entire night.
    const dt = this.clock.step(time, false, 2);
    const before = this.age / this.duration;
    this.age += dt;
    const after = this.age / this.duration;
    const delta = this.target - this.initial;
    if (!hold && !this.held) {
      this.seconds += before >= 1 ? dt * this.target :
        this.initial * dt + delta * this.duration * (area(after) - area(before));
    }
    this.held = hold;
    const blend = after >= 1 ? 1 : after * after * (3 - 2 * after);
    this.activity = after >= 1 ? this.target : this.initial + delta * blend;
    this.stroke = this.initialStroke + (Number(this.target > 0) - this.initialStroke) * blend;
    if (!hold) {
      this.pressure = this.activity;
      this.engaged = this.stroke;
    }

    const next = unit(demand);
    if (this.target !== next) {
      this.initial = this.activity;
      this.initialStroke = this.stroke;
      this.target = next;
      this.duration = next > this.initial ? .45 : .8;
      this.age = 0;
    }
    return this;
  }
}

/** The phase wheel has more seats than the eight adjacent plots. Assign
 * unoccupied seats nearest the hash, preserving all surviving bearings. */
export class BuildingDrives {
  private readonly motors = new Map<string, BuildingDrive>();
  constructor(private readonly world: string) {}
  get(id: string) { return this.motors.get(id); }
  suspend() { for (const motor of this.motors.values()) motor.suspend(); }
  reconcile(buildings: readonly PlanetBuilding[], tiles: number) {
    const sites = buildings.filter(b => processes[b.key]).sort((a, b) =>
      a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const live = new Set(sites.map(b => b.id));
    for (const id of this.motors.keys()) if (!live.has(id)) this.motors.delete(id);
    const cols = Math.max(1, Math.ceil(Math.sqrt(tiles)));
    for (const b of sites) {
      if (this.motors.has(b.id)) continue;
      const used = new Set<number>();
      const i = b.tileIndex;
      for (const other of sites) {
        const j = other.tileIndex, motor = this.get(other.id);
        if (!motor || b.key !== other.key) continue;
        if (i === null || j === null ||
            (Math.abs(i % cols - j % cols) <= 1 && Math.abs(Math.floor(i / cols) - Math.floor(j / cols)) <= 1))
          used.add(Math.round(12 * motor.phase));
      }
      const hash = Math.imul(seedOf([this.world, b.key, b.id].join('/')), 0x9e3779b1) >>> 0;
      const first = Math.floor(hash * 12 / 4294967296);
      let seat = first;
      for (let k = 1; k < 12 && used.has(seat); k++)
        seat = (first + 12 + (k % 2 ? 1 : -1) * Math.ceil(k / 2)) % 12;
      this.motors.set(b.id, new BuildingDrive(seat / 12));
    }
  }
}
