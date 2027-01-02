/** @verifies docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import { test, expect, type Page, type Locator } from '@playwright/test';
test.use({ viewport: { width: 1280, height: 800 }, contextOptions: { reducedMotion: 'reduce' } });
test('Tune an empty receiver with reduced motion and return to the colony', async ({ page }, info) => {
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
  await enter('Sovereign name', 'Nera');
  await button('Awaken').click();
  await page.getByRole('navigation', { name: 'Main' }).waitFor();

  const tv = page.getByRole('region', { name: 'Relay news receiver' });
  const picture = tv.locator('.relay-tube');
  await key('n');
  await expect(tv.getByRole('button', { name: /Channel 1/ })).toBeFocused();
  await expect(tv.getByRole('group', { name: 'Channel presets' }).getByRole('button')).toHaveCount(3);
  await expect(picture).toHaveAttribute('data-reception', 'studio');
  await expect(tv).toContainText('No confirmed reports in range');
  await expect(tv).toContainText('0 / 0');
  for (const action of [
    'Previous bulletin',
    'Pause bulletin',
    'Next bulletin',
    'Replay bulletin',
    'Full report',
  ])
    await expect(button(action, tv)).toBeDisabled();
  await key('ArrowLeft');
  await expect(tv).toContainText('Iri Vaal');
  await expect(picture).toHaveAttribute('data-reception', 'studio');
  await expect(tv).toContainText('STANDBY');
  const take = async (slot: string) =>
    picture.screenshot({ type: 'png', path: info.outputPath(slot + '.png') });
  await picture.locator('img').waitFor();
  await wait(660);
  const before = await take('first');
  await wait(1550);
  expect((await take('second')).equals(before)).toBe(true);
  await shot('01-standby');
  await key('ArrowRight');
  await expect(tv).toContainText('Elias Venn');
  await key('n');
  await expect(tv).toHaveCount(0);
  await expect(button('News TV')).toBeFocused();
  await world().click();
  await page.getByTestId('planet-canvas').waitFor();
  await button('News TV').click();
  await button('Move receiver', tv).click();
  await expect(tv).toHaveAttribute('data-edge', 'left');
  await expect(tv).toContainText('No confirmed reports in range');
  await shot('02-empty');
  await button('Close TV', tv).click();
  await expect(button('News TV')).toBeFocused();
  expect(failures).toEqual([]);
});
