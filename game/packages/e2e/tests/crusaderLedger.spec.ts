/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 | docs/DESIGN_SYSTEM_APP.md §14.129 | docs/MANUAL_PLAN.md §10.114 */
/**
 * Technical proof on a fixture carrier (/test/spawn-crusader). An order that
 * lacks a material stays in the ledger, which is then read at the four sizes,
 * and another captain receives nothing of it by direct request.
 */
import { devices, expect, test, type Page } from '@playwright/test';
import { E2E_PASSWORD, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { openTab } from '../proof/shipTabs.js';

const runId = Date.now().toString(36);
const phones = ['Pixel 7', 'Pixel 7 landscape'].map((name) => {
  const { defaultBrowserType: _, ...device } = devices[name]!;
  return { name: name.endsWith('landscape') ? 'phone-landscape' : 'phone-portrait', device };
});

async function openShip(page: Page, id: string) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Galaxy' }).click();
  const panel = page.getByRole('complementary', { name: 'Ark Royal' });
  await expect(async () => {
    await page.locator('select').filter({ has: page.locator(`option[value="ship:${id}"]`) }).first().selectOption('ship:' + id);
    await expect(panel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  await openTab(panel, 'Systems');
  return panel.getByRole('region', { name: 'Crusader — flying colony' });
}

async function read(page: Page, id: string, size: string) {
  const colony = await openShip(page, id);
  const ledger = colony.getByTestId('net-production');
  const row = ledger.locator('li[data-resource="steel_h"] > .ledger-row');
  await row.scrollIntoViewIfNeeded();
  await row.click();
  const detail = ledger.locator('li[data-resource="steel_h"]').getByTestId('resource-breakdown');
  await expect(detail.locator('[data-source="order"]')).toContainText('Waiting for materials');
  await expect(ledger.locator('[data-source="other"]')).toHaveCount(0);
  await detail.scrollIntoViewIfNeeded();
  await shot(page, `cru-ledger-${size}`);
  // Nothing runs off the panel, and every figure stays inside its row.
  expect(await colony.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
  expect(await row.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
}

test('the stores of a Crusader, what takes from them, at four sizes', async ({ page, browser }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const email = pickEmailByDna(`e2e-crl-${runId}`, () => true, 0);
  const planetId = await registerSovereign(page, email, 'Purser', 'Civic');
  const spawn = await page.request.post('/api/test/spawn-crusader', { data: { planetId, name: 'Ark Royal' } });
  expect(spawn.ok()).toBe(true);
  const { crusaderId } = (await spawn.json()) as { crusaderId: string };
  // A large cargo hull asks for heavy steel, which this carrier does not hold.
  const order = await page.request.post(`/api/ships/${crusaderId}/build-ship`,
    { data: { category: 'cargo', size: 'l', name: 'Patient Keel', engine: 'cold' } });
  expect(order.ok()).toBe(true);

  await read(page, crusaderId, '1440');
  await page.setViewportSize({ width: 1152, height: 720 });
  await page.reload();
  await read(page, crusaderId, '1152');

  for (const { name, device } of phones) {
    const context = await browser.newContext({ ...device, baseURL: new URL(page.url()).origin });
    const hand = await context.newPage();
    hand.on('pageerror', (e) => errors.push(e.message));
    await hand.goto('/');
    await hand.getByLabel('E-mail').fill(email);
    await hand.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD);
    await hand.keyboard.press('Enter');
    await expect(hand.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 45_000 });
    await read(hand, crusaderId, name);
    await context.close();
  }

  const guest = await browser.newContext({ baseURL: new URL(page.url()).origin });
  const stranger = await guest.newPage();
  await registerSovereign(stranger, `e2e-crl-guest-${runId}@test.local`, 'Stranger');
  const theirs = await stranger.request.get('/api/fleet');
  expect(theirs.status()).toBe(200);
  expect(await theirs.text()).not.toMatch(/"ledger"|tPerDay|Patient Keel/);
  await guest.close();
  expect(errors).toEqual([]);
});
