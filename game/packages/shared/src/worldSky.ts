/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/DAT.md §14.146 */
import { GAME_DAY_SECONDS } from './constants.js';
import { seededFloat } from './rng.js';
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
export interface SkyPart {
  weather: SkyWeather;
  /** Presence in the sky now, 0 to 1. */
  strength: number;
}
export interface WorldSky {
  /** Local hour, 0 to 24. */
  hour: number;
  /** Unit direction of the sun, y up. `height` is y: 0 on the horizon. */
  sun: { x: number; y: number; z: number; height: number };
  weather: SkyWeather | 'none';
  strength: number;
  /** Everything in the sky: two weathers during a passage, else one. */
  parts: SkyPart[];
  wind: { speed: number; /** Radians around y, from +x to +z. */ heading: number };
  ground: { wet: number; snow: number };
  /** Real instant of the next change. Null when none is near, or without weather. */
  changesAt: number | null;
  next: SkyWeather | null;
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
  ice_fog: { often: { cold: 10 }, suits: 'wet', wind: 0.05 },
  snowfall: { often: { cold: 18 }, suits: 'wet', wind: 0.2, snow: 0.85 },
  blizzard: { often: { cold: 8 }, suits: 'windy', wind: 0.95, snow: 1 },
  heat_haze: { often: { hot: 18 }, suits: 'clear', wind: 0.06, day: true },
  high_cloud: { often: { hot: 16 }, suits: 'clear', wind: 0.2 },
  dust: { often: { hot: 12 }, suits: 'windy', wind: 0.6 },
  sandstorm: { often: { hot: 6 }, suits: 'windy', wind: 1 },
  dry_thunder: { often: { hot: 7 }, suits: 'wet', wind: 0.45 },
  low_mist: { often: { poison: 18 }, suits: 'clear', wind: 0.06 },
  spores: { often: { poison: 17 }, suits: 'clear', wind: 0.2 },
  acid_rain: { often: { poison: 14 }, suits: 'wet', wind: 0.3, wet: 0.9 },
  electric_storm: { often: { poison: 9 }, suits: 'wet', wind: 0.58, wet: 0.45 },
};
/** [TUNE] The character multiplies the weathers that suit it, and thins the others. */
const LEANING = { suited: 3.2, other: 0.7 };
/** [TUNE] Game hours. */
const SPELL = 4, WANDER = 0.75, PASSAGE = 0.5, DRYING = 3, MELTING = 8;
/** Spells looked at for the next change. A longer calm has no announced end. */
const HORIZON = 24;
/** Tilt of the path of the sun: its height at noon. */
const NOON = (62 * Math.PI) / 180;
const DAY = 24;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export function skyCharacter(id: string): SkyCharacter {
  const draw = seededFloat(id, 'sky.character');
  return draw < 0.4 ? 'clear' : draw < 0.7 ? 'windy' : 'wet';
}
/** Hours that this world is ahead of the clock of the universe. */
const shiftOf = (id: string) => seededFloat(id, 'sky.shift') * DAY;

type Spell = { weather: SkyWeather; from: number; to: number; strength: number; speed: number; heading: number };
/** Spells already read. A picture asks for the same few of them each time. */
const known = new Map<string, Spell>();
function spellOf(world: SkyWorld, n: number): Spell {
  const key = world.climate + n + '/' + world.id;
  let spell = known.get(key);
  if (!spell) {
    if (known.size > 512) known.clear();
    known.set(key, (spell = readSpell(world, n)));
  }
  return spell;
}
/** One spell, read from its number alone: no spell depends on the one before. */
function readSpell({ id, climate }: SkyWorld, n: number): Spell {
  const draw = (label: string, at = n) => seededFloat(id, `sky.${label}.${at}`);
  const limit = (at: number) => SPELL * at + (draw('limit', at) * 2 - 1) * WANDER;
  const kind = skyCharacter(id), list = SKY_WEATHERS[climate];
  const weights = list.map((w) => {
    const t = TRAITS[w];
    return t.often[climate as keyof typeof t.often]! * (t.suits === kind ? LEANING.suited : LEANING.other) * mix(0.75, 1.25, seededFloat(id, 'sky.taste.' + w));
  });
  let left = draw('weather') * weights.reduce((a, b) => a + b, 0);
  let weather: SkyWeather = list.find((_, i) => (left -= weights[i]!) < 0) ?? list[0];
  const from = limit(n), to = limit(n + 1);
  const start = ((from % DAY) + DAY) % DAY;
  if (TRAITS[weather].day && (start < 7.5 || start + to - from > 16.5)) weather = 'clear';
  const strength = mix(0.6, 1, draw('strength'));
  return {
    weather, from, to, strength,
    speed: Math.min(1, TRAITS[weather].wind * mix(0.72, 1, strength) + (kind === 'windy' ? 0.08 : 0)),
    heading: seededFloat(id, 'sky.wind') * 2 * Math.PI + (draw('heading') - 0.5) * 1.3,
  };
}

/** The sky of a world at a real instant. Every client and the server read this
 * and nothing else. Nothing is stored and nothing is drawn on the screen. */
export function worldSky(world: SkyWorld, atMs: number, timeScale: number): WorldSky {
  if (!Number.isFinite(atMs)) throw new RangeError('worldSky needs an instant');
  if (!(timeScale > 0) || !Number.isFinite(timeScale)) throw new RangeError('worldSky needs a clock that runs');
  const hourMs = (GAME_DAY_SECONDS * 1000) / DAY / timeScale;
  const shift = shiftOf(world.id), local = atMs / hourMs + shift;
  const hour = local - Math.floor(local / DAY) * DAY;
  const turn = ((hour - 6) / DAY) * 2 * Math.PI;
  const y = Math.sin(turn) * Math.sin(NOON);
  const sun = { x: Math.cos(turn), y, z: -Math.sin(turn) * Math.cos(NOON), height: y };
  if (world.artificial)
    return { hour, sun, weather: 'none', strength: 0, parts: [], wind: { speed: 0, heading: 0 }, ground: { wet: 0, snow: 0 }, changesAt: null, next: null };

  let n = Math.floor(local / SPELL);
  if (local < spellOf(world, n).from) n--;
  else if (local >= spellOf(world, n).to) n++;
  const now = spellOf(world, n);
  // Around a limit the two neighbours share the sky.
  const early = local - now.from < PASSAGE, late = now.to - local < PASSAGE;
  const other = early ? spellOf(world, n - 1) : late ? spellOf(world, n + 1) : now;
  const share = early ? ease(-PASSAGE, PASSAGE, local - now.from) : late ? ease(-PASSAGE, PASSAGE, now.to - local) : 1;
  const parts: SkyPart[] = other.weather === now.weather
    ? [{ weather: now.weather, strength: mix(other.strength, now.strength, share) }]
    : [{ weather: now.weather, strength: now.strength * share }, { weather: other.weather, strength: other.strength * (1 - share) }];

  let wet = 0, snow = 0;
  for (let k = n - 5; k <= n + 1; k++) {
    const s = spellOf(world, k), t = TRAITS[s.weather], since = local - s.from, after = local - s.to;
    wet = Math.max(wet, (t.wet ?? 0) * s.strength * ease(-PASSAGE, 1.2, since) * (1 - ease(0, DRYING, after)));
    snow = Math.max(snow, (t.snow ?? 0) * s.strength * ease(-PASSAGE, 1.8, since) * (1 - ease(0, MELTING, after)));
  }
  let last = now;
  for (let k = 1; k <= HORIZON; k++) {
    const following = spellOf(world, n + k);
    if (following.weather !== now.weather) {
      return finish((last.to - shift) * hourMs, following.weather);
    }
    last = following;
  }
  return finish(null, null);

  function finish(changesAt: number | null, next: SkyWeather | null): WorldSky {
    return {
      hour, sun, weather: now.weather, strength: parts[0]!.strength, parts,
      wind: { speed: mix(other.speed, now.speed, share), heading: mix(other.heading, now.heading, share) },
      ground: { wet, snow }, changesAt, next,
    };
  }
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
