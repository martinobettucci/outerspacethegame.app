/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228
import { pictureShare } from '../../../desktopPage/density';

/** [TUNE] A six-plot gust crosses the island in the direction the flags point.
 * All frequencies are whole turns over the 200 s sea cycle. */
const K = Math.PI / 3;
export const GUST_RATE = Math.PI / 5;
export const windPulse = /* glsl */ `
float windPulse(vec2 root, vec2 lee, float angle) {
  float along = dot(root, lee);
  float side = dot(root, vec2(-lee.y, lee.x));
  return smoothstep(-.64, .96, cos(angle - ${K} * along + .24 * sin(side * 1.7)));
}
`;

/** The same front at a single CPU emitter, in plot coordinates. */
export function coastGust(x: number, z: number, heading: number, seconds: number) {
  const u = Math.cos(heading), v = Math.sin(heading);
  const a = seconds * GUST_RATE - K * (x * u + z * v) + .24 * Math.sin((z * u - x * v) * 1.7);
  const f = Math.max(0, Math.min(1, (Math.cos(a) + .64) / 1.6));
  return f * f * (3 - 2 * f);
}

/** Pick once when mounting. Rotating a phone cannot replant a hillside.
 * A phone in desktop mode has a tall page and the same small card. */
export function lightWeather(width: number, height: number, cores = globalThis.navigator?.hardwareConcurrency) {
  return pictureShare() < 1 || Math.min(width, height) < 560 || (!!cores && cores <= 4);
}
