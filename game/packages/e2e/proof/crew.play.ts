/** @spec docs/BACKLOG.md#O1-113 | @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–7 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @verifies docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
import { expect, test } from '@playwright/test';
import { openTab } from './shipTabs';

test.use({ viewport: { width: 1280, height: 800 } });
test('Reassign the original pilot, visit Recruitment and return to the same ship', async ({
  page,
}, info) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)'))
      failures.push(message.text());
  });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const key = (value: string) => page.keyboard.press(value);
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  const nav = page.getByRole('navigation', { name: 'Main' });
  const manifest = page.getByRole('button', { name: /Crew manifest/ });
  await page.goto('/');
  // Prepared `flight` career: storing needs a world with an active spaceport,
  // which a new Sovereign does not have yet. Prepare a new database per run.
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type('flight-2628@atg.local');
  await page.getByLabel('Password', { exact: true }).click();
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  await expect(nav).toBeVisible();

  await key('f');
  // In Fleet the crew is read on its tile; the key opens the roster.
  const aboard = page.getByRole('region', { name: 'Fleet telemetry' });
  await expect(aboard).toContainText(/1 \/ 1 aboard/);
  await manifest.click();
  const ready = page.getByText('All stations staffed');
  await expect(ready).toBeVisible();
  await shot('01-assigned');
  await key('Escape');
  await expect(manifest).toBeFocused();
  await button('Command ship').click();
  const deck = page.getByRole('complementary', { name: 'First hauler' });
  await openTab(deck, 'Berth');
  await deck.getByRole('button', { name: 'Warehouse', exact: true }).click();
  // The stored ship stays on its berth, where it is retrieved; its crew is read under Flight.
  await expect(deck.getByRole('button', { name: 'Retrieve', exact: true })).toBeVisible();
  await openTab(deck, 'Flight');
  await expect(manifest).toContainText('0/1');
  await manifest.click();
  const dialog = page.getByRole('dialog', { name: /Crew manifest/ });
  const pilot = dialog.getByRole('button', { name: /pilot/i });
  await expect(pilot).toBeVisible();
  await expect(button('Assign crew')).toBeDisabled();
  await pilot.click();
  const tag = await pilot.getByText(/^#[0-9A-F]{6}$/).innerText();
  await shot('02-confirm');
  await key('Tab');
  await key('Tab');
  await expect(button('Assign crew')).toBeFocused();
  await key('Enter');
  await expect(ready).toBeVisible();
  await shot('03-on-duty');
  await dialog.getByRole('button', { name: 'Recruitment' }).click();
  await expect(button('Return to ship')).toBeVisible();
  // The career's account is months old: no age lock. The list of prices shows
  // that the reading arrived. The lock itself is proved with a new account
  // (tests/pods.spec.ts, proof/recruitmentClock.play.ts).
  await expect(page.getByRole('radiogroup', { name: 'Pay with' })).toBeVisible();
  await expect(page.getByTestId('recruit-age-lock')).toHaveCount(0);
  await shot('04-recruitment');
  await button('Return to ship').click();
  await expect(aboard).toContainText(/1 \/ 1 aboard/);
  await expect(manifest).toBeVisible();
  await shot('05-return');
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expect(nav).toBeVisible();
  await key('f');
  await manifest.click();
  await expect(ready).toBeVisible();
  await expect(dialog.getByText(tag, { exact: true })).toBeVisible();
  await shot('06-after-reload');
  expect(failures).toEqual([]);
});
