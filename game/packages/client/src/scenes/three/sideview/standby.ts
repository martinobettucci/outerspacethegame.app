/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.226, 14.232 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.181 | docs/ANIMATION.md §18 */
import * as T from 'three';
import type { RoomPlan } from '../../../interior/roomPlan';
import type { Opening, Shaft } from './lens';
import type { Mood, Scene } from './stage';

/** What the line of a room makes, from 0 to 1. A room that makes nothing by
 * nature has none. Each industry room adds its own facts here. */
export const paceOf = (plan: RoomPlan): number | undefined => plan.solar?.pace ?? plan.water?.pace
  ?? plan.mine?.pace ?? plan.crystal?.pace ?? plan.farm?.pace ?? plan.refinery?.pace ?? plan.cells?.pace ?? plan.smelter?.pace ?? plan.workshop?.pace
  ?? plan.lab?.pace ?? plan.probe?.pace ?? plan.yard?.pace ?? plan.foundry?.pace;

/** The crew is there and the line makes nothing: the room goes dark and its
 * people wait. The pace alone decides, so the lamps never go out over a
 * machine that turns, and never burn over one that stands. */
export const standsBy = (plan: RoomPlan) => plan.solar ? plan.solar.pace <= 0 : (plan.site ? plan.site.stop !== null || plan.crew === 0 : plan.active && plan.crew > 0 && (paceOf(plan) ?? 1) <= 0);

/** The hour of the world, for a room that lives by it. A research center keeps its own lamps at night:
 * only a part of its light comes from outside. */
export const daylightOf = (plan: RoomPlan): number | undefined => (plan.homes ?? plan.obs ?? plan.probe)?.daylight ?? (plan.solar ?? plan.telescope ?? plan.site ?? plan.water ?? plan.clinic ?? plan.crystal ?? plan.refinery ?? plan.cells)?.outside.daylight
  ?? (plan.foundry ?? plan.yard ?? plan.lab ?? plan.farm ?? plan.market)?.outside.daylight ?? (plan.research && 0.4 + 0.6 * plan.research.daylight);

/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.219, 14.220, 14.226, 14.232, 14.233, 14.234, 14.235 */
/** A place in the open: its sun and its moon are not lamps of the building. They stay when service stops. */
export const underSky = (plan: RoomPlan) => !!(plan.solar || plan.telescope || plan.probe || plan.yard || plan.foundry || plan.lab || plan.water || plan.farm || plan.clinic || plan.market || plan.crystal || plan.refinery || plan.cells) || !!plan.site;
/** Somebody is there to move, at work or at home, or something falls from the sky: the picture goes on. */
export const peopled = (plan: RoomPlan) => plan.solar
  ? plan.solar.pace > 0 || !!plan.solar.outside.fall || !!plan.solar.sky?.wind.speed
  : plan.crew > 0 || !!plan.homes?.residents.length || !!(plan.telescope ?? plan.site ?? plan.clinic)?.outside.fall || !!plan.probe && fallsOn(plan.probe.weather) || !!(plan.foundry ?? plan.yard ?? plan.lab ?? plan.water ?? plan.farm ?? plan.market ?? plan.crystal ?? plan.refinery ?? plan.cells)?.outside.fall;
const fallsOn = ({ rain, snow, dust, storm }: { rain: number; snow: number; dust: number; storm: number }) => rain + snow + dust + storm > 0;

/** Share of the way done in a second, for the machines, the lights and their sound. */
const RATE = 1.3;
/** One step of `dt` seconds towards `goal`. Close enough is there. */
export function glide(now: number, goal: number, dt: number) {
  const next = goal + (now - goal) * Math.exp(-dt * RATE);
  return Math.abs(next - goal) < 0.004 ? goal : next;
}

/** The hall is out from here down, and the service lamp comes up: the same few real lights serve both. */
const TURN = 0.25;
const part = (t: number) => Math.min(1, Math.max(0, t));
const NIGHT = { key: 0.4, rim: 0.35, side: 0.3, fill: 0.95, dust: 0, low: 0x070c12, high: 0x04070b } as const;
/** Strength of the reflections: taken with the lamps lit, or in a room that never lit them. [TUNE] */
const AROUND = { work: 1.35, rest: 0.2, closed: 0.8 } as const;
/** What a stock glass keeps of its light, and a lamp that is out. [TUNE] */
const GLASS = 0.33, EMBER = 0.012;

export interface Light {
  /** Lamps of the hall and of its machines, then those that burn only while it waits. */
  hall: number; wait: number;
  key: number; rim: number; side: number; fill: number; dust: number;
  /** Reflections, and the haze at the floor and at the roof. */
  around: number; low: number; high: number;
  /** Colour of the sun, or of the moon, for a room that knows the hour. */
  tint?: number;
}
/** The light of a room, from rest (0) to work (1). A room out of service has its own, and keeps it.
 * `sky`: the place is in the open. Only its lamps go out, when service stops as when the work stands. */
export function lightOf(mood: Mood, on: boolean, level: number, sky = false): Light {
  const hall = part((level - TURN) / (1 - TURN)), wait = part((TURN - level) / TURN);
  if (sky) return { ...lightOf(mood, true, 1), hall: on ? hall : 0, wait: on ? wait : 0 };
  if (!on) return { hall: 0, wait: 0, ...NIGHT, around: AROUND.closed };
  const mix = (a: number, b: number) => (level >= 1 ? b : a + (b - a) * level), tint = (a: number, b: number) => (level >= 1 ? b : new T.Color(a).lerp(new T.Color(b), level).getHex());
  return {
    hall, wait,
    key: mix(NIGHT.key, mood.key), rim: mix(NIGHT.rim, mood.rim), side: mix(NIGHT.side, 1), fill: mix(NIGHT.fill, mood.fill), dust: mix(NIGHT.dust, mood.dust),
    around: mix(AROUND.rest, AROUND.work), low: tint(NIGHT.low, mood.low), high: tint(NIGHT.high, mood.high),
  };
}
/** What the night leaves of each light: enough to tell every person, bed and stair. [TUNE] */
const MOON = { key: 0.2, rim: 0.4, fill: 0.62, around: 0.4 } as const;
/** The same light at the height of the sun, from 0 to 1. A room that does not know the hour keeps its own. */
export function byDay(l: Light, sun: number, day?: number): Light {
  if (day === undefined) return l;
  const mix = (night: number) => night + (1 - night) * day, lerp = (a: number, b: number, t: number) => new T.Color(a).lerp(new T.Color(b), t).getHex();
  return {
    ...l, key: l.key * mix(MOON.key), rim: l.rim * mix(MOON.rim), fill: l.fill * mix(MOON.fill), around: l.around * mix(MOON.around), dust: l.dust * day,
    low: lerp(NIGHT.low, l.low, day), high: lerp(NIGHT.high, l.high, day), tint: day < 0.4 ? lerp(0x8fb4e8, 0xffa765, day / 0.4) : lerp(0xffa765, sun, (day - 0.4) / 0.6),
  };
}
/** What each glowing matter keeps of its colour. Beacons keep all of it. */
export const glowOf = ({ hall, wait }: Pick<Light, 'hall' | 'wait'>) => ({ lamp: EMBER + (1 - EMBER) * hall, gauge: GLASS + (1 - GLASS) * hall, standby: wait });

export interface Source { at: T.Vector3; power: number; color?: T.Color }
/** The places where real light comes from, at this moment of the fade. */
export function sourcesOf(made: Pick<Scene, 'pools' | 'glows' | 'shafts' | 'openings' | 'service' | 'lamps'>, { hall, wait }: Pick<Light, 'hall' | 'wait'>): { pools: Source[]; glows: Source[]; shafts: Shaft[]; openings: Opening[] } {
  const s = made.service;
  if (wait > 0 && s) {
    const color = new T.Color(s.color), all = [s.at, ...(s.also ?? [])];
    return {
      pools: all.map((at) => ({ at, color, power: s.power * wait })),
      // Seen from the room, its light also reaches the faces.
      glows: all.map((at) => ({ at: at.clone().add(new T.Vector3(0, -1.1, 1.1)), color, power: 0.24 * s.power * wait })),
      shafts: all.map((at) => ({ at, color, power: 0.75 * wait, spread: 0.5 })), openings: [],
    };
  }
  const colour = (p: T.Vector3) => made.shafts.find((o) => Math.abs(o.at.x - p.x) < 0.01 && Math.abs(o.at.z - p.z) < 0.01)?.color;
  const own = (list: readonly Source[] = []) => list.map((l) => ({ ...l, power: l.power * hall }));
  return {
    pools: [...made.pools.map((at) => ({ at, color: colour(at), power: 88 * hall })), ...own(made.lamps?.pools)],
    glows: [...made.glows.map(({ at, color, power }) => ({ at, color: new T.Color(color), power: power * hall })), ...own(made.lamps?.glows)],
    shafts: made.shafts.map((l) => ({ ...l, power: l.power * hall })), openings: hall > 0 ? made.openings.map((o) => ({ ...o, power: o.power * hall })) : [],
  };
}
