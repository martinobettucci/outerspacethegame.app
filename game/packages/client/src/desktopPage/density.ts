/** @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §§7, 14.239 */
import { FRAME_ID, PHONE_WIDTH } from './rule';

/** Share of its usual density that a picture keeps: 1, except in the page of a
 * computer on a phone, where a scene draws as many pixels as in the ordinary view. */
export function pictureShare(): number {
  return globalThis.window?.frameElement?.id === FRAME_ID ? PHONE_WIDTH / window.innerWidth : 1;
}

/** Pixels of a picture for one of the page. `limit` is the most that the scene ever needs. */
export function pictureDensity(limit: number): number {
  return Math.min(limit, window.devicePixelRatio || 1) * pictureShare();
}
