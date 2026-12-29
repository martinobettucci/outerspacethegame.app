/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/MANUAL_PLAN.md §5 */
import { expect, test } from '@playwright/test';
import { wheelTo } from './wheelTo';
import { confirmSpend } from './confirmUnlock';
import { blockOf, openBlock } from '../tests/panelBlocks';

/** Prepared `flight` career. Only the rendered controls, mouse and keyboard. */
test('Compare engines at the yard, retool it, lay a keel and read the effect before launch', async ({ page }, info) => {
  test.setTimeout(500_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const key = (name: string) => page.keyboard.press(name);
  const button = (name: string | RegExp, within: { getByRole: typeof page.getByRole } = page) =>
    within.getByRole('button', { name, exact: true });
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
  const enter = async (label: string, value: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(value);
  };
  await page.goto('/');
  await enter('E-mail', 'flight-2628@atg.local');
  await enter('Password', 'OrbitStage-47');
  await key('Enter');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav).toBeVisible();
  await nav.getByRole('group', { name: 'Planets' }).getByRole('button').first().click();
  const site = page.getByRole('button', { name: /Tile .*shipyard/i });
  await site.waitFor();
  await page.waitForTimeout(2500);
  const openYard = async () => {
    for (let i = 0; i < 90 && !(await site.and(page.locator(':focus')).count()); i++) await key('Tab');
    await expect(site).toBeFocused();
    await key('Enter');
  };
  await openYard();
  const yard = await openBlock(page, 'hulls');
  const table = yard.getByRole('table', { name: 'Engine comparison for this hull' });
  await expect(table).toBeVisible();
  await expect(table.getByRole('row')).toHaveCount(4);
  await wheelTo(table);
  const current = table.locator('tr[aria-current=true]');
  await expect(current).toContainText('fitted by this yard');
  const before = await current.innerText();
  console.log('Yard', (await table.innerText()).replace(/\s+/g, ' '));
  await shot('01-yard-comparison');

  const refit = await openBlock(page, 'change');
  const list = refit.getByLabel('Engine fitted here');
  await expect(button('Retool', refit)).toBeDisabled();
  const fitted = await list.inputValue();
  const other = fitted === 'gas' ? 'hot' : 'gas';
  await list.click();
  await page.keyboard.type(other);
  await key('Enter');
  await expect(list).toHaveValue(other);
  await button('Retool', refit).click();
  await confirmSpend(page);
  await shot('02-retooling');
  await expect(async () => {
    if (!(await table.isVisible())) {
      if (!(await blockOf(page, 'hulls').isVisible())) await openYard();
      await openBlock(page, 'hulls');
    }
    await expect(current).toContainText(other, { timeout: 2_000 });
  }).toPass({ timeout: 120_000 });
  expect(await current.innerText()).not.toBe(before);
  await wheelTo(table);
  await shot('03-new-tooling');
  await enter('Ship name', 'Comparand');
  await button('Lay the keel', yard).click();
  await confirmSpend(page);
  await expect(page.getByRole('region', { name: 'Hull · Comparand' })).toBeVisible();
  await shot('04-keel');
  await key('Escape');

  await button('Fleet', nav).click();
  await page.getByRole('button', { name: /First hauler/i }).click();
  await button('Command ship').click();
  await button('Send ship').click();
  for (let i = 0; i < 12; i++) await key('ArrowDown');
  await key('Enter');
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review).toContainText('Engine effect');
  await expect(review.getByText('Engine effect', { exact: true }).locator('+ dd')).toContainText(fitted);
  console.log('Review', (await review.innerText()).replace(/\s+/g, ' '));
  await shot('05-review');
  await key('Escape');
  await key('Escape');

  // The ship built after the retooling carries the new engine.
  await button('Fleet', nav).click();
  const built = page.getByRole('button', { name: /Comparand/i });
  await expect(built).toBeVisible({ timeout: 120_000 });
  await built.click();
  await shot('06-new-hull');

  await nav.getByRole('button', { name: 'Codex' }).click();
  const reader = page.getByRole('dialog', { name: 'Codex', exact: true });
  await button('Flight & settlement', reader).click();
  const heading = reader.getByRole('heading', { name: 'Engine and fuel' });
  await reader.getByRole('article').hover();
  await expect(async () => {
    await page.mouse.wheel(0, 240);
    await expect(heading).toBeInViewport({ timeout: 700 });
  }).toPass({ timeout: 20_000 });
  await shot('07-codex');
  await key('Escape');

  // The same yard in French on a compact screen.
  await page.setViewportSize({ width: 1152, height: 720 });
  await page.getByRole('button', { name: 'Bridge settings', exact: true }).click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await key('Escape');
  await page.getByRole('navigation').getByRole('group', { name: 'Planètes' }).getByRole('button').first().click();
  const chantier = page.getByRole('button', { name: /chantier naval/i }).first();
  await chantier.waitFor();
  for (let i = 0; i < 90 && !(await chantier.and(page.locator(':focus')).count()); i++) await key('Tab');
  await key('Enter');
  await openBlock(page, 'hulls');
  const comparaison = page.getByRole('table', { name: 'Comparaison des moteurs pour cette coque' });
  await expect(comparaison).toContainText('monté par ce chantier');
  await wheelTo(comparaison);
  await shot('08-chantier');
  expect(errors).toEqual([]);
});
