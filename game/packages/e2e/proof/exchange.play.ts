/** @verifies docs/BACKLOG.md#O6-72 | docs/GAME_BOOK.md §19 */
/** @spec docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** The owner's view: a phone held sideways, with a finger and nothing else. */
import { devices, expect, test } from '@playwright/test';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
test.use(phone);

test('Watch the news and open the Exchange from the rail with one finger', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name: string) => {
    await page.waitForTimeout(900);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  await page.goto('/');
  await page.getByRole('button', { name: 'No account? Awaken a new Sovereign' }).tap();
  await page.getByLabel('E-mail').tap();
  await page.keyboard.type('pocket-' + Date.now() + '@atg.local');
  await page.getByLabel('Password', { exact: true }).tap();
  await page.keyboard.type('a pocket bridge 77');
  await page.getByLabel('Sovereign name').tap();
  await page.keyboard.type('Ansa');
  await page.getByRole('button', { name: 'Awaken', exact: true }).tap();
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 45_000 });

  for (const fr of [false, true]) {
    const tag = fr ? 'fr' : 'en';
    if (fr) {
      await page.getByRole('button', { name: 'Bridge settings' }).tap();
      await page.getByRole('radio', { name: 'Français', exact: true }).tap();
      await expect(nav).toHaveAccessibleName('Navigation principale');
      await page.keyboard.press('Escape');
    }
    const toggle = page.locator('.relay-toggle');
    await toggle.tap();
    const tv = page.locator('#relay-receiver');
    const keys = tv.getByRole('group', { name: fr ? 'Chaînes du téléviseur' : 'Channel presets' }).getByRole('button');
    await expect(keys).toHaveCount(3);
    await keys.nth(1).tap();
    await expect(keys.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(tv).not.toContainText(fr ? 'Bourse' : 'Exchange');
    // The whole set fits: nothing to scroll for.
    expect(await tv.evaluate((n) => n.scrollHeight - n.clientHeight)).toBeLessThanOrEqual(1);
    await shot(tag + '-tv');
    await tv.getByRole('button', { name: fr ? 'Fermer la télévision' : 'Close TV', exact: true }).tap();
    await expect(tv).toHaveCount(0);

    const entry = nav.getByRole('button', { name: fr ? /^Bourse/ : /^Exchange/ });
    await entry.tap();
    const desk = page.getByRole('region', { name: fr ? 'Bourse galactique' : 'Galactic Exchange', exact: true });
    await expect(desk).toBeVisible({ timeout: 45_000 });
    await expect(entry).toHaveAttribute('aria-current', 'page');
    // A few captains are born with two or three worlds: one place for each.
    // The rail shows every world the captain holds.
    const planets = await nav.getByRole('group', { name: /^(Planets|Planètes)$/ }).getByRole('button').count();
    expect(planets).toBeGreaterThan(0);
    await expect(desk.getByRole('group', { name: 'Places', exact: true }).getByRole('button')).toHaveCount(planets);
    await shot(tag + '-exchange');
    // Every desk opens under the finger and stays inside the screen.
    const tabs = desk.getByRole('tab');
    for (let i = 0; i < (await tabs.count()); i++) {
      await tabs.nth(i).tap();
      await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true');
      await shot(tag + '-desk-' + i);
    }
    const box = (await desk.boundingBox())!;
    const width = await page.evaluate(() => window.innerWidth);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
    await nav.getByRole('button', { name: fr ? /^Galaxie/ : /^Galaxy/ }).tap();
    await expect(desk).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
