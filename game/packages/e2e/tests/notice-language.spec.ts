/** @spec docs/BACKLOG.md#O1-113 | @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/MANUAL_PLAN.md §10.75 */
/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @verifies docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 | docs/MANUAL_PLAN.md §10.32 */
import { expect, test, type Page } from '@playwright/test';
import { collectClipping } from './clipping';
import { registerSovereign, selectFleetShip, shot } from './lib.js';
import { openTab } from '../proof/shipTabs.js';
import { overstateStore } from './overstateStore';
import { payWith, podTile } from '../proof/podBoard';

/** Use the visible language control and return to the same screen. */
async function speak(page: Page, lang: 'en' | 'fr') {
  await page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }).click();
  await page.getByRole('radio', { name: lang === 'fr' ? 'Français' : 'English', exact: true }).click();
  await expect(page.getByRole('navigation', { name: lang === 'fr' ? 'Navigation principale' : 'Main' })).toBeVisible();
  await page.keyboard.press('Escape');
}

test('a visible notice of the chart and of recruitment follows the bridge language', async ({ page }) => {
  await registerSovereign(page, `e2e-notice-${Date.now().toString(36)}@test.local`, 'Interpreter');
  const orders: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET' && r.url().includes('/api/')) orders.push(new URL(r.url()).pathname);
  });

  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await selectFleetShip(page, (ship) => ship.name === 'First hauler');
  const ship = page.getByRole('complementary', { name: 'First hauler' });
  await openTab(ship, 'Trade');
  await ship.getByRole('button', { name: 'Automatic orders', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Add order' }).click();
  await dialog.getByRole('button', { name: 'Review orders' }).click();
  await dialog.getByRole('button', { name: 'Save orders' }).click();
  const notice = page.locator('.galaxy-notice');
  await expect(notice).toHaveText('Automatic orders saved.');
  const shownAt = Date.now();
  expect(orders).toHaveLength(1);
  // The line enters from below. Measure it at rest, from the centre and lower edge of the chart:
  // the navigation rail has a different width in each language.
  const place = () =>
    notice.evaluate(async (node) => {
      await Promise.all(node.getAnimations().map((a) => a.finished));
      const box = node.getBoundingClientRect();
      const chart = (node as HTMLElement).offsetParent!.getBoundingClientRect();
      return [Math.round(Math.abs(box.x + box.width / 2 - chart.x - chart.width / 2)), Math.round(chart.bottom - box.bottom)];
    });
  const before = await place();
  // Keep the element itself: the switch must write into the same live region.
  const element = await notice.elementHandle();
  await speak(page, 'fr');
  await expect(notice).toHaveText('Ordres automatiques enregistrés.');
  expect(await notice.evaluate((node, first) => node === first, element)).toBe(true);
  expect(await place()).toEqual(before);
  const switchedAt = Date.now();
  await shot(page, 'notice-01-chart-fr');
  expect(await page.locator('body').evaluate(collectClipping)).toEqual([]);
  // The delay of 8.5 s runs from the order. A delay started again would end later than this limit.
  await expect(notice).toHaveCount(0, { timeout: 12_000 });
  expect(Date.now() - switchedAt).toBeLessThan(8_500);
  expect(Date.now() - shownAt).toBeGreaterThan(7_500);
  expect(orders).toHaveLength(1);
  await speak(page, 'en');

  // A real refusal of the service: this world holds none of the chosen resource.
  expect((await page.request.post('/api/test/age-account', { data: { days: 46 } })).ok()).toBe(true);
  await overstateStore(page, 'steel_h');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Market' }).click();
  const tab = (name: string) => page.getByRole('navigation', { name: 'Market' }).getByRole('button', { name });
  await expect(async () => {
    await tab('Census').click();
    await tab('Recruitment').click();
    await expect(podTile(page, 'steel_h')).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  await payWith(page, 'steel_h');
  await page.locator('.recruit-open').click();
  const refusal = page.locator('.ops-notice');
  // The price follows the supply of the whole universe, so another scenario can move it.
  const shortage = /^Recruitment refused — Not enough stock to open a pod \(0\/[\d.]+ T of heavy steel\)\.$/;
  await expect(refusal).toHaveText(shortage);
  const price = /\(0\/([\d.]+) T/.exec((await refusal.textContent())!)![1]!;
  const sent = orders.length;
  await speak(page, 'fr');
  // The service sent the key and the quantities. The sentence keeps them in French.
  const sameFigure = price.replace('.', ',');
  await expect(refusal).toHaveText(
    new RegExp(`^Recrutement refusé — Stock insuffisant pour ouvrir une capsule \\(0/${sameFigure}\\sT d’acier lourd\\)\\.$`, 'i'),
  );
  await shot(page, 'notice-02-recruit-fr');
  expect(await page.locator('body').evaluate(collectClipping)).toEqual([]);
  await speak(page, 'en');
  await expect(refusal).toHaveText(shortage);
  expect(orders).toHaveLength(sent);
});

test('a diplomatic question opens in the bridge language and Escape sends nothing', async ({ page }) => {
  await registerSovereign(page, `e2e-question-${Date.now().toString(36)}@test.local`, 'Interpreter');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Comms' }).click();
  await page.getByRole('tab', { name: /Access/ }).click();
  await page.getByRole('button', { name: 'Ports and services' }).click();
  const garrison = page.getByRole('checkbox', { name: /Allied garrison/ });
  const guard = page.getByRole('checkbox', { name: /Garnison alliée/ });
  const services = page.locator('form').filter({ has: garrison.or(guard) });
  const save = services.locator('button[type="submit"]');
  await garrison.check();
  await save.click();
  const notice = page.locator('.dip-notice');
  await expect(notice).toContainText('Guest services updated.');
  await speak(page, 'fr');
  await expect(notice).toContainText('Services aux visiteurs mis à jour.');

  const orders: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('/diplomacy/orders')) orders.push(r.url());
  });
  await guard.uncheck();
  await save.click();
  const question = page.getByRole('dialog', { name: 'Suspendre les déploiements alliés ?' });
  await expect(question).toContainText('Les unités de terrain alliées déjà présentes seront saisies');
  await expect(question).not.toContainText(/Existing|Suspend allied|impounded/);
  await shot(page, 'notice-03-question-fr');
  expect(await page.locator('body').evaluate(collectClipping)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(question).toHaveCount(0);
  expect(orders).toHaveLength(0);
  await save.click();
  await question.getByRole('button', { name: 'Suspendre les déploiements' }).click();
  await expect(question).toHaveCount(0);
  await expect(notice).toContainText('Services aux visiteurs mis à jour.');
  expect(orders).toHaveLength(1);
});
