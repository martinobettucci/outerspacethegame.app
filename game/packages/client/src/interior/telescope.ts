/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
/** What the inside of a telescope shows, read from what its owner already sees. */
import { NEW_TEAM_LOSS, serviceRate, telescopeRangePc, type SkyObservation, type SkyPicture } from '@atg/shared';
import type { GalaxyBody, ShipView } from '../api';
import { dayShare } from '../scenes/three/sky/skyLook';
import type { RoomState } from './roomPlan';

export type TelescopeState = 'works' | 'repair' | 'closed' | 'unstaffed' | 'short' | 'running';
/** What the galaxy chart holds at this moment, for the same captain. */
export interface ChartReading {
  bodies: readonly GalaxyBody[];
  hulls: readonly Hull[];
  skies: SkyObservation['skies'];
}
/** A hull that the chart shows. `heading` is there only when the chart gives one. */
export interface Hull { id: string; name: string; x: number; y: number; own: boolean; heading?: number }
export type TableWeather = Exclude<SkyPicture['weather'], 'none'>;
/** What the plotting table lays out, in parsecs from this world. */
export interface SkyTable {
  bodies: { body: GalaxyBody; x: number; y: number; sun?: GalaxyBody; weather?: { kind: TableWeather; day: boolean } }[];
  hulls: (Hull & { x: number; y: number })[];
}
export type Fall = 'rain' | 'snow' | 'dust';
export interface TelescopeFacts {
  state: TelescopeState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** How far it sees, and how far with everybody at work, in parsecs. */
  range: number;
  reach: number;
  /** The panel writes the range of an uneven service to the hundredth. */
  digits: 0 | 2;
  /** Null when nobody serves, and as long as nothing has been read. */
  table: SkyTable | null;
  /** The ship accessory ordered here. `making` is false while its order waits. */
  bench: { item: string; making: boolean } | null;
  /** The hour of this world, from night (0) to day (1), and what falls from its sky. */
  outside: { daylight: number; fall: { kind: Fall; strength: number } | null };
}

/** Bodies and hulls that the table has room for, the nearest first. [TUNE] */
export const PLOTTED = { bodies: 36, hulls: 24 } as const;
const DUST = 1e-6;
/** What a whole crew gives at least, also on its first day together. */
const WHOLE_CREW = serviceRate(1 - NEW_TEAM_LOSS, 1);
const FALLS: Partial<Record<SkyPicture['weather'], Fall>> = {
  rain: 'rain', thunderstorm: 'rain', acid_rain: 'rain', snowfall: 'snow', blizzard: 'snow', dust: 'dust', sandstorm: 'dust', spores: 'dust',
};

/** Between two steps nothing in the room would change. */
export const outsideStep = (sky: SkyPicture | undefined): string => {
  if (!sky) return '';
  const falls = sky.parts.flatMap(({ weather, strength }) => (FALLS[weather] && strength >= 0.05 ? [[FALLS[weather]!, Math.round(strength * 10) / 10] as const] : []));
  return JSON.stringify([Math.round(sky.sun.height * 50) / 50, falls.sort((a, b) => b[1] - a[1])[0] ?? null]);
};
export function outsideOf(step: string): TelescopeFacts['outside'] {
  if (!step) return { daylight: 1, fall: null };
  const [height, fall] = JSON.parse(step) as [number, [Fall, number] | null];
  return { daylight: dayShare(height), fall: fall && { kind: fall[0], strength: fall[1] } };
}

const still = new Set(['docked', 'warehoused']);
/** The fleet as the chart draws it: a hull in a berth or a store has no mark. */
export function hullsOf(ships: readonly ShipView[], contacts: readonly { id: string; name: string; x: number; y: number; heading?: { x: number; y: number } | null }[] = []): Hull[] {
  const own = ships.filter((s) => !still.has(s.status)).map(({ id, name, x, y, mission: m }) =>
    ({ id, name, x, y, own: true, ...(m && { heading: Math.atan2(m.destY - m.originY, m.destX - m.originX) }) }));
  const mine = new Set(own.map((s) => s.id));
  return [...own, ...contacts.filter((c) => !mine.has(c.id)).map(({ id, name, x, y, heading: h }) => ({ id, name, x, y, own: false, ...(h && { heading: Math.atan2(h.y, h.x) }) }))];
}

/** The part of the chart that lies within `range` of this world. Whatever is not on the chart is not here either. */
export function tableOf(chart: ChartReading, world: string, range: number): SkyTable | null {
  const home = chart.bodies.find((b) => b.id === world);
  if (!home) return null;
  const stars = chart.bodies.filter((b) => b.bodyType === 'star');
  const near = <P extends { x: number; y: number; id: string }>(all: readonly P[], most: number) => all
    .map((of) => ({ of, x: of.x - home.x, y: of.y - home.y, far: Math.hypot(of.x - home.x, of.y - home.y) }))
    .filter((p) => p.far <= range).sort((a, b) => a.far - b.far || (a.of.id < b.of.id ? -1 : 1)).slice(0, most);
  return {
    bodies: near(chart.bodies, PLOTTED.bodies).map(({ of: body, x, y }) => {
      const sun = body.bodyType === 'planet' ? stars.reduce<GalaxyBody | undefined>((a, b) => (!a || Math.hypot(b.x - body.x, b.y - body.y) < Math.hypot(a.x - body.x, a.y - body.y) ? b : a), undefined) : undefined;
      const sky = body.weatherAccess === 'open' ? chart.skies[body.id] : undefined;
      return { body, x, y, ...(sun && { sun }), ...(sky && sky.weather !== 'none' && { weather: { kind: sky.weather, day: sky.sun.height > 0 || (sky.sun.height === 0 && sky.sun.x > 0) } }) };
    }),
    hulls: near(chart.hulls, PLOTTED.hulls).map(({ of, x, y }) => ({ ...of, x, y })),
  };
}

/** `open` and `crew` come from the shift that every room reads the same way. */
export function telescopeFacts({ building: b, planet: w, gear, chart, outside }: RoomState, open: boolean, crew: number): TelescopeFacts {
  const served = open && crew > 0, service = b.service, rate = served ? Math.max(0, service?.effective ?? service?.rate ?? 1) : 0;
  const whole = telescopeRangePc(b.level), range = served ? telescopeRangePc(b.level, rate) : 0;
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing', { hp, maxHp } = b.condition ?? {};
  const state: TelescopeState = works ? 'works' : b.condition?.repairDueAt != null ? 'repair' : !open ? 'closed' : !crew ? 'unstaffed'
    : (service?.rate ?? 1) < WHOLE_CREW - DUST ? 'short' : 'running';
  // Orders of this building alone. A finished article that waits for a place has left the bench.
  const going = (t: (typeof orders)[number]) => t.order === null || t.order.status === 'running';
  const orders = (gear?.fabricating ?? []).filter((t) => t.hostId === b.id && !t.waitingForStorage), order = orders.find(going) ?? orders[0];
  return {
    state, damaged: state !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp,
    range, reach: Math.max(whole, range), digits: service?.effective === undefined || service.effective === service.rate ? 0 : 2,
    table: served && chart && w.id ? tableOf(chart, w.id, range) : null,
    bench: order ? { item: order.itemKey, making: served && going(order) } : null,
    outside: outside ?? { daylight: 1, fall: null },
  };
}
