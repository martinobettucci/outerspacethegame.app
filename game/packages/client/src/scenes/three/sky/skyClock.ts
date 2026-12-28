/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/// <reference types="vite/client" />
import type { SkyObservation, SkyPicture, SkyWorld } from '@atg/shared';

/** [TUNE] A calm picture takes the new hour once a minute, in one still step. */
export const CALM_MS = 60_000;
/** One game minute between readings, bounded on very slow or accelerated clocks. */
export const skyPollMs = (speed: number) => Math.min(10_000, Math.max(150, 60_000 / Math.max(1, speed)));

/** Development picture tests supply a still instant and a synthetic observation.
 * Neither changes the instant or the world that the server reads. */
export function skyInstant(calm = false): number {
  if (import.meta.env.DEV) {
    const chosen = (globalThis as { atgSkyInstant?: number | (() => number) }).atgSkyInstant;
    if (chosen !== undefined) return typeof chosen === 'function' ? chosen() : chosen;
  }
  return calm ? Math.floor(Date.now() / CALM_MS) * CALM_MS : Date.now();
}

type Seen = { id: string; climate: SkyWorld['climate']; civil?: { artificial?: boolean } | null; ruins?: boolean; name?: string };
export const skyWorld = ({ id, climate, civil }: Seen): SkyWorld => ({ id, climate, artificial: !!civil?.artificial });

/** Plain studio light until sight is established. Never a reading in the header. */
const STUDIO: SkyPicture = {
  hour: 0, weather: 'none', parts: [], sun: { x: 0, y: 0.8, z: -0.6, height: 0.8 },
  ground: { wet: 0, snow: 0 }, wind: { speed: 0, heading: 0 },
};
type Exposure = {
  received: number; skew: number; from: SkyPicture; to: SkyPicture; interval: number;
  still?: { minute: number; sky: SkyPicture };
};
let pictures = new Map<string, Exposure>();
const readers = new Set<() => void>();

export function watchSky(refresh: () => void) {
  readers.add(refresh);
  return () => { readers.delete(refresh); };
}

export function latestSky(id: string): SkyPicture | undefined {
  if (import.meta.env.DEV) {
    const chosen = (globalThis as { atgSkyPicture?: { id: string; sky: SkyPicture } }).atgSkyPicture;
    if (chosen?.id === id) return chosen.sky;
  }
  return pictures.get(id)?.to;
}

/** Replace the whole visible set. Never retain a lost world or an earlier account. */
export function receiveSkies(frame: SkyObservation | null, speed = 1) {
  const next = new Map<string, Exposure>(), received = Date.now();
  if (frame) for (const [id, to] of Object.entries(frame.skies)) {
    const prior = pictures.get(id);
    const gap = prior ? received - prior.received : 0;
    // After more than one missed poll, show the current reading immediately.
    const interval = gap > 0 && gap <= 2 * skyPollMs(speed) ? gap : 0;
    const from = prior && interval > 0 ? between(prior, received) : to;
    const skew = prior && interval ? prior.skew : frame.atMs - received;
    next.set(id, { from, to, received, interval, skew, still: prior?.still });
  }
  pictures = next;
  for (const refresh of readers) refresh();
}

/** Ease into a sample that has already arrived. No future sun vector, wind or
 * weather is needed. Match the names of the parts when two spells overlap. */
function between({ from, to, received, interval }: Exposure, at: number): SkyPicture {
  if (from === to || at >= received + interval) return to;
  if (at <= received) return from;
  const t = (at - received) / interval;
  const mix = (a: number, b: number) => a + (b - a) * t;
  const x = mix(from.sun.x, to.sun.x), y = mix(from.sun.y, to.sun.y), z = mix(from.sun.z, to.sun.z);
  const length = Math.hypot(x, y, z);
  if (length < 1e-6) return to;
  const parts = to.parts.map(({ weather, strength }) => ({
    weather, strength: mix(from.parts.find((p) => p.weather === weather)?.strength ?? 0, strength),
  }));
  for (const p of from.parts) if (!to.parts.some((q) => p.weather === q.weather))
    parts.push({ weather: p.weather, strength: mix(p.strength, 0) });
  return {
    hour: to.hour, weather: to.weather, parts,
    sun: { x: x / length, y: y / length, z: z / length, height: y / length },
    wind: { speed: mix(from.wind.speed, to.wind.speed), heading: mix(from.wind.heading, to.wind.heading) },
    ground: {
      wet: mix(from.ground.wet, to.ground.wet), snow: mix(from.ground.snow, to.ground.snow),
      ice: mix(from.ground.ice ?? 0, to.ground.ice ?? 0),
      sand: mix(from.ground.sand ?? 0, to.ground.sand ?? 0),
      roost: mix(from.ground.roost ?? 0, to.ground.roost ?? 0),
    },
  };
}

/** The same travelling gust, swell and runoff in every view. Anchor their
 * real-time clock when sight opens, never to the age of an individual scene.
 * Three 200 s sea cycles fit the 600 s precipitation loop. All meet at zero. */
export function weatherSeconds(id: string, still: boolean, studioSeconds = 0) {
  if (still) return 0;
  const skew = pictures.get(id)?.skew;
  const now = skew === undefined ? studioSeconds * 1000 : skyInstant() + skew;
  return ((now % 600_000) + 600_000) % 600_000 / 1000;
}

/** Read the same exposure in the colony, on the globe and over a battlefield. */
export function skyNow(world: SkyWorld, calm = false): SkyPicture {
  const sample = pictures.get(world.id);
  if (import.meta.env.DEV) {
    const chosen = latestSky(world.id);
    if (chosen && chosen !== sample?.to) return chosen;
  }
  if (!sample) return STUDIO;
  const at = skyInstant(calm);
  if (!calm) return between(sample, at);
  if (sample.still?.minute !== at) sample.still = { minute: at, sky: sample.to };
  return sample.still.sky;
}
