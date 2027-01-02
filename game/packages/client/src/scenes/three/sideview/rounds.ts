/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/ANIMATION.md §35 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/ANIMATION.md §§8, 18 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */

/** What somebody does. `hold` waits on the way with both hands full. */
export type Deed = 'walk' | 'stand' | 'carry' | 'hold' | 'work' | 'talk' | 'listen' | 'read' | 'weld' | 'drive' | 'signal' | 'lift' | 'drop' | 'rake' | 'hose' | 'valve' | 'sit' | 'sleep';
export const WALK = 1.15;

/** What both hands touch at a post, in the frame of the person: a table when `flat`, a post otherwise. */
/** What somebody sits on, in metres over the floor under their feet. `stays`: they are there for good. */
export interface Seat { y: number; stays?: boolean }
/** Hips of somebody who sits, behind the place where they stood, for a body of one unit. */
export const SEAT_BACK = 0.4;
/** Seconds to sit down, and to get up. */
const DOWN = 1.5;
const soft = (k: number) => { const u = Math.min(1, Math.max(0, k)); return u * u * u * (u * (u * 6 - 15) + 10); };
/** From 0, on both feet, to 1, on the seat. */
export const seated = ({ seat, rest = 0 }: Stop, since: number) => (!seat ? 0 : seat.stays ? 1 : soft((since - 0.25) / DOWN) * (1 - soft((since - rest + DOWN + 0.35) / DOWN)));
export interface Touch { y: number; z: number; wide: number; flat?: boolean; /** Flat hands on something that has no keys. */ quiet?: boolean }
/** One place of a round, in metres. `carry` and `pace` belong to the way that leaves it.
 * A gesture on a thing is `exact`: its place never changes. `load` is where a case lies. */
export interface Stop { x: number; z: number; y?: number; deed?: Deed; face?: number; rest?: number; carry?: boolean; pace?: number; exact?: boolean; touch?: Touch; load?: readonly [number, number, number]; /** Name of the fixed tool under both hands (`tools.ts`). */ uses?: string; /** Whoever leaves does not turn first: they step back. */ keep?: boolean; /** Whoever keeps apart may also leave from here when the lines stop: they stand where their round begins. */ leaves?: boolean; seat?: Seat }
export interface Beat { x: number; y: number; z: number; yaw: number; deed: Deed; since: number; stop: number; moving: boolean; /** Metres left to a place that must be reached exactly. */ left: number; /** Metres left to the next place where somebody stands still, 0 when they do. */ ends: number; /** Between two such places nobody steps aside. */ strict?: boolean }

/** Somebody comes to a thing from the front, does what they have to do, then steps back before
 * they turn: no arm sweeps over it. */
export function facing(stop: Stop, full = false, step = 0.42): Stop[] {
  const face = stop.face ?? 0, x = stop.x - Math.sin(face) * step, z = stop.z - Math.cos(face) * step, by = { x, z, y: stop.y, exact: true, pace: 0.7 };
  return [{ ...by, carry: full }, { ...stop, pace: 0.6, keep: true }, { ...by, pace: undefined, carry: stop.carry }];
}
export const angle = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** The hands need this long to come to a tool, and to leave it. A valve is turned by whole heaves. */
export const TAKE = 1.1, LEAVE = 1.2, HEAVE = 3.2;
/** The shortest rest that ends the gesture in hand cleanly, `since` seconds after it began. */
export function letGo(stop: Stop, since: number) {
  const rest = stop.rest ?? 0;
  if (stop.touch) return Math.min(rest, Math.max(since, 0.4) + 1.4);
  if (!stop.uses) return rest;
  const heaves = Math.max(1, Math.ceil((since - TAKE) / HEAVE));
  return Math.min(rest, TAKE + LEAVE + heaves * HEAVE + (since > TAKE + heaves * HEAVE - 0.9 ? HEAVE : 0));
}

/** A closed round. Where somebody is follows from the time alone. */
export class Round {
  private legs: { a: Stop; b: Stop; rest: number; go: number; l: number; yaw: number }[];
  readonly lap: number;
  constructor(readonly stops: readonly Stop[], pace: number) {
    this.legs = stops.map((a, i) => {
      const b = stops[(i + 1) % stops.length]!, l = Math.hypot(b.x - a.x, b.z - a.z, (b.y ?? 0) - (a.y ?? 0));
      return { a, b, rest: a.rest ?? 0, go: l / (a.pace ?? pace), l, yaw: !a.keep && Math.hypot(b.x - a.x, b.z - a.z) > 0.01 ? Math.atan2(b.x - a.x, b.z - a.z) : a.face ?? 0 };
    });
    this.lap = this.legs.reduce((n, l) => n + l.rest + l.go, 0);
  }
  at(seconds: number): Beat {
    let t = ((seconds % this.lap) + this.lap) % this.lap;
    for (const [i, { a, b, rest, go, l, yaw }] of this.legs.entries()) {
      if (t < rest) return { x: a.x, y: a.y ?? 0, z: a.z, yaw: a.face ?? yaw, deed: a.deed ?? 'stand', since: t, stop: i, moving: false, left: a.exact ? 0 : 9, ends: 0 };
      t -= rest;
      if (t < go) {
        const k = t / go;
        return { x: a.x + (b.x - a.x) * k, y: (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * k, z: a.z + (b.z - a.z) * k, yaw, deed: a.carry ? 'carry' : 'walk', since: t, stop: i, moving: true, strict: !!a.exact && !!b.exact, left: b.exact ? l * (1 - k) : a.exact ? Math.max(l * k, 0.6) : 9, ends: b.rest ? l * (1 - k) : 9 };
      }
      t -= go;
    }
    const { x, y = 0, z, face = 0, deed = 'stand' } = this.stops[0]!;
    return { x, y, z, yaw: face, deed, since: 0, stop: 0, moving: false, left: 9, ends: 0 };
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
      // A lift lasts what the gesture takes, and what the hands touch stays where it is.
      const own = !!s.load || !s.rest;
      out.push({ ...s, x: s.y || s.exact || own ? s.x : s.x + drift, ...(own ? {} : { rest: s.rest! * (0.65 + 0.8 * roll()) }) });
    }
  }
  return out;
}
