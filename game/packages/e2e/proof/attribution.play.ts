/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/OVERHAUL.md §O6.41 */
/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
import { expect, test } from '@playwright/test';
import { bridgeOrders } from './bridgeOrders.js';
import { openTab } from './shipTabs';

/** Use prepareCareer.ts salvage on a fresh development database.
 * The clock at ×1200 leaves six seconds to withdraw the first claim.
 * bridgeOrders.login starts at / and types the local demonstration identity. */
test('Read a debris field without any name, withdraw a claim and recover the same wreck', async ({ page }, info) => {
  const { button, key, pick, shot, login } = bridgeOrders(page, info);
  test.setTimeout(780_000);
  await login('exchange-176@atg.local', 'OrbitStage-47');
  const index = page.getByRole('combobox', { name: 'Galaxy contact index' });
  const watch = page.getByRole('complementary', { name: 'Recovery watch' });
  const helm = page.getByRole('complementary', { name: 'First hauler', exact: true });
  const notice = page.locator('.galaxy-notice');
  await pick(index, 'Debris');
  await expect(watch).toContainText('Debris field');
  // A field comes from a battle. The card names nobody.
  await expect(watch).not.toContainText(/Dumped by|Outbound/);
  await shot('00-field');
  await button('Close recovery watch').click();

  await button('Fleet').click();
  const roster = page.getByRole('complementary', { name: 'Fleet roster' });
  const haulers = button(/First hauler/, roster);
  await expect(haulers).toHaveCount(1);
  await haulers.click();
  await button('Command ship').click();
  await button('Close ship').click();

  await pick(index, 'First hauler');
  await expect(watch).toContainText('Distress beacon');
  await expect(watch).toContainText('Claim rig');
  await button('Review approach').click();
  await expect(page.getByRole('dialog', { name: 'Review course' })).toContainText(/wreck/i);
  await shot('02-approach');
  await button('Launch').click();
  await expect(notice).toContainText('Course plotted.');
  await shot('03-under-way');
  const claim = button(/^Claim First hauler/, helm);
  await openTab(helm, 'Systems', { timeout: 380_000 });
  await expect(claim).toBeVisible({ timeout: 380_000 });
  await expect(claim).toContainText('Reviewed signal');
  await shot('04-at-the-wreck');

  await claim.click();
  const cancel = button('Cancel claim', helm);
  await expect(cancel).toBeVisible();
  // Check before the click. Playwright scrolls clipped controls into view.
  await expect(cancel).toBeInViewport({ ratio: 0.99, timeout: 1_500 });
  await expect(helm).toContainText('UTC');
  await shot('05-claim-clock');
  await cancel.click();
  await expect(notice).toContainText('Claim cancelled.');
  await expect(cancel).toHaveCount(0);
  await expect(claim).toBeEnabled();
  await shot('06-free-again');
  await claim.click();
  await expect(helm).toContainText('Claiming');
  await expect(notice).toContainText('Recovered hull added to fleet', { timeout: 35_000 });
  await expect(cancel).toHaveCount(0);
  await expect(claim).toHaveCount(0);
  await shot('07-recovery');
  await button('Fleet').click();
  await expect(haulers).toHaveCount(2);
  await shot('08-two-hulls');
});
