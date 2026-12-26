/** @spec docs/BACKLOG.md#O1-76 | docs/ANIMATION.md §8 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */

/** What somebody does. `hold` waits on the way with both hands full. */
export type Deed = 'walk' | 'stand' | 'carry' | 'hold' | 'push' | 'work' | 'talk' | 'listen' | 'read' | 'weld' | 'drive' | 'signal' | 'lift';
export const WALK = 1.25;

/** One place of a round, in metres. `carry` and `reverse` belong to the way that leaves it. */
export interface Stop { x: number; z: number; y?: number; deed?: Deed; face?: number; rest?: number; carry?: boolean; reverse?: boolean }
export interface Beat { x: number; y: number; z: number; yaw: number; deed: Deed; since: number; stop: number; moving: boolean }

export const angle = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** A closed round. Where somebody is follows from the time alone. */
export class Round {
  private legs: { a: Stop; b: Stop; rest: number; go: number; yaw: number }[];
  readonly lap: number;
  constructor(readonly stops: readonly Stop[], pace: number) {
    this.legs = stops.map((a, i) => {
      const b = stops[(i + 1) % stops.length]!, l = Math.hypot(b.x - a.x, b.z - a.z, (b.y ?? 0) - (a.y ?? 0));
      return { a, b, rest: a.rest ?? 0, go: l / pace, yaw: Math.hypot(b.x - a.x, b.z - a.z) > 0.01 ? Math.atan2(b.x - a.x, b.z - a.z) + (a.reverse ? Math.PI : 0) : a.face ?? 0 };
    });
    this.lap = this.legs.reduce((n, l) => n + l.rest + l.go, 0);
  }
  at(seconds: number): Beat {
    let t = ((seconds % this.lap) + this.lap) % this.lap;
    for (const [i, { a, b, rest, go, yaw }] of this.legs.entries()) {
      if (t < rest) return { x: a.x, y: a.y ?? 0, z: a.z, yaw: a.face ?? yaw, deed: a.deed ?? 'stand', since: t, stop: i, moving: false };
      t -= rest;
      if (t < go) {
        const k = t / go;
        return { x: a.x + (b.x - a.x) * k, y: (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * k, z: a.z + (b.z - a.z) * k, yaw, deed: a.carry ? 'carry' : 'walk', since: t, stop: i, moving: true };
      }
      t -= go;
    }
    const { x, y = 0, z, face = 0, deed = 'stand' } = this.stops[0]!;
    return { x, y, z, yaw: face, deed, since: 0, stop: 0, moving: false };
  }
}

/** Same words, same numbers: a room lives the same minutes each time it is seen. */
export function dice(word: string) {
  let s = 2166136261;
  for (const c of word) s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let q = Math.imul(s ^ (s >>> 15), 1 | s);
    q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q;
    return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
  };
}

/** A long round made of short tasks: their order, their length and the exact
 * spot change from one time to the next. No task follows itself. */
export function tasks(all: readonly (readonly Stop[])[], roll: () => number, count = 7): Stop[] {
  const out: Stop[] = [];
  let last = -1, first = -1;
  for (let i = 0; i < count; i++) {
    let n = Math.floor(roll() * all.length);
    if (all.length > 1) while (n === last || (i === count - 1 && n === first && all.length > 2)) n = (n + 1) % all.length;
    if (!i) first = n;
    last = n;
    const drift = (roll() - 0.5) * 0.7;
    for (const s of all[n]!) {
      // A lift lasts what the gesture takes, and a stair stays where it is.
      const own = s.deed === 'lift' || !s.rest;
      out.push({ ...s, x: s.y || own ? s.x : s.x + drift, ...(own ? {} : { rest: s.rest! * (0.65 + 0.8 * roll()) }) });
    }
  }
  return out;
}
