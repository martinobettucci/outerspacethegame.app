/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { expect, test } from '@playwright/test';
import { bridgeOrders } from './bridgeOrders';
const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: compact ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: compact ? 'reduce' : 'no-preference' },
});
test('Compare a gate circuit, trade, audit all fourteen services and retain the receipts after Stop', async ({
  page,
}, info) => {
  const { button, input, pick, key, wait, shot, login, select, open, stop, desk } = bridgeOrders(
    page,
    info,
  );
  await login('atlas-30476766@atg.local', 'OrbitStage-47');
  await select(/First hauler/i);
  await open();
  await button('Trade circuit', desk).click();
  const trade = (label: string) => desk.getByLabel(label, { exact: true });
  await pick(trade('Trading port'), 'Rysh');
  await input(trade('Days between departures'), '30');
  await pick(trade('Cargo to sell'), 'Water');
  await input(trade('Tonnes to sell per voyage'), '1');
  await input(trade('Stock to keep at home'), '5');
  await input(trade('Minimum sale price per tonne'), '0.4');
  await shot('16-out');
  await pick(trade('Cargo to buy'), 'Carbon');
  await input(trade('Tonnes to buy per voyage'), '1');
  await input(trade('Maximum purchase price per tonne'), '0.35');
  await shot('17-back');
  await desk.getByRole('radio', { name: /Kepler Reach/ }).click();
  const threshold = desk.getByRole('slider', { name: 'Refuel when the tank falls below' });
  await threshold.click();
  await key('Home');
  await key('PageUp');
  await key('ArrowRight');
  await expect(threshold).toHaveValue('11');
  await shot('18-route');
  await button('Review the order', desk).click();
  await shot('19-check');
  console.log('COURSE', (await desk.innerText()).slice(-1340));
  const sign = button('Sign programme', desk);
  await expect(sign).toBeEnabled();
  const table = desk.locator('.endurance-root summary');
  if (await table.count()) {
    await table.click();
    await shot('20-budget');
    await table.click();
  }
  await sign.click();
  await expect(button('Stop', desk)).toBeVisible();
  await shot('21-tape');
  await wait(2150);
  await shot('22-next');
  await expect(desk.getByText(/1 completed circuit|Order suspended/).first()).toBeVisible({
    timeout: 95000,
  });
  await shot('23-ledger');
  await expect(desk.getByText('1 completed circuit')).toBeVisible();
  await key('Escape');
  await expect(desk).not.toBeVisible();
  await button('Log out').click();
  await expect(button('Enter the Silence')).toBeVisible();
  await login('atlas-30476766@atg.local', 'OrbitStage-47');
  await select(/First hauler/i);
  await open();
  const summary = desk.locator('.fd-roll summary').filter({ hasText: 'Last circuit' });
  await expect(summary).toBeVisible();
  await button('Review', desk).click();
  await key('Tab');
  await expect(summary).toBeFocused();
  await key('Tab');
  await expect(button('Switch to French', desk)).toBeFocused();
  await key('Shift+Tab');
  await expect(summary).toBeFocused();
  await key('Enter');
  const restored = desk.locator('.fd-roll[open]');
  await expect(restored.locator('li')).toHaveCount(14);
  await shot('24-deposit');
  console.log('SLIPS', await restored.innerText());
  await expect(restored).toContainText('Sold 1 T Water · received 0.5 T Fuel cells');
  await expect(restored).toContainText('Spent 0.25 T Fuel cells · received 1 T Carbon');
  await expect(restored).toContainText('Returned 0.25 T of unspent cells');
  await expect(restored.getByText(/Crossed gate · free/)).toHaveCount(2);
  await expect(restored.getByText(/Flight paid/)).toHaveCount(2);
  const rect = (await restored.boundingBox())!;
  await page.mouse.move(rect.x + rect.width / 2, rect.y + Math.min(120, rect.height / 2));
  await page.mouse.wheel(0, 395);
  await shot('25-bank');
  await stop();
  const closed = desk.locator('.fd-closed');
  await expect(closed.getByText('Closed tape')).toBeVisible();
  await closed.locator('summary').click();
  await expect(closed.locator('li')).toHaveCount(14);
  await expect(closed.getByText(/Crossed gate · free/)).toHaveCount(2);
  await shot('25-closed');
  await key('Escape');
  await expect(desk).not.toBeVisible();
  await expect(button(/Flight programmes/)).toBeFocused();
  await shot('26-release');
});
