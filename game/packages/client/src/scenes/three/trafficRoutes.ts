/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
// traffic.ts
import type { Site, Point, Lane, RoadMap, Traveler, VehicleType } from './streetTypes';

/* TRAFFIC MODEL: closed form in absolute seconds, so any sampling order or frame rate agrees.
 * - Block and commute loops keep buildings on the right; arterials keep them on the left. Every
 *   street therefore gets both directions, and left turns occur only at two-armed corners.
 * - Signals: junctions serve X approaches on even beats and Z approaches on odd beats, plus a fixed
 *   per-junction jitter. Going straight takes 2 beats (red light); turning takes 1 (roll or brief stop).
 * - Each car owns a (route, cycle, slot). Slot 1 is slot 0 delayed by HEADWAY and set back by GAP, so
 *   a queue never closes below GAP. clash() uses gcd(route periods) to reject any pair that would
 *   ever share a slot, merge or cross in front of each other, for all time.
 * - The plan ignores load and population; these only reveal cars. Raising them only adds cars, and
 *   rebuilding a journey with the same map, uses and seed keeps surviving cars exactly in place.
 * LIMITS: sites must sit on one unit grid. Cars follow fixed loops (no lane changes, parking or
 * U-turns). Signals share a world beat. Rebuilds add/remove cars at once, so fade them in the renderer.
 * `lights` is a constant headlamp level: multiply by night. tick() reuses its array and objects. */
const LANE = 0.023,
  REACH = 0.083,
  HOLD = 0.05,
  GAP = 0.09,
  HEADWAY = 0.45; // world units, seconds
const BEAT = 4.4,
  JITTER = 0.8,
  ACCEL = 0.5,
  ROLL = 0.16; // s, s, units/s^2, units/s
const MAX_CARS = 56,
  POP_SCALE = 150; // POP_SCALE: population giving 63% of full traffic (tune)
const TRIPS: Record<Site['use'], number> = { residential: 1, industry: 1.2, works: 1.1, service: 0.9 };

type Leg = {
  // stop line -> junction -> street -> next stop line
  ax: number;
  az: number;
  bx: number;
  bz: number; // incoming and outgoing headings
  px: number;
  pz: number;
  qx: number;
  qz: number; // junction entry and exit on the lane centre
  nx: number;
  nz: number;
  side: number;
  out: number; // next node; turn here / there (+1 right, -1 left)
  radius: number;
  move: number;
  dist: number;
  start: number;
  beat: number;
  v0: number;
  cruise: number;
  v1: number;
  ta: number;
  tb: number;
  te: number;
  glow: number;
};
type Route = {
  legs: Leg[];
  first: Leg;
  beats: number;
  period: number;
  origin: number;
  parity: number;
  size: number;
  rank: number;
  local: number;
  freight: number;
};
type Car = { route: Route; cycle: number; slot: number; delay: number; view: Traveler };

const key = (x: number, z: number): string => `${Math.round(x * 2)},${Math.round(z * 2)}`;
const way = (a: Point, b: Point): string => `${key(a.x, a.z)}>${key(b.x, b.z)}`;
const wrap = (v: number, n: number): number => ((v % n) + n) % n;
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const unit = (v: number): number => (v > 0 ? Math.min(1, v) : 0);

function noise(a: number, b: number, c: number): number {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1442695041) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Unit-step rectangle from its min corner, interior on the right of travel. */
function ring(x: number, z: number, w: number, d: number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < w; i++) points.push({ x: x + i, z });
  for (let i = 0; i < d; i++) points.push({ x: x + w, z: z + i });
  for (let i = 0; i < w; i++) points.push({ x: x + w - i, z: z + d });
  for (let i = 0; i < d; i++) points.push({ x, z: z + d - i });
  return points;
}

export function roadMap(sites: readonly Site[]): RoadMap {
  const cells = new Map<string, Site>();
  for (const s of [...sites].sort((a, b) => a.z - b.z || a.x - b.x || a.id - b.id)) {
    if (!cells.has(key(s.x, s.z))) cells.set(key(s.x, s.z), s);
  }
  const lanes: Lane[] = [],
    blocks: Point[][] = [],
    commutes: Point[][] = [],
    arterials: Point[][] = [];
  const kerbs = new Map<string, Lane>(),
    outer = new Map<string, Lane>(),
    used = new Set<string>();
  for (const s of cells.values()) {
    const x = s.x - 0.5,
      z = s.z - 0.5,
      block = ring(x, z, 1, 1);
    blocks.push(block);
    block.forEach((from, i) => {
      const to = block[(i + 1) % block.length] ?? from;
      if (!kerbs.has(way(to, from))) lanes.push({ from, to });
      kerbs.set(way(from, to), { from, to });
    });
    const east = cells.get(key(s.x + 1, s.z)),
      south = cells.get(key(s.x, s.z + 1));
    if (east && east.use !== s.use) commutes.push(ring(x, z, 2, 1)); // e.g. dorm <-> industry
    if (south && south.use !== s.use) commutes.push(ring(x, z, 1, 2));
  }
  for (const { from, to } of kerbs.values()) {
    if (!kerbs.has(way(to, from))) outer.set(way(to, from), { from: to, to: from });
  }
  const follow = ({ from, to }: Lane): Lane | undefined => {
    // right first joins diagonal neighbours
    const dx = to.x - from.x,
      dz = to.z - from.z;
    const step = (hx: number, hz: number) => outer.get(way(to, { x: to.x + hx, z: to.z + hz }));
    return step(-dz, dx) ?? step(dx, dz) ?? step(dz, -dx);
  };
  for (const start of outer.values()) {
    const loop: Point[] = [];
    let lane: Lane | undefined = start;
    while (lane && !used.has(way(lane.from, lane.to))) {
      used.add(way(lane.from, lane.to));
      loop.push(lane.from);
      lane = follow(lane);
    }
    if (loop.length > 0) arterials.push(loop);
  }
  return { lanes, loops: [...blocks, ...commutes, ...arterials] };
}

function compile(loop: readonly Point[], seed: number, cells: ReadonlyMap<string, Site>): Route {
  const at = (k: number): Point => {
    const p = loop[wrap(k, loop.length)];
    if (!p) throw new Error('Traffic loop is empty');
    return p;
  };
  const chance = (p: Point, salt: number): number =>
    noise(Math.round(p.x * 2), Math.round(p.z * 2), seed + salt);
  const turn = (k: number): number => {
    const o = at(k - 1),
      p = at(k),
      q = at(k + 1);
    return Math.round((p.x - o.x) * (q.z - p.z) - (p.z - o.z) * (q.x - p.x));
  };
  const rolls = (k: number): boolean => turn(k) !== 0 && chance(at(k + 1), 1) >= 0.3;
  const legs: Leg[] = [],
    head = at(0),
    beat0 = Math.abs(Math.round(head.z - at(-1).z));
  let beat = beat0,
    trips = 0,
    load = 0,
    freight = 0;
  for (let k = 0; k < loop.length; k++) {
    const o = at(k - 1),
      p = at(k),
      q = at(k + 1),
      side = turn(k),
      steps = side === 0 ? 2 : 1;
    const ax = Math.round(p.x - o.x),
      az = Math.round(p.z - o.z);
    const bx = Math.round(q.x - p.x),
      bz = Math.round(q.z - p.z);
    const radius = REACH - side * LANE,
      move = side === 0 ? 2 * REACH : (radius * Math.PI) / 2;
    const dist = move + 1 - 2 * REACH,
      jitter = chance(p, 0) * JITTER;
    const tau = steps * BEAT + chance(q, 0) * JITTER - jitter;
    const v0 = rolls(k - 1) ? ROLL : 0,
      v1 = rolls(k) ? ROLL : 0;
    // Rolling: solve the trapezoid that covers dist in exactly tau. Stopping: cruise, brake, wait.
    const sum = v0 + v1 + ACCEL * tau,
      area = v0 * v0 + v1 * v1 + 2 * ACCEL * dist;
    const cruise =
      v1 > 0
        ? (sum - Math.sqrt(sum * sum - 2 * area)) / 2
        : steps === 1
          ? 0.38
          : 0.3 + 0.08 * chance(q, 2);
    const ta = (cruise - v0) / ACCEL;
    const tb = ta + (dist - (2 * cruise * cruise - v0 * v0 - v1 * v1) / (2 * ACCEL)) / cruise;
    const start = (beat - beat0) * BEAT + jitter - chance(head, 0) * JITTER;
    beat += steps;
    legs.push({
      ax,
      az,
      bx,
      bz,
      nx: q.x,
      nz: q.z,
      side,
      out: turn(k + 1),
      radius,
      move,
      dist,
      start,
      beat,
      px: p.x - ax * REACH - az * LANE,
      pz: p.z - az * REACH + ax * LANE,
      qx: p.x + bx * REACH - bz * LANE,
      qz: p.z + bz * REACH + bx * LANE,
      v0,
      cruise,
      v1,
      ta,
      tb,
      te: tb + (cruise - v1) / ACCEL,
      glow: v0 > 0 ? 0.35 : 1,
    });
    const mx = (p.x + q.x) / 2,
      mz = (p.z + q.z) / 2; // kerb site: right side, otherwise left
    const site = cells.get(key(mx - bz / 2, mz + bx / 2)) ?? cells.get(key(mx + bz / 2, mz - bx / 2));
    if (!site) continue;
    trips += TRIPS[site.use];
    load += TRIPS[site.use] * unit(site.load);
    if (site.use === 'industry' || site.use === 'works') freight += 1 / loop.length;
  }
  const first = legs[0];
  if (!first) throw new Error('Traffic loop is empty');
  return {
    legs,
    first,
    beats: beat - beat0,
    period: (beat - beat0) * BEAT,
    size: loop.length,
    freight,
    origin: beat0 * BEAT + chance(head, 0) * JITTER,
    parity: Math.round(head.x + head.z) & 1,
    rank: chance(head, 10 + loop.length),
    local: trips > 0 ? load / trips : 0,
  };
}

/** True if the candidate would ever conflict with the car (Chinese remainder theorem). */
function clash(route: Route, cycle: number, slot: number, car: Car): boolean {
  const common = gcd(route.beats, car.route.beats);
  for (const a of route.legs)
    for (const b of car.route.legs) {
      if (a.nx !== b.nx || a.nz !== b.nz) continue;
      if ((a.beat + 2 * cycle - b.beat - 2 * car.cycle) % common !== 0) continue;
      const facing = a.bx * b.bx + a.bz * b.bz;
      if (facing === 1 && (slot === car.slot || a.ax !== b.ax || a.az !== b.az)) return true;
      if (facing === -1 && (a.out < 0 || b.out < 0)) return true; // left across oncoming traffic
    }
  return false;
}

export function journey(
  roads: RoadMap,
  sites: readonly Site[],
  population: number,
  seed: number,
): { tick(seconds: number): readonly Traveler[] } {
  const cells = new Map(sites.map((s): [string, Site] => [key(s.x, s.z), s]));
  const routes = roads.loops
    .filter((l) => l.length >= 4)
    .map((l) => compile(l, seed, cells))
    .sort((a, b) => b.size - a.size || a.rank - b.rank);
  const fleet: Car[] = [],
    cap = Math.min(MAX_CARS, roads.lanes.length);
  const add = (route: Route): boolean => {
    const cycles = route.beats / 2,
      n = fleet.length,
      dice = noise(n, route.size, seed + 4);
    const begin = route.parity + 2 * Math.floor(noise(n, route.size, seed + 3) * cycles);
    for (let k = 0; k < cycles; k++)
      for (let slot = 0; slot < 2; slot++) {
        const cycle = (begin + k) % cycles;
        if (fleet.some((car) => clash(route, cycle, slot, car))) continue;
        const type: VehicleType =
          route.size > 4 && dice < 0.25
            ? 'bus'
            : noise(n, route.size, seed + 5) < 0.1 + 0.7 * route.freight
              ? 'truck'
              : 'cab';
        const view: Traveler = { x: 0, z: 0, yaw: 0, type, lights: 0.7 + 0.3 * dice, stop: 0 };
        fleet.push({ route, cycle, slot, view, delay: route.origin + 2 * BEAT * cycle + HEADWAY * slot });
        return true;
      }
    return false;
  };
  for (let pass = 0; pass < 9; pass++)
    for (const route of routes) {
      // pass 0: one car per block
      if (pass === 0 && route.size !== 4) continue;
      const quota = pass === 0 ? 1 : Math.ceil(route.size / 8);
      for (let i = 0; i < quota && fleet.length < cap; i++) if (!add(route)) break;
    }
  let trips = 0,
    load = 0;
  for (const s of sites) {
    trips += TRIPS[s.use];
    load += TRIPS[s.use] * unit(s.load);
  }
  const world = trips > 0 ? load / trips : 0,
    free = Math.min(3, Math.ceil(fleet.length / 8));
  const crowd = population > 0 ? 1 - Math.exp(-population / POP_SCALE) : 0;
  const cars = fleet.filter(
    (
      car,
      i, // the first few appear at any nonzero activity
    ) => crowd * (0.8 * car.route.local + 0.2 * world) > (i < free ? 0 : (0.9 * i) / fleet.length),
  );
  const views: readonly Traveler[] = cars.map((car) => car.view),
    phase = noise(seed, 7, 11) * 1000;
  return {
    tick(seconds: number): readonly Traveler[] {
      for (let c = 0; c < cars.length; c++) {
        const car = cars[c];
        if (!car) continue;
        const { route, view } = car,
          clock = wrap(seconds + phase - car.delay, route.period);
        let leg = route.first;
        for (let i = 1; i < route.legs.length; i++) {
          const next = route.legs[i];
          if (!next || next.start > clock) break;
          leg = next;
        }
        const t = clock - leg.start,
          left = Math.max(0, leg.te - t);
        const s =
          t < leg.ta
            ? leg.v0 * t + (ACCEL * t * t) / 2
            : t < leg.tb
              ? ((leg.v0 + leg.cruise) / 2) * leg.ta + leg.cruise * (t - leg.ta)
              : leg.dist - leg.v1 * left - (ACCEL * left * left) / 2;
        const u = s - HOLD - car.slot * GAP; // negative: still on the incoming street
        let hx = leg.ax,
          hz = leg.az;
        if (u >= leg.move) {
          hx = leg.bx;
          hz = leg.bz;
          view.x = leg.qx + hx * (u - leg.move);
          view.z = leg.qz + hz * (u - leg.move);
        } else if (u <= 0 || leg.side === 0) {
          view.x = leg.px + hx * u;
          view.z = leg.pz + hz * u;
        } else {
          const sin = Math.sin(u / leg.radius),
            cos = Math.cos(u / leg.radius);
          const along = leg.radius * sin,
            across = leg.side * leg.radius * (1 - cos);
          view.x = leg.px + leg.ax * along - leg.az * across;
          view.z = leg.pz + leg.az * along + leg.ax * across;
          hx = leg.ax * cos - leg.az * leg.side * sin;
          hz = leg.az * cos + leg.ax * leg.side * sin;
        }
        view.yaw = 0 - Math.atan2(hz, hx);
        view.stop =
          t < leg.tb
            ? leg.glow * Math.max(0, 1 - t / 0.25)
            : (leg.v1 > 0 ? 0.35 : 1) * Math.min(1, (t - leg.tb) / Math.min(0.2, leg.te - leg.tb));
      }
      return views;
    },
  };
}
