/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';

type Scope = Locator | Page;
const button = (where: Scope, name: string | RegExp) =>
  where.getByRole('button', { name, exact: typeof name === 'string' });
const heading = (where: Scope, name: string) => where.getByRole('heading', { name, exact: true });
const select = (where: Scope, name: string) => where.getByRole('combobox', { name, exact: true });
const number = (where: Scope, name: string) => where.getByRole('spinbutton', { name, exact: true });
/** The name of a printed plan ends with the level of the world that made it. */
const text = (where: Scope, value: string) =>
  value === 'Mine plan' ? where.getByText(/^Mine plan L[123]$/) : where.getByText(value, { exact: true });
const dialog = (page: Page) => page.getByRole('dialog');
const panel = (page: Page) => page.getByRole('tabpanel');
const card = (page: Page, name: string | RegExp) =>
  panel(page).getByRole('article').filter({ hasText: name });
const port = (page: Page) => page.getByRole('complementary', { name: 'Port and vessel' });
const rail = (page: Page) => page.getByRole('navigation', { name: 'Main', exact: true });
const main = (page: Page, name: string) =>
  button(page.getByRole('navigation', { name: 'Market', exact: true }), name);
const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp('^' + name) });
const click = (where: Scope, name: string | RegExp) => button(where, name).click();
const shot = (page: Page, proof: TestInfo, frame: string) =>
  page.screenshot({ path: proof.outputPath(`${frame}.jpeg`), quality: 92 });

async function enter(field: Locator, value: string) {
  await field.click();
  await field.press('Control+a');
  await field.pressSequentially(value);
}

async function login(page: Page, address: string) {
  await page.goto('/');
  await enter(page.getByLabel('E-mail', { exact: true }), address);
  await enter(page.getByLabel('Password', { exact: true }), 'OrbitStage-47');
  await click(page, 'Enter the Silence');
  await expect(rail(page)).toBeVisible({ timeout: 25_000 });
  await click(rail(page), 'Market');
  await expect(heading(page, 'Market')).toBeVisible();
}

async function refresh(page: Page) {
  await page.bringToFront();
  const control = button(port(page), 'Refresh exchange');
  await control.click();
  await expect(control).toBeEnabled();
}

async function sign(page: Page, confirm: string, receipt: string | RegExp) {
  await click(dialog(page), confirm);
  await expect(dialog(page)).not.toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('status').filter({ hasText: receipt })).toBeVisible();
  await expect(button(port(page), 'Refresh exchange')).toBeEnabled();
}

async function order(page: Page, review: string, confirm: string, receipt: string | RegExp) {
  await click(dialog(page), review);
  await expect(button(dialog(page), 'Back to terms')).toBeVisible();
  await sign(page, confirm, receipt);
}

async function collect(page: Page, what: string, amount?: string) {
  await click(card(page, what).first(), 'Collect');
  if (amount) await enter(number(dialog(page), 'Quantity (T)'), amount);
  await order(
    page,
    'Review collection',
    'Collect',
    amount ? /Partial collection completed/ : 'Collection completed.',
  );
}
test.use({ viewport: { width: 1280, height: 800 } });
test('Deliver a mature plan to a visitor docked at Zemi', async ({ page: host, browser }, proof) => {
  test.setTimeout(120_000);
  const guest = await browser.newPage({
    recordVideo: { dir: proof.outputDir, size: { width: 1600, height: 900 } },
    baseURL: proof.project.use.baseURL,
    viewport: { width: 1600, height: 900 },
    reducedMotion: 'reduce',
  });
  const renderErrors: string[] = [];
  for (const page of [host, guest]) {
    page.on('pageerror', (err) => renderErrors.push(err.message));
    page.on('console', (message) => {
      if (message.type() === 'error' && !/Failed to load resource.*4\d\d/.test(message.text()))
        renderErrors.push(message.text());
    });
  }
  try {
    await login(host, 'exchange-176@atg.local');
    await login(guest, 'freight-87@atg.local');
    await main(guest, 'Trading').click();
    const destination = select(port(guest), 'Trading port');
    await expect(destination.getByRole('option', { name: /Zemi.*Visitor/ })).toHaveCount(1);
    await destination.press('End');
    await expect(text(port(guest), '2 / 3')).toBeVisible();
    await main(guest, 'Claims').click();
    await expect(heading(guest, 'No parcels awaiting pickup')).toBeVisible();
    await host.bringToFront();
    await host.keyboard.press('r');
    await click(host, 'Custody');
    const record = host.getByRole('radio', { name: /Mine plan.*Sealed/ });
    await record.click();
    await expect(host.locator('.seal-clock-root')).toContainText('Transfer available');
    await host.waitForTimeout(730);
    await shot(host, proof, '01-mature');
    await click(host, 'Review release');
    const choices = host.getByRole('radiogroup');
    await expect(choices.getByRole('radio')).toHaveCount(2);
    const recipient = choices.locator('label').filter({ hasText: 'Outbound' });
    await recipient.click();
    await expect(button(host, 'Confirm release')).toHaveAttribute('aria-disabled', 'false');
    await host.keyboard.press('Escape');
    await click(host, 'Review release');
    await expect(button(host, 'Confirm release')).toHaveAttribute('aria-disabled', 'true');
    await recipient.click();
    await button(host, 'Confirm release').hover();
    await shot(host, proof, '02-destination');
    await click(host, 'Confirm release');
    await expect(host.locator('.ccx-row').filter({ hasText: /Mine plan/ })).toHaveCount(0);
    await click(host, 'Receipts');
    await host.locator('.ca-toggle').first().click();
    await expect(host.locator('.custody-archive')).toContainText('Released');
    await shot(host, proof, '03-proof');
    await refresh(guest);
    await expect(card(guest, 'Mine plan')).toContainText('Released from custody');
    await shot(guest, proof, '04-berth');
    await collect(guest, 'Mine plan');
    await expect(heading(guest, 'No parcels awaiting pickup')).toBeVisible();
    await expect(text(port(guest), 'Mine plan')).toBeVisible();
    await expect(text(port(guest), '3 / 3')).toBeVisible();
    await click(guest, 'Log out');
    await login(guest, 'freight-87@atg.local');
    await main(guest, 'Trading').click();
    await destination.press('End');
    await main(guest, 'Claims').click();
    await expect(heading(guest, 'No parcels awaiting pickup')).toBeVisible();
    await expect(text(port(guest), 'Mine plan')).toBeVisible();
    await expect(text(port(guest), '3 / 3')).toBeVisible();
    await shot(guest, proof, '05-served');
    expect(renderErrors).toEqual([]);
  } finally {
    await guest.close();
  }
});
