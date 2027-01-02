/** @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §§7, 14.239 */
/** Which device asks for the page of a computer on a phone, and how large that page is. No browser object here. */

/** Width that index.html asks for on a phone. */
export const PHONE_WIDTH = 1280;
/** The page of a computer: never narrower, never lower. */
const DESK = { width: 1440, height: 800 };
/** Short side under which a screen is a phone, as in index.html. */
const PHONE_SIDE = 768;
/** Width that Android browsers give to a page in desktop mode, on a narrower screen. */
const ANDROID_DESK = 980;

export const FRAME_ID = 'desktop-page';

export interface Size { width: number; height: number }
export interface Device {
  agent: string;
  screen: Size;
  /** Width at which the browser really lays the page out. */
  applied: number;
  /** The main pointer is a finger. */
  finger: boolean;
  /** The page is inside another one. */
  framed: boolean;
}

export function asksForDesktop({ agent, screen, applied, finger, framed }: Device): boolean {
  const short = Math.min(screen.width, screen.height), long = Math.max(screen.width, screen.height);
  if (framed || !finger || short >= PHONE_SIDE || /Mobi|Android/.test(agent)) return false;
  // A touch window is as wide as its screen. So is a long phone on its side, whose shape tells it apart.
  return applied > screen.width + 1 || (applied >= ANDROID_DESK && long > 1.9 * short);
}

/** Size of the page of a computer that fills `page` once multiplied by `scale`. */
export function pageSize(page: Size): Size & { scale: number } {
  const scale = Math.min(page.width / DESK.width, page.height / DESK.height);
  return { width: Math.round(page.width / scale), height: Math.round(page.height / scale), scale };
}
