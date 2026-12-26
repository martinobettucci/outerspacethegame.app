/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 */
/** Shared steps for the `?` beside a control. Every spec reads the same promise. */
import { expect, type Locator, type Page } from '@playwright/test';

export const codex = (page: Page) => page.getByRole('dialog', { name: 'Codex', exact: true });

export const helpMark = (root: Page | Locator, title: string) =>
  root.getByRole('button', { name: 'Codex: ' + title, exact: true });

/** The Codex is open, the named part has the focus and is in view. */
export async function readsPart(page: Page, title: string) {
  await expect(codex(page)).toBeVisible({ timeout: 30_000 });
  const part = codex(page).getByRole('article').getByRole('heading', { name: title, exact: true });
  await expect(part).toBeFocused();
  await expect(part).toBeInViewport();
  const [heading, article] = await Promise.all([
    part.boundingBox(),
    codex(page).getByRole('article').boundingBox(),
  ]);
  expect(heading!.y).toBeGreaterThanOrEqual(article!.y);
  // The last parts cannot reach the top of the page.
  const end = await codex(page).getByRole('article')
    .evaluate((e) => e.scrollTop + e.clientHeight >= e.scrollHeight - 2);
  if (!end) expect(heading!.y - article!.y).toBeLessThan(40);
}

/** Panels restyle their buttons. The mark keeps its round shape in all of them. */
export async function expectRound(mark: Locator, least: number) {
  await expect(mark).toBeVisible();
  const box = (await mark.evaluate((e) => ({ width: (e as HTMLElement).offsetWidth, height: (e as HTMLElement).offsetHeight })));
  expect(box.width).toBe(box.height);
  expect(box.width).toBeGreaterThanOrEqual(least);
}

/** Open the part from the mark, close with Escape, find the focus on the mark again. */
export async function visit(page: Page, mark: Locator, title: string) {
  await expectRound(mark, 28);
  await mark.click();
  await readsPart(page, title);
  await page.keyboard.press('Escape');
  await expect(codex(page)).toHaveCount(0);
  await expect(mark).toBeFocused();
}
