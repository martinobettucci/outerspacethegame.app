/** @verifies docs/BACKLOG.md#O6-37 | docs/OVERHAUL.md §O6.37 | docs/DESIGN_SYSTEM_APP.md §§5, 14.24 */
/** @spec docs/BACKLOG.md#O6-37 | docs/OVERHAUL.md §O6.37 | docs/DESIGN_SYSTEM_APP.md §§5, 14.24 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §14.79 | docs/MANUAL_PLAN.md §10.59 */
/** @verifies docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** A new Sovereign spends the ore of the first mine, reads the notice in both languages, then builds the mine. */
import { expect, test } from '@playwright/test';
import { openCard } from '../tests/lib';

test('A new Sovereign keeps enough ore for the first mine', async ({ page }, info) => {
  test.setTimeout(240_000);
  if (process.env.ATG_SMALL_VIEW === '1') await page.setViewportSize({ width: 1152, height: 720 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
  const enter = async (label: string, value: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await page.keyboard.type(value);
  };

  await page.goto('/');
  await button('No account? Awaken a new Sovereign').click();
  await enter('E-mail', 'first-mine-' + Date.now() + '@atg.local');
  await enter('Password', 'Mine-' + Date.now() + '-ore');
  await enter('Sovereign name', 'Prospector');
  await button('Awaken').click();
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 25_000 });

  await nav.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 30_000 });
  const hand = page.getByRole('region', { name: /^(Construction cards|Cartes de construction)$/ });
  const card = (name: RegExp) => hand.getByRole('article').filter({ hasText: name }).first();
  const depot = card(/^(depot|dépôt)/i);
  const mine = card(/^mine/i);
  const free = page.getByRole('button', { name: /^Tile \d+ — build / });
  /** Orders on the first free tile, then waits for the site to appear there. */
  const settle = async (site: RegExp) => {
    const label = (await free.first().getAttribute('aria-label'))!;
    await free.first().press('Enter');
    const tile = page.getByRole('button', { name: new RegExp('^' + label.split(' — ')[0] + ' — ') });
    await expect(tile).not.toHaveAccessibleName(/— build /, { timeout: 15_000 });
    await expect(tile).toHaveAccessibleName(site, { timeout: 15_000 });
  };
  const notice = depot.getByRole('note');

  // Two studies and a few depots bring the stock down, until the next one would delay the mine.
  const studies = hand.locator('article[data-state="unlockable"]').filter({ hasText: /\dOre/ });
  for (const step of ['first', 'second']) {
    const left = await studies.count();
    await openCard(studies.last());
    await shot('01-study-' + step);
    await studies.last().getByRole('button', { name: /^Unlock/ }).click();
    await expect(studies).toHaveCount(left - 1);
  }
  // Depots of 10 T could end on 8 or 9 T, still enough for the mine. The probe pad breaks that series.
  const stock = page.getByRole('button', { name: /^Ore .* T / }).locator('strong');
  const reading = await stock.innerText();
  if (parseInt(reading, 10) % 10 >= 8) {
    const pad = card(/^probe pad/);
    await openCard(pad);
    await pad.getByRole('button', { name: 'Place', exact: true }).click();
    await expect(stock).not.toHaveText(reading, { timeout: 15_000 });
  }
  let placed = 0;
  for (; placed < 8; placed++) {
    await openCard(depot);
    if (await notice.isVisible()) break;
    await depot.getByRole('button', { name: 'Place', exact: true }).click();
    await settle(/depot/i);
  }
  await openCard(depot);
  await expect(notice).toHaveText(/^Leaves [\d.]+ T of ore\. The first ore mine costs 8 T and would have to wait\.$/);
  await expect(depot.getByRole('button', { name: 'Place', exact: true })).toBeEnabled();
  console.log('After', placed, 'depots:', await notice.innerText());
  await shot('02-notice-en');

  const language = async (settings: string, choice: string) => {
    await button(settings).click();
    await page.getByRole('radio', { name: choice, exact: true }).click();
    await page.keyboard.press('Escape');
  };
  await language('Bridge settings', 'Français');
  await openCard(depot);
  await expect(notice).toHaveText(/^Laisse [\d,]+ T de minerai\. La première mine de minerai coûte 8 T et devrait attendre\.$/);
  console.log(await notice.innerText());
  await shot('03-notice-fr');
  await language('Réglages de passerelle', 'English');

  // The mine itself carries no notice. Once it is under way, neither does the depot.
  await openCard(mine);
  await expect(mine.getByRole('note')).toHaveCount(0);
  await mine.getByRole('button', { name: 'Place', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Extract ore/ }).click();
  await settle(/mine/i);
  await openCard(depot);
  await expect(notice).toHaveCount(0);
  await shot('04-mine-under-way');
  expect(errors).toEqual([]);
});
