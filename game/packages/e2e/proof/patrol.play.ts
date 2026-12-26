/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { expect, test } from '@playwright/test';
import { bridgeOrders } from './bridgeOrders';
import { openTab } from './shipTabs';
const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: compact ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: compact ? 'reduce' : 'no-preference' },
});
test('Sign a conditional patrol, resolve a fuel interlock and stop during the paid return flight', async ({
  page,
}, info) => {
  const { button, input, pick, key, wait, shot, login, select, open, stop, desk } = bridgeOrders(
    page,
    info,
  );
  await login('jump-17936@atg.local', 'OrbitStage-47');
  await select(/Warden/);
  const notice = page.locator('.galaxy-notice');
  const helm = (name: string) => page.getByRole('complementary', { name, exact: true });
  const shipName = 'Warden';
  await open();
  await button('Patrol', desk).click();
  const waypoint = desk.getByRole('searchbox');
  await input(waypoint, 'Draliv');
  await key('Enter');
  await input(waypoint, 'Ormir');
  await key('Enter');
  await input(waypoint, '');
  await key('Backspace');
  await button('7 game days', desk).click();
  await shot('15-cadence');
  await desk.getByText('Return fire only', { exact: true }).click();
  await desk.getByText('Departure checks').click();
  await shot('16-conditions');
  const rack = desk.locator('.condition-rack');
  await button('Fuel', rack).click();
  const entry = rack.getByRole('textbox').first();
  await input(entry, '100');
  await key('Enter');
  await button('Add a condition', rack).click();
  await button('Hull', rack).click();
  await shot('16b-hull');
  await button('Add a condition', rack).click();
  await key('Tab');
  await key('Escape');
  await expect(button('Add a condition', rack)).toBeFocused();
  await desk.getByText('Departure checks').click();
  await button('Review patrol', desk).click();
  await shot('17-reviewed');
  console.log('PATROL', (await desk.innerText()).slice(-800));
  await button('Sign programme', desk).click();
  await expect(button('Resume', desk)).toBeVisible({ timeout: 13500 });
  await shot('18-paused');
  console.log('PAUSE', (await desk.innerText()).slice(0, 1150));
  await key('Escape');
  await button('Log out').click();
  await expect(button('Enter the Silence')).toBeVisible();
  await login('jump-17936@atg.local', 'OrbitStage-47');
  await select(/Warden/);
  await open();
  await expect(button('Resume', desk)).toBeVisible();
  await expect(desk.getByText('Order suspended')).toBeVisible();
  await shot('19-recalled');
  await key('Escape');
  await select(/First hauler/);
  await openTab(page, 'Berth');
  const hose = page.getByRole('region', { name: 'Transfer fuel', exact: true });
  await pick(hose.getByLabel('To ship'), 'Warden');
  await input(hose.getByLabel('Units'), '2');
  await button('Transfer', hose).click();
  await expect(notice).toContainText('Fuel transferred.');
  await shot('20-fuel');
  await select(/Warden/);
  await open();
  await expect(button('Resume', desk)).toBeVisible();
  await shot('21-ready');
  await button('Resume', desk).click();
  await expect(desk.getByText(/Flight paid/).first()).toBeVisible({ timeout: 18500 });
  await shot('22-launch');
  await wait(1500);
  await shot('23-needle');
  console.log('RUN', (await desk.innerText()).slice(0, 825));
  await expect(desk.getByText('Leg 4 of 4')).toBeVisible({ timeout: 60000 });
  await shot('24-return');
  await stop();
  await expect(desk.getByText(/Wait until this ship/)).toBeVisible();
  await shot('25-stopped-in-transit');
  await key('Escape');
  await expect(desk).not.toBeVisible();
  await expect(button(/Flight programmes/)).toBeFocused();
  await shot('26-flight');
});
