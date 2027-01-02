/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.234 */
import { expect, type Page } from '@playwright/test';

/** The screens a construction card is read on. */
const SCREENS = [[1440, 900], [1280, 800], [1152, 720], [844, 390], [915, 412]] as const;

/**
 * Raise every card of the hand in turn and measure its boxes: no part covers
 * another, only the description is ever shortened, and by whole lines. A click
 * on a spine and the arrow keys, which order nothing.
 */
export async function cardsKeepApart(page: Page, shot?: (name: string) => Promise<unknown>) {
  const before = page.viewportSize()!;
  const cards = page.locator('.ls-card-dock article[data-plan]');
  for (const [width, height] of SCREENS) {
    await page.setViewportSize({ width, height });
    await page.mouse.move(2, 2);
    const start = async () => {
      await cards.first().click({ position: { x: 16, y: 48 } });
      await expect(cards.first()).toBeFocused();
      return cards.count();
    };
    let count = await start();
    let pictured = false;
    for (let i = 0; i < count; i++) {
      // A building that is finished meanwhile takes its card away: the hand is read again.
      if (await cards.count() !== count) { count = await start(); i = 0; }
      const card = cards.nth(i);
      if (i) await page.keyboard.press('ArrowRight');
      await expect(card).toBeFocused();
      const plan = await card.getAttribute('data-plan');
      await expect.poll(() => card.evaluate((node) => {
        const box = (e: Element) => e.getBoundingClientRect();
        const body = node.querySelector('.ls-card-body')!, zone = node.querySelector('.ls-card-action-zone')!;
        const parts = [...node.querySelectorAll('.ls-card-title, .ls-card-purpose, .ls-cost-chip, .ls-card-single, .project-due, .ls-card-action-zone > *')]
          .filter((e) => box(e).height > .5);
        const wrong: string[] = [];
        parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => {
          if (a.contains(b) || b.contains(a)) return;
          const x = box(a), y = box(b);
          if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > .5 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > .5)
            wrong.push(`${a.className} covers ${b.className}`);
        }));
        for (const part of parts.filter((e) => body.contains(e)))
          if (box(part).top < box(body).top - .5 || box(part).bottom > box(body).bottom + .5) wrong.push(`${part.className} is cut`);
        if (box(body).bottom > box(zone).top + .5) wrong.push('the text runs under the key');
        const purpose = node.querySelector('.ls-card-purpose'), line = purpose?.querySelector('.purpose-line');
        if (line && box(line).height > box(purpose!).height + .5) wrong.push('the description is cut inside a line');
        return wrong;
      }), { message: `${plan} at ${width} x ${height}` }).toEqual([]);
      // One picture a screen, of the card with the most to hold.
      if (shot && !pictured && await card.locator('.ls-cost-chip').count() > 2) {
        await shot(`cards-${width}x${height}-${plan}`);
        pictured = true;
      }
    }
    if (shot && !pictured) await shot(`cards-${width}x${height}`);
  }
  await page.setViewportSize(before);
  await page.mouse.move(2, 2);
}
