/** @verifies docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4 | docs/DESIGN_SYSTEM_APP.md §14.16 | docs/MANUAL_PLAN.md §4 */
/** @verifies docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import { test, expect, type Page, type Locator } from '@playwright/test';
test('Distinguish a newly settled world from an inactive shift', async ({ page }, info) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)'))
      failures.push(message.text());
  });
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  const enter = async (label: string, value: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(value);
  };
  const world = () => page.getByRole('navigation', { name: 'Main' }).getByRole('group',{name:'Planets'}).getByRole('button').first();
  await page.goto('/');
  await button('No account? Awaken a new Sovereign').click();
  await enter('E-mail', 'watch-' + Date.now() + '@atg.local');
  await key('Tab');
  await page.keyboard.type('Watch-bridge-47');
  await enter('Sovereign name', 'Lior');
  await button('Awaken').click();
  await page.getByRole('navigation', { name: 'Main' }).waitFor();
  await world().click();
  const field = page.getByTestId('planet-canvas');
  await field.waitFor();
  await wait(5500);

  const scope = page.getByRole('img', { name: /Assigned including reservations/ });
  await expect(scope).toBeVisible();
  console.log('Reading', await scope.getAttribute('aria-label'));
  await shot('01-unassigned');
  await expect(scope).toHaveAccessibleName(/No active shifts/);
  await expect(page.getByTestId('first-steps-hint')).toBeVisible();
  expect(failures).toEqual([]);
});
