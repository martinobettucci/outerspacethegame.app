/** @spec docs/BACKLOG.md#O1-76 | docs/ANIMATION.md §8 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { angle, Round, WALK, type Beat, type Deed, type Stop } from './rounds';

/** Somebody of the crew. `talk` takes turns with the person who has the other side. */
export interface Walker { stops: Stop[]; pace?: number; late?: number; slate?: boolean; talk?: { seed: number; side: 0 | 1 } }
/** Half width, then what stands in front of and behind the middle, in metres. */
export interface Hold { half: number; front: number; back: number }
export interface Driver { id: string; stops: Stop[]; pace: number; late?: number; body: Hold; lean?: number }
/** A box on the floor, along the room and across it. */
export interface Block { x: number; z: number; hx: number; hz: number }
/** Everybody who may work in a room, the most useful first, and what stands in the way. */
export interface Shift {
  drivers: Driver[];
  walkers: Walker[];
  /** Loads left on the floor, and those that come down: null while they hang. */
  blocks?: Block[];
  falling?: (seconds: number) => Block | null;
}
export interface Somebody { x: number; y: number; z: number; yaw: number; deed: Deed; since: number; stop: number; gone: number }

/** Two people pass with this between their middles. */
export const PERSONAL = 0.62;
const EASE = 0.92, SIDE = 2.4, LOOK = [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4], STEP = 1 / 15;
interface Pose { x: number; z: number; yaw: number }
interface Mind extends Somebody { round: Round; clock: number; ox: number; oz: number; waited: number; beat: Beat }
interface Wheel extends Somebody { round: Round; clock: number; beat: Beat; body: Hold; lean: number; speed: number; path: Pose[] }

/** How far a point is inside the room that a machine keeps around itself, 0 outside. */
const bite = (m: Pose, body: Hold, x: number, z: number, gap: number) => {
  const s = Math.sin(m.yaw), c = Math.cos(m.yaw), dx = x - m.x, dz = z - m.z, across = Math.abs(dx * c - dz * s), along = dx * s + dz * c;
  return Math.max(0, Math.min(body.half + gap - across, along + body.back + gap, body.front + gap - along));
};
const under = (m: Pose, body: Hold, x: number, z: number, gap: number) => bite(m, body, x, z, gap) > 0;
const inside = (b: Block, x: number, z: number, gap: number) => Math.abs(x - b.x) < b.hx + gap && Math.abs(z - b.z) < b.hz + gap;

/** Who gives way to whom. People keep to their right, step round whoever stands
 * in their way and let machines pass. A machine stops for whoever is already in
 * front of it. Pure: no picture is needed to follow it. */
export class Traffic {
  readonly people: Mind[];
  readonly machines: Wheel[];
  private time = -30;
  /** Clock of the room, from its first picture. */
  get seconds() { return this.time; }
  constructor(private shift: Shift, hands: number) {
    // A small crew never sits on machines only.
    const drivers = shift.drivers.slice(0, Math.ceil(hands / 2));
    this.machines = drivers.map((d) => {
      const round = new Round(d.stops, d.pace), clock = d.late ?? 0, beat = round.at(clock);
      return { ...beat, round, clock, beat, body: d.body, lean: d.lean ?? 2.4, speed: 1, path: [], gone: 0 };
    });
    this.people = shift.walkers.slice(0, hands - drivers.length).map((w) => {
      const round = new Round(w.stops, w.pace ?? WALK), clock = w.late ?? 0, beat = round.at(clock);
      return { ...beat, round, clock, beat, ox: 0, oz: 0, waited: 0, gone: 0 };
    });
    // Whoever starts in the way of another has walked out of it before the first picture.
    for (let i = 0; i < 30 / STEP; i++) this.step(STEP);
  }
  /** Moves on by `dt` seconds of the room, in steps short enough for the rules. */
  tick(dt: number) {
    for (let left = Math.min(dt, 2); left > 1e-6; left -= STEP) this.step(Math.min(STEP, left));
  }
  private step(dt: number) {
    this.time += dt;
    const load = [0, 1, 2, 3, 4, 5].map((s) => this.shift.falling?.(this.time + s)).find((b) => b) ?? undefined;
    for (const m of this.machines) {
      // A machine turns more slowly than its way: its body follows behind.
      let yaw = m.yaw;
      m.path = LOOK.map((s) => {
        if (!s) return { x: m.x, z: m.z, yaw };
        const q = m.round.at(m.clock + s);
        return { x: q.x, z: q.z, yaw: (yaw += angle(yaw, q.yaw) * (1 - Math.exp(-0.4 * m.lean))) };
      });
    }
    const hot = (x: number, z: number, gap: number) =>
      this.machines.some((m) => m.path.some((p) => under(p, m.body, x, z, gap))) || (!!load && inside(load, x, z, gap));
    const parked = (x: number, z: number, gap: number) => this.machines.some((m) => under(m, m.body, x, z, gap));
    const deep = (x: number, z: number) => Math.max(0, ...this.machines.map((m) => bite(m, m.body, x, z, 0.3)));
    const solid = (x: number, z: number, gap: number) => (this.shift.blocks ?? []).some((b) => inside(b, x, z, gap));

    this.people.forEach((p, i) => {
      const was = { x: p.x, z: p.z }, next = p.round.at(p.clock + dt), stands = p.round.at(p.clock), floor = next.y < 0.3;
      const caught = floor && p.y < 0.3 && hot(p.x, p.z, 0.4), aside = Math.hypot(p.ox, p.oz);
      if (!caught && !next.moving && !stands.moving && aside < 0.01) {
        p.clock += dt; p.waited = 0;
        this.show(p, next, next.x, next.z, dt);
        return;
      }
      const others = floor ? this.people.filter((q, k) => k !== i && q.y < 0.3) : [];
      const open = (x: number, z: number) => z < -0.5 && (next.z < -6.9 || z > -6.75) && !solid(x, z, 0.3);
      let wx = 0, wz = 0, flees = false;
      if (caught) {
        // Already in the way of a machine: walk on if that leads out of it, or else step out by the shortest way.
        const ahead = [dt, 0.2, 0.4, 0.8, 1.2, 1.6, 2, 2.4].map((s) => { const q = p.round.at(p.clock + s); return [q.x + p.ox, q.z + p.oz] as const; });
        const out = ahead.findIndex(([x, z]) => !hot(x, z, 0.4));
        flees = p.waited > 0 || out < 0 || ahead.slice(0, out + 1).some(([x, z]) => deep(x, z) > deep(p.x, p.z) + 1e-6);
        if (flees) {
          let best = Infinity;
          for (let r = 0.3; r < 3 && best === Infinity; r += 0.3) for (let q = 0; q < 16; q++) {
            const x = p.x + Math.sin(q * 0.3927) * r, z = p.z + Math.cos(q * 0.3927) * r;
            if (hot(x, z, 0.42) || !open(x, z) || others.some((o) => Math.hypot(o.x - x, o.z - z) < PERSONAL)) continue;
            const cost = Math.hypot(x - stands.x, z - stands.z);
            if (cost < best) { best = cost; wx = x - stands.x; wz = z - stands.z; }
          }
          if (best === Infinity) { wx = p.ox; wz = p.oz; }
        }
      }
      if (!flees && next.moving && floor) {
        const hx = Math.sin(next.yaw), hz = Math.cos(next.yaw), rx = -hz, rz = hx, now = p.ox * rx + p.oz * rz;
        // Every person near the way closes a strip of it. The free strip nearest to one's right is taken.
        const shut: [number, number][] = [];
        for (const q of others) {
          const dx = q.x - next.x, dz = q.z - next.z, ahead = dx * hx + dz * hz, side = dx * rx + dz * rz;
          if (ahead > -0.75 && ahead < 2.6 && Math.abs(side) < SIDE + EASE) shut.push([side - EASE, side + EASE]);
        }
        let best = Infinity, lat = 0.16;
        for (let l = -SIDE; l <= SIDE; l += 0.08) {
          const cost = Math.abs(l - 0.16) + 0.35 * Math.abs(l - now) + (l < 0 ? 0.12 : 0), x = next.x + rx * l, z = next.z + rz * l;
          if (cost < best && open(x, z) && !parked(x + hx * 0.4, z + hz * 0.4, 0.34) && shut.every(([a, b]) => l <= a || l >= b)) { best = cost; lat = l; }
        }
        wx = rx * lat; wz = rz * lat;
      }
      const far = Math.hypot(wx - p.ox, wz - p.oz), step = far > 1e-6 ? Math.min(1, ((flees ? 1.3 : 0.85) * dt) / far) : 0;
      const ox = floor ? p.ox + (wx - p.ox) * step : 0, oz = floor ? p.oz + (wz - p.oz) * step : 0;
      const free = (x: number, z: number) => {
        // A machine about to come has the way, unless one already stands in it.
        if (floor && ((hot(x, z, 0.4) && !caught) || deep(x, z) > deep(was.x, was.z) + 1e-6)) return false;
        return others.every((q) => {
          const d = Math.hypot(q.x - x, q.z - z);
          return d >= PERSONAL || d >= Math.hypot(q.x - was.x, q.z - was.z) - 1e-6;
        });
      };
      const on: [Beat, number, number, boolean] = [next, ox, oz, true], ways: [Beat, number, number, boolean][] = flees ? [[stands, ox, oz, false]] : [on, [stands, ox, oz, false], [next, p.ox, p.oz, true]];
      const go = ways.find(([b, x, z]) => free(b.x + x, b.z + z));
      if (!go) { p.waited += dt; this.show(p, stands, p.x, p.z, dt); return; }
      const [b, x, z, goes] = go;
      p.ox = x; p.oz = z;
      if (goes) { p.clock += dt; p.waited = 0; } else p.waited += dt;
      this.show(p, b, b.x + x, b.z + z, dt);
    });

    for (const m of this.machines) {
      const blocked = m.path.slice(0, 5).some((q) => this.people.some((p) => p.y < 0.3 && under(q, m.body, p.x, p.z, 0.3)));
      m.speed = blocked ? Math.max(0, m.speed - dt * 6) : Math.min(1, m.speed + dt * 1.6);
      if (blocked && this.people.some((p) => p.y < 0.3 && under(m, m.body, p.x, p.z, 0.5))) m.speed = 0;
      m.clock += dt * m.speed;
      const b = m.round.at(m.clock), before = { x: m.x, z: m.z };
      m.beat = b;
      Object.assign(m, { x: b.x, z: b.z, deed: b.deed, since: b.since, stop: b.stop, yaw: m.yaw + angle(m.yaw, b.yaw) * (1 - Math.exp(-dt * m.lean)) });
      const way = m.round.stops[b.stop]!;
      m.gone += Math.hypot(m.x - before.x, m.z - before.z) * (way.reverse && b.moving ? -1 : 1);
    }
  }
  private show(p: Mind, b: Beat, x: number, z: number, dt: number) {
    const moved = Math.hypot(x - p.x, z - p.z) > dt * 0.15;
    p.gone += Math.hypot(x - p.x, z - p.z);
    p.beat = b;
    p.x = x; p.y = b.y; p.z = z;
    p.deed = moved || b.y > 0.3 ? b.deed : b.deed === 'walk' ? 'stand' : b.deed === 'carry' ? 'hold' : b.deed;
    p.since = b.since; p.stop = b.stop;
    p.yaw += angle(p.yaw, b.yaw) * (1 - Math.exp(-dt * 6));
  }
}
