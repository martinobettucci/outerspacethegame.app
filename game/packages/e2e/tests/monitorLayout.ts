/** @spec docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §10.91 | docs/DAT.md §14.91 */
/** @verifies docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §10.91 | docs/DAT.md §14.91 */
import { expect, type Page } from '@playwright/test';

/** The labels and the keys over the picture stay inside it, clear of one
 * another, and leave every marked unit readable. */
export async function monitorIsClear(page: Page) {
  const faults = await page.locator('.fw-glass').evaluate((glass) => {
    const box = (e: Element) => ({ name: e.className + ' ' + (e.textContent ?? '').trim(), r: e.getBoundingClientRect() });
    const optics = glass.querySelector('.fleet-optics')!.getBoundingClientRect();
    const panels = [...glass.querySelectorAll('.fleet-optics-range,.fleet-optics-plan,.fleet-optics-keys,.fw-rec')].map(box);
    const tags = [...glass.querySelectorAll('.fleet-optics-tags > span:not([hidden])')].map(box);
    const meet = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    const inside = (r: DOMRect) =>
      r.left >= optics.left - 1 && r.right <= optics.right + 1 && r.top >= optics.top - 1 && r.bottom <= optics.bottom + 1;
    const found = [...panels, ...tags].filter((p) => !inside(p.r)).map((p) => 'outside: ' + p.name);
    panels.forEach((p, i) => {
      for (const q of [...panels.slice(i + 1), ...tags]) if (meet(p.r, q.r)) found.push(p.name + ' over ' + q.name);
    });
    return found;
  });
  expect(faults).toEqual([]);
}
