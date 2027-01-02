/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
import { SOLAR_SKY, type SkyWeather, type SkyPicture } from '@atg/shared';

/** Both views of the same receiver lie flat at the horizon and in the
 * heaviest cover, including a sandstorm on a hot world. */
export const solarParked = ({ sun, weather }: SkyPicture) =>
  sun.height <= 0 || SOLAR_SKY[weather] === SOLAR_SKY.thunderstorm;

/** What one weather does to the picture at full strength, 0 to 1. [TUNE] */
export type Air = {
  /** Sun taken by the clouds. */
  cover: number;
  /** Contrast of the cloud shadows that drift over the ground. */
  patches: number;
  /** Vapour that lies on the low ground. */
  mist: number;
  /** Grains or flakes in the whole height of the air. */
  grit: number;
  fall: number;
  /** Small things of the climate in the air: pollen, spores, crystals, grit. */
  motes: number;
  shimmer: number;
  storm: number;
};
const STILL: Air = { cover: 0, patches: 0, mist: 0, grit: 0, fall: 0, motes: 0, shimmer: 0, storm: 0 };
const air = (part: Partial<Air>): Air => ({ ...STILL, ...part });
export const AIRS: Readonly<Record<SkyWeather, Air>> = {
  clear: air({ motes: 0.55 }),
  cloudy: air({ cover: 0.22, patches: 0.9, motes: 0.45 }),
  overcast: air({ cover: 0.72, patches: 0.3, motes: 0.15 }),
  fog: air({ cover: 0.5, mist: 0.95 }),
  wind: air({ cover: 0.12, patches: 0.7, grit: 0.05, motes: 1 }),
  rain: air({ cover: 0.72, patches: 0.18, mist: 0.16, fall: 0.62 }),
  thunderstorm: air({ cover: 0.92, patches: 0.22, mist: 0.2, fall: 1, storm: 1 }),
  ice_fog: air({ cover: 0.35, mist: 0.9, motes: 1 }),
  snowfall: air({ cover: 0.6, patches: 0.12, mist: 0.1, fall: 0.6, motes: 0.5 }),
  blizzard: air({ cover: 0.8, mist: 0.2, grit: 0.62, fall: 1, motes: 0.5 }),
  heat_haze: air({ cover: 0, shimmer: 1, motes: 0.2 }),
  high_cloud: air({ cover: 0.34, patches: 0.55, motes: 0.3 }),
  dust: air({ cover: 0.32, patches: 0.2, grit: 0.4, fall: 0.45, motes: 1 }),
  sandstorm: air({ cover: 0.62, grit: 0.78, fall: 1, motes: 1 }),
  dry_thunder: air({ cover: 0.82, patches: 0.45, grit: 0.08, motes: 0.5, storm: 1 }),
  low_mist: air({ cover: 0.12, mist: 0.85, motes: 0.35 }),
  spores: air({ cover: 0.1, patches: 0.4, mist: 0.12, motes: 1 }),
  acid_rain: air({ cover: 0.68, patches: 0.15, mist: 0.3, fall: 0.72, motes: 0.15 }),
  electric_storm: air({ cover: 0.88, patches: 0.3, mist: 0.18, fall: 0.35, motes: 0.3, storm: 1 }),
};

type RGB = readonly [number, number, number];
export interface SkyLook extends Air {
  /** 1 in full day, 0 in full night. */
  day: number;
  /** 1 when the sun is on the horizon of a clear sky. */
  twilight: number;
  /** How far the lamps are up: night, or a day darkened by a storm. */
  lamps: number;
  /** Direction towards the light: the sun, then the moon. Never below the ground. */
  light: { x: number; y: number; z: number; colour: RGB; power: number };
  rim: { colour: RGB; power: number };
  fill: number;
  probe: number;
  /** Far haze, and the light on things that shine by nothing. */
  haze: RGB;
  ambient: number;
  wet: number;
  snow: number;
  rain: number;
  ice: number;
  sand: number;
  roost: number;
  heading: number;
  gale: number;
  /** Wind-borne fragments, including non-electrical storms. */
  squall: number;
  shelter: number;
  inPort: number;
  roadLights: number;
}
/** `airless`: no sky reddens a low sun, and the night side has starlight only. */
export type Palette = { sun: number; ambient: number; haze: number; airless?: boolean };
/** Full light of a scene, before the hour and the weather. */
export type Rig = { sun: number; rim: number; fill: number; probe: number };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const ease = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
export const dayShare = (height: number) => ease(-0.16, 0.24, height);
const linear = (hex: number): RGB =>
  [16, 8, 0].map((s) => ((hex >> s) & 255) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as unknown as RGB;
const MOON = linear(0x9fc2e6), NIGHT = linear(0x24405f), SHADE = linear(0x6f9cc4);
/** Low sun: rose and gold in the morning, deep orange in the evening. It is golden first, and red only on the horizon. */
const DAWN = { gold: linear(0xffc79a), light: linear(0xff9350), air: linear(0xc58d86) }, EVENING = { gold: linear(0xffb566), light: linear(0xff7030), air: linear(0xb0765a) };
/** A light nearer to the horizon than this would throw shadows without end. */
const LOWEST = 0.17;

/** From the reading of the world to the numbers of the picture. Pure: the
 * colony, the battle and the tests give the same answer. */
export function skyLook(sky: Pick<SkyPicture, 'sun' | 'parts' | 'ground' | 'wind'>, palette: Palette, rig: Rig): SkyLook {
  const a = { ...STILL };
  let squall = 0, rain = 0;
  for (const { weather, strength } of sky.parts) {
    for (const k of Object.keys(a) as (keyof Air)[]) a[k] += AIRS[weather][k] * strength;
    if (weather === 'rain' || weather === 'acid_rain' || weather === 'thunderstorm' || weather === 'electric_storm')
      rain += AIRS[weather].fall * strength;
    if (AIRS[weather].storm || weather === 'blizzard' || weather === 'sandstorm') squall += strength;
  }
  const h = sky.sun.height;
  const day = dayShare(h), sunUp = ease(-0.01, 0.2, h), moonUp = ease(-0.03, -0.24, h);
  const sunlit = sunUp > 0;
  const low = 1 - ease(0.06, 0.52, h);
  const twilight = palette.airless ? 0 : ease(-0.22, 0.02, h) * low;
  const veil = 1 - 0.76 * a.cover;
  // At noon the sun is behind the camera's far side. The moon takes the other half of the same path.
  const s = sunlit || h > -0.02 ? sky.sun : { x: -sky.sun.x, y: -h, z: sky.sun.z };
  const y = Math.max(LOWEST, s.y), flat = Math.sqrt(1 - y * y) / Math.max(1e-6, Math.hypot(s.x, s.z));
  const morning = ease(-0.25, 0.25, sky.sun.x);
  const red = 1 - ease(0.02, 0.2, h);
  const ember = blend(blend(EVENING.gold, DAWN.gold, morning), blend(EVENING.light, DAWN.light, morning), red), glow = blend(EVENING.air, DAWN.air, morning);
  const tint = blend(linear(palette.sun), ember, palette.airless ? 0 : 0.9 * low);
  // A low sun leaves deep shadows: the sky gives its full light only when the sun is high.
  const high = ease(-0.12, 0.62, h);
  const ambient = linear(palette.ambient);
  const grey = 1 - 0.2 * a.cover;
  const haze = blend(blend(NIGHT.map((c) => c * 0.62) as unknown as RGB, linear(palette.haze), day), glow, 0.44 * twilight * (1 - 0.7 * a.cover));
  const lamps = Math.max(1 - ease(-0.1, 0.2, h), 0.62 * ease(0.55, 0.95, a.cover));
  return {
    ...a,
    day,
    twilight: twilight * (1 - 0.7 * a.cover),
    lamps,
    roadLights: Math.max(lamps, ease(.28, .72, a.mist)),
    squall, rain,
    shelter: ease(.13, .52, Math.max(a.fall, a.grit, squall, .52 * sky.wind.speed)),
    inPort: ease(.38, .54, sky.wind.speed),
    light: {
      x: s.x * flat, y, z: s.z * flat,
      colour: sunlit ? tint : MOON,
      power: rig.sun * veil * (sunlit ? sunUp * (1 + (palette.airless ? 0 : 0.18 * low * (1 - red))) : (palette.airless ? 0.1 : 0.36) * moonUp),
    },
    rim: { colour: blend(blend(SHADE, ambient, day), ember, 0.25 * twilight), power: rig.rim * mix(0.62, 1, day) },
    fill: rig.fill * mix(0.5, 1, high) * (1 + 0.06 * a.cover * day),
    // The clouds take less from a night that is already dark: the buildings stay readable in a storm.
    probe: rig.probe * mix(0.46, 1, high) * (1 - mix(0.06, 0.3, day) * a.cover),
    haze: haze.map((c) => c * grey) as unknown as RGB,
    ambient: mix(0.27, 1, day) * (1 - 0.3 * a.cover),
    wet: sky.ground.wet,
    snow: sky.ground.snow,
    ice: sky.ground.ice ?? 0,
    sand: sky.ground.sand ?? 0,
    roost: sky.ground.roost ?? 0,
    heading: sky.wind.heading,
    gale: sky.wind.speed,
  };
}
