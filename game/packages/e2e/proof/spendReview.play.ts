/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 */
/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 | docs/MANUAL_PLAN.md §10.121 */
/** @verifies docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
/**
 * A new Sovereign reads what an order costs before anything is paid: placement,
 * level up from the colony list and from the panel, demolition. Cancel orders
 * nothing, a double click orders once, and the works take their goods as they go. Then the same reviews on a phone, with the
 * finger, in French.
 */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { blockOf, openBlock } from '../tests/panelBlocks';

const NAV = /^(Main|Navigation principale)$/;
const HAND = /^(Construction cards|Cartes de construction)$/;

async function enterColony(page: Page) {
  const nav = page.getByRole('navigation', { name: NAV });
  await expect(nav).toBeVisible({ timeout: 30_000 });
  await nav.getByRole('group', { name: /^(Planets|Planètes)$/ }).getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 30_000 });
}

/** Types as a player does: a click in the field, then the keys. */
async function write(page: Page, label: string, value: string) {
  await page.getByLabel(label, { exact: true }).click();
  await page.keyboard.type(value);
}

test('Every spending asks first, at a desk and on a phone', async ({ page, browser }, info) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const small = process.env.ATG_SMALL_VIEW === '1';
  if (small) await page.setViewportSize({ width: 1152, height: 720 });
  const tag = small ? '1152' : '1440';
  const shot = (target: Page, name: string) =>
    target.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  const email = 'spend-' + Date.now() + '@atg.local';
  const password = 'Spend-' + Date.now() + '-ore';

  await page.goto('/');
  await page.getByRole('button', { name: 'No account? Awaken a new Sovereign' }).click();
  await write(page, 'E-mail', email);
  await write(page, 'Password', password);
  await write(page, 'Sovereign name', 'Assessor');
  await page.getByRole('button', { name: 'Awaken', exact: true }).click();
  await enterColony(page);

  const review = page.getByTestId('spend-review');
  const pay = review.locator('.unlock-confirm');
  const cancel = review.locator('.unlock-cancel');
  const hand = page.getByRole('region', { name: HAND });
  const card = (name: RegExp) => hand.getByRole('article').filter({ hasText: name }).first();
  const reveal = async (target: Locator) => {
    await page.mouse.move(2, 2);
    await target.hover({ position: { x: 16, y: 70 } });
    await page.waitForTimeout(350);
  };
  const stock = page.locator('.cmd-resource-cell').filter({ has: page.getByText('Ore', { exact: true }) });
  const ore = async () => Number((await stock.locator('strong, b').first().innerText()).replace(/[^\d.]/g, ''));

  // 1. Placement: the card is chosen, the review says the price, Cancel orders nothing.
  const pad = card(/^probe pad/);
  const before = await ore();
  await reveal(pad);
  await pad.getByRole('button', { name: 'Place', exact: true }).click();
  await expect(review).toContainText('Taken while it is built');
  await expect(review).toContainText('Nothing is paid now.');
  await expect(cancel).toBeFocused();
  await shot(page, `${tag}-en-1-place`);
  await cancel.click();
  await expect(review).toHaveCount(0);
  expect(await ore()).toBe(before);
  await reveal(pad);
  await pad.getByRole('button', { name: 'Place', exact: true }).click();
  await pay.click();
  await expect(review).toHaveCount(0);
  await expect.poll(ore).toBeLessThan(before);

  // 2. Level up from the colony list.
  const row = page.getByRole('button', { name: 'Level up probe pad' });
  await expect(row).toBeVisible({ timeout: 60_000 });
  const beforeLevel = await ore();
  await row.click();
  await expect(review.locator('.level-table tbody tr').first()).toBeVisible();
  await shot(page, `${tag}-en-2-level-list`);
  await page.keyboard.press('Escape');
  await expect(review).toHaveCount(0);
  await expect(row).toBeVisible();
  expect(await ore()).toBe(beforeLevel);
  await row.click();
  const line = review.locator('.unlock-bill li').filter({ hasText: 'Ore' });
  const price = Number((await line.locator('strong').innerText()).match(/([\d.]+)\s*T/)![1]);
  await pay.dblclick();
  await expect(review).toHaveCount(0);
  // The ore leaves along the way. At the end, the price has been taken once.
  await expect(page.getByRole('region', { name: 'Active works' })).toBeVisible();
  await expect.poll(ore, { timeout: 90_000 }).toBeCloseTo(beforeLevel - price, 0);
  await expect(page.getByRole('region', { name: 'Active works' })).toHaveCount(0, { timeout: 60_000 });
  expect(await ore()).toBeCloseTo(beforeLevel - price, 0);

  // 3. A depot, then its level up from the panel: the missing steel is named first.
  const depot = card(/^depot/);
  await reveal(depot);
  await depot.getByRole('button', { name: 'Place', exact: true }).click();
  const free = page.getByRole('button', { name: /^Tile \d+ — build / }).first();
  const site = (await free.getAttribute('aria-label'))!.split(' — ')[0]!;
  await free.press('Enter');
  await expect(review).toBeVisible();
  await pay.click();
  const built = page.getByRole('button', { name: new RegExp('^' + site + ' — depot L1') });
  await expect(built).toBeVisible({ timeout: 60_000 });
  const panel = page.getByRole('region', { name: 'Building settings' });
  await built.press('Enter');
  await expect(blockOf(panel, 'change')).toBeVisible({ timeout: 60_000 });
  await openBlock(panel, 'change');
  await panel.getByRole('button', { name: 'Level up → L2' }).click();
  await expect(review.locator('.level-table')).toBeVisible();
  await shot(page, `${tag}-en-3-level-panel`);
  await cancel.click();

  // 4. Demolition: what comes back is shown; Cancel changes nothing.
  const beforeDown = await ore();
  await panel.getByRole('button', { name: 'Demolish', exact: true }).click();
  await expect(review).toContainText('Comes back');
  await expect(review).toContainText('Lost with the building');
  await shot(page, `${tag}-en-4-demolish`);
  await cancel.click();
  await expect(review).toHaveCount(0);
  await expect(built).toBeVisible();
  expect(await ore()).toBe(beforeDown);

  // 5. The same reviews with the finger, on a phone, in French.
  const phone = await browser.newContext({ ...devices['Pixel 7'], baseURL: info.project.use.baseURL });
  const small5 = await phone.newPage();
  small5.on('pageerror', (error) => errors.push(error.message));
  await small5.goto('/');
  await write(small5, 'E-mail', email);
  await write(small5, 'Password', password);
  await small5.getByRole('button', { name: 'Enter the Silence' }).tap();
  await enterColony(small5);
  await small5.getByRole('button', { name: /^(Bridge settings|Réglages.*)$/ }).tap();
  await small5.getByRole('radio', { name: 'Français', exact: true }).tap();
  await small5.keyboard.press('Escape');
  const order = small5.getByTestId('spend-review');
  const depotTile = small5.getByRole('button', { name: new RegExp('^Case ' + site.split(' ')[1] + ' — ') });
  await depotTile.press('Enter');
  const settings = small5.locator('.ls-building-panel');
  const demolish = settings.getByRole('button', { name: 'Démolir', exact: true });
  await openBlock(settings, 'change', (line) => line.tap());
  await demolish.tap();
  await expect(order).toContainText('Ce qui revient');
  await shot(small5, 'phone-fr-4-demolish');
  // The rest of the window is read by turning the page down.
  await order.locator('.unlock-block').first().hover();
  await small5.mouse.wheel(0, 2000);
  await expect(order.locator('.unlock-confirm')).toBeInViewport();
  await shot(small5, 'phone-fr-4-demolish-end');
  await order.locator('.unlock-cancel').tap();
  await expect(order).toHaveCount(0);
  const up = settings.getByRole('button', { name: /→ N2$/ });
  await up.tap();
  await expect(order.locator('.level-table')).toBeVisible();
  await shot(small5, 'phone-fr-3-level');
  await order.locator('.unlock-cancel').tap();
  await phone.close();

  // 6. Back at the desk, the demolition is confirmed and its goods are listed.
  await built.press('Enter');
  await openBlock(panel, 'change');
  await panel.getByRole('button', { name: 'Demolish', exact: true }).click();
  await pay.click();
  await expect(page.locator('.planet-notice')).toContainText('Back in store');
  await shot(page, `${tag}-en-5-demolished`);
  expect(errors).toEqual([]);
});
