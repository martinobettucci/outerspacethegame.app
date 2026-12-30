/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @spec docs/BACKLOG.md#O6-38 | docs/OVERHAUL.md §§O6.32, O6.38 */
/** @verifies docs/BACKLOG.md#O6-38 | docs/OVERHAUL.md §§O6.32, O6.38 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @verifies docs/BACKLOG.md#O1-36 | docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Stats planète” | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §10/18 | docs/DESIGN_SYSTEM_APP.md §5/8/14.50 | docs/MANUAL_PLAN.md §2–7/10.28 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
import { worksOver } from '../tests/panelBlocks.js';
import { expect, test, type Locator } from '@playwright/test';
import { confirmSpend, confirmUnlock } from './confirmUnlock';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  actionTimeout: 45000,
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Read the survival ledger and turn a water deficit into a working shift', async ({ page }, info) => {
  // At ×72 a game day lasts twenty minutes. Finish before the first daily staffing adjustment.
  test.setTimeout(1200000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (n: number) => page.waitForTimeout(n);
  const shot = async (name: string) => {
    await wait(340);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
    expect(errors).toEqual([]);
  };
  const button = (name: string | RegExp, parent?: Locator) =>
    (parent ?? page).getByRole('button', { name, exact: typeof name === 'string' });
  const nav = page.getByRole('navigation', { name: 'Main', exact: true });
  const reconnect = async () => {
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
    ]);
    await expect(nav).toBeVisible({ timeout: 60000 });
  };
  const input = async (field: Locator, text: string) => {
    await field.click();
    await key('Control+a');
    await page.keyboard.type(text);
  };
  await page.goto('/');
  // The new captain starts with a few days of meals and water (lifelines.sql).
  await input(page.getByLabel('E-mail', { exact: true }), 'demo@atg.local');
  await key('Tab');
  await page.keyboard.type('demo-password-1');
  await key('Enter');
  await expect(nav).toBeVisible({ timeout: 60000 });

  const stats = button('Planet stats');
  const dialog = page.getByRole('dialog', { name: 'Planet stats', exact: true });
  const close = button('Close', dialog);
  const alarms = dialog.getByTestId('survival-alarms');
  const water = alarms.locator('[data-supply="water"]');
  const food = alarms.locator('[data-supply="food"]');
  const store = dialog.getByRole('figure', { name: 'Colony storage' });
  const readStorage = async () => {
    await expect(close).toBeFocused();
    await expect(async () => {
      await key('Tab');
      await expect(store).toBeFocused({ timeout: 50 });
    }).toPass({ intervals: [0], timeout: 20_000 });
    await expect(store).toBeInViewport();
    await expect(store).toContainText('Ready');
    await expect(store).toContainText('Market pools');
    await expect(store).toContainText('Output');
    await expect(store).toHaveAccessibleDescription(/Full output through .*Production stops at/);
    await expect(store).toContainText(/Next .*%|No higher threshold/);
  };
  const enterLedger = async () => {
    await stats.click({ timeout: 50000 });
    await expect(close).toBeFocused();
    await expect(dialog.getByRole('heading', { name: /^Planet stats —/ })).toBeVisible();
    await expect(dialog).toContainText('Residents');
    await expect(dialog).toContainText('What the adults do');
    await expect(dialog).toContainText('Births and health');
    await expect(dialog).toContainText('If supplies, housing and crews stay as they are.');
  };
  const leaveLedger = async () => {
    await key('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(stats).toBeFocused();
  };
  const surface = async () => {
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60000 });
    await key('p');
    await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60000 });
  };
  await surface();
  await enterLedger();
  const heading = await dialog.getByRole('heading').first().innerText();
  await expect(water).toContainText('Water');
  await expect(water.locator('time')).toHaveText(/ left$/);
  await expect(food.locator('time')).toHaveText(/ left$/);
  await expect(food).toContainText('all lost by');
  await shot('01-water-and-food');
  await readStorage();
  await shot('01-storage');
  await leaveLedger();

  const book = button('Codex', nav);
  const reader = page.getByRole('dialog', { name: 'Codex' });
  const article = reader.getByRole('article');
  const read = async (topic: string, fact: string | RegExp) => {
    await expect(article.getByRole('heading', { name: topic, exact: true })).toBeVisible({
      timeout: 45000,
    });
    await article.getByText('Exact rule & formula', { exact: true }).click();
    await expect(article.getByText(fact, { exact: typeof fact === 'string' })).toBeVisible();
  };
  await book.click();
  await read('Deposits & mining', '0 T/day, permanent');
  await button('Population', reader).click();
  await read('Population', /^Death-clock delays once water or food runs out\./);
  await expect(article.getByRole('listitem').filter({ hasText: 'Death-clock delays' })).toContainText(
    '3 days / 10 days',
  );
  await button('Efficiency & employment', reader).click();
  await read('Efficiency & employment', 'Industry with nobody at work.');
  await expect(article.getByText('Fill level at which production stops.', { exact: true })).toBeVisible();
  await shot('02-shift-rule');
  await key('Escape');
  await expect(book).toBeFocused();

  await button(/Technology DNA/).click();
  await button(/^Lab, tier 2,/).click();
  const lab = page.getByRole('complementary', { name: 'Lab details' });
  await button('Waterworks', lab).click();
  const dossier = page.getByRole('complementary', { name: 'Waterworks details' });
  await button('Unlock', dossier).click();
  await confirmUnlock(page);
  await expect(dossier).toContainText('Waterworks unlock command accepted.', { timeout: 12000 });
  await expect(button('Technology unlocked', dossier)).toBeDisabled();
  await button('Close technology constellation').click();
  await expect(dossier).toHaveCount(0);
  const card = page.getByRole('article', { name: /^waterworks · placeable/i });
  await page.mouse.move(2, 2);
  await card.hover({ position: { x: 16, y: 70 } });
  await wait(340);
  await button('Place', card).click();
  const recipe = button(/^water/i, page.getByRole('dialog')).first();
  await expect(recipe).toContainText('2 T hydrogen + 1 T oxygen');
  await recipe.click();
  const tile = button(/^Tile 2 —/i);
  await tile.waitFor();
  const plot = async () => {
    const box = await tile.boundingBox();
    if (!box) throw Error('Cannot see the waterworks parcel');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  await plot();
  await confirmSpend(page);
  await expect(tile).toHaveAttribute('data-occupied', 'true', { timeout: 45000 });
  await expect(page.getByLabel('Active works')).toHaveCount(0, { timeout: 330000 });
  await plot();
  const station = page.getByRole('region', { name: 'Building settings' });
  const workers = station.getByRole('spinbutton', { name: /Workforce/ });
  const rate = station.getByRole('slider', { name: 'Run at' });
  const apply = button('Apply', station);
  await worksOver(station, 12000);
  await input(workers, '9999');
  await expect(workers).toHaveAttribute('aria-invalid', 'true');
  await expect(station.getByRole('alert')).toHaveText(/Choose a whole number up to (0|\d[\d,]*k)\./);
  await expect(apply).toBeDisabled();
  // A wheel over the focused number field can silently change the pending shift.
  const assigned = station.locator('.crew-slider');
  await assigned.hover();
  await page.mouse.wheel(0, 130);
  await expect(workers).toHaveValue('9999');
  await expect(station.getByRole('alert')).toBeInViewport();
  await expect(apply).toBeInViewport();
  await expect(apply).toBeDisabled();
  await shot('03-too-many-workers');

  await input(workers, '30');
  await rate.click();
  await key('Home');
  for (let n = 0; n < 3; n++) await key('ArrowRight');
  await expect(rate).toHaveValue('15');
  await expect(apply).toBeEnabled();
  await apply.click();
  await expect(apply).toHaveAttribute('data-preview', 'false', { timeout: 30000 });
  await expect(workers).toHaveValue('30');
  await expect(rate).toHaveValue('15');
  await key('Escape');
  await enterLedger();
  // A supply that no longer runs out leaves the list.
  await expect(water).toHaveCount(0, { timeout: 45000 });
  await expect(food.locator('time')).toHaveText(/ left$/);
  await shot('04-water-stable');
  await leaveLedger();

  await reconnect();
  await surface();
  await enterLedger();
  await expect(dialog.getByRole('heading').first()).toHaveText(heading, { useInnerText: true });
  await expect(food.locator('time')).toHaveText(/ left$/);
  await expect(water).toHaveCount(0);
  const net = (resource: string) => dialog.locator(`li[data-resource="${resource}"] > .ledger-row .ledger-figure b`).last();
  await expect(net('water')).toHaveText(/^\+/);
  await expect(net('hydrogen')).toHaveText(/^-/);
  await expect(net('oxygen')).toHaveText(/^-/);
  await readStorage();
  await dialog.getByRole('tab', { name: 'Industry' }).click();
  const row = dialog.locator('[data-site][data-building="waterworks"]').filter({ hasText: /waterworks/i });
  await expect(row.locator('.industry-name em')).toHaveCount(0);
  await expect(row).toContainText(/30k \/ \d+k/);
  await expect(row).toBeInViewport({ timeout: 15000 });
  await shot('05-cost-of-water');
  await leaveLedger();
  await plot();
  await expect(workers).toHaveValue('30');
  await expect(rate).toHaveValue('15');
  await assigned.hover();
  await page.mouse.wheel(0, 120);
  await expect(rate).toBeInViewport();
  await shot('06-saved-shift');
  expect(errors).toEqual([]);
});
