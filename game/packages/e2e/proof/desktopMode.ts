/** @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §§7, 14.239 */
/** @verifies docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §§7, 14.239 */
/** A phone of 412 × 915 pixels whose browser asks for the desktop version. As on
 * Android, its page is 980 pixels wide both ways up, its name is that of a
 * computer and its pointer stays a finger. The browser shrinks that page to the
 * glass without a word to the game, which still reads the density of the screen. */
import type { FrameLocator, Page } from '@playwright/test';

const AGENT = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
/** Page of the browser, then size of the game inside it. */
export const HELD = {
  sideways: { page: { width: 980, height: 441 }, screen: { width: 915, height: 412 }, game: [1778, 800] },
  upright: { page: { width: 980, height: 2177 }, screen: { width: 412, height: 915 }, game: [1440, 3199] },
} as const;
export type Held = keyof typeof HELD;

export const desktopPhone = (way: Held) => ({
  viewport: HELD[way].page, screen: HELD[way].screen, userAgent: AGENT,
  hasTouch: true, isMobile: false, deviceScaleFactor: 2.625,
});

export const gameOf = (page: Page) => page.frameLocator('#desktop-page');
export const sizeOf = (game: FrameLocator) => game.locator('html').evaluate((n) => [n.clientWidth, n.clientHeight]);
export async function turn(page: Page, way: Held) {
  await page.setViewportSize(HELD[way].page);
}
