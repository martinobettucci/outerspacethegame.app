/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.123 */
/** @spec docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 */
/** @verifies docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5
 * @verifies docs/BACKLOG.md#O3-3 */
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import { AMM_FEE_HOUSE_BP, AUTO_TRADE_MAX_COST_PER_T, ammLpFeeBp } from '@atg/shared';
import { openTab } from './shipTabs';

/** The commerce career signs in both players from / through the same
 * cockpit as the ordinary auction proof. Use only visible player controls. */
type Scope = Locator | Page;
const button = (where: Scope, name: string) => where.getByRole('button', { name, exact: true });
const select = (where: Scope, name: string) => where.getByRole('combobox', { name, exact: true });
const dialog = (page: Page) => page.getByRole('dialog');
const panel = (page: Page) => page.getByRole('tabpanel');
const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp('^' + name) });
const port = (page: Page) => page.getByRole('complementary', { name: 'Port and vessel' });
const desk = (page: Page, name: string) => button(page.getByRole('navigation', { name: 'Market', exact: true }), name);
const item = (page: Page, name: string) => panel(page).getByRole('article').filter({ hasText: name });

async function choose(field: Locator, label: RegExp) {
  await field.press('Home');
  const current = field.locator('option:checked');
  for (let i = await field.getByRole('option').count(); i > 0; i--) {
    const value = await current.innerText();
    if (label.test(value)) return value;
    await field.press('ArrowDown');
  }
  throw new Error('No matching choice for ' + label);
}

async function sign(page: Page, name: string) {
  await button(dialog(page), name).click();
  await expect(dialog(page)).not.toBeVisible({ timeout: 15_000 });
  await expect(button(port(page), 'Refresh exchange')).toBeEnabled();
}

async function refresh(page: Page) {
  await page.bringToFront();
  const control = button(port(page), 'Refresh exchange');
  await control.click();
  await expect(control).toBeEnabled();
}

async function move(host: Page, article: Locator, destination: RegExp) {
  await button(article, 'Move object').click();
  const transfer = dialog(host);
  await expect(select(transfer, 'Destination').locator('option:checked')).toHaveText(destination);
  await button(transfer, 'Review transfer').click();
  await sign(host, 'Move object');
}

/** Production now fills the private room. Move its stock to the buffer
 * before opening an empty display for individual selections. */
export async function keepPrivate(host: Page) {
  const inside = panel(host).getByRole('article').filter({ hasText: /Warehouse \d+ · L\d+ · Private/ });
  await expect(inside.first()).toBeVisible();
  for (let count = await inside.count(); count > 0; count--) {
    await move(host, inside.first(), /^Private reserve$/);
    await expect(inside).toHaveCount(count - 1);
  }
}

async function amount(page: Page, label: string, value: string) {
  const field = dialog(page).getByRole('spinbutton', { name: label, exact: true });
  await field.click();
  await field.press('Control+a');
  await field.pressSequentially(value);
  await expect(field).toHaveValue(value);
}

async function pointAt(target: Locator) {
  await target.hover();
  await expect(target).toBeInViewport();
}

export async function playPrivateEntries(host: Page, guest: Page, proof: TestInfo) {
  const capture = (page: Page, frame: string) => page.screenshot({ path: proof.outputPath(frame + '.png') });
  const kit = 'Hull patch kit';
  await host.bringToFront();
  await button(host, 'Codex').click();
  const book = dialog(host);
  await expect(book).toContainText('private warehouse first');
  await expect(book).toContainText(`${AUTO_TRADE_MAX_COST_PER_T} times the latest census conversion`);
  await pointAt(book.getByText(/Deliveries and returning vehicles/));
  await capture(host, '05-private-rule');
  await host.keyboard.press('Escape');
  await tab(host, 'Warehouse').click();
  await expect(item(host, kit)).toContainText(/Warehouse \d+ · L\d+ · Private/);
  await capture(host, '06-arrivals');
  await keepPrivate(host);
  await button(host, 'Open to visitors').click();
  await sign(host, 'Open to visitors');
  await expect(item(host, kit)).toContainText('Private reserve');
  await refresh(guest);
  await tab(guest, 'Warehouse').click();
  await expect(panel(guest).getByRole('article')).toHaveCount(0);
  await expect(panel(guest)).not.toContainText('Private places');
  await capture(guest, '07-open-but-empty');

  await host.bringToFront();
  await move(host, item(host, kit), /Public/);
  await expect(item(host, kit)).toContainText('Public');
  await refresh(guest);
  await expect(item(guest, kit)).toBeVisible();
  await expect(panel(guest).getByRole('article')).toHaveCount(1);
  await expect(item(guest, 'Kedge winch')).toHaveCount(0);
  await capture(guest, '08-only-selected');
  await host.bringToFront();
  await button(host, 'Make private').click();
  await sign(host, 'Make private');
  await refresh(guest);
  await expect(guest.getByRole('heading', { name: 'No public warehouse here' })).toBeVisible();
  await expect(item(guest, kit)).toHaveCount(0);

  await host.bringToFront();
  await desk(host, 'Recruitment').click();
  const tender = select(host, 'Pay with');
  const price = async (label: string) => {
    const value = await choose(tender, new RegExp('^' + label + ' — '));
    return Number(value.split(' — ')[1]!.replace(' T', '').replaceAll(',', ''));
  };
  const ore = await price('Ore');
  await capture(host, '09-census-ore');
  const carbon = await price('Carbon');
  expect(carbon).toBeGreaterThan(0);
  expect(ore).toBeGreaterThan(carbon);
  // Put the cost halfway between the flat parity guard and the real bound.
  // Read prices from the cockpit. This career has one level-two market.
  const ceiling = AUTO_TRADE_MAX_COST_PER_T * ore / carbon;
  const target = 0.5;
  const lp = ammLpFeeBp(2) / 10_000, house = AMM_FEE_HOUSE_BP / 10_000;
  const fees = lp + house;
  const inputFor = (rate: number) => Number((rate * (10 - target) * (1 - fees)).toFixed(4));
  const deposit = inputFor((ceiling + AUTO_TRADE_MAX_COST_PER_T) / 2);
  // Allow for the ticket's two-decimal census prices. Removing either
  // fee would make the first offer look affordable.
  const expensive = inputFor(ceiling * (1 + Math.min(lp, house) / 2));
  expect(expensive / (10 - target) / (1 - fees)).toBeGreaterThan(ceiling);
  expect(expensive / (10 - target) / (1 - lp)).toBeLessThan(ceiling);
  expect(expensive / (10 - target) / (1 - house)).toBeLessThan(ceiling);
  await capture(host, '09-census-carbon');
  await desk(host, 'Trading').click();
  await tab(host, 'Pairs').click();
  await expect(panel(host)).toContainText('Level 2');
  const seed = async (input: number) => {
    await button(host, 'Seed pool').first().click();
    await amount(host, 'Deposit · ORE (T)', String(input));
    await amount(host, 'Deposit · CARBON (T)', '10');
    await button(dialog(host), 'Seed pool').click();
    await expect(button(dialog(host), 'Back to terms')).toBeVisible();
    await sign(host, 'Seed pool');
    await expect(panel(host).getByText(input + ' T', { exact: true })).toBeVisible();
  };
  await seed(expensive);
  await expect(button(host, 'Terms')).toHaveCount(1);
  await capture(host, '10-single-pool');

  await refresh(guest);
  await tab(guest, 'Pairs').click();
  await expect(button(guest, 'Swap')).toHaveCount(1);
  const orders = button(port(guest), 'Automatic orders');
  await orders.click();
  const editor = dialog(guest);
  await expect(editor).toContainText(`${AUTO_TRADE_MAX_COST_PER_T} times the latest census conversion`);
  await expect(editor).toContainText('both pool fees');
  await button(editor, 'Add order').click();
  await choose(select(editor, 'Resource'), /^Carbon$/);
  await amount(guest, 'When below (T)', '0.25');
  await amount(guest, 'Buy up to (T)', String(target));
  await button(editor, 'Review orders').click();
  await expect(editor).toContainText('Cargo hold');
  await expect(editor).toContainText('initial protection');
  await capture(guest, '11-signed-terms');
  await sign(guest, 'Save orders');
  await expect(orders).toContainText('1');
  await expect(port(guest).getByText('3 T', { exact: true })).toBeVisible();
  await expect(port(guest).getByText('Carbon', { exact: true })).toHaveCount(0);
  await button(port(guest), 'Manage vessel').click();
  // The fleet model loads before the chart and its controls become interactive.
  await button(guest, 'Command ship').click({ timeout: 60_000 });
  const vessel = guest.getByRole('complementary', { name: /First hauler/i });
  const gauge = vessel.getByRole('region', { name: 'Fuel', exact: true });
  const units = async () => Number((await gauge.innerText()).match(/(\d+\.\d+)\//)?.[1]);
  await expect(gauge).toBeVisible({ timeout: 60_000 });
  await pointAt(gauge);
  const docked = await units();
  expect(docked).toBeGreaterThan(0);
  await capture(guest, '11-docked-tank');
  await openTab(vessel, 'Berth');
  await button(vessel, 'Undock').click();
  await expect(button(vessel, 'Undock')).toHaveCount(0);
  await expect(vessel).toContainText(/in orbit/i);
  await openTab(vessel, 'Flight');
  await pointAt(gauge);
  await expect(gauge).toContainText(/-\d+\.\d+ u\/day/);
  // Wait for the visible gauge to move, without paying or signing again.
  await expect.poll(units, { timeout: 50_000, intervals: [1000, 2000, 3000] }).toBeLessThan(docked);
  await capture(guest, '12-above-the-port');
  const untouched = vessel.getByText(/ore · 3\.0 T/i);
  await openTab(vessel, 'Hold');
  await pointAt(untouched);
  await expect(untouched).toBeVisible();
  await capture(guest, '12-no-payment');
  await refresh(host);
  await expect(panel(host).getByText(expensive + ' T', { exact: true })).toBeVisible();
  await expect(panel(host).getByText('10 T', { exact: true })).toBeVisible();
  await seed(deposit);
  await expect(button(host, 'Terms')).toHaveCount(2);
  await capture(host, '12-second-pool');
  await guest.bringToFront();

  // Never press Swap. Reconnect and verify the actual paid cargo on the visitor's ship.
  await Promise.all([guest.waitForEvent('load'), guest.getByRole('link', { name: 'Reconnect to bridge' }).click()]);
  await button(guest.getByRole('navigation', { name: 'Main', exact: true }), 'Market').click();
  await desk(guest, 'Trading').click();
  await select(port(guest), 'Trading port').press('End');
  await expect(port(guest)).toContainText('In orbit');
  await expect(panel(guest)).toContainText(/manual trading/i);
  await expect(panel(guest)).toContainText(/automatic orders.*eligible/i);
  await expect.poll(async () => {
    await refresh(guest);
    return port(guest).getByText('Carbon', { exact: true }).isVisible();
  }, { timeout: 135_000, intervals: [2000, 5000] }).toBe(true);
  await expect(port(guest).getByText('0.5 T', { exact: true })).toBeVisible();
  const remaining = await port(guest).getByText(/^1\.\d+ T$/).innerText();
  const costPerT = (3 - Number(remaining.replace(' T', ''))) / target;
  expect(costPerT).toBeGreaterThan(AUTO_TRADE_MAX_COST_PER_T);
  expect(costPerT).toBeLessThanOrEqual(ceiling);
  expect(costPerT).toBeCloseTo(deposit / (10 - target) / (1 - fees), 4);
  await capture(guest, '13-paid-from-hold');
  await orders.click();
  await button(editor, 'Remove order 1').click();
  await button(editor, 'Review orders').click();
  await sign(guest, 'Disable automatic orders');
  await expect(orders).not.toContainText('1');
  await refresh(host);
  await expect(panel(host)).toContainText('9.5 T');
  await expect(panel(host).getByText(expensive + ' T', { exact: true })).toBeVisible();
  await expect(panel(host).getByText('10 T', { exact: true })).toBeVisible();
  const reserve = await panel(host).getByText(/^\d{2,}(?:\.\d+)? T$/).last().innerText();
  const gained = Number(reserve.replace(' T', '')) - deposit;
  expect(gained).toBeCloseTo(costPerT * target * (1 - house), 4);
  await capture(host, '14-reserves');
  await readInFrench(host, guest, capture);
}

/** Read the same screens in French, after choosing the language on the bridge. */
async function readInFrench(host: Page, guest: Page, capture: (page: Page, frame: string) => Promise<unknown>) {
  const bound = `${AUTO_TRADE_MAX_COST_PER_T} fois`;
  for (const page of [host, guest]) {
    await page.bringToFront();
    await button(page, 'Bridge settings').click();
    await page.getByRole('radio', { name: 'Français', exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('navigation', { name: 'Navigation principale', exact: true })).toBeVisible();
  }
  await button(guest, 'Ordres automatiques').click();
  await expect(dialog(guest)).toContainText(bound);
  await capture(guest, '15-orders-fr');
  await guest.keyboard.press('Escape');
  await host.bringToFront();
  await tab(host, 'Entrepôt').click();
  await expect(panel(host).getByRole('article').filter({ hasText: 'Réserve privée' }).first()).toBeVisible();
  await expect(panel(host)).toContainText('rejoignent d’abord un entrepôt privé');
  await capture(host, '16-arrivals-fr');
  await button(host, 'Codex').click();
  const rule = dialog(host).getByText(/^Les livraisons et les véhicules de retour/);
  await pointAt(rule);
  await expect(dialog(host)).toContainText(bound);
  await capture(host, '17-rule-fr');
  await host.keyboard.press('Escape');
}
