/** @spec docs/BACKLOG.md#O1-78 | docs/ANIMATION.md §18 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */

/** One move of a machine. `go` is straight, backwards when negative. `turn` is an arc of
 * that angle, to the left when positive, on that radius, backwards when `back`. `rest` stops. */
export type Move = { go: number } | { turn: number; radius: number; back?: boolean } | { rest: number; tag?: string };
export interface Wheels { x: number; z: number; yaw: number; /** Turn of the way, in radians for a metre. */ bend: number; /** Way done since the start of the lap, backwards counted down. */ rolled: number; moving: boolean; /** It goes backwards. */ back: boolean; tag: string; since: number; stop: number }
interface Point { s: number; x: number; z: number; yaw: number; bend: number; rolled: number }
interface Run { from: number; to: number; start: number; time: number; top: number; ramp: number; tag: string; stop: number }

const FINE = 0.03, RAMP = 0.5;
/** Where an arc ends when it starts at the origin, looking along +z. */
export function bend(turn: number, radius: number, back = false) {
  const w = new Way({ x: 0, z: 0, yaw: 0 }, [{ turn, radius, back }], 1);
  return w.end;
}
/** Radius of a half turn that brings the machine back at that distance. */
export function halfTurn(width: number) {
  let a = 0.5, b = width;
  for (let i = 0; i < 40; i++) { const r = (a + b) / 2; if (bend(Math.PI, r).x > width) b = r; else a = r; }
  return (a + b) / 2;
}
/** A closed round for wheels. The machine follows its fixed axle, so it never slips
 * sideways, and it stops before it changes direction. Speed and turn grow and fade. */
export class Way {
  private line: Point[] = [];
  private runs: Run[] = [];
  readonly lap: number;
  readonly end: { x: number; z: number; yaw: number };
  readonly rolled: number;
  /** What the machine does at each stop, in order. */
  get tags() { return this.runs.map((r) => r.tag); }
  constructor(start: { x: number; z: number; yaw: number }, moves: readonly Move[], pace: number, private push = 0.9) {
    let { x, z, yaw } = start, s = 0, rolled = 0, clock = 0, from = 0, way = 0, stop = 0;
    this.line.push({ s, x, z, yaw, bend: 0, rolled });
    const close = () => {
      const l = s - from;
      if (l > 1e-6) {
        const top = Math.min(pace, Math.sqrt(l * push)), ramp = top / push, time = 2 * ramp + (l - top * ramp) / top;
        this.runs.push({ from, to: s, start: clock, time, top, ramp, tag: 'go', stop: stop++ });
        clock += time;
      }
      from = s; way = 0;
    };
    const roll = (length: number, sign: number, bendAt: (d: number) => number, turned: (d: number) => number) => {
      if (way && way !== sign) close();
      way = sign;
      const n = Math.max(1, Math.ceil(length / FINE)), h = length / n, first = yaw;
      for (let i = 0; i < n; i++) {
        const mid = first + turned((i + 0.5) * h);
        x += Math.sin(mid) * h * sign; z += Math.cos(mid) * h * sign; yaw = first + turned((i + 1) * h); s += h; rolled += h * sign;
        this.line.push({ s, x, z, yaw, bend: bendAt((i + 1) * h) * sign, rolled });
      }
    };
    for (const m of moves) {
      if ('rest' in m) { close(); this.runs.push({ from: s, to: s, start: clock, time: m.rest, top: 0, ramp: 0, tag: m.tag ?? 'rest', stop: stop++ }); clock += m.rest; }
      else if ('go' in m) roll(Math.abs(m.go), Math.sign(m.go), () => 0, () => 0);
      else {
        // The wheel is turned over half a metre, then turned back.
        const q = Math.sign(m.turn) / m.radius, l = Math.abs(m.turn) * m.radius + RAMP;
        const grown = (d: number) => (d < RAMP ? (q * d * d) / (2 * RAMP) : q * (d - RAMP / 2));
        roll(l, m.back ? -1 : 1, (d) => q * Math.min(1, d / RAMP, (l - d) / RAMP), (d) => (d < l - RAMP ? grown(d) : m.turn - grown(l - d)));
      }
    }
    close();
    this.lap = clock; this.end = { x, z, yaw }; this.rolled = rolled;
  }
  /** Where the machine is when one of its stops begins. */
  pose(stop: number) { return this.at(this.runs[stop]!.start + 1e-6); }
  at(seconds: number): Wheels {
    const t = ((seconds % this.lap) + this.lap) % this.lap;
    let i = this.runs.length - 1;
    while (i > 0 && this.runs[i]!.start > t) i--;
    const r = this.runs[i]!, since = t - r.start, l = r.to - r.from, { ramp, top, time } = r;
    const d = !l ? 0 : since < ramp ? (this.push * since * since) / 2 : since > time - ramp ? l - (this.push * (time - since) ** 2) / 2 : top * (since - ramp / 2);
    const s = r.from + Math.min(l, Math.max(0, d));
    let a = 0, b = this.line.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (this.line[m]!.s <= s) a = m; else b = m; }
    const p = this.line[a]!, q = this.line[b] ?? p, k = q.s > p.s ? (s - p.s) / (q.s - p.s) : 0, mix = (u: number, v: number) => u + (v - u) * k;
    return { x: mix(p.x, q.x), z: mix(p.z, q.z), yaw: mix(p.yaw, q.yaw), bend: mix(p.bend, q.bend), rolled: mix(p.rolled, q.rolled), moving: l > 0, back: l > 0 && q.rolled < p.rolled, tag: r.tag, since, stop: r.stop };
  }
}
