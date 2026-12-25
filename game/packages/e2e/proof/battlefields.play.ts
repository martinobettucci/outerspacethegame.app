/** @spec docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §10.91 | docs/DAT.md §14.91 */
/** @verifies docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §10.91 | docs/DAT.md §14.91 */
/** Career `damage battery`, TIME_SCALE=3: Comet Watch, sent by Ornev, hovers
 * over Velix, which owns a light turret and the fighter Polar Guard. Give each
 * test a copy of the prepared database. The landing also needs the fixture of
 * docs/DAT.md §14.91: Comet Watch down and a ground tank in place. Both
 * captains watch the same fight, each on their own bridge. */
import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import { monitorIsClear } from '../tests/monitorLayout';
import { board, order, reach, screen, secondBridge, sight, t, type Bridge } from './conquestBridge';

test.use(screen);
const names = {
  orbit: t('Orbit', 'Orbite'),
  hover: t('Hover', 'Survol'),
  landing: t('Landing zone', 'Zone d’atterrissage'),
};
type Range = keyof typeof names;
const turret = t('Light turret', 'Tourelle légère'), tank = t('Ground tank', 'Char terrestre');
const optics = (b: Bridge) => b.page.locator('.fleet-optics');
const row = (b: Bridge, name: string) => b.page.locator('.fw-hull').filter({ hasText: name });

async function captains(page: Page, browser: Browser, info: TestInfo) {
  const errors: string[] = [];
  const host = await board(page, info, 'combat-1288', errors);
  const visitor = await secondBridge(browser, info, 'flight-2628', errors);
  return { host, visitor, errors };
}

/** Choose a gun of the garrison, then its visitor, and open fire. */
async function fire(b: Bridge, gun: string) {
  await b.press(b.button(t('Defense', 'Défense'), b.nav));
  const deck = b.page.getByRole('region', { name: t('Defense', 'Défense'), exact: true });
  await b.press(b.button(t(/^Garrison/, /^Garnison/), deck).first());
  await reach(b, deck.locator('.def-choice').filter({ hasText: gun }).first());
  const visitor = deck.locator('.def-choice').filter({ hasText: 'Comet Watch' });
  if (await visitor.count()) await reach(b, visitor.first());
  await order(b, t('Fire from ground', 'Tir depuis le sol'), 'order');
}

/** Read the fight on the monitor, small then enlarged. */
async function look(b: Bridge, range: Range, tags: string[], label: string) {
  if (!(await b.page.locator('.fw-glass').isVisible())) {
    await b.press(b.button(t('Defense', 'Défense'), b.nav));
    await b.press(b.button(t(/^Battles/, /^Combats/)).first());
  }
  await expect(optics(b)).toHaveAttribute('data-theater', range, { timeout: 45_000 });
  await expect(optics(b).locator('.fleet-optics-range')).toHaveText(names[range] + '· Velix');
  await expect(optics(b).locator('.fleet-optics-off')).toHaveCount(0);
  await expect.poll(async () => (await b.page.locator('.fleet-optics-tags > span').allInnerTexts()).sort()).toEqual(tags);
  await b.page.waitForTimeout(1500);
  await monitorIsClear(b.page);
  await b.shot(label);
  await b.press(b.button(t('Enlarge monitor', 'Agrandir le moniteur')));
  await expect(b.page.getByRole('dialog')).toBeVisible();
  await b.page.waitForTimeout(1200);
  await monitorIsClear(b.page);
  await b.shot(label + '-large');
  await b.page.keyboard.press('Escape');
  await expect(b.page.getByRole('dialog')).toHaveCount(0);
  // One bridge moves at a time: two at once is too much for a software renderer.
  await b.press(b.button(t('Still', 'Fixe')));
  await expect(b.button(t('Still', 'Fixe'))).toHaveAttribute('aria-pressed', 'true');
}

test('orbit: a duel takes place above the curve of the world, for both captains', async ({ page, browser }, info) => {
  test.setTimeout(240_000);
  const { host, visitor, errors } = await captains(page, browser, info);
  await sight(host, 'Polar Guard', 'Comet Watch');
  await order(host, t('Engage', 'Engager'), 'order');
  await look(host, 'orbit', ['A1', 'B1'], 'orbit-host');
  await look(visitor, 'orbit', ['A1', 'B1'], 'orbit-visitor');
  expect(errors).toEqual([]);
});

test('hover: the whole colony and its turret face the ship, for both captains', async ({ page, browser }, info) => {
  test.setTimeout(240_000);
  const { host, visitor, errors } = await captains(page, browser, info);
  await fire(host, turret);
  await look(host, 'hover', ['B1', 'G1'], 'hover-host');
  await look(visitor, 'hover', ['A1', 'G'], 'hover-visitor');
  // The camera answers the keyboard and the reset key.
  const lens = optics(host).locator('canvas');
  await host.press(lens);
  for (const key of ['q', 'PageUp', '+']) await host.page.keyboard.press(key);
  await host.shot('hover-turned');
  await host.page.keyboard.press('0');
  expect(errors).toEqual([]);
});

test('landing: the view comes down to the tank and the hull, for both captains', async ({ page, browser }, info) => {
  test.setTimeout(240_000);
  const { host, visitor, errors } = await captains(page, browser, info);
  await fire(host, tank);
  const seat = async (name: string) =>
    (await row(host, name).locator('.fw-icon b').innerText()).trim();
  // Three volleys sink the hull: go straight to the fight.
  await host.press(host.button(t(/^Battles/, /^Combats/)).first());
  await expect(row(host, tank)).toBeVisible({ timeout: 20_000 });
  const [gun, idle] = [await seat(tank), await seat(turret)];
  await look(host, 'landing', ['B1', gun], 'landing-host');
  await look(visitor, 'landing', ['A1', 'G'], 'landing-visitor');
  // The turret cannot aim at the ground. Its row names its field and opens it.
  await expect(row(host, turret)).toContainText(names.hover);
  await host.press(row(host, turret));
  await expect(optics(host)).toHaveAttribute('data-theater', 'hover');
  await expect.poll(() => host.page.locator('.fleet-optics-tags > span').allInnerTexts()).toEqual([idle]);
  await expect(row(host, 'Comet Watch')).toContainText(names.landing);
  await host.shot('other-field');
  await host.press(row(host, tank));
  await expect(optics(host)).toHaveAttribute('data-theater', 'landing');
  expect(errors).toEqual([]);
});
