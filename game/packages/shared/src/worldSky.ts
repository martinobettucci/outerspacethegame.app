/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/DAT.md §14.146 */
import { GAME_DAY_SECONDS } from './constants.js';
import { seededFloat, SeededStream } from './rng.js';
import type { Climate } from './types.js';

/** What each climate can bring, in the order of its table. */
export const SKY_WEATHERS = {
  temperate: ['clear', 'cloudy', 'overcast', 'fog', 'wind', 'rain', 'thunderstorm'],
  cold: ['clear', 'cloudy', 'ice_fog', 'wind', 'snowfall', 'blizzard'],
  hot: ['clear', 'heat_haze', 'high_cloud', 'wind', 'dust', 'sandstorm', 'dry_thunder'],
  poison: ['clear', 'low_mist', 'spores', 'wind', 'acid_rain', 'electric_storm'],
} as const satisfies Record<Climate, readonly string[]>;
export type SkyWeather = (typeof SKY_WEATHERS)[Climate][number];
export type SkyCharacter = 'clear' | 'windy' | 'wet';

export interface SkyWorld {
  id: string;
  climate: Climate;
  artificial: boolean;
}
/** Private server input. Never carried by the picture or the bulletin. */
export interface SkySource extends SkyWorld {
  seed: string;
}
export interface SkyPart {
  weather: SkyWeather;
  /** Presence in the sky now, 0 to 1. */
  strength: number;
}
export interface SkyPicture {
  /** Local hour, 0 to 24. */
  hour: number;
  /** Unit direction of the sun, y up. `height` is y: 0 on the horizon. */
  sun: { x: number; y: number; z: number; height: number };
  weather: SkyWeather | 'none';
  /** Everything in the sky: two weathers during a passage, else one. */
  parts: SkyPart[];
  wind: { speed: number; /** Radians around y, from +x to +z. */ heading: number };
  /** Older pictures may have only the first two layers. The server supplies all five. */
  ground: { wet: number; snow: number; ice?: number; sand?: number; roost?: number };
}
export interface WorldSky extends SkyPicture {
  ground: Required<SkyPicture['ground']>;
  /** @spec docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §6.2
   * Steady wind of this spell, before the picture eases across the boundary.
   * Another wind can follow even under the same weather name. Server only. */
  spellWind: number;
  spellEndsAt: number | null;
  daylight: Daylight;
  strength: number;
  /** Real instant of the next change. Null when none is near, or without weather. */
  changesAt: number | null;
  next: SkyWeather | null;
}

export interface SkyObservation {
  atMs: number;
  skies: Record<string, SkyPicture>;
}
export interface Daylight {
  dawnMinute: number;
  sunsetMinute: number;
  sunMinutes: number;
}
export interface WeatherBulletin {
  /** Installed machines and unmerged winds. Sent only to the owner. */
  power?: import('./skyPower.js').PowerForecast;
  id: string;
  atMs: number;
  now: SkyPicture;
  daylight: Daylight;
  /** Game minutes after the instant of the reading, contiguous and clipped. */
  spells: { fromMinute: number; toMinute: number; weather: SkyPicture['weather'] }[];
}

type Trait = {
  /** [TUNE] Share of the spells in a world without character. */
  often: Partial<Record<Climate, number>>;
  /** The character that sees it more often. */
  suits: SkyCharacter;
  /** [TUNE] Speed of the wind at full strength, 0 to 1. */
  wind: number;
  /** [TUNE] What it leaves on the ground at full strength. */
  wet?: number;
  snow?: number;
  ice?: number;
  sand?: number;
  /** Needs the sun. */
  day?: true;
};
const TRAITS: Readonly<Record<SkyWeather, Trait>> = {
  clear: { often: { temperate: 28, cold: 30, hot: 30, poison: 28 }, suits: 'clear', wind: 0.12 },
  cloudy: { often: { temperate: 22, cold: 22 }, suits: 'clear', wind: 0.22 },
  overcast: { often: { temperate: 14 }, suits: 'wet', wind: 0.2 },
  fog: { often: { temperate: 8 }, suits: 'wet', wind: 0.04, wet: 0.3 },
  wind: { often: { temperate: 11, cold: 12, hot: 11, poison: 13 }, suits: 'windy', wind: 0.72 },
  rain: { often: { temperate: 11 }, suits: 'wet', wind: 0.32, wet: 1 },
  thunderstorm: { often: { temperate: 6 }, suits: 'wet', wind: 0.62, wet: 1 },
  ice_fog: { often: { cold: 10 }, suits: 'wet', wind: 0.05, ice: 0.65 },
  snowfall: { often: { cold: 18 }, suits: 'wet', wind: 0.2, snow: 0.85, ice: 0.8 },
  blizzard: { often: { cold: 8 }, suits: 'windy', wind: 0.95, snow: 1, ice: 1 },
  heat_haze: { often: { hot: 18 }, suits: 'clear', wind: 0.06, day: true },
  high_cloud: { often: { hot: 16 }, suits: 'clear', wind: 0.2 },
  dust: { often: { hot: 12 }, suits: 'windy', wind: 0.6, sand: 0.58 },
  sandstorm: { often: { hot: 6 }, suits: 'windy', wind: 1, sand: 1 },
  dry_thunder: { often: { hot: 7 }, suits: 'wet', wind: 0.45 },
  low_mist: { often: { poison: 18 }, suits: 'clear', wind: 0.06 },
  spores: { often: { poison: 17 }, suits: 'clear', wind: 0.2 },
  acid_rain: { often: { poison: 14 }, suits: 'wet', wind: 0.3, wet: 0.9 },
  electric_storm: { often: { poison: 9 }, suits: 'wet', wind: 0.58, wet: 0.45 },
};
/** [TUNE] The character multiplies the weathers that suit it, and thins the others. */
const LEANING = { suited: 3.2, other: 0.7 };
/** [TUNE] Game hours. */
const SPELL = 4, WANDER = 0.75, PASSAGE = 1, DRYING = 3, MELTING = 8, SCOURING = 6;
/** Spells looked at for the next change. A longer calm has no announced end. */
const HORIZON = 24;
/** Tilt of the path of the sun: its height at noon. */
const NOON = (62 * Math.PI) / 180;
const DAY = GAME_DAY_SECONDS / 3600;
/** [TUNE] A whole number of game minutes on each side of local noon. */
export const SKY_DAY = {
  hours: DAY, minutes: DAY * 60, noonMinute: DAY * 30,
  minPercent: 10, maxPercent: 90, readingMinutes: 10,
} as const;

/** Wrap at midnight. Conversions from a large epoch at accelerated speeds
 * can land a few floating-point steps either side of an exact game minute. */
export function skyLocalMinute(value: number): number {
  const whole = Math.round(value);
  const tolerance = 4 * Number.EPSILON * Math.max(SKY_DAY.minutes, Math.abs(value));
  const minute = Math.abs(value - whole) <= tolerance ? whole : value;
  return ((minute % SKY_DAY.minutes) + SKY_DAY.minutes) % SKY_DAY.minutes;
}

/** One convention for the public reading and the header. */
export function skyReadingHour(hour: number): number {
  const step = SKY_DAY.readingMinutes;
  return Math.floor(skyLocalMinute(hour * 60) / step) * step / 60;
}

export function daylight(seed: string): Daylight {
  if (!seed) throw new RangeError('A world needs its private sky seed');
  const { noonMinute, minPercent, maxPercent } = SKY_DAY;
  const half = new SeededStream(seed, 'sky.daylight').int(
    Math.ceil(noonMinute * minPercent / 100), Math.floor(noonMinute * maxPercent / 100),
  );
  return { dawnMinute: noonMinute - half, sunsetMinute: noonMinute + half, sunMinutes: 2 * half };
}

function sunAt(minute: number, light: Daylight, seed: string): SkyPicture['sun'] {
  const { dawnMinute, sunsetMinute, sunMinutes } = light;
  const day = minute >= dawnMinute && minute < sunsetMinute;
  const span = day ? sunMinutes : SKY_DAY.minutes - sunMinutes;
  const elapsed = day ? minute - dawnMinute : minute - sunsetMinute + (minute < dawnMinute ? SKY_DAY.minutes : 0);
  // A symmetric cubic on each arc. The same independently drawn angular speed
  // on both sides of the horizon keeps the motion continuous even on a short day.
  const t = elapsed / span;
  const slope = (0.6 + 0.4 * seededFloat(seed, 'sky.horizon')) * span / SKY_DAY.minutes;
  const arc = t + (slope - 1) * t * (1 - t) * (1 - 2 * t);
  const turn = (day ? arc : 1 + arc) * Math.PI;
  const up = elapsed === 0 ? 0 : Math.sin(turn), y = up * Math.sin(NOON);
  return { x: Math.cos(turn), y, z: -up * Math.cos(NOON), height: y };
}

/** Rotation from local noon, read from the same unit vector as the lamps. */
export function sunRotation({ x, y, z }: SkyPicture['sun']): number {
  return Math.atan2(-x, Math.sign(y) * Math.hypot(y, z));
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export function skyCharacter(seed: string): SkyCharacter {
  const draw = seededFloat(seed, 'sky.character');
  return draw < 0.4 ? 'clear' : draw < 0.7 ? 'windy' : 'wet';
}
/** Hours that this world is ahead of the clock of the universe. */
const shiftOf = (seed: string) => seededFloat(seed, 'sky.shift') * DAY;

type Spell = { weather: SkyWeather; from: number; to: number; strength: number; speed: number; heading: number };
/** Spells already read. A bulletin reads the same few spells several times. */
const known = new Map<string, Spell>();
function spellOf(world: SkySource, n: number): Spell {
  const key = world.climate + n + '/' + world.seed;
  let spell = known.get(key);
  if (!spell) {
    if (known.size > 512) known.clear();
    known.set(key, (spell = readSpell(world, n)));
  }
  return spell;
}
/** One spell, read from its number alone: no spell depends on the one before. */
function readSpell({ seed, climate }: SkySource, n: number): Spell {
  const draw = (label: string, at = n) => seededFloat(seed, `sky.${label}.${at}`);
  const limit = (at: number) => SPELL * at + (draw('limit', at) * 2 - 1) * WANDER;
  const kind = skyCharacter(seed), list = SKY_WEATHERS[climate];
  const weights = list.map((w) => {
    const t = TRAITS[w];
    return t.often[climate as keyof typeof t.often]! * (t.suits === kind ? LEANING.suited : LEANING.other) * mix(0.75, 1.25, seededFloat(seed, 'sky.taste.' + w));
  });
  let left = draw('weather') * weights.reduce((a, b) => a + b, 0);
  let weather: SkyWeather = list.find((_, i) => (left -= weights[i]!) < 0) ?? list[0];
  const from = limit(n), to = limit(n + 1);
  const start = ((from % DAY) + DAY) % DAY;
  if (TRAITS[weather].day) {
    const { dawnMinute, sunsetMinute } = daylight(seed);
    if (start * 60 < dawnMinute || (start + to - from + PASSAGE) * 60 > sunsetMinute) weather = 'clear';
  }
  const strength = mix(0.6, 1, draw('strength'));
  return {
    weather, from, to, strength,
    speed: Math.min(1, TRAITS[weather].wind * mix(0.72, 1, strength) + (kind === 'windy' ? 0.08 : 0)),
    heading: seededFloat(seed, 'sky.wind') * 2 * Math.PI + (draw('heading') - 0.5) * 1.3,
  };
}

const seeksCover = (t: Trait) => !!(t.wet || t.ice || t.wind >= .6);

/** Complete server reading at a real instant. Only the projections below travel. */
export function worldSky(world: SkySource, atMs: number, timeScale: number): WorldSky {
  if (!Number.isFinite(atMs)) throw new RangeError('worldSky needs an instant');
  if (!(timeScale > 0) || !Number.isFinite(timeScale)) throw new RangeError('worldSky needs a clock that runs');
  const hourMs = (GAME_DAY_SECONDS * 1000) / DAY / timeScale;
  const light = daylight(world.seed);
  const shift = shiftOf(world.seed), local = atMs / hourMs + shift;
  const minute = skyLocalMinute(local * 60), hour = minute / 60;
  const sun = sunAt(minute, light, world.seed);
  if (world.artificial)
    return { hour, sun, daylight: light, weather: 'none', spellWind: 0, spellEndsAt: null, strength: 0, parts: [], wind: { speed: 0, heading: 0 }, ground: { wet: 0, snow: 0, ice: 0, sand: 0, roost: 0 }, changesAt: null, next: null };

  // Compare in the units of changesAt. Converting that instant back into
  // local hours can round it into the previous spell at high epoch values.
  const instant = (limit: number) => (limit - shift) * hourMs;
  let n = Math.floor(local / SPELL);
  const candidate = spellOf(world, n);
  if (atMs < instant(candidate.from)) n--;
  else if (atMs >= instant(candidate.to)) n++;
  const now = spellOf(world, n);
  // Only past and present weather can contribute to the exposed sky and deposits.
  const other = local - now.from < PASSAGE ? spellOf(world, n - 1) : now;
  const share = ease(0, PASSAGE, local - now.from);
  const parts: SkyPart[] = other.weather === now.weather
    ? [{ weather: now.weather, strength: mix(other.strength, now.strength, share) }]
    : [{ weather: now.weather, strength: now.strength * share }, { weather: other.weather, strength: other.strength * (1 - share) }];

  // A minimum 2.5 hours per spell covers even the longest retreat. Work
  // from the absolute time, including on a first visit or after a long gap.
  let wet = 0, snow = 0, ice = 0, sand = 0, roost = 0;
  const birds = world.climate === 'temperate' || world.climate === 'cold';
  for (let k = n - 5; k <= n; k++) {
    const s = spellOf(world, k), t = TRAITS[s.weather], since = local - s.from, after = local - s.to;
    if (t.wet) wet = Math.max(wet, t.wet * s.strength * ease(0, 1.2, since) * (1 - ease(0, DRYING, after)));
    if (t.snow) snow = Math.max(snow, t.snow * s.strength * ease(0, 1.8, since) * (1 - ease(0, MELTING, after)));
    if (t.ice) ice = Math.max(ice, t.ice * s.strength * ease(0, 2, since) * (1 - ease(0, MELTING, after)));
    if (t.sand) sand = Math.max(sand, t.sand * s.strength * ease(0, 1.5, since) * (1 - ease(0, SCOURING, after)));
    if (birds && seeksCover(t)) roost = Math.max(roost, 1 - ease(0, PASSAGE, after));
  }
  let last = now;
  for (let k = 1; k <= HORIZON; k++) {
    const following = spellOf(world, n + k);
    if (following.weather !== now.weather) {
      // This is the pose of the flock now. Wind, mist and rain send it to
      // cover too. Its lead varies with both spells, even under a clear sky.
      if (birds && seeksCover(TRAITS[following.weather])) {
        const lead = .6 + .5 * following.strength;
        roost = Math.max(roost, ease(-lead, -.12 * last.strength, local - last.to));
      }
      return finish(instant(last.to), following.weather);
    }
    last = following;
  }
  return finish(null, null);

  function finish(changesAt: number | null, next: SkyWeather | null): WorldSky {
    return {
      hour, sun, daylight: light, spellWind: now.speed, spellEndsAt: instant(now.to),
      weather: now.weather, strength: parts[0]!.strength, parts,
      wind: { speed: mix(other.speed, now.speed, share), heading: mix(other.heading, now.heading, share) },
      ground: { wet, snow, ice, sand, roost }, changesAt, next,
    };
  }
}

/** Explicit allowlist for a present observer. The header only needs ten-minute steps. */
export function observedSky({ hour, sun, weather, parts, wind, ground }: WorldSky): SkyPicture {
  return { hour: skyReadingHour(hour), sun, weather, parts, wind, ground };
}

/** Private reading. A change at the far end of the strip belongs to the next day. */
export function weatherBulletin(world: SkySource, atMs: number, timeScale: number): WeatherBulletin {
  const first = worldSky(world, atMs, timeScale);
  const spells: WeatherBulletin['spells'] = [];
  const minuteMs = GAME_DAY_SECONDS * 1000 / SKY_DAY.minutes / timeScale;
  let fromMinute = 0, sky = first;
  while (fromMinute < SKY_DAY.minutes) {
    const until = sky.changesAt;
    const toMinute = until === null ? SKY_DAY.minutes : Math.min(SKY_DAY.minutes, (until - atMs) / minuteMs);
    if (toMinute <= fromMinute) throw new RangeError('A weather change must advance the clock');
    spells.push({ fromMinute, toMinute, weather: sky.weather });
    if (until === null || toMinute === SKY_DAY.minutes) break;
    fromMinute = toMinute;
    sky = worldSky(world, until, timeScale);
  }
  return { id: world.id, atMs, now: { ...observedSky(first), hour: first.hour }, daylight: first.daylight, spells };
}

/** Seconds of the wall clock that hold at most one strike. */
const STRIKE_CELL = 5;
/** Light of the lightning over a world, and the instant of its last strike for
 * the thunder. It runs on real seconds: at any speed of the game clock there
 * are two soft pulses at most in a second, and a calm between two strikes. */
export function lightning(id: string, atMs: number, storm: number): { flash: number; struckAt: number | null } {
  if (!(storm > 0)) return { flash: 0, struckAt: null };
  const cell = Math.floor(atMs / 1000 / STRIKE_CELL);
  const draw = (label: string) => seededFloat(id, `sky.${label}.${cell}`);
  if (draw('strike') > 0.3 + 0.5 * Math.min(1, storm)) return { flash: 0, struckAt: null };
  const struckAt = (cell + 0.5 * draw('when')) * STRIKE_CELL * 1000;
  const since = (atMs - struckAt) / 1000;
  const pulse = (at: number, peak: number) => peak * ease(at, at + 0.14, since) * (1 - ease(at + 0.14, at + 0.95, since));
  const power = mix(0.7, 1, draw('power')) * Math.min(1, storm);
  return { flash: Math.max(pulse(0, 0.55), pulse(0.4, 1)) * power, struckAt: since >= 0 ? struckAt : null };
}
