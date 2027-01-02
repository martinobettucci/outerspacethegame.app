/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { expect, test, type Locator } from '@playwright/test';
import { printMine } from './printMine';
import { openTab } from './shipTabs';
import { openBlock } from '../tests/panelBlocks';
const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Keep one of two identical plans under seal, embark the other and return for the first', async ({
  page,
}, info) => {
  test.setTimeout(210000);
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
  };
  const button = (name: string | RegExp, parent?: Locator) =>
    (parent ?? page).getByRole('button', { name, exact: typeof name === 'string' });
  const nav = page.getByRole('navigation', { name: 'Main' });
  const enter = async (label: string, text: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(text);
  };
  const login = async () => {
    await enter('E-mail', 'jump-17936@atg.local');
    await key('Tab');
    await key('Control+a');
    await page.keyboard.type('OrbitStage-47');
    await key('Enter');
    await expect(button(/Ormir/, nav)).toBeVisible();
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  };
  await page.goto('/');
  await login();

  if (!process.env.ATG_STORED) await printMine(page, info, true);
  const open = async () => {
    await button('Registry', nav).click();
    await button('Custody').click();
    await expect(page.locator('.ccx-case')).toBeVisible();
  };
  await open();
  const records = page.locator('.ccx-row').filter({ hasText: /mine/i });
  await expect(records).toHaveCount(2);
  const first = (await records.first().locator('.ccx-row-text strong').innerText()).trim();
  const second = (await records.last().locator('.ccx-row-text strong').innerText()).trim();
  expect(first).not.toEqual(second);
  await records.first().getByRole('radio').click();
  await expect(page.locator('.ccx-name')).toHaveText(first);
  await wait(920);
  await shot('01-magazine');
  await button('Review packing').click();
  await shot('02-terms');
  await key('Escape');
  await expect(button('Review packing')).toBeVisible();
  await button('Review packing').click();
  await button('Confirm packing').click();
  await expect(page.locator('.ccx-sheet .ccx-state')).toContainText('Packing');
  await expect(button('Confirm packing')).toHaveCount(0);
  await expect(page.locator('.seal-clock-root')).toContainText('48 game hours');
  await expect(page.locator('.seal-clock-root')).toContainText('60 real days');
  await expect(records.last()).toContainText('Available');
  await shot('03-locking');
  await button('Receipts').click();
  await wait(580);
  await shot('04-ledger');
  await button('Fleet', nav).click();
  const roster = page.getByRole('complementary', { name: 'Fleet roster' });
  await button(/Freightline/i, roster).click();
  await button('Command ship').click();
  const helm = page.getByRole('complementary', { name: /Freightline/i });
  const hold = helm.getByRole('region', { name: 'Cargo hold' });
  await openTab(helm, 'Hold');
  const items = hold.getByRole('combobox', { name: 'Load item' });
  await items.click();
  await page.keyboard.type('mine plan');
  await key('Enter');
  await expect(items).toHaveValue(/^plan_mine(_l[23])?$/);
  await button('Load item', hold).click();
  await expect(hold).toContainText(/Item hold\s*:\s*mine plan/);
  await expect(items.locator('option[value^="plan_mine"]')).toHaveCount(0);
  await shot('05-other');
  await button(/Ormir/, nav).click();
  const board = page.getByRole('group', { name: 'Planet surface tiles' });
  const warehouse = board.getByRole('button', { name: /Tile .*warehouse/i }).first();
  await expect(warehouse).toBeAttached();
  await wait(920);
  const rect = (await warehouse.boundingBox())!;
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await openBlock(page, 'store');
  await button('Open warehouse').click();
  const locked = page.getByRole('region', { name: 'Locked storage' });
  await expect(locked).toContainText(first);
  await expect(locked).not.toContainText(second);
  await shot('05-warehouse');
  await button(/Inspect .*Mine plan/i, locked).click();
  await expect(page.locator('.ccx-name')).toHaveText(first);
  await button('Log out').click();
  await login();
  await open();
  await expect(records).toHaveCount(1);
  await records.first().getByRole('radio').click();
  await expect(page.locator('.ccx-name')).toHaveText(first);
  await expect(page.locator('.ccx-sheet .ccx-state')).toContainText('Sealed', { timeout: 61000 });
  await wait(610);
  await shot('06-sealed');
  await button('Receipts').click();
  const archive = page.locator('.custody-archive');
  await archive.locator('button.ca-toggle').first().click();
  await shot('06-record');
  await button(/^Release/, archive).click();
  await expect(page.locator('.ccx-name')).toHaveText(first);
  await button('Review release').click();
  const dest = page.getByRole('radiogroup');
  await expect(dest.getByRole('radio')).toHaveCount(1);
  await expect(button('Confirm release')).toHaveAttribute('aria-disabled', 'true');
  await dest.locator('label').first().click();
  await expect(button('Confirm release')).toHaveAttribute('aria-disabled', 'false');
  await button('Confirm release').hover();
  await shot('07-sign');
  await button('Confirm release').click();
  await expect(page.locator('.ccx-sheet .ccx-state')).toContainText('Available');
  await expect(page.locator('.ccx-name')).toHaveText(first);
  await shot('08-returned');
  await button('Receipts').click();
  await expect(page.locator('.magazine-body')).toContainText('Released');
  await shot('09-closed');
  expect(errors).toEqual([]);
});
