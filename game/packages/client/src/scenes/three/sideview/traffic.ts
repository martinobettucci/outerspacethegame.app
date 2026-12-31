/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/ANIMATION.md §35 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/ANIMATION.md §36 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/ANIMATION.md §§8, 18 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import type { Way, Wheels } from './drive';
import type { Stairs } from './gait';
import { whole } from './pace';
import { angle, letGo, Round, WALK, type Beat, type Deed, type Stop } from './rounds';

/** Somebody of the crew. `talk` takes turns with the person who has the other side. `lift`: the way goes up and down in a cabin. */
export interface Walker { stops: Stop[]; pace?: number; late?: number; slate?: boolean; /** Stairs on the way. */ stairs?: Stairs; talk?: { seed: number; side: 0 | 1 }; lift?: boolean; /** Their work does not depend on the line: they stay at it when the others wait. */ site?: boolean;
  /** With `apart`: their own way from the first stop of the round, hands free, to where they wait while the line stands. */ gather?: readonly Stop[] }
/** Half width, then what stands in front of and behind the middle, in metres. */
export interface Hold { half: number; front: number; back: number }
/** `body` is measured from the fixed axle, which the way follows. */
export interface Driver { id: string; way: Way; late?: number; body: Hold }
/** A box on the floor, along the room and across it. */
export interface Block { x: number; z: number; hx: number; hz: number }
/** Everybody who may work in a room, the most useful first, and what stands in the way. */
export interface Shift {
  drivers: Driver[];
  walkers: Walker[];
  /** Each one has ways of their own, drawn clear of everybody else's: nobody gives way. */
  apart?: boolean;
  /** Heights of the floors, in a building with several. Between two of them somebody is on stairs. */
  floors?: readonly number[];
  /** Loads left on the floor, and those that come down: null while they hang. */
  blocks?: Block[];
  falling?: (seconds: number) => Block | null;
  /** Where the crew waits while the line stands, the best places first, and the free ways along the room: by the posts, then at the front. */
  wait?: { ways: readonly [number, number]; places: readonly { x: number; z: number; face: number }[] };
}
export interface Somebody { x: number; y: number; z: number; yaw: number; deed: Deed; since: number; stop: number; gone: number }

/** Two people pass with this between their middles. */
export const PERSONAL = 0.84;
const SHOULDER = 0.58;
/** One behind the other, the foot in front reaches this much further towards the one behind. */
const STRIDE = 0.26;
/** Room between somebody and a machine, and the same for somebody with a case in front. */
const GAP = 0.42, LADEN = 0.68;
/** How fast somebody turns on the spot, in radians per second. */
const TURN = 1.9;
/** How far the body turns before its feet follow, in radians. */
const TWIST = 0.75;
/** Longer than anybody watches a room, in seconds. */
const AGES = 1e6;
/** Whoever works in front of this line keeps to the front of the room. */
const FRONT = -2;
const EASE = 0.92, SIDE = 2.4, LOOK = [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4, 2.8, 3.2, 3.6, 4, 4.4, 4.8], SOON = 7, STEP = 1 / 15;
interface Pose { x: number; z: number; yaw: number }
interface Mind extends Somebody { round: Round; clock: number; pace: number; /** The round of their work, and the moment of it to come back to. */ work: Round; back: number; /** They are off to wait, waiting, or on their way back. */ away: boolean; /** On that way, or at its end. */ goes: boolean; /** When they are on the line, on their clock. */ joins: number; /** Seconds for which they let the others go first. */ gives: number; /** Seconds spent on the way without a step. */ stuck: number; place?: { x: number; z: number; face: number }; /** A gesture cut short ends here on their clock, `by` seconds early. */ cut?: { end: number; by: number }; ox: number; oz: number; waited: number; beat: Beat; /** They turn on the spot, and walk on when they are done. */ turns: boolean; /** Seconds the feet take to follow, after a turn. */ settle: number; /** They stepped out of the way of a machine, and wait until it has gone by. */ wary: boolean; /** Where they step aside, for a machine or for somebody (`of`), who goes by for `left` seconds. */ refuge?: { x: number; z: number; of?: Mind; left?: number }; slate: boolean; site: boolean; /** Their own way to where they wait. */ gather?: readonly Stop[] }
interface Wheel extends Wheels { way: Way; clock: number; body: Hold; speed: number; path: Pose[]; /** Every place of its round. */ lap: Pose[] }

/** How far a point is inside the room that a machine keeps around itself, 0 outside. */
const bite = (m: Pose, body: Hold, x: number, z: number, gap: number) => {
  const dx = x - m.x, dz = z - m.z, reach = Math.max(body.front, body.back) + body.half + gap * 2;
  // Most people are far from most machines.
  if (dx > reach || dx < -reach || dz > reach || dz < -reach) return 0;
  const s = Math.sin(m.yaw), c = Math.cos(m.yaw), across = Math.abs(dx * c - dz * s), along = dx * s + dz * c;
  return Math.max(0, Math.min(body.half + gap - across, along + body.back + gap, body.front + gap - along));
};
const under = (m: Pose, body: Hold, x: number, z: number, gap: number) => bite(m, body, x, z, gap) > 0;
const full = (q: Somebody) => q.deed === 'carry' || q.deed === 'hold' || q.deed === 'lift' || q.deed === 'drop';
/** What two people leave between their middles: more in front of whoever holds something. */
const apart = (p: Mind, q: Mind, x: number, z: number) => {
  const d = Math.hypot(q.x - x, q.z - z) || 1, reach = (o: Mind) => (full(o) ? 0.32 : o.slate ? 0.22 : 0);
  const ahead = (o: Mind, s: number) => Math.max(0, ((q.x - x) * Math.sin(o.yaw) + (q.z - z) * Math.cos(o.yaw)) * s) / d;
  return PERSONAL + reach(p) * ahead(p, 1) + reach(q) * ahead(q, -1);
};
const inside = (b: Block, x: number, z: number, gap: number) => Math.abs(x - b.x) < b.hx + gap && Math.abs(z - b.z) < b.hz + gap;

/** Who gives way to whom. People keep to their right, step round whoever stands
 * in their way and let machines pass. A machine stops for whoever is already in
 * front of it. Pure: no picture is needed to follow it. */
export class Traffic {
  readonly people: Mind[];
  readonly machines: Wheel[];
  private time = -30;
  private resting = false;
  /** Clock of the room, from its first picture. */
  get seconds() { return this.time; }
  constructor(private shift: Shift, hands: number, ready = true) {
    // A small crew never sits on machines only.
    const drivers = shift.drivers.slice(0, Math.ceil(hands / 2));
    this.machines = drivers.map((d) => {
      const clock = d.late ?? 0;
      return { ...d.way.at(clock), way: d.way, clock, body: d.body, speed: 1, path: [], lap: Array.from({ length: Math.ceil(d.way.lap / 0.4) }, (_, i) => d.way.at(i * 0.4)) };
    });
    this.people = shift.walkers.slice(0, hands - drivers.length).map((w) => {
      const round = new Round(w.stops, w.pace ?? WALK), clock = w.late ?? 0, beat = round.at(clock);
      return { ...beat, round, clock, beat, pace: w.pace ?? WALK, work: round, back: 0, away: false, goes: false, joins: 0, gives: 0, stuck: 0, ox: 0, oz: 0, waited: 0, gone: 0, turns: false, settle: 0, wary: false, slate: !!w.slate, site: !!w.site, gather: w.gather };
    });
    if (ready) whole(this.warm());
  }
  /** Whoever starts in the way of another has walked out of it before the first picture. */
  private *warm(): Generator<void> {
    for (let i = 1; i <= 30 / STEP; i++) { this.step(STEP); if (i % 5 === 0) yield; }
  }
  /** The same start in small pieces, for a page that must not be held. */
  static *open(shift: Shift, hands: number): Generator<void, Traffic> {
    const traffic = new Traffic(shift, hands, false);
    yield;
    yield* traffic.warm();
    return traffic;
  }
  /** Moves on by `dt` seconds of the room, in steps short enough for the rules. */
  tick(dt: number) {
    for (let left = Math.min(dt, 2); left > 1e-6; left -= STEP) this.step(Math.min(STEP, left));
  }
  /** The line stops or starts again. Everybody ends the gesture in hand, sets down what they
   * carry and walks to the lamp, or back to their work. `direct` puts them there at once.
   * True when that changes something. */
  rest(on: boolean, direct = false): boolean {
    const turned = on !== this.resting;
    if (this.shift.apart) {
      if (!this.people.some((p) => p.gather)) return false;
      this.resting = on;
      return (direct && this.put(on)) || turned;
    }
    if (!this.shift.wait) return false;
    this.resting = on;
    if (turned) for (const p of this.people) {
      if (p.site) continue;
      if (p.away) this.stay(p);
      else if (on) p.back = this.leaves(p);
    }
    if (on && turned) this.share();
    return (direct && this.put(on)) || turned;
  }
  /** Places go from left to right, as the posts do: on the way nobody ever has to pass anybody.
   * Whoever comes down a stair has a place too, whoever goes up waits up there. */
  private share() {
    const { places } = this.shift.wait!, front = (z: number) => z > FRONT;
    for (const ahead of [true, false]) {
      const who = this.people.filter((p) => !p.site && this.home(p).y < 0.05 && front(this.home(p).z) === ahead).sort((a, b) => this.home(a).x - this.home(b).x);
      const where = places.filter((s) => front(s.z) === ahead).slice(0, who.length).sort((a, b) => a.x - b.x);
      who.forEach((p, i) => { p.place = where[i]; });
    }
  }
  /** Where their work will have them again. */
  private home(p: Mind) { return p.work.at(p.back); }
  /** The hands are free here, and the feet on the way. */
  private free(b: Beat, round: Round) {
    const s = round.stops[b.stop]!;
    return b.moving ? !s.carry && !b.strict : !s.exact && !s.touch && !s.load && !s.uses;
  }
  /** A machine still on its way comes through here: nobody stops in front of it to wait. */
  private crossed(p: { x: number; y: number; z: number }, gap = LADEN) { return p.y < 0.05 && this.machines.some((m) => !this.held(m) && m.lap.some((s) => under(s, m.body, p.x, p.z, gap))); }
  /** Two who have stood in each other's way for a while go by shoulder to shoulder. One of the two
   * comes that close, the other keeps a little more room: or both would stop at the same limit again. */
  private past(p: Mind, q: Mind, x: number, z: number) { return p.stuck <= 4 ? apart(p, q, x, z) : this.people.indexOf(p) < this.people.indexOf(q) ? SHOULDER : SHOULDER + 0.12; }
  /** Somebody walks on right in front of them, the same way. */
  private heels(p: Mind, q: Mind) {
    const dx = q.x - p.x, dz = q.z - p.z;
    return q.goes && q.deed === 'walk' && !q.waited && Math.cos(p.yaw - q.yaw) > 0.7 && dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw) > 0.7 * Math.hypot(dx, dz);
  }
  /** Empty hands may go straight to the way from here. */
  private open(p: Mind, slant = 0) {
    const aisle = this.shift.wait!.ways[p.z > FRONT ? 1 : 0], n = Math.ceil(Math.hypot(aisle - p.z, slant) / 0.2);
    return Array.from({ length: n }, (_, i) => (i + 1) / n).every((k) => {
      const x = p.x + slant * k, z = p.z + (aisle - p.z) * k;
      return !(this.shift.blocks ?? []).some((b) => inside(b, x, z, 0.3) && !inside(b, p.x, p.z, 0.3)) && !this.machines.some((m) => under(m, m.body, x, z, GAP) && !under(m, m.body, p.x, p.z, GAP));
    });
  }
  /** The next moment of their work when they may leave. */
  private leaves(p: Mind) {
    let at = p.clock + (p.cut && p.clock >= p.cut.end ? p.cut.by : 0);
    for (let i = 0; i < p.work.lap * 4 && !this.free(p.work.at(at), p.work); i++) at += 0.25;
    return at;
  }
  private stay(p: Mind) { this.follow(p, [{ x: p.x, z: p.z, y: p.y > 0.05 ? p.y : 0, face: p.yaw, rest: AGES }], true); }
  /** From here to a place under the lamp, or back to the work, along the free way. */
  private route(p: Mind): Stop[] {
    const home = this.home(p), end = this.resting ? p.place! : { x: home.x, z: home.z, face: home.yaw }, aisle = this.shift.wait!.ways[home.z > FRONT ? 1 : 0];
    const last: Stop = { x: end.x, z: end.z, face: end.face, rest: AGES }, from: Stop = { x: p.x, z: p.z };
    // Stopped beside the way, they join it further on, clear of whoever stands behind them.
    const far = end.x - p.x, aside = Math.abs(p.z - aisle) < 1.3 && Math.hypot(p.x - (this.resting ? home.x : p.place!.x), p.z - (this.resting ? home.z : p.place!.z)) > 0.1 ? Math.sign(far) * Math.min(1.6, Math.abs(far)) : 0;
    const slant = this.open(p, aside) ? aside : 0, way = Math.abs(far) < 0.6 ? [from, last] : [from, { x: p.x + slant, z: aisle }, { x: end.x, z: aisle }, last];
    return way.filter((s, i) => i === way.length - 1 || Math.hypot(s.x - way[i + 1]!.x, s.z - way[i + 1]!.z) > 0.05);
  }
  private go(p: Mind) {
    const way = this.route(p), [from, first] = way as [Stop, Stop];
    this.follow(p, way, true);
    p.goes = true; p.joins = way.length > 2 ? Math.hypot(first.x - from.x, first.z - from.z) / WALK : 0;
  }
  private follow(p: Mind, way: Stop[] | null, away: boolean) {
    p.round = way ? new Round(way, WALK) : p.work;
    p.clock = way ? 0 : p.back;
    const at = p.beat = p.round.at(p.clock);
    Object.assign(p, { away, goes: false, cut: undefined, refuge: undefined, wary: false, turns: false, settle: 0, waited: 0, ox: p.x - at.x, oz: p.z - at.z });
  }
  private there(p: Mind) { return !p.beat.moving && p.beat.stop === p.round.stops.length - 1; }
  /** They walk in file. To the lamp, whoever is nearer goes first. Back, whoever goes further
   * leads and the others follow, but those whom a new order stopped on the way go before all. */
  private may(p: Mind) {
    // The way by the posts is clear of the machines, the one at the front is not.
    if (this.home(p).z > FRONT && this.machines.some((m) => !this.held(m))) return false;
    const home = this.home(p), front = home.z > FRONT, team = this.people.filter((q) => q !== p && !q.site && q.y < 0.05 && (this.home(q).z > FRONT) === front);
    // Two who move off side by side would close the way to each other, and so would two who come from both ends to neighbouring places.
    const near = (q: Mind) => q.goes && !this.there(q) && ((this.resting ? Math.hypot(q.x - p.x, q.z - p.z) : Math.abs(q.x - p.x)) < (this.resting ? 1.4 : 1.1) || (this.resting && Math.abs(q.place!.x - p.place!.x) < 1.3 && (q.place!.x - q.x) * (p.place!.x - p.x) < 0));
    // Of two side by side, the one who stands on the way goes first.
    const clear = !team.some(near), aisle = this.shift.wait!.ways[front ? 1 : 0], off = (q: Mind) => Math.abs(q.z - aisle) + this.people.indexOf(q) * 1e-6, on = (q: Mind) => Math.abs(q.z - aisle) < 0.95;
    if (!clear) return false;
    // Somebody who stands too near to their way leaves it first.
    const route = this.route(p), bars = (q: Mind) => !q.goes && route.some((b, i) => {
      const a = route[Math.max(0, i - 1)]!, dx = b.x - a.x, dz = b.z - a.z, k = Math.min(1, Math.max(0, ((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz || 1))), x = a.x + dx * k, z = a.z + dz * k;
      const d = Math.hypot(q.x - x, q.z - z);
      return d < this.past(p, q, x, z) && d < Math.hypot(q.x - p.x, q.z - p.z) - 1e-6;
    }), free = !team.some((q) => q.away && bars(q)), at = (q: Mind, s: { x: number; z: number }) => Math.hypot(q.x - s.x, q.z - s.z) < 0.1;
    // The order is for those who set out. Whoever was stopped on the way only needs it to be free.
    if (!at(p, this.resting ? home : p.place!)) return free;
    if (this.resting) { const to = p.place!.x, way = Math.sign(to - p.x); return team.every((q) => (q.goes && (q.clock >= q.joins || Math.abs(q.x - p.x) > 2.2)) || (Math.abs(q.x - p.x) < 1.1 && !(on(q) && on(p)) ? off(q) >= off(p) : (q.x - p.x) * way <= 0 || (to - q.x) * way < -1)); }
    // From under the lamp, whoever goes further leaves first.
    const way = Math.sign(home.x - p.x);
    return free && team.every((q) => !q.away || (at(q, q.place!) && ((this.home(q).x - home.x) * way <= 0 || (this.home(q).x - q.x) * way <= 0)) || (q.goes && (q.x - p.x) * way > 1.1));
  }
  /** Before each step: who may leave, who has arrived, whose gesture ends early. True when they are not at work. */
  private turn(p: Mind) {
    if (p.away) {
      const there = this.there(p);
      // Held up for a while: whoever holds them up may be waiting for them.
      if (p.goes && !there && p.waited > 6) { this.stay(p); p.gives = 2; }
      if (p.gives > 0) return true;
      if (this.resting) { if (!p.goes && p.y < 0.05 && this.may(p)) this.go(p); }
      else if (p.y > 0.05 || (p.goes && there) || (!p.goes && Math.hypot(this.home(p).x - p.x, this.home(p).z - p.z) < 0.25)) this.follow(p, null, false);
      else if (!p.goes && this.may(p)) this.go(p);
      return p.away;
    }
    const b = p.round.at(p.clock), stop = p.round.stops[b.stop]!;
    if (p.cut && p.clock >= p.cut.end) { p.clock += p.cut.by; p.round = p.work; p.cut = undefined; if (this.resting && p.y < 0.05 && !stop.carry && !stop.uses && this.open(p) && !this.crossed(p)) { p.back = p.clock; this.stay(p); } }
    else if (this.resting && !p.cut && !b.moving) {
      const rest = stop.rest ?? 0, short = letGo(stop, b.since);
      // Less than that is only what rounding leaves at the end of a gesture.
      if (short < rest - 0.1 && b.since < rest - 0.1) {
        p.clock %= p.round.lap; p.back = this.leaves(p);
        p.cut = { end: p.clock - b.since + short, by: rest - short };
        p.round = new Round(p.round.stops.map((s, i) => (i === b.stop ? { ...s, rest: short } : s)), p.pace);
      }
    }
    if (this.resting && !p.cut && this.free(p.round.at(p.clock), p.work) && !this.crossed(p)) { p.back = p.clock; this.stay(p); }
    return p.away;
  }
  /** One step of the way to the lamp, or back: in a line, never round somebody. */
  private walk(p: Mind, dt: number) {
    const { x, z } = p;
    this.pace(p, dt);
    p.gives = Math.max(0, p.gives - dt);
    // Neither who waits for their turn nor who has arrived is in anybody's way. Whoever cannot even set out is.
    const home = this.home(p), rests = [home, ...(p.place ? [p.place] : [])].some((s) => Math.hypot(p.x - s.x, p.z - s.z) < 0.1);
    p.stuck = rests && this.there(p) ? (p.goes ? 0 : p.stuck) : Math.hypot(p.x - x, p.z - z) > 1e-6 ? Math.max(0, p.stuck - dt) : p.stuck + dt;
  }
  private pace(p: Mind, dt: number) {
    const next = p.round.at(p.clock + dt), now = p.round.at(p.clock);
    if (!now.moving && !next.moving) { p.clock += dt; p.waited = 0; this.show(p, next, p.x, p.z, dt); return; }
    const look = p.round.at(p.clock + STEP);
    p.settle = Math.abs(angle(p.yaw, look.yaw)) > (p.turns || !now.moving ? 0.22 : 0.4) ? 0.35 : Math.max(0, p.settle - dt);
    p.turns = look.moving && p.settle > 0;
    if (p.turns) { this.show(p, now, p.x, p.z, dt, look.yaw); return; }
    const clear = !this.crossed(next, GAP - 0.02) && this.people.every((q) => {
      if (q === p || q.y > 0.05) return true;
      const d = Math.hypot(q.x - next.x, q.z - next.z);
      // Nobody walks on somebody's heels: the gap opens first.
      if (this.heels(p, q)) return d >= apart(p, q, next.x, next.z) + STRIDE;
      // Whoever is about to step onto the way in front of them has room for it.
      return d >= this.past(p, q, next.x, next.z) + (q.goes && q.clock < q.joins && p.clock >= p.joins ? 0.5 : 0) || d >= Math.hypot(q.x - p.x, q.z - p.z) - 1e-6;
    });
    if (clear) { p.clock += dt; p.waited = 0; this.show(p, next, next.x, next.z, dt); } else { p.waited += dt; this.show(p, now, p.x, p.z, dt); }
  }
  /** A machine that was on its way stands at the end of it. */
  private park(on: boolean) {
    let moved = false;
    for (const m of this.machines) if (on && m.moving) { while (m.way.at(m.clock).moving) m.clock += 0.25; Object.assign(m, m.way.at(m.clock)); moved = true; }
    return moved;
  }
  /** Everybody where the rest or the work has them, without a step. */
  private put(on: boolean) {
    let moved = false;
    if (this.shift.apart) {
      for (const p of this.people) {
        const way = p.gather, end = way?.at(-1);
        if (!way || !end || on === (p.away && p.goes && Math.hypot(p.x - end.x, p.z - end.z) < 1e-6)) continue;
        moved = true;
        p.cut = undefined; p.clock = 0; p.back = 0; p.goes = on; p.away = on; p.joins = way.length - 2;
        // One stop, for good: from there the way back starts at the last leg.
        p.round = on ? new Round([{ ...way.at(-2)! }, { ...end, rest: AGES }], p.pace) : p.work;
        if (on) p.clock = p.round.at(0).stop === 0 ? Math.hypot(end.x - way.at(-2)!.x, end.z - way.at(-2)!.z, (end.y ?? 0) - (way.at(-2)!.y ?? 0)) / (way.at(-2)!.pace ?? p.pace) + 0.01 : 0;
        const b = p.beat = p.round.at(p.clock);
        Object.assign(p, b, { turns: false, settle: 0 });
      }
      return this.park(on) || moved;
    }
    const at = (p: Mind) => { Object.assign(p, p.beat, { ox: 0, oz: 0, deed: p.beat.moving ? 'walk' : p.beat.deed }); moved = true; };
    for (const p of this.people) {
      if (p.site) continue;
      const home = this.home(p), up = home.y > 0.05, { x, z, face } = !up && p.place ? p.place : { x: home.x, z: home.z, face: home.yaw };
      if (on && !(p.away && Math.hypot(p.x - x, p.z - z) < 1e-6 && !p.beat.moving)) { this.follow(p, [{ x, z, y: home.y, face, rest: AGES }], true); p.goes = !up; at(p); }
      else if (!on && p.away) { this.follow(p, null, false); at(p); }
    }
    moved = this.park(on) || moved;
    // Whoever comes back next to somebody steps aside before they are seen.
    if (!on && moved) for (let i = 0; i < 5 / STEP; i++) this.step(STEP);
    return moved;
  }
  private step(dt: number) {
    this.time += dt;
    const load = [0, 1, 2, 3, 4, 5].map((s) => this.shift.falling?.(this.time + s)).find((b) => b) ?? undefined;
    for (const m of this.machines) {
      m.path = LOOK.map((s) => (s && !this.held(m) ? m.way.at(m.clock + s) : m));
    }
    // `far` looks further ahead: nobody walks into a place that a machine is about to cross.
    const hot = (x: number, z: number, gap: number, far = false) =>
      this.machines.some((m) => m.path.some((p, i) => (far || i < SOON) && under(p, m.body, x, z, gap))) || (!!load && inside(load, x, z, gap));
    const swept = (x: number, z: number, gap: number) => hot(x, z, gap, true) || this.machines.some((m) => m.lap.some((p) => under(p, m.body, x, z, gap)));
    const parked = (x: number, z: number, gap: number) => this.machines.some((m) => under(m, m.body, x, z, gap));
    const deep = (x: number, z: number) => Math.max(0, ...this.machines.map((m) => bite(m, m.body, x, z, 0.3)));
    const solid = (x: number, z: number, gap: number) => (this.shift.blocks ?? []).some((b) => inside(b, x, z, gap));

    this.people.forEach((p, i) => {
      if (this.shift.apart) { this.alone(p, dt); return; }
      if (this.shift.wait && !p.site && this.turn(p)) { this.walk(p, dt); return; }
      const was = { x: p.x, z: p.z }, next = p.round.at(p.clock + dt), stands = p.round.at(p.clock), floor = next.y < 0.05, laden = full(p), gap = laden ? LADEN : GAP;
      const caught = floor && p.y < 0.05 && hot(p.x, p.z, gap), aside = Math.hypot(p.ox, p.oz);
      // Nobody walks off before they look where they go. One look for all steps: a long and a short one, taken in turn at a corner, would have them look both ways for ever.
      const look = p.round.at(p.clock + STEP), away = look.moving ? Math.abs(angle(p.yaw, look.yaw)) : 0;
      const off = away > (p.turns || !stands.moving ? 0.22 : look.strict ? 0.4 : 0.95);
      p.settle = off ? 0.35 : Math.max(0, p.settle - dt);
      p.turns = !caught && look.moving && p.settle > 0;
      if (p.turns) { this.show(p, stands, p.x, p.z, dt, look.yaw); return; }
      if (!caught && !next.moving && !stands.moving && aside < 0.01) {
        p.clock += dt; p.waited = 0;
        this.show(p, next, next.x, next.z, dt);
        return;
      }
      const others = floor ? this.people.filter((q, k) => k !== i && q.y < 0.05) : [];
      const open = (x: number, z: number) => z < -1.0 && (next.z < -6.9 || z > -6.45) && !solid(x, z, laden ? 0.6 : 0.42);
      const near = (q: Mind, x = p.x, z = p.z) => apart(p, q, x, z);
      let wx = 0, wz = 0, flees = false;
      const from = stands, seek = (reach: number, fits: (x: number, z: number) => boolean, cost: (x: number, z: number) => number) => {
        let best = Infinity, at: { x: number; z: number } | undefined;
        for (let r = 0.3; r < reach; r += 0.3) for (let q = 0; q < 16; q++) {
          const x = p.x + Math.sin(q * 0.3927) * r, z = p.z + Math.cos(q * 0.3927) * r, c = cost(x, z);
          if (c < best && open(x, z) && fits(x, z)) { best = c; at = { x, z }; }
        }
        return at;
      };
      const alone = (x: number, z: number, room = 0) => others.every((o) => Math.hypot(o.x - x, o.z - z) >= Math.max(room, near(o, x, z)));
      // The straight way there passes nobody closer than they already are.
      const clear = (x: number, z: number) => others.every((o) => {
        const dx = x - p.x, dz = z - p.z, k = Math.min(1, Math.max(0, ((o.x - p.x) * dx + (o.z - p.z) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(p.x + dx * k - o.x, p.z + dz * k - o.z) >= Math.min(PERSONAL, Math.hypot(p.x - o.x, p.z - o.z)) - 1e-3;
      });
      if (caught) {
        // Already in the way of a machine: walk on if that leads out of it, or else step out of it.
        const ahead = [dt, 0.2, 0.4, 0.8, 1.2, 1.6, 2, 2.4].map((s) => { const q = p.round.at(p.clock + s); return [q.x + p.ox, q.z + p.oz] as const; });
        const out = ahead.findIndex(([x, z]) => !hot(x, z, gap));
        if (p.waited > 0 || out < 0 || ahead.slice(0, out + 1).some(([x, z]) => deep(x, z) > deep(p.x, p.z) + 1e-6)) p.wary = true;
        // Best is a place that no machine ever crosses, then one that is free for a while.
        if (p.wary && (!p.refuge || p.refuge.of || hot(p.refuge.x, p.refuge.z, gap) || !alone(p.refuge.x, p.refuge.z))) {
          const cost = (x: number, z: number) => Math.hypot(x - p.x, z - p.z) + 0.3 * Math.hypot(x - from.x, z - from.z);
          p.refuge = seek(5, (x, z) => !swept(x, z, gap + 0.02) && alone(x, z), cost) ?? seek(5, (x, z) => !hot(x, z, gap + 0.02, true) && alone(x, z), cost) ?? seek(5, (x, z) => !hot(x, z, gap + 0.02) && alone(x, z), cost);
        }
      } else if (p.wary) {
        // They come back when their way is free for a while.
        p.wary = [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4, 2.8].some((s) => { const q = p.round.at(p.clock + s); return hot(q.x, q.z, gap, true); });
        if (!p.wary) p.refuge = undefined;
      } else if (!p.refuge && floor && p.y < 0.05 && p.waited > 2) {
        // Two people who wait for each other: the one with free hands lets the other by, and whoever flees a machine goes first.
        const q = others.find((o) => o.waited > 1 && Math.hypot(o.x - p.x, o.z - p.z) < 2 && !(o.refuge?.of === p) && (o.wary || o.away || (full(o) !== laden ? !laden : this.people.indexOf(o) < i)));
        if (q) {
          const way = [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4].map((s) => { const b = q.round.at(q.clock + s); return { x: b.x + q.ox, z: b.z + q.oz }; });
          const at = seek(2.8, (x, z) => !hot(x, z, gap, true) && alone(x, z, 1.25) && clear(x, z) && way.every((w) => Math.hypot(w.x - x, w.z - z) > 1.25), (x, z) => Math.hypot(x - p.x, z - p.z) + 0.2 * Math.hypot(x - from.x, z - from.z) + Math.max(0, 1.8 - Math.hypot(x - q.x, z - q.z)) * 3);
          if (at) p.refuge = { ...at, of: q, left: 3 };
        }
      } else if (p.refuge?.of) {
        // They wait as long as the other one does, half a minute at most.
        p.refuge.left! -= p.refuge.of.waited > 0 ? dt / 10 : dt;
        if (p.refuge.left! <= 0 || !floor) { p.refuge = undefined; p.waited = 0; }
      }
      if (p.refuge || p.wary) { flees = true; wx = p.refuge ? p.refuge.x - stands.x : p.ox; wz = p.refuge ? p.refuge.z - stands.z : p.oz; }
      if (!flees && next.moving && floor && !next.strict) {
        const hx = Math.sin(next.yaw), hz = Math.cos(next.yaw), rx = -hz, rz = hx, now = p.ox * rx + p.oz * rz;
        // Every person near the way closes a strip of it. The free strip nearest to one's right is taken.
        const shut: [number, number][] = [];
        for (const q of others) {
          const dx = q.x - next.x, dz = q.z - next.z, ahead = dx * hx + dz * hz, side = dx * rx + dz * rz;
          if (ahead > -0.75 && ahead < 2.6 && Math.abs(side) < SIDE + EASE) shut.push([side - EASE, side + EASE]);
        }
        let best = Infinity, lat = now;
        for (let l = -SIDE; l <= SIDE; l += 0.08) {
          const cost = Math.abs(l - 0.16) + 0.35 * Math.abs(l - now) + (l < 0 ? 0.12 : 0), x = next.x + rx * l, z = next.z + rz * l;
          if (cost < best && open(x, z) && [0.5, 1, 1.5].every((u) => u > next.left - 0.9 || !solid(x + hx * u, z + hz * u, 0.42)) && !parked(x + hx * 0.4, z + hz * 0.4, 0.34) && shut.every(([a, b]) => l <= a || l >= b)) { best = cost; lat = l; }
        }
        // A thing for the hands, or a stair, is reached in line with it.
        lat *= Math.min(1, next.left / 1.4);
        wx = rx * lat; wz = rz * lat;
      }
      const far = Math.hypot(wx - p.ox, wz - p.oz), step = far > 1e-6 ? Math.min(1, ((flees ? 0.8 : 0.55) * dt) / far) : 0;
      let wide = [0, 0];
      // Something fixed stands between them and the way that they left.
      const cut = p.waited > 2 && !flees && aside > 0.6 && [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8].some((k) => solid(p.x - p.ox * k, p.z - p.oz * k, 0.36));
      let ox = p.ox + (wx - p.ox) * step, oz = p.oz + (wz - p.oz) * step;
      if (next.moving && !flees) {
        // Along the way it is caught up slowly: nobody runs.
        const hx = Math.sin(next.yaw), hz = Math.cos(next.yaw), along = (ox - p.ox) * hx + (oz - p.oz) * hz, most = (cut ? 0.5 : 0.2) * dt, spare = along - Math.min(most, Math.max(-most, along));
        ox -= hx * spare; oz -= hz * spare;
        // Or they only step aside, square to the way.
        const kept = along - spare;
        wide = [ox - p.ox - hx * kept, oz - p.oz - hz * kept];
      }
      // Stairs are taken in line with them, and a thing for the hands from its front.
      const free = (x: number, z: number) => {
        if (floor && !next.strict && solid(x, z, 0.3) && !solid(was.x, was.z, 0.3)) return false;
        // A machine about to come has the way, unless one already stands in it.
        if (floor && ((!caught && (hot(x, z, gap) || (hot(x, z, gap, true) && !hot(was.x, was.z, gap, true)))) || deep(x, z) > deep(was.x, was.z) + 1e-6)) return false;
        return others.every((q) => {
          const d = Math.hypot(q.x - x, q.z - z);
          return d >= near(q, x, z) || d >= Math.hypot(q.x - was.x, q.z - was.z) - 1e-6;
        });
      };
      const on: [Beat, number, number, boolean] = [next, ox, oz, true], ways: [Beat, number, number, boolean][] = flees || (next.strict && Math.hypot(ox, oz) > 0.03) ? [[stands, ox, oz, false], [stands, p.ox, oz, false], [stands, ox, p.oz, false]] : [on, [stands, ox, oz, false], [next, p.ox, p.oz, true], [stands, p.ox + wide[0]!, p.oz + wide[1]!, false]];
      // They go round its corner, along one side and then the other.
      if (cut) ways.splice(-1, 0, [stands, p.ox, oz, false], [stands, ox, p.oz, false]);
      const go = ways.find(([b, x, z]) => free(b.x + x, b.z + z));
      if (!go) { p.waited += dt; this.show(p, stands, p.x, p.z, dt); return; }
      const [b, x, z, goes] = go;
      p.ox = x; p.oz = z;
      if (goes) { p.clock += dt; p.waited = 0; } else p.waited += dt;
      this.show(p, b, b.x + x, b.z + z, dt);
    });

    for (const m of this.machines) {
      if (this.held(m)) { m.speed = 0; continue; }
      const blocked = m.path.slice(0, 5).some((q) => this.people.some((p) => p.y < 0.05 && under(q, m.body, p.x, p.z, 0.3)));
      m.speed = blocked ? Math.max(0, m.speed - dt * 3) : Math.min(1, m.speed + dt * 1.2);
      if (blocked && this.people.some((p) => p.y < 0.05 && under(m, m.body, p.x, p.z, 0.5))) m.speed = Math.max(0, m.speed - dt * 9);
      m.clock += dt * m.speed;
      Object.assign(m, m.way.at(m.clock));
    }
  }
  /** Whoever keeps apart ends the round that they are on, with short rests, and goes from its first
   * stop to their place. Called again on the way, they turn back on it. Nobody else is ever on that way. */
  private aside(p: Mind, dt: number) {
    const way = p.gather!;
    if (p.away) {
      const last = p.round.stops.length - 1, at = p.round.at(p.clock), there = at.stop === last && !at.moving;
      if (this.resting === p.goes) return;
      // Between which two points of the way they are now.
      const leg = p.goes ? Math.min(way.length - 2, p.joins + (there ? last : at.stop)) : p.joins - at.stop;
      if (!this.resting) this.detour(p, [...way.slice(0, leg + 1)].reverse(), leg, false);
      else this.detour(p, way.slice(Math.max(0, leg) + 1), Math.max(0, leg), true);
      return;
    }
    if (p.cut && p.clock + dt >= p.cut.end) { p.clock += p.cut.by; p.round = p.work; p.cut = undefined; }
    if (!this.resting) return;
    const b = p.round.at(p.clock), stop = p.round.stops[b.stop]!;
    if (b.moving) return;
    if (b.stop === 0 || stop.leaves) { p.back = 0; this.detour(p, way.slice(1), 0, true); return; }
    const rest = stop.rest ?? 0, plain = !stop.uses && !stop.touch && !stop.load, short = plain ? Math.min(rest, Math.max(b.since, 0) + 0.4) : letGo(stop, b.since);
    // A stop of a cabin stays whole: its doors need the time.
    if (p.cut || rest < 4 || short >= rest - 0.1 || b.since >= rest - 0.1) return;
    p.clock %= p.round.lap;
    p.cut = { end: p.clock - b.since + short, by: rest - short };
    p.round = new Round(p.round.stops.map((s, i) => (i === b.stop ? { ...s, rest: short } : s)), p.pace);
  }
  private detour(p: Mind, to: readonly Stop[], leg: number, out: boolean) {
    const here: Stop = { x: p.x, z: p.z, y: p.y, pace: to[0]?.pace }, way = [here, ...to.map((s, i) => ({ ...s, rest: i === to.length - 1 && out ? AGES : 0 }))];
    // Back at the first stop of the round, the work takes over.
    p.round = new Round(out ? way : [...way.slice(0, -1), { ...way.at(-1)!, rest: AGES }], p.pace);
    p.clock = 0; p.away = true; p.goes = out; p.joins = leg; p.cut = undefined;
  }
  /** Somebody on a way of their own: a turn on the spot before a new direction, then the way. */
  private alone(p: Mind, dt: number) {
    if (p.gather) {
      this.aside(p, dt);
      const end = p.round.at(p.clock);
      if (p.away && !p.goes && !this.resting && end.stop === p.round.stops.length - 1 && !end.moving) { p.round = p.work; p.clock = 0; p.away = false; }
    }
    const stands = p.round.at(p.clock), look = p.round.at(p.clock + STEP), away = look.moving ? Math.abs(angle(p.yaw, look.yaw)) : 0;
    p.settle = away > (p.turns || !stands.moving ? 0.22 : 0.8) ? 0.3 : Math.max(0, p.settle - dt);
    p.turns = look.moving && p.settle > 0;
    if (!p.turns) p.clock += dt;
    const next = p.turns ? stands : p.round.at(p.clock);
    this.show(p, next, next.x, next.z, dt, p.turns ? look.yaw : undefined);
  }
  /** A machine ends its run, then waits where it stops until everybody has left the floor to it. */
  private held(m: Wheel) { return !m.moving && (this.resting || this.people.some((p) => p.away)); }
  /** Where they turn while they walk: a little ahead. With a case, a sharp corner is a stop and a turn on the spot. */
  private glance(p: Mind, b: Beat) {
    const ahead = b.strict ? b.yaw : p.round.at(p.clock + 0.4).yaw;
    return b.moving && full(p) && Math.abs(angle(b.yaw, ahead)) > 1.1 ? b.yaw : ahead;
  }
  private show(p: Mind, b: Beat, x: number, z: number, dt: number, to = this.glance(p, b)) {
    const moved = Math.hypot(x - p.x, z - p.z) > dt * 0.15;
    p.gone += Math.hypot(x - p.x, z - p.z);
    p.beat = b;
    p.x = x; p.y = b.y; p.z = z;
    p.deed = moved || b.y > 0.05 ? b.deed : b.deed === 'walk' ? 'stand' : b.deed === 'carry' ? 'hold' : b.deed;
    p.since = b.since; p.stop = b.stop;
    // The turn starts a little before the way does, and the feet follow it.
    const turn = angle(p.yaw, to) * (1 - Math.exp(-dt * 6));
    p.yaw += Math.min(TURN * dt, Math.max(-TURN * dt, turn));
  }
}

/** What the picture shows of somebody: the same way, with weight. A start, a stop and a turn
 * grow and fade, as those of a body do. Critically damped: it never goes past its place. */
export class Weight {
  private v = [0, 0, 0, 0];
  private p: [number, number, number, number];
  constructor(s: Pick<Somebody, 'x' | 'y' | 'z' | 'yaw'>) { this.p = [s.x, s.y, s.z, s.yaw]; }
  get at() { const [x, y, z, yaw] = this.p; return { x, y, z, yaw }; }
  /** For somebody nobody sees, or a still picture. */
  put(s: Pick<Somebody, 'x' | 'y' | 'z' | 'yaw'>) { this.p = [s.x, s.y, s.z, s.yaw]; this.v.fill(0); }
  /** `feet` is where both feet point: the body never turns further than they allow. */
  step(s: Pick<Somebody, 'x' | 'y' | 'z' | 'yaw'>, dt: number, feet = s.yaw) {
    const speed = Math.hypot(this.v[0]!, this.v[2]!), way = Math.atan2(this.v[0]!, this.v[2]!), off = angle(s.yaw, way);
    // Whoever steps aside looks where they go.
    const yaw = s.yaw + (speed > 0.3 && Math.abs(off) < 1.3 ? off * 0.65 * Math.min(1, speed) : 0), to = [s.x, s.y, s.z, this.p[3] + angle(this.p[3], yaw)];
    for (let left = Math.min(dt, 1); left > 1e-6; left -= 1 / 60) {
      const h = Math.min(1 / 60, left);
      for (let i = 0; i < 4; i++) { const w = i === 3 ? 7 : 9; this.v[i]! += (w * w * (to[i]! - this.p[i]!) - 2 * w * this.v[i]!) * h; this.p[i]! += this.v[i]! * h; }
    }
    const ahead = angle(feet, this.p[3]), over = Math.abs(ahead) - TWIST;
    if (over > 0 && feet !== s.yaw) { this.p[3] -= Math.sign(ahead) * over; this.v[3] = Math.sign(ahead) * Math.min(Math.abs(this.v[3]!), 1); }
    return this.at;
  }
}
