/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/// <reference types="vite/client" />
import { worldSky, type SkyWorld, type WorldSky } from '@atg/shared';

/** [TUNE] A calm picture takes the new hour once a minute, in one still step. */
export const CALM_MS = 60_000;

/** The instant shown by the skies. `calm`: under reduced motion. Tests of a development build may choose it
 * with `window.atgSkyInstant`, in real milliseconds, or a function giving them.
 * The production build drops this branch and never reads the window. */
export function skyInstant(calm = false): number {
  if (import.meta.env.DEV) {
    const chosen = (globalThis as { atgSkyInstant?: number | (() => number) }).atgSkyInstant;
    if (chosen !== undefined) return typeof chosen === 'function' ? chosen() : chosen;
  }
  return calm ? Math.floor(Date.now() / CALM_MS) * CALM_MS : Date.now();
}

type Seen = { id: string; climate: SkyWorld['climate']; civil?: { artificial?: boolean } | null };
export const skyWorld = ({ id, climate, civil }: Seen): SkyWorld => ({ id, climate, artificial: !!civil?.artificial });
/** The sky over a world now, at the speed of the game clock. */
export const skyNow = (world: SkyWorld, speed: number, calm = false): WorldSky =>
  worldSky(world, skyInstant(calm), speed > 0 ? speed : 1);
