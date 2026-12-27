/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/OVERHAUL.md §O6.41 */
/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
import { expect, test } from '@playwright/test';
import { bridgeOrders } from './bridgeOrders.js';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';

/** Use prepareCareer.ts salvage on a fresh development database.
 * The clock at ×1200 leaves six seconds to withdraw the first claim.
 * bridgeOrders.login starts at / and types the local demonstration identity. */
test('Read the dump record, add a second name, withdraw a claim and recover the same wreck', async ({ page }, info) => {
  const { button, key, pick, shot, login } = bridgeOrders(page, info);
  test.setTimeout(780_000);
  await login('exchange-176@atg.local', 'OrbitStage-47');
  // Use the ordinary commerce settlement. Its level-two instrument cannot
  // identify the dumper until the player pays for the final upgrade.
  const index = page.getByRole('combobox', { name: 'Galaxy contact index' });
  const watch = page.getByRole('complementary', { name: 'Recovery watch' });
  const helm = page.getByRole('complementary', { name: 'First hauler', exact: true });
  const notice = page.locator('.galaxy-notice');
  await pick(index, 'Debris');
  await expect(watch).toContainText('Debris field');
  await expect(watch).not.toContainText('Dumped by');
  await shot('00-ordinary-sight');
  await button('Close recovery watch').click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets' })
    .getByRole('button').first().click();
  const dish = button(/^Tile .*telescope L2/i);
  await expect(dish).toBeVisible({ timeout: 20_000 });
  // Tab through the real keyboard tile targets. Their plate lights up on focus.
  for (let step = 0; step < 100 && !(await dish.and(page.locator(':focus-visible')).count()); ++step) {
    await key('Tab');
  }
  await expect(dish).toBeFocused();
  await key('Enter');
  const station = page.getByRole('region', { name: 'Building settings' });
  await button('Level up → L3', station).click();
  await confirmSpend(page);
  await expect(button(/^Tile .*telescope L3/i)).toBeVisible({ timeout: 300_000 });
  await expect(station.locator('.ls-status-pill').first()).toHaveText('active', { timeout: 120_000 });
  await shot('00-upgraded');
  await button('Galaxy').click();
  await pick(index, 'Debris');
  await expect(watch).toContainText('Dumped by');
  await expect(watch).toContainText('Outbound');
  await expect(watch).not.toContainText('Portmaster');
  await shot('01-first-contributor');
  await button('Close recovery watch').click();

  await button('Fleet').click();
  const roster = page.getByRole('complementary', { name: 'Fleet roster' });
  const haulers = button(/First hauler/, roster);
  await expect(haulers).toHaveCount(1);
  await haulers.click();
  await button('Command ship').click();
  await openTab(helm, 'Hold');
  await button('Load', helm).click();
  await expect(notice).toContainText('Cargo transferred.');
  await expect(helm).toContainText(/ore · 1\.0/);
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
  await openTab(helm, 'Hold');
  await button('Dump', helm).click();
  await confirmSpend(page);
  await expect(notice).toContainText('Cargo jettisoned');
  await openTab(helm, 'Systems');
  await expect(helm).toContainText('Outbound');
  await expect(helm).toContainText('Portmaster');
  await expect(claim).toContainText('Reviewed signal');
  await shot('04-both-contributors');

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
