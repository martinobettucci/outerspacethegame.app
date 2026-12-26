/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM.md §§5–8 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.110–14.114 */
/** @verifies docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM.md §§5–8 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.110–14.114 */
import { expect, type Locator, type Page } from '@playwright/test';
import { shot } from './lib.js';

/** What the former interface leaves behind in a panel: its cobalt and violet, the
 * border of the browser, a text under 11 px, a low key, a cut word, a sideways scroll. */
export const formerLook = (panel: Locator) =>
  panel.evaluate((root) => {
    const found = new Set<string>();
    /** Hue, saturation and value of a colour that can be seen, or nothing. */
    const paint = (colour: string) => {
      const [r = 0, g = 0, b = 0, a = 1] = (colour.match(/[\d.]+/g) ?? []).map(Number);
      const top = Math.max(r, g, b), span = top - Math.min(r, g, b);
      if (!/^rgba?\(/.test(colour) || a < 0.12 || span < 30) return null;
      const turn = top === r ? (g - b) / span : top === g ? (b - r) / span + 2 : (r - g) / span + 4;
      return { hue: (turn * 60 + 360) % 360, depth: span / top, light: top / 255 };
    };
    const former = (colour: string, depth: number) => {
      const p = paint(colour);
      return !!p && p.hue > 214 && p.hue < 330 && p.depth > depth && p.light > 0.14;
    };
    for (const n of [root, ...root.querySelectorAll('*')] as HTMLElement[]) {
      if (!n.offsetWidth || n.closest('svg, canvas, .hw-rotary')) continue;
      const s = getComputedStyle(n);
      const name = n.tagName.toLowerCase() + '.' + n.className + ' «' + (n.textContent ?? '').trim().slice(0, 24) + '»';
      const words = [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim());
      // Sentences for a screen reader are clipped on purpose.
      if (words && n.offsetWidth > 2 && !n.closest('[class*=sr-only], [class*=visually]')) {
        if (parseFloat(s.fontSize) < 11) found.add('small text: ' + name);
        if (s.display !== 'inline' && s.textOverflow !== 'ellipsis' && n.scrollWidth > n.clientWidth + 1) found.add('cut text: ' + name);
        if (former(s.color, 0.32)) found.add('former text ' + s.color + ': ' + name);
      }
      if (former(s.backgroundColor, 0.3)) found.add('former ground ' + s.backgroundColor + ': ' + name);
      if (parseFloat(s.borderTopWidth) && former(s.borderTopColor, 0.3)) found.add('former line ' + s.borderTopColor + ': ' + name);
      for (const [shade] of s.backgroundImage.matchAll(/rgba?\([^)]*\)/g)) if (former(shade, 0.45)) found.add('former shade ' + shade + ': ' + name);
      if (n.matches('button, input, select, textarea') && parseFloat(s.borderTopWidth) && /outset|inset/.test(s.borderTopStyle)) found.add('browser border: ' + name);
      if (n.matches('button:not([data-help])') && n.getBoundingClientRect().height < 39) found.add('low key: ' + name);
      if (/auto|scroll/.test(s.overflowX) && n.scrollWidth > n.clientWidth + 1) found.add('sideways scroll: ' + name);
    }
    return [...found];
  });

/** Reads a panel from its first line to its last, one glass at a time, with a capture of each. */
export async function readThrough(page: Page, panel: Locator, tag: string, most = 7) {
  await expect(panel).toBeVisible();
  expect.soft(await formerLook(panel), tag).toEqual([]);
  const pages = await panel.evaluate((root) => {
    const glass = [root, ...root.querySelectorAll('*')].find((n) => /auto|scroll/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 4);
    glass?.setAttribute('data-read', '');
    return glass ? Math.ceil((glass.scrollHeight - glass.clientHeight) / (glass.clientHeight - 40)) : 0;
  });
  for (let i = 0; i <= Math.min(pages, most); i++) {
    if (i) await page.locator('[data-read]').evaluate((n, i) => n.scrollTo(0, i * (n.clientHeight - 40)), i);
    await page.waitForTimeout(350);
    await shot(page, tag + (i ? '-' + i : ''));
  }
  await page.locator('[data-read]').evaluateAll((all) => all.forEach((n) => (n.scrollTo(0, 0), n.removeAttribute('data-read'))));
}
