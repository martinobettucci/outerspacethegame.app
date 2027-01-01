/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import type { PlanetBuilding } from '../../../api';
import { BUILDINGS, GENERIC_MINE, type BuildingKey, type FoodId } from '@atg/shared';
import { isTradeService, medicine } from '../../../tradeSites';
import { presentAtStation } from './tradeCrew';
import { delivered, type Row } from '../crops';
import { isStore, StockReadings, StoreStroke, storeCrew, type StoreWorld, type Articles } from './stockReadings';
import { FlightShafts, isFlight, type FlightReading } from './flightService';
import { isCivic, type CivicState } from './civicWork';
import { isYard, YardShafts, type YardReading } from './yardOrders';
import { seedOf } from '../seedOf';
import { workshopJob, type ShopWorld, type WorkshopJob } from './workshopJob';

export type DriveFrame = Readonly<{
  phase: number;
  flight?: FlightShafts;
  yard?: YardShafts;
  civic?: CivicState;
  /** Two bits per counter. No public information about bids is inferred. */
  quotes?: number;
  /** The part on the fixture of a workshop. Null when no order needs it. */
  job?: WorkshopJob | null;
  store?: Pick<StoreStroke, 'levels' | 'elapsed' | 'revision' | 'call' | 'carrying' | 'picture'>;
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

// @spec docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246
// A machine turns at the square root of its share of full pace, so that a weak
// output still moves and sounds. A text that prints a share reads it back here.
export const shareOfSpeed = (speed: number) => unit(speed) ** 2;

function crewed(b: PlanetBuilding) {
  // @spec docs/BACKLOG.md#O5-45. The furnace that burns a surplus turns at the pace of the burning.
  if (b.burn) return Math.sqrt(unit(b.burn.pace));
  // Served output already includes actual presence, attendance and supply.
  const nominal = b.recipe === GENERIC_MINE.recipe ? GENERIC_MINE.totalPerDay
    : BUILDINGS[b.key].batchesPerDayByLevel?.[b.level - 1] ?? 0;
  return Math.sqrt(unit((b.effBatchesPerDay ?? 0) / nominal));
}

export type LineSupply = { key?: BuildingKey; marketSlots?: PlanetBuilding['marketSlots']; lines?: readonly Row[] | null };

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

type Demand = (b: PlanetBuilding, staffing: number, occupancy: number, shift?: StoreWorld['shift'], job?: WorkshopJob | null) => number;
const handling: Demand = (b, staffing, _, shift) => staffing * storeCrew(b, shift);
const station: Demand = (b, staffing, _, shift) => {
  if (!presentAtStation(b, shift)) return 0;
  if (b.key === 'lab') return medicine(b.recipe) ? crewed(b) : 0;
  return b.service?.effective ?? b.service?.rate ?? staffing;
};
const processes: Partial<Record<BuildingKey, Demand>> = {
  residential: (_, __, occupancy) => Math.sqrt(unit(occupancy)),
  lab: station, research_center: station, clinic: station, market: station, commerce_district: station,
  depot: handling,
  warehouse: handling,
  waterworks: crewed,
  mine(b) {
    return b.limiting === 'deposit_dry' ? 0 : crewed(b);
  },
  farm(b) {
    if (b.lines?.length && !b.lines.some(delivered)) return 0;
    return crewed(b);
  },
  smelter: crewed,
  refinery: crewed,
  fuelcell_plant: crewed,
  crystal_extractor: b => b.limiting === 'deposit_dry' ? 0 : crewed(b),
  // An order advances with the hands on it. A crew without an order rests.
  workshop: (b, staffing, _, shift, job) => job ? Math.sqrt(staffing * storeCrew(b, shift)) : 0,
};
export const hasDrive = (key: BuildingKey) => isCivic(key) || isYard(key) || isFlight(key) || !!processes[key];

export function driveDemand(b: PlanetBuilding, staffing: number, inhabited = true, occupancy = 0,
  shift?: StoreWorld['shift'], job?: WorkshopJob | null) {
  const reading = processes[b.key];
  if (!reading) return;
  const health = b.condition;
  // A burning does not follow the run setting of the recipe it replaces.
  const recipe = b.key !== 'residential' && !b.burn && !isTradeService(b.key);
  if (!inhabited || b.status !== 'active' || b.works || (recipe && !(b.runPct > 0)) ||
      (recipe && (b.limiting === 'paused' || b.limiting === 'storage_full' || b.limiting === 'stopped')) ||
      health?.abandoned || health?.repairDueAt != null || health?.hp === 0) return 0;
  // Damage takes nothing from the output before the site is lost, so nothing turns slower.
  return unit(reading(b, staffing, occupancy, shift, job));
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
  private distance(dt: number) {
    if (this.age >= this.duration) return dt * this.target;
    return this.initial * dt + (this.target - this.initial) * this.duration *
      (area((this.age + dt) / this.duration) - area(this.age / this.duration));
  }
  /** Only a frame crossing a hard stop during a ramp needs the inverse. */
  protected crossing(left: number, dt: number) {
    if (left > dt || left > this.distance(dt)) return;
    if (this.age >= this.duration) return Math.min(dt, left / this.target);
    let lo = 0, hi = dt;
    for (let i = 0; i < 40; i++) {
      const t = (lo + hi) / 2;
      if (this.distance(t) >= left) hi = t;
      else lo = t;
    }
    return hi;
  }
  protected roll(dt: number, hold: boolean) {
    const distance = this.distance(dt);
    this.age += dt;
    const after = this.age / this.duration;
    const delta = this.target - this.initial;
    if (!hold && !this.held) this.seconds += distance;
    this.held = hold;
    const blend = after >= 1 ? 1 : after * after * (3 - 2 * after);
    this.activity = after >= 1 ? this.target : this.initial + delta * blend;
    this.stroke = this.initialStroke + (Number(this.target > 0) - this.initialStroke) * blend;
    if (!hold) {
      this.pressure = this.activity;
      this.engaged = this.stroke;
    }
    return distance;
  }
  /** A service interlock stops the shaft and cuts power at this reading,
   * even when a photograph holds the bearings. No coast or catch-up. */
  protected interlock(dt: number, demand: number, hold: boolean) {
    const next = unit(demand);
    if (!this.held && !hold && next > 0) this.seconds += dt * this.activity;
    this.held = hold;
    this.activity = this.target = this.pressure = next;
    this.engaged = Number(next > 0);
  }
  protected aim(demand: number) {
    const next = unit(demand);
    if (this.target !== next) {
      this.initial = this.activity;
      this.initialStroke = this.stroke;
      this.target = next;
      this.duration = next > this.initial ? .45 : .8;
      this.age = 0;
    }
  }
  advance(dt: number, demand: number, hold: boolean) {
    this.roll(dt, hold);
    this.aim(demand);
  }
}

export class BuildingDrive extends Bearing {
  private clock = new VisibleClock();
  quotes?: number;
  store?: StoreStroke;
  flight?: FlightShafts;
  yard?: YardShafts;
  civic?: CivicState;
  job?: WorkshopJob | null;
  lines?: Partial<Record<FoodId, Bearing>>;
  revision = 0;
  suspend() { this.clock.reset(); }
  override get changing() {
    return super.changing || !!this.store?.busy || !!(this.lines?.food_1?.changing || this.lines?.food_2?.changing || this.lines?.food_3?.changing);
  }
  sample(time: number, demand: number, reduced: boolean, b?: LineSupply, flight?: FlightReading, yard?: YardReading,
    civic?: CivicState): DriveFrame {
    const hold = reduced || this.still;
    // Allow slow frames, never a suspended computer's entire night. All
    // shafts read the same delta, including zero on the second camera.
    const dt = this.clock.step(time, false, 2), old = this.activity;
    if (b?.key === 'market') {
      const flags = b.marketSlots?.reduce((bits, slot, i) =>
        bits | ((!slot ? 0 : 'mode' in slot && slot.mode === 'amm' ? 2 : 1) << (2 * i)), 0) ?? 0;
      if (this.quotes !== flags) { this.quotes = flags; this.revision++; }
    }
    if (isCivic(b?.key)) {
      this.interlock(dt, civic?.load ?? demand, hold);
      if (civic?.piece !== this.civic?.piece || civic?.cores !== this.civic?.cores) this.revision++;
      this.civic = civic;
    } else if (isYard(b?.key)) {
      const axes = this.yard ??= new YardShafts();
      const work = demand > 0 ? yard : undefined;
      this.interlock(dt, work?.load ?? 0, hold);
      if (axes.advance(dt, hold, work)) this.revision++;
    } else if (isFlight(b?.key)) {
      const axes = this.flight ??= new FlightShafts();
      const last = this.seconds;
      this.interlock(dt, demand, hold);
      if (axes.occupied !== (flight?.occupied ?? 0) || axes.grade !== (flight?.grade ?? 0) ||
          axes.article !== flight?.article) this.revision++;
      axes.advance(this.seconds - last, flight);
    } else if (b && isStore(b.key)) {
      // A store has no idle circulation. Only a confirmed call engages it.
      const line = this.store ??= new StoreStroke();
      line.hold(hold);
      // Only a load already aboard can travel during the elapsed frame.
      // Split once at the end of a trip (longer than the maximum frame).
      const end = this.crossing(line.remaining, dt);
      if (end !== undefined) {
        this.roll(end, hold);
        line.advance(line.remaining);
        this.aim(line.demand(demand));
      }
      line.advance(this.roll(dt - (end ?? 0), hold));
      this.aim(line.demand(demand));
    } else this.advance(dt, demand, hold);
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
  private latest = -Infinity;
  private readonly readings = new StockReadings(id => this.get(id)?.store);
  constructor(private readonly world: string) {}
  observe(world: StoreWorld & ShopWorld) {
    if (world.id !== this.world || !(world.serverNowMs > this.latest)) return;
    this.latest = world.serverNowMs;
    this.reconcile(world.buildings, world.tiles);
    this.orders(world.buildings, world);
    this.readings.observe(world);
  }
  /** Put the ordered part on the fixture of each workshop, in both views at once. */
  orders(buildings: readonly PlanetBuilding[], world: ShopWorld) {
    for (const b of buildings) {
      const motor = b.key === 'workshop' ? this.get(b.id) : undefined;
      if (motor) motor.job = workshopJob(b.id, world);
    }
  }
  articles(list: Articles | null) { this.readings.articles(list); }
  gap() { this.readings.gap(); }
  get(id: string) { return this.motors.get(id); }
  suspend() { for (const motor of this.motors.values()) motor.suspend(); }
  reconcile(buildings: readonly PlanetBuilding[], tiles: number) {
    const sites = buildings.filter(b => hasDrive(b.key)).sort((a, b) =>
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
      const motor = new BuildingDrive(seat / 12);
      if (isStore(b.key)) motor.store = new StoreStroke();
      this.motors.set(b.id, motor);
    }
  }
}
