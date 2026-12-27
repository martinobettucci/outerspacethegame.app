/** @spec docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13.2 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import type { RoomHit } from '@atg/shared';
import type { Emission, ListeningDesk } from '../../../audio/listeningDesk';
import { shipped, type Struck } from '../../../audio/roomRack';
import type { Heard, Voice } from './chorus';
import type { Room } from './frame';
import type { Shot } from './view';

/** Over the colony and its ships, under the monitors that the player opens. */
export const ROOM_PRIORITY = 5;
/** The mix of the colony is asked for this nearness. The distance of the camera is counted here, in metres. */
export const ROOM_ZOOM = 1.5;
/** From here on, something is as loud as it gets. */
const NEAR = 12;
/** The edge of the picture on the scale of the mix, which fades to nothing at 1. */
const EDGE = 0.88;
/** The mix takes eight voices, and the building always has one. */
const VOICES = 7, KEEP = 1.25;
const OPEN = 20_000, DULL = 900;
/** Seconds between two readings of the steady sounds. */
const PACE = 0.05;
/** Milliseconds without a move before the room counts as still. */
const HALT = 150;

export interface Ear { x: number; y: number; power: number; ceiling: number }
/** Where the camera hears a point of the room: side and height on the picture, level, and
 * how dull. What leaves the picture or goes behind the cut frame grows softer and duller. */
export function hear([x, y, z]: readonly [number, number, number], s: Pick<Shot, 'x' | 'eye' | 'distance' | 'middle' | 'tall' | 'half'>, room: Pick<Room, 'length' | 'height'>): Ear {
  const depth = Math.max(0.5, s.distance - z), k = s.distance / depth;
  const px = ((x - s.x) * k) / s.half, py = (s.eye + (y - s.eye) * k - s.middle) / (s.tall / 2);
  // Where the line from the eye to the thing goes through the front of the building.
  const fx = s.x + (x - s.x) * k, fy = s.eye + (y - s.eye) * k;
  const behind = Math.max(0, -fx, fx - room.length, -fy, fy - room.height);
  const out = Math.max(0, Math.abs(px) - 1, Math.abs(py) - 1) + behind / 4;
  const clear = 1 / (1 + (1.6 * out) ** 1.5);
  return {
    x: EDGE * Math.min(1, Math.max(-1, px)),
    y: -0.4 * Math.min(1, Math.max(-1, py)),
    power: Math.min(1, NEAR / Math.hypot(x - s.x, y - s.eye, depth)) * clear,
    ceiling: DULL + (OPEN - DULL) * clear ** 2.5,
  };
}

export interface Tone { id: string; clip: Emission['clip']; power: number; rate?: number }
export interface Desk {
  desk: Pick<ListeningDesk, 'field' | 'clear' | 'hears'>;
  strike(hit: RoomHit, how: Struck): void;
  silence(): void;
}

/** Listens to one room from its camera, and gives the colony back on leaving. */
export function roomMicrophone({ desk, strike, silence }: Desk, tone: () => Tone, ready: (file: string) => boolean = shipped) {
  const token = {};
  let since = 0, closed = false, moving = false, kept = new Set<string>(), last: { heard: Heard; shot: Shot; room: Room } | undefined;
  let halt: ReturnType<typeof setTimeout> | undefined;
  function place() {
    since = 0;
    const points: Emission[] = [];
    if (last) {
      const { heard, shot, room } = last;
      for (const v of heard.voices) {
        if (!(moving || v.steady) || !ready(v.clip)) continue;
        const e = hear(v.at, shot, room);
        points.push({ id: v.id, clip: v.clip, x: e.x, y: e.y, power: v.power * e.power, rate: v.rate, ceiling: e.ceiling, selected: false });
      }
    }
    const rank = (p: Emission) => p.power * (kept.has(p.id) ? KEEP : 1);
    points.sort((a, b) => rank(b) - rank(a)).splice(VOICES);
    kept = new Set(points.map((p) => p.id));
    desk.field(token, [{ ...tone(), x: 0, y: 0, selected: false }, ...points], ROOM_ZOOM, ROOM_PRIORITY);
  }
  /** Nobody moves any more: the building and the hulls go on. */
  function rest() {
    clearTimeout(halt); halt = undefined;
    if (closed) return;
    moving = false;
    silence();
    place();
  }
  // The room opens on the sound of its building, before its first picture.
  place();
  return {
    /** The building works more, less or no longer. */
    refresh() { if (!closed) place(); },
    /** One picture. `dt` is zero when nothing moved since the last one: a change of size does that once, reduced motion always. */
    hear(heard: Heard, shot: Shot, room: Room, dt: number) {
      if (closed) return;
      last = { heard, shot, room };
      if (dt <= 0) {
        if (moving) halt ??= setTimeout(rest, HALT);
        else place();
        return;
      }
      clearTimeout(halt); halt = undefined;
      moving = true;
      if (desk.hears(token)) for (const s of heard.strikes) {
        const e = hear(s.at, shot, room);
        strike(s.hit, { pan: 0.8 * e.x, level: s.power * e.power, ceiling: e.ceiling });
      }
      if ((since += dt) >= PACE) place();
    },
    rest,
    leave() {
      clearTimeout(halt);
      if (closed) return;
      closed = true;
      silence();
      desk.clear(token);
    },
  };
}
export type RoomMicrophone = ReturnType<typeof roomMicrophone>;
