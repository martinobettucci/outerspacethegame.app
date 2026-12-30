/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 */
/** What the inside of an observation station shows, read from what its owner already sees. */
import { COMBAT, UNITS, type CombatBoard, type CombatHull, type HullSize, type SkyPart, type UnitKey } from '@atg/shared';
import { stationedUnits } from '../scenes/garrisonPosts';
import { AIRS, dayShare } from '../scenes/three/sky/skyLook';
import { WHOLE_CREW } from './clinic';
import type { RoomState } from './roomPlan';

export type ObsState = 'works' | 'repair' | 'closed' | 'unstaffed' | 'short' | 'running';
/** What the table says of a ship: by its shape first, then by its colour. */
export type Mark = 'hostile' | 'guided' | 'own' | 'known';
/** A garrison of this world, under its number of the colony. */
export interface Garrison { id: string; code: string; key: UnitKey; level: number; size: HullSize; powered: boolean }
/** A ship that the board of the captain already gives, in parsecs from this world. */
export interface Echo { id: string; name: string; dx: number; dy: number; category: CombatHull; size: HullSize | null; mark: Mark }
export interface Weather {
  /** Clouds, from 0 to 1. */
  cover: number;
  rain: number;
  /** Flakes of a cold world, grit of a hot one. */
  snow: number;
  dust: number;
  storm: number;
}
export interface ObsFacts {
  state: ObsState;
  /** This world: its lightning is the one of the colony. */
  world: string;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** The service of the station, from 0 to 1, as its panel gives it. */
  share: number;
  /** Parsecs in which small combat hulls are guided now. */
  reach: number;
  /** Parsecs at the edge of the table: the level with a full crew. */
  range: number;
  posts: Garrison[];
  echoes: Echo[];
  /** The hostile ship that the sight follows. Without a bearing it is over the world itself. */
  target: { id: string; name: string; bearing: number | null } | null;
  /** A battle over this world, whoever opened fire, seen by a station that serves. */
  fight: null | {
    id: string;
    /** Garrisons that may fire. */
    ready: string[];
    /** The last exchange, and the garrisons that fired in it. */
    shot: { id: string; from: string[] } | null;
  };
  daylight: number;
  weather: Weather;
  /** The ship accessory ordered here, and the part of its work that is done. */
  bench: { item: string; making: boolean; done: number } | null;
}

/** Ships drawn at most, the nearest first. [TUNE] */
export const ECHOES = 10;
/** Closer than this, a ship is over the world: it has no bearing. In parsecs. */
export const OVERHEAD = 0.05;
const DUST = 1e-6;
const part = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));
const step = (n: number, of: number) => Math.round(part(n) * of) / of;
/** A hull at a berth or in a hold is not in the sky. */
const ASHORE = ['docked', 'warehoused', 'cargo', 'colonizing'];

/** Clockwise from the north of the chart, which is up on it, in radians. */
export const bearingOf = (dx: number, dy: number) => Math.atan2(dx, -dy);

function sight(board: CombatBoard | null | undefined, world: string, range: number, reach: number): Pick<ObsFacts, 'echoes' | 'target' | 'fight'> {
  const none = { echoes: [], target: null, fight: null }, here = board?.worlds.find((w) => w.id === world);
  if (!board || !here) return none;
  const battles = (board.battles ?? []).filter((b) => b.world?.id === world), enemies = new Set(battles.flatMap((b) => b.contacts));
  const place = ({ id, name, x, y, category, size }: CombatBoard['ships'][number] | CombatBoard['contacts'][number], mark: Mark): Echo =>
    ({ id, name, dx: x - here.x, dy: y - here.y, category, size, mark });
  const away = (e: Pick<Echo, 'dx' | 'dy'>) => Math.hypot(e.dx, e.dy);
  const all = [
    ...board.contacts.filter((c) => !ASHORE.includes(c.status)).map((c) => place(c, enemies.has(c.id) || c.hostile ? 'hostile' : 'known')),
    ...board.ships.filter((s) => !ASHORE.includes(s.status)).map((s) => {
      const echo = place(s, 'own');
      return s.category === 'combat' && s.size === 's' && s.stats.externalObs && away(echo) <= reach + DUST ? { ...echo, mark: 'guided' as const } : echo;
    }),
  ].filter((e) => away(e) <= range + DUST).sort((a, b) => away(a) - away(b) || (a.id < b.id ? -1 : 1));
  const hostile = all.filter((e) => e.mark === 'hostile'), prey = hostile.find((e) => enemies.has(e.id)) ?? hostile[0];
  // The ship under the sight is always drawn.
  const echoes = all.slice(0, ECHOES);
  if (prey && !echoes.includes(prey)) echoes.splice(-1, 1, prey);
  const fight = battles[0], last = fight?.last;
  return {
    echoes,
    target: prey ? { id: prey.id, name: prey.name, bearing: away(prey) < OVERHEAD ? null : bearingOf(prey.dx, prey.dy) } : null,
    fight: fight ? {
      id: fight.id, ready: fight.ground.filter((g) => g.ready).map((g) => g.id).sort(),
      shot: last ? { id: last.id, from: [...new Set(last.hits.flatMap(({ replay }) => (replay?.from.kind === 'unit' && replay.from.ownId ? [replay.from.ownId] : [])))].sort() } : null,
    } : null,
  };
}

/** What the weather of the colony does to the sky over the dome. */
export function weatherOf(parts: readonly SkyPart[] = []): Weather {
  const sum = { cover: 0, rain: 0, snow: 0, dust: 0, storm: 0 };
  for (const { weather, strength } of parts) {
    const { cover, fall, storm } = AIRS[weather];
    sum.cover += cover * strength; sum.storm += storm * strength;
    sum[weather === 'snowfall' || weather === 'blizzard' ? 'snow' : weather === 'dust' || weather === 'sandstorm' ? 'dust' : 'rain'] += fall * strength;
  }
  return { cover: step(sum.cover, 20), rain: step(sum.rain, 20), snow: step(sum.snow, 20), dust: step(sum.dust, 20), storm: step(sum.storm, 20) };
}

/** `open` and `crew` come from the shift that every room reads the same way. */
export function obsFacts({ building: b, planet: w, gear, board, sky }: RoomState, open: boolean, crew: number): ObsFacts {
  const served = open && crew > 0, rate = served ? part(b.service?.rate ?? 1) : 0, share = rate > 1 - DUST ? 1 : rate;
  const full = COMBAT.stationRadiiPc[Math.min(3, Math.max(1, b.level)) - 1]!, reach = full * share * (1 + (b.holder?.bonus ?? 0)), range = Math.max(full, reach);
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing', { hp, maxHp } = b.condition ?? {};
  const state: ObsState = works ? 'works' : b.condition?.repairDueAt != null ? 'repair' : !open ? 'closed' : !crew ? 'unstaffed' : share < WHOLE_CREW - DUST ? 'short' : 'running';
  // Orders of this building alone. A finished article that waits for a place has left the bench.
  const orders = (gear?.fabricating ?? []).filter((t) => t.hostId === b.id && !t.waitingForStorage), going = (t: (typeof orders)[number]) => t.order === null || t.order.status === 'running';
  const job = orders.find(going) ?? orders[0];
  return {
    state, share, reach, range, world: w.id ?? '',
    damaged: state !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp,
    posts: stationedUnits(w).map(({ id, code, key, level, powered }) => ({ id, code, key, level, size: UNITS[key].size, powered })),
    // Dark, the table shows nothing and the sight follows nobody.
    ...(served ? sight(board, w.id ?? '', range, reach) : { echoes: [], target: null, fight: null }),
    daylight: sky ? dayShare(sky.height) : 1, weather: weatherOf(sky?.parts),
    bench: job ? {
      item: job.itemKey, making: served && going(job),
      // A delivery that is already paid for has a deadline and no steps.
      done: job.order && job.order.stepsTotal > 0 ? Math.floor(part(job.order.stepsDone / job.order.stepsTotal) * 10 + DUST) / 10 : 0,
    } : null,
  };
}

/** The strengths of the weather in twentieths: between two steps nothing in the sky would change. */
export const partsStep = (parts: readonly SkyPart[]) => JSON.stringify(parts.map((p) => [p.weather, step(p.strength, 20)]).filter(([, s]) => s));
export const partsOf = (step: string): SkyPart[] => (JSON.parse(step) as [SkyPart['weather'], number][]).map(([weather, strength]) => ({ weather, strength }));
