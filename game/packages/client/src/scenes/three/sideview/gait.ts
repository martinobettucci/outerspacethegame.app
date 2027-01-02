/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/ANIMATION.md §35 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/ANIMATION.md §36 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/ANIMATION.md §38 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-78 | docs/ANIMATION.md §18 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { angle } from './rounds';

/** Stairs in the room: the middle of their lowest edge, the way up, their treads, and the floor they start from. */
export interface Stairs { x: number; z: number; yaw: number; count: number; run: number; rise: number; y?: number; /** A flight that turns round a post, from floor to floor. */ bend?: Bend }
/** `r` is the radius of the walking line, `way` is 1 when the walk up turns to the left. One floor is one
 * whole turn of `lap` treads: the last two of them lie at the height of the floor above. */
export interface Bend { r: number; way: 1 | -1; lap: number; floors: readonly number[] }
const left = (yaw: number) => ({ x: Math.cos(yaw), z: -Math.sin(yaw) });
const centre = ({ x, z, yaw, bend }: Stairs) => { const l = left(yaw), k = bend!.r * bend!.way; return { x: x + l.x * k, z: z + l.z * k }; };
/** Height of tread `t` of a spiral stair. */
const step = ({ bend }: Stairs, t: number) => {
  const { lap, floors } = bend!, s = Math.min(floors.length - 2, Math.max(0, Math.floor(t / lap))), low = floors[s]!;
  return low + (floors[s + 1]! - low) * (clamp(t - s * lap + 1, 0, lap - 1) / (lap - 1));
};
/** The body on the walking line of a spiral stair, `u` treads after its foot. */
export const onSpiral = Object.assign((s: Stairs, u: number) => {
  const { r, way } = s.bend!, yaw = s.yaw + (way * u * s.run) / r, l = left(yaw), c = centre(s);
  return { x: c.x - way * r * l.x, y: step(s, u - 1), z: c.z - way * r * l.z, yaw };
}, { centre });
/** Where a body is, and how it moves. */
export interface Body { x: number; y: number; z: number; yaw: number }
/** Where a foot rests beside a body that stands, in the frame of the body. `tip` lifts the heel. */
export interface Rest { x: number; z: number; tip?: number }
export type Feet = readonly [left: Rest, right: Rest];
export const STAND: Feet = [{ x: 0.1, z: 0.17 }, { x: -0.1, z: 0.13 }];
/** From the ball of the foot, on which it turns, back to the ankle and down to the ground. */
export const BALL = { back: 0.175, up: 0.09, heel: 0.24 };

interface Foot {
  /** Ball of the foot on the ground, or in the air. */
  x: number; y: number; z: number; yaw: number;
  /** Heel up when positive, toes up when negative, in radians. */
  tip: number; high: number;
  from?: { x: number; y: number; z: number; yaw: number; tip: number }; t: number; time: number;
  /** On stairs, the tread the foot goes to. */
  lead?: number;
  /** Where it is about to land: it changes its mind slowly. */
  aim?: { x: number; z: number };
  /** How far it goes round the other foot. */
  push: number;
}
const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Way done by one foot between two steps, in metres, for a speed in metres per second. */
export const strideOf = (speed: number) => clamp(0.5 + 0.55 * speed, 0.4, 1.3);
const AIR = 0.38, FINE = 1 / 30, MIND = 2.2, OPEN = 0.95;

/** Two feet that hold the ground. A foot that is down keeps its place in the room
 * until it is lifted, then lands where the body will be. Nothing slides at a start,
 * a turn or a stop. Pure: the check and the sounds read it too. */
export class Gait {
  readonly feet: [Foot, Foot];
  /** Feet that came down during the last step of time. */
  readonly landed: { x: number; y: number; z: number; speed: number }[] = [];
  private since = 1;
  private was: Body;
  private vx = 0; private vz = 0; private turn = 0;
  /** How far the left foot is in front of the right one, from −1 to 1: the arms answer to it. */
  swing = 0;
  speed = 0;
  constructor(at: Body, rest: Feet = STAND, private size = 1) {
    this.was = { ...at };
    this.feet = [this.put(at, rest[0]), this.put(at, rest[1])];
  }
  /** Where both feet point, between them. */
  get heading() { const [l, r] = this.feet; return l.yaw + angle(l.yaw, r.yaw) / 2; }
  private place(b: Body, r: Rest, yaw = b.yaw) {
    const s = Math.sin(yaw), c = Math.cos(yaw), x = r.x * this.size, z = r.z * this.size;
    return { x: b.x + x * c + z * s, z: b.z - x * s + z * c };
  }
  private put(b: Body, r: Rest): Foot { return { ...this.place(b, r), y: b.y, yaw: b.yaw, tip: r.tip ?? 0, high: 0, t: 0, time: 0, push: 0 }; }
  /** Somebody who was out of the picture stands again on both feet. */
  reset(at: Body, rest: Feet = STAND) {
    this.feet[0] = this.put(at, rest[0]); this.feet[1] = this.put(at, rest[1]);
    this.was = { ...at }; this.vx = this.vz = this.turn = this.speed = this.swing = 0; this.since = 1; this.landed.length = 0;
  }
  /** The floor itself goes up or down under both feet, as in a lift. */
  ride(dy: number) {
    this.was.y += dy;
    for (const f of this.feet) { f.y += dy; if (f.from) f.from.y += dy; }
  }
  /** `room` is the way left to a place where the body stops: no foot lands beyond it. */
  step(b: Body, dt: number, rest: Feet = STAND, stairs?: Stairs, room = Infinity) {
    this.landed.length = 0;
    if (dt <= 0) return;
    // A slow picture is caught up in small steps, so that no foot is late.
    const n = Math.ceil(dt / FINE - 1e-6), a = { ...this.was }, turned = angle(a.yaw, b.yaw), mix = (u: number, v: number, k: number) => u + (v - u) * k;
    for (let i = 1; i < n; i++) { const k = i / n; this.move({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), yaw: a.yaw + turned * k }, dt / n, rest, stairs, room); }
    this.move(b, dt / n, rest, stairs, room);
  }
  private move(b: Body, dt: number, rest: Feet, stairs: Stairs | undefined, room: number) {
    // The speed is felt over a tenth of a second.
    const k = 1 - Math.exp(-dt / 0.06);
    this.vx += ((b.x - this.was.x) / dt - this.vx) * k; this.vz += ((b.z - this.was.z) / dt - this.vz) * k;
    this.turn += (angle(this.was.yaw, b.yaw) / dt - this.turn) * k;
    this.was = { ...b };
    const speed = (this.speed = Math.hypot(this.vx, this.vz)), going = speed > 0.12;
    const ux = going ? this.vx / speed : Math.sin(b.yaw), uz = going ? this.vz / speed : Math.cos(b.yaw);
    const stride = strideOf(speed) * this.size, cycle = stride / Math.max(speed, 0.3);
    const air = going ? clamp(cycle * AIR, 0.3, 0.44) : 0.42, half = going ? Math.max(0, (stride - speed * air) / 2) * clamp(speed / 0.5, 0, 1) : 0;
    this.since += dt;
    const treads = stairs && this.tread(b, stairs), climbs = treads && going && treads.near ? treads : undefined;
    this.feet.forEach((f, i) => {
      if (!f.from) return;
      f.t += dt;
      const left = Math.max(0, f.time - f.t), k = clamp(f.t / f.time, 0, 1), e = smooth(clamp((k - 0.04) / 0.92, 0, 1));
      // Toes never point at each other: a foot turns in by half a radian at most, and out by one step of a turn.
      const s = i ? -1 : 1, other = this.feet[1 - i]!.yaw, full = b.yaw + clamp(this.turn * left, -1, 1), own = s * angle(other, full), wide = own > OPEN ? other + s * OPEN : full, yaw = own < -0.5 ? other - s * 0.5 : wide, far = Math.min(room, speed * left + half) / Math.max(speed * left + half, 1e-6), ahead = { x: b.x + (this.vx * left + ux * half) * far, y: b.y, z: b.z + (this.vz * left + uz * half) * far, yaw };
      if (climbs && f.lead === undefined) { const at = climbs.at(f); f.lead = at > climbs.last + 2 ? at : climbs.last; }
      const tread = f.lead !== undefined && treads ? treads(f.lead, i) : undefined, to = tread ?? { ...this.place(ahead, rest[i]!, wide), y: treads?.floor ?? b.y };
      if (!tread) {
        // No foot lands on stairs before it is their turn.
        if (treads?.short) treads.short(to);
        // The feet never cross: beside the other one, a foot keeps to its own side.
        this.apart(to, i, wide, 0.1 + this.inner(i, yaw, wide) + this.inner(1 - i, this.feet[1 - i]!.yaw, wide), 0.14);
        const was = f.aim ?? to, far = Math.hypot(to.x - was.x, to.z - was.z), near = far > 1e-6 ? Math.min(1, ((MIND * dt) / far) * (k > 0.8 ? 0.15 : 1)) : 1;
        to.x = was.x + (to.x - was.x) * near; to.z = was.z + (to.z - was.z) * near;
        f.aim = { x: to.x, z: to.z };
      }
      const falls = to.y < f.from.y - 0.02, out = falls ? smooth(clamp(k * 1.4, 0, 1)) : e;
      f.x = f.from.x + (to.x - f.from.x) * out; f.z = f.from.z + (to.z - f.from.z) * out;
      // In the air it goes round the foot that is down.
      const wish = this.apart({ ...f }, i, b.yaw, 0.2 * Math.sin(Math.PI * k), 0);
      f.push += clamp(wish - f.push, -MIND * dt, MIND * dt);
      { const p = (i ? -1 : 1) * f.push * (1 - e ** 3); f.x += Math.cos(b.yaw) * p; f.z -= Math.sin(b.yaw) * p; }
      const rise = to.y - f.from.y;
      // Up a tread the foot rises first, down a tread it goes out first.
      f.y = f.from.y + rise * (Math.abs(rise) < 0.02 ? e : rise > 0 ? smooth(clamp(k * 2, 0, 1)) : smooth(clamp(k * 2.2 - 1.2, 0, 1)));
      // It is off the ground before it travels, and above its place before it comes down.
      f.high = Math.sin(Math.PI * k) ** 0.8 * (Math.abs(rise) > 0.02 ? 0.05 : 0.04 + 0.04 * clamp(speed, 0, 1));
      f.yaw = f.from.yaw + angle(f.from.yaw, yaw) * e;
      const land = rest[i]!.tip ?? (tread ? (climbs && climbs.up < 0 ? 0.35 : 0) : going ? -0.24 * clamp(speed, 0, 1) : 0);
      f.tip = k < 0.45 ? f.from.tip * (1 - smooth(k / 0.45)) : land * smooth((k - 0.45) / 0.55);
      if (k >= 1) {
        f.from = undefined; f.high = 0; this.since = 0;
        this.landed.push({ x: f.x, y: f.y, z: f.z, speed });
      }
    });
    // The place of a foot is where it may stand now: on its own side of the other one.
    const own = this.feet.map((_, i) => { const at = this.place(b, rest[i]!); if (going && !climbs) this.apart(at, i, b.yaw, 0.1, 0.14); return at; });
    const lag = (f: Foot, i: number) => (own[i]!.x - f.x) * ux + (own[i]!.z - f.z) * uz;
    const [l, r] = [lag(this.feet[0], 0), lag(this.feet[1], 1)];
    this.swing += (clamp((r - l) / (stride * 0.62), -1, 1) - this.swing) * (1 - Math.exp(-dt * 14));
    this.feet.forEach((f, i) => {
      if (f.from) return;
      // On the ground: the toes come down after the heel, the heel leaves when the body has gone on.
      const wish = rest[i]!.tip ?? (going ? clamp((lag(f, i) - 0.13) * 2, 0, 0.8) : 0);
      f.tip += (wish - f.tip) * (1 - Math.exp(-dt * (f.tip < 0 ? 22 : 16)));
    });
    if (this.feet.some((f) => f.from)) return;
    if (climbs) {
      const [a, c] = this.feet.map((f) => climbs.at(f)) as [number, number], i = a < c ? 0 : c < a ? 1 : this.last === 0 ? 1 : 0, other = i ? a : c;
      if (climbs.body > other - 0.25) this.lift(i, 0.36, Math.max(climbs.last, other + 1));
      return;
    }
    if (going) {
      // The foot that is far behind or far aside goes first.
      const far = this.feet.map((f, k) => (k ? r : l) + Math.max(0, Math.abs((own[k]!.x - f.x) * uz - (own[k]!.z - f.z) * ux) - 0.12) * 3) as [number, number],
        // The feet take turns, unless the one that is due stands well.
        due = 1 - this.last, i = this.last >= 0 && far[due]! > 0.2 && far[this.last]! < 0.9 ? due : far[0] > far[1] ? 0 : 1, late = far[i]!;
      if ((this.since > cycle * (0.5 - AIR) && late > 0.05) || late > half + 0.12) this.lift(i, air);
      return;
    }
    // At rest: a foot that is far from its place, or that points elsewhere, is set right, one after the other.
    if (this.since < 0.08) return;
    const off = this.feet.map((f, i) => { const at = this.place(b, rest[i]!); return Math.hypot(at.x - f.x, at.z - f.z, (b.y - f.y) * 2) + Math.abs(angle(f.yaw, b.yaw)) * 0.25; });
    // A turn opens with the foot of its own side: the legs never cross.
    const lead = this.turn > 0 ? 0 : 1, i = Math.abs(this.turn) > 0.5 && off[lead]! > 0.075 && this.last !== lead ? lead : off[0]! > off[1]! ? 0 : 1;
    if (off[i]! > 0.075) this.lift(i, Math.abs(this.turn) > 0.5 ? 0.32 : 0.42);
  }
  /** How far a foot reaches towards the other one, from its ball, when it points to `yaw` under a body that looks to `to`. */
  private inner(i: number, yaw: number, to: number) { const s = Math.sin(angle(to, yaw)) * (i ? 1 : -1); return Math.max(0.035, s * 0.06, -s * 0.22); }
  /** Keeps a point on the side of its foot: `near` beside the other foot, `far` a step away from it. */
  private apart(p: { x: number; z: number }, i: number, yaw: number, near: number, far: number) {
    const o = this.feet[1 - i]!, s = Math.sin(yaw), c = Math.cos(yaw), dx = p.x - o.x, dz = p.z - o.z, side = i ? -1 : 1, along = clamp(2 - Math.abs(dx * s + dz * c) / 0.25, 0, 1);
    const miss = (far + (near - far) * along) * this.size - side * (dx * c - dz * s);
    if (miss <= 0) return 0;
    const k = miss * (far ? 1 : along);
    p.x += c * k * side; p.z -= s * k * side;
    return k;
  }
  private last = -1;
  private lift(i: number, time: number, lead?: number) {
    const f = this.feet[i]!;
    this.last = i;
    f.from = { x: f.x, y: f.y, z: f.z, yaw: f.yaw, tip: f.tip }; f.t = 0; f.time = time; f.lead = lead; f.aim = undefined; f.push = 0;
  }
  /** On stairs the ground is a row of treads: −1 and `count` are the floors below and above. */
  private tread(b: Body, s: Stairs) {
    if (s.bend) return this.spiral(b, s, s.bend);
    const base = s.y ?? 0, ux = Math.sin(s.yaw), uz = Math.cos(s.yaw), up = this.vx * ux + this.vz * uz >= 0 ? 1 : -1, size = this.size;
    const along = (p: { x: number; z: number }) => ((p.x - s.x) * ux + (p.z - s.z) * uz) / s.run - 0.5;
    const inside = along(b), off = Math.abs((b.x - s.x) * uz - (b.z - s.z) * ux), beside = off > 0.6;
    const last = up > 0 ? -1 : -s.count, near = !beside && (up > 0 ? inside > -1.7 && inside < s.count + 0.6 : inside > -1.6 && inside < s.count + 0.7);
    // Counted in the way of the walk: the next tread is always one more.
    const spot = (n: number, i: number) => {
      const t = up > 0 ? n : -n, side = (i ? -0.1 : 0.1) * up * size, u = (t + 0.5) * s.run + (up > 0 ? 0.02 : -0.1);
      return { x: s.x + ux * u + uz * side, y: base + clamp(t + 1, 0, s.count) * s.rise, z: s.z + uz * u - ux * side };
    };
    // Whoever walks on the ground below what the stairs lead to has their feet on the ground.
    // Off the treads somebody is on the floor that they came to, wherever the upper one goes.
    const facing = Math.cos(angle(b.yaw, s.yaw)) * up > 0.5, high = s.count * s.rise, floor = inside > s.count - 0.6 && b.y > base + high / 2 || inside < 0.2 || beside ? (b.y > base + high / 2 ? base + high : base) : undefined;
    /** Whoever walks towards the stairs stops short of them, and of the edge above. */
    const short = facing && !beside ? (p: { x: number; z: number }) => {
      const over = up > 0 ? (inside < 0 ? along(p) + 1 : 0) : inside > s.count - 0.5 ? s.count - along(p) : 0;
      if (over > 0) { p.x -= ux * over * s.run * up; p.z -= uz * over * s.run * up; }
    } : undefined;
    return Object.assign(spot, { short, near: near && facing, last, up, floor, body: inside * up, at: (f: { x: number; z: number }) => Math.round(along(f)) * up });
  }
  /** The same on a flight that turns: treads are counted from the lowest floor to the highest one. */
  private spiral(b: Body, s: Stairs, { r, way, lap, floors }: Bend) {
    const c = centre(s), size = this.size, top = floors.at(-1)!;
    /** Treads from the foot of the stairs, on the turn that is nearest to `by`. */
    const along = (p: { x: number; z: number }, by: number) => {
      const a = way * angle(s.yaw, Math.atan2(way * (p.z - c.z), -way * (p.x - c.x))), u = (a * r) / s.run - 0.5;
      return u + lap * Math.round((by - u) / lap);
    };
    // The height tells on which turn the body is. On a landing two of them fit: the nearest height wins.
    const u0 = along(b, 0), turns = Array.from({ length: floors.length + 1 }, (_, i) => u0 + (i - 1) * lap).filter((u) => u > -1.6 && u < s.count + 0.7);
    const high = (u: number) => step(s, u - 0.5), inside = turns.sort((p, q) => Math.abs(high(p) - b.y) - Math.abs(high(q) - b.y))[0];
    if (inside === undefined || Math.abs(high(inside) - b.y) > 0.6) return undefined;
    const tangent = s.yaw + (way * (inside + 0.5) * s.run) / r, ux = Math.sin(tangent), uz = Math.cos(tangent), up = this.vx * ux + this.vz * uz >= 0 ? 1 : -1;
    const beside = Math.abs(Math.hypot(b.x - c.x, b.z - c.z) - r) > 0.35, last = up > 0 ? -1 : -s.count;
    const spot = (n: number, i: number) => {
      const t = up > 0 ? n : -n, side = (i ? -0.1 : 0.1) * up * size, yaw = s.yaw + (way * ((t + 0.5) * s.run + (up > 0 ? 0.02 : -0.1))) / r, l = left(yaw), k = side - way * r;
      return { x: c.x + l.x * k, y: t >= s.count ? top : step(s, t), z: c.z + l.z * k };
    };
    const facing = Math.cos(angle(b.yaw, tangent)) * up > 0.5, flat = floors.find((f) => Math.abs(f - b.y) < 0.02);
    return Object.assign(spot, { short: undefined, near: !beside && facing, last, up, floor: flat, body: inside * up, at: (f: { x: number; z: number }) => Math.round(along(f, inside)) * up });
  }
}

/** Ankle of a foot and the lean of its sole, in the room. */
export function ankleOf(f: Pick<Foot, 'x' | 'y' | 'z' | 'yaw' | 'tip' | 'high'>, size = 1) {
  const { back, up, heel } = BALL, s = Math.sin(f.tip), c = Math.cos(f.tip);
  // Heel up, the foot turns on its ball; toes up, on its heel.
  const b = f.tip >= 0 ? back * c - up * s : heel - (heel - back) * c + up * s, h = f.tip >= 0 ? up * c + back * s : up * c - (heel - back) * s;
  return { x: f.x - Math.sin(f.yaw) * b * size, y: f.y + f.high + h * size, z: f.z - Math.cos(f.yaw) * b * size };
}
