/** @spec docs/BACKLOG.md#O3-7 | docs/BACKLOG.md#O2-43 | docs/BACKLOG.md#O2-42 | docs/DAT.md §14.26 */
/** @verifies docs/BACKLOG.md#O3-7 | docs/BACKLOG.md#O2-43 | docs/BACKLOG.md#O2-42 */
/** The three screens a captain plays on, and the walk from the home page to a
 * new bridge in either language. Mouse and keyboard only. */
import { devices, expect, type Locator, type Page } from '@playwright/test';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
export const VIEWS = [
  ['wide', { viewport: { width: 1440, height: 900 } }],
  ['small', { viewport: { width: 1152, height: 720 } }],
  ['phone', phone],
] as const;
export const LANGUAGES = ['en', 'fr'] as const;
export type Lang = (typeof LANGUAGES)[number];

export async function awaken(page: Page, email: string, lang: Lang) {
  await page.goto('/');
  await page.getByRole('button', { name: 'No account? Awaken a new Sovereign' }).click();
  await page.getByLabel('E-mail').click();
  await page.keyboard.type(email);
  await page.getByLabel('Password', { exact: true }).click();
  await page.keyboard.type('a quiet bridge 58');
  await page.getByLabel('Sovereign name').click();
  await page.keyboard.type('Oren');
  await page.getByRole('button', { name: 'Awaken', exact: true }).click();
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 45_000 });
  if (lang === 'fr') {
    await page.getByRole('button', { name: 'Bridge settings' }).click();
    await page.getByRole('radio', { name: 'Français', exact: true }).click();
    await expect(nav).toHaveAccessibleName('Navigation principale');
    await page.keyboard.press('Escape');
  }
  return nav;
}

/** wheelTo holds the pointer in the middle of the screen. A short list that
 * ends above or below that line needs the pointer over itself. */
export async function wheelIn(list: Locator, target: Locator) {
  const page = list.page();
  await expect(async () => {
    const frame = (await list.boundingBox())!, box = (await target.boundingBox())!;
    const middle = frame.y + frame.height / 2;
    const offset = box.y + box.height / 2 - middle;
    await page.mouse.move(frame.x + frame.width / 2, middle);
    if (Math.abs(offset) > 12) await page.mouse.wheel(0, Math.max(-160, Math.min(160, offset)));
    await expect(target).toBeInViewport({ ratio: 0.99, timeout: 500 });
  }).toPass({ timeout: 20_000 });
}
