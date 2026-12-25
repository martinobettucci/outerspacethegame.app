/** @verifies docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
import { expect, test } from '@playwright/test';
import { openTab } from './shipTabs';
test.use({ viewport: { width: 1440, height: 900 } });
test('Choose the second of two identically named derelicts by the signal on the bridge', async ({
  page,
}, info) => {
  test.setTimeout(375000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const key = (value: string) => page.keyboard.press(value);
  const button = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' });
  async function shot(name: string) {
    await page.waitForTimeout(360);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
    expect(errors).toEqual([]);
  }
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type('exchange-176@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await key('g');
  const index = page.getByRole('combobox', { name: 'Galaxy contact index' });
  const wreck = index.getByRole('option', { name: /First hauler.*†/ });
  await expect(wreck).toHaveCount(2);
  await index.click();
  await page.keyboard.type('First hauler');
  await key('Enter');
  const watch = page.getByRole('complementary', { name: 'Recovery watch' });
  const code = (await watch.locator('.watch-ident span').innerText()).split(' · ').pop()!;
  const other = (await wreck.allTextContents())
    .map((s) => s.split(' · ').pop()!.trim())
    .find((t) => t !== code);
  expect(other).toMatch(/^[A-F0-9]{6,}$/);
  await shot('01-signals');
  await key('Escape');
  await expect(watch).toHaveCount(0);
  async function pointAt(tag: string) {
    const target = page.getByRole('img', { name: 'Wreck ' + tag, exact: true });
    await expect(target).toBeVisible();
    const box = await target.boundingBox();
    if (!box) throw Error('Missing mark ' + tag);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, r: box.width / 2 };
  }
  const a = await pointAt(code),
    b = await pointAt(other!);
  expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r);
  await page.mouse.click(b.x, b.y);
  await expect(watch.locator('.watch-ident')).toContainText(other!);
  await shot('01a-second');
  await key('Escape');
  await expect(watch).toHaveCount(0);
  const c = await pointAt(code);
  await page.mouse.click(c.x, c.y);
  await expect(watch.locator('.watch-ident')).toContainText(code);
  await shot('01b-first');
  await button('Review approach').click();
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review).toContainText(code);
  await button('Launch').click();
  await expect(page.locator('.galaxy-notice')).toContainText('Course plotted.');
  await shot('02-approach');
  const choices = button(/^Claim First hauler/);
  await openTab(page, 'Systems', { timeout: 300_000 });
  await expect(choices).toHaveCount(2, { timeout: 300000 });
  await expect(choices.first()).toContainText(code);
  await expect(choices.first()).toContainText('Reviewed signal');
  await expect(choices.first()).toContainText('0.00 pc');
  await expect(choices.last()).toContainText(other!);
  await expect(choices.last()).toContainText('0.55 pc');
  await choices.first().hover();
  await shot('03-candidates');
  await choices.last().click();
  await expect(page.locator('.galaxy-notice')).toContainText('Claim under way');
  await expect(page.getByRole('complementary', { name: 'First hauler' })).toContainText('Claiming');
  await shot('04-second-line');
  await expect(wreck).toHaveCount(1, { timeout: 30000 });
  await expect(wreck).toContainText(code);
  await expect(
    index.getByRole('option', { name: new RegExp('First hauler .*' + other, 'i') }),
  ).toHaveCount(1);
  await shot('05-left-behind');
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await expect(index).toBeVisible();
  await expect(wreck).toHaveCount(1);
  await expect(wreck).toContainText(code);
  await button('Fleet').click();
  const roster = page.getByRole('complementary', { name: 'Fleet roster' });
  await expect(roster.getByRole('button', { name: /First hauler/ })).toHaveCount(2);
  await page.getByRole('searchbox', { name: 'Filter fleet' }).click();
  await page.keyboard.type(other!);
  const found = roster.getByRole('button', { name: /First hauler/ });
  await expect(found).toHaveCount(1);
  await found.click();
  await expect(page.getByRole('region', { name: 'Fleet telemetry' })).toContainText(other!);
  await shot('06-identification');
});
