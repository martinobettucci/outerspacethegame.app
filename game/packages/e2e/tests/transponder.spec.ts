/** @spec docs/BACKLOG.md#O2-50 | docs/DESIGN_SYSTEM_APP.md §14.133 */
/** @verifies docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.135 | docs/DESIGN_SYSTEM_APP.md §14.133 | docs/MANUAL_PLAN.md §10.116 */
/** A captain turns the transponder of a warship on from the ship, and a friend
 * reads it on the chart. The Crusader, its part and the voyage to the friend's
 * world are test fixtures; the contact, the switch and the chart are played. */
import { expect, test, type Page } from '@playwright/test';
import { E2E_PASSWORD, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { openTab } from '../proof/shipTabs.js';

const run = Date.now().toString(36);

const site = async (page: Page, path: string, data: object) => {
  const r = await page.request.post(path, { data });
  expect(r.ok(), await r.text()).toBe(true);
  return r.json();
};
const nav = (page: Page) => page.getByRole('navigation', { name: 'Main' });
async function login(page: Page, email: string) {
  await page.goto('/');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Enter the Silence' }).click();
  await expect(nav(page)).toBeVisible({ timeout: 30_000 });
}
async function leave(page: Page) {
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByLabel('E-mail')).toBeVisible();
}
async function galaxy(page: Page) {
  await nav(page).getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible({ timeout: 30_000 });
}

test('a friend sees the ship that carries a transponder turned on, and no longer once off', async ({ page }) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const friend = pickEmailByDna(`e2e-beacon-friend-${run}`, () => true, 0);
  const friendWorld = await registerSovereign(page, friend, 'Ansa');
  await leave(page);
  const captain = pickEmailByDna(`e2e-beacon-captain-${run}`, () => true, 0);
  const home = await registerSovereign(page, captain, 'Bobward');

  const { crusaderId } = (await site(page, '/api/test/spawn-crusader', { planetId: home, name: 'Ark Royal' })) as { crusaderId: string };
  await site(page, '/api/test/relocate-ship', { shipId: crusaderId, bodyId: home });
  await site(page, '/api/test/grant', { planetId: home, resource: 'steel_l', tons: 20 });
  await site(page, '/api/test/grant-item', { planetId: home, itemKey: 'beacon_transponder' });
  await site(page, `/api/ships/${crusaderId}/install`, { itemKey: 'beacon_transponder' });
  await expect.poll(async () => {
    const fleet = (await (await page.request.get('/api/fleet')).json()) as { ships: { id: string; accessories: string[] }[] };
    return fleet.ships.find((s) => s.id === crusaderId)?.accessories;
  }, { timeout: 120_000 }).toContain('beacon_transponder');

  // A hail needs a visible world: the hauler goes to look at the friend's.
  const fleet = (await (await page.request.get('/api/fleet')).json()) as { ships: { id: string; name: string }[] };
  await site(page, '/api/test/relocate-ship', { shipId: fleet.ships.find((s) => s.name === 'First hauler')!.id, bodyId: friendWorld });
  await site(page, '/api/pings', { bodyId: friendWorld });
  await leave(page);

  await login(page, friend);
  await nav(page).getByRole('button', { name: /^Comms/ }).click();
  await page.getByRole('button', { name: 'Ping back' }).first().click();
  await galaxy(page);
  const mark = page.getByRole('button', { name: /^Friend: Ark Royal, captain Bobward/ });
  await expect(mark).toHaveCount(0);
  await leave(page);

  await login(page, captain);
  await galaxy(page);
  const ark = page.getByRole('complementary', { name: 'Ark Royal' });
  await expect(async () => {
    await page.getByLabel('Galaxy contact index').selectOption(`ship:${crusaderId}`);
    await expect(ark).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  await openTab(ark, 'Systems');
  const lever = ark.getByRole('switch', { name: 'Show this ship' });
  await expect(lever).toHaveAttribute('aria-checked', 'false');
  await lever.focus();
  await page.keyboard.press('Space');
  await expect(lever).toHaveAttribute('aria-checked', 'true');
  await expect(ark.getByText(/On\. Your friends see this ship/)).toBeVisible();
  await shot(page, 'transponder-switch');
  await leave(page);

  await login(page, friend);
  await galaxy(page);
  await expect(mark).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('list', { name: 'Transponders' })).toBeVisible();
  // The ship is far from the friend's world: the contact index brings it into view.
  const card = page.getByRole('region', { name: 'Ark Royal' });
  await page.getByLabel('Galaxy contact index').selectOption(`beacon:${crusaderId}`);
  await expect(card).toBeVisible();
  await expect(mark).toBeInViewport();
  await card.getByRole('button').click();
  await expect(card).toHaveCount(0);
  await mark.focus();
  await page.keyboard.press('Enter');
  await expect(card).toContainText('Warship L');
  await expect(card).toContainText('Bobward');
  // The captain's world is not on the friend's chart: the point, never the name.
  await expect(card).not.toContainText('World');
  await page.waitForTimeout(1_500); // the chart has finished sliding
  await shot(page, 'transponder-chart');
  await leave(page);

  await login(page, captain);
  await galaxy(page);
  await expect(async () => {
    await page.getByLabel('Galaxy contact index').selectOption(`ship:${crusaderId}`);
    await expect(ark).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  await openTab(ark, 'Systems');
  await lever.click();
  await expect(lever).toHaveAttribute('aria-checked', 'false');
  await leave(page);

  await login(page, friend);
  const reading = page.waitForResponse((r) => r.url().endsWith('/api/galaxy') && r.ok());
  await galaxy(page);
  await reading;
  await expect(mark).toHaveCount(0);
  expect(errors).toEqual([]);
});
