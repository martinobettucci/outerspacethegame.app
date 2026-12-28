/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import type { PlanetBuilding } from '../../../api';
import { BUILDINGS, GENERIC_MINE, type BuildingKey, type FoodId } from '@atg/shared';
import { delivered, type Row } from '../crops';
import { seedOf } from '../seedOf';

export type DriveFrame = Readonly<{
  phase: number;
  /** A food keeps its own bearings and brake even if total output is unchanged. */
  lines?: Partial<Record<FoodId, DriveFrame>>;
  revision?: number;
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

function crewed(b: PlanetBuilding, staffing: number) {
  // Served output already includes labour and supply. Even with the old
  // production floor, a stopped team must not work a visible machine.
  if (!(b.workforce > 0) || !(staffing > 0)) return 0;
  const nominal = BUILDINGS[b.key].batchesPerDayByLevel?.[b.level - 1] ?? 0;
  return Math.sqrt(unit((b.effBatchesPerDay ?? 0) / nominal));
}

export type LineSupply = { key?: BuildingKey; lines?: readonly Row[] | null };

/** Shares of squared speed add up to the site's squared speed. A partially
 * supplied line can report an input limit and still deliver a positive rate. */
export function foodDemand(b: LineSupply, food: FoodId, load: number) {
  if (!b.lines?.length) return load;
  let total = 0, part = 0;
  for (const line of b.lines) {
    const rate = delivered(line);
    if (line.recipe === food) part = rate;
    total += rate;
  }
  return total ? load * Math.sqrt(part / total) : 0;
}

type Demand = (b: PlanetBuilding, staffing: number) => number;
const processes: Partial<Record<BuildingKey, Demand>> = {
  waterworks: crewed,
  mine(b, staffing) {
    if (b.recipe === GENERIC_MINE.recipe)
      return Math.sqrt(unit((b.effBatchesPerDay ?? 0) / GENERIC_MINE.totalPerDay));
    return b.limiting === 'deposit_dry' ? 0 : crewed(b, staffing);
  },
  farm(b, staffing) {
    if (b.lines?.length && !b.lines.some(delivered)) return 0;
    return crewed(b, staffing);
  },
};
export const hasDrive = (key: BuildingKey) => !!processes[key];

export function driveDemand(b: PlanetBuilding, staffing: number, inhabited = true) {
  const reading = processes[b.key];
  if (!reading) return;
  const health = b.condition;
  if (!inhabited || b.status !== 'active' || b.works || !(b.runPct > 0) ||
      b.limiting === 'paused' || b.limiting === 'storage_full' || b.limiting === 'stopped' ||
      health?.abandoned || health?.repairDueAt != null) return 0;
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

class Bearing implements DriveFrame {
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
  get changing() { return this.target !== this.activity; }
  advance(dt: number, demand: number, hold: boolean) {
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
  }
}

export class BuildingDrive extends Bearing {
  private clock = new VisibleClock();
  lines?: Partial<Record<FoodId, Bearing>>;
  revision = 0;
  suspend() { this.clock.reset(); }
  override get changing() {
    return super.changing || !!(this.lines?.food_1?.changing || this.lines?.food_2?.changing || this.lines?.food_3?.changing);
  }
  sample(time: number, demand: number, reduced: boolean, b?: LineSupply): DriveFrame {
    const hold = reduced || this.still;
    // Allow slow frames, never a suspended computer's entire night. All
    // shafts read the same delta, including zero on the second camera.
    const dt = this.clock.step(time, false, 2), old = this.activity;
    this.advance(dt, demand, hold);
    if (this.activity !== old) this.revision++;
    if (b?.key === 'farm' && b.lines?.length) {
      const axes = this.lines ??= {};
      for (const line of b.lines) {
        const food = line.recipe;
        const offset = food === 'food_1' ? 0 : food === 'food_2' ? 1/3 : 2/3;
        const shaft = axes[food] ??= new Bearing((this.phase + offset) % 1);
        const previous = shaft.activity;
        shaft.advance(dt, foodDemand(b, food, demand), hold);
        if (previous !== shaft.activity) this.revision++;
      }
      // A refit removes the old product completely, even while braking.
      for (const food of Object.keys(axes) as FoodId[])
        if (!b.lines.some(row => row.recipe === food)) delete axes[food];
    } else this.lines = undefined;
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
