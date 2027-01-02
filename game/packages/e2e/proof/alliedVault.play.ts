/** @spec docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 */
/** @verifies docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/**
 * Two bridges, one port. The host opens a room to its allies and the guest
 * leaves a ship there. The only address visited is home. Every order goes
 * through a visible control with mouse or keyboard. Career: diplomacy.
 * A guest may stay at the port for 24 game hours, 24 seconds at TIME_SCALE=3600:
 * on a busy machine, prepare and play at 1800.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { reveal, tabTo } from './reach';
import { openTab } from './shipTabs';

const button = (where: Page | Locator, name: string | RegExp) =>
  where.getByRole('button', { name, exact: typeof name === 'string' });
const dock = (page: Page) => page.getByRole('navigation', { name: 'Main', exact: true });
const field = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true });
const view = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click();

async function type(input: Locator, text: string) {
  await input.click();
  await input.press('Control+a');
  await input.pressSequentially(text);
}

async function choose(select: Locator, label: string | RegExp) {
  const target = select.getByRole('option', { name: label, exact: typeof label === 'string' });
  await expect(target).toHaveCount(1);
  const wanted = await target.innerText(), current = select.locator('option:checked');
  const limit = await select.getByRole('option').count();
  if ((await current.textContent()) !== wanted) {
    await select.press('Home');
    for (let i = 0; i < limit && await current.textContent() !== wanted; i++) await select.press('ArrowDown');
  }
  await expect(current).toHaveText(wanted);
}

async function login(page: Page, address: string) {
  await page.goto('/');
  await type(page.getByLabel('E-mail', { exact: true }), `embassy-${address}@atg.local`);
  await type(page.getByLabel('Password', { exact: true }), 'OrbitStage-47');
  await button(page, 'Enter the Silence').click();
  await expect(dock(page)).toBeVisible({ timeout: 30_000 });
}

const notice = (page: Page, text: string | RegExp) =>
  expect(page.getByRole('status').filter({ hasText: text })).toBeVisible({ timeout: 20_000 });

test('an ally opens a room and a visitor stores its ship there', async ({ browser }, info) => {
  // The flight lasts about 200 game hours.
  const flight = (900_000 * 1000) / Number(process.env.TIME_SCALE ?? 3600);
  test.setTimeout(280_000 + flight);
  const small = process.env.ATG_SMALL_VIEW === '1';
  const options = { baseURL: info.project.use.baseURL, viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 } };
  const contexts = [await browser.newContext(options), await browser.newContext(options)];
  const [host, guest] = [await contexts[0]!.newPage(), await contexts[1]!.newPage()];
  const errors: string[] = [];
  for (const page of [host, guest]) page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (page: Page, name: string) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  try {
    // First contact, then a chart: the visitor has to see the port.
    await login(host, '1123');
    await choose(field(host, 'Galaxy contact index'), 'Nulath');
    const approach = host.getByRole('complementary', { name: 'Nulath', exact: true });
    await button(approach, 'Ping').click();
    await expect(approach.getByText('A hail is already awaiting their reply.')).toBeVisible();
    await login(guest, 'north');
    await button(dock(guest), 'Comms').click();
    await button(guest.getByRole('region', { name: 'Incoming hails' }), 'Ping back').click();
    await notice(guest, /Channel open/);
    await button(dock(host), 'Comms').click();
    await button(host, 'Refresh communications').click();
    await button(host, 'Northwatch').click();
    await button(host, 'Share a chart').click();
    await button(host, 'Share view').click();
    await button(host.getByRole('dialog'), 'Issue grant').click();
    await notice(host, 'Live grant issued.');

    // The host declares an ally and opens the port. The rooms stay closed.
    await view(host, 'Access');
    await choose(field(host, 'Visitor'), 'Northwatch');
    await host.getByRole('checkbox', { name: /Local ally/ }).click();
    await button(host, 'Save access').click();
    await notice(host, 'Access for Northwatch updated');
    await button(host, 'Ports and services').click();
    await choose(field(host, 'Landing policy'), /Friends/);
    await button(host, 'Save port').click();
    await notice(host, 'Landing policy saved.');
    await host.getByRole('checkbox', { name: /Allied parking/ }).click();
    await button(host, 'Save guest services').click();
    await notice(host, 'Guest services updated.');
    await shot(host, '01-host-parking');

    // The visitor flies there.
    await view(guest, 'Charts');
    await button(guest, 'Refresh communications').click();
    await button(guest, /Kaxa.*From Meridian/).click();
    await button(guest, 'View on chart').click();
    await expect(guest.getByRole('complementary', { name: 'Kaxa', exact: true })).toContainText('Meridian');
    await button(dock(guest), 'Fleet').click();
    await button(guest, /First hauler/).click();
    await button(guest, 'Command ship').click();
    const ship = guest.getByRole('complementary', { name: 'First hauler' });
    await openTab(ship, 'Berth');
    await button(ship, 'Refuel').click();
    await button(ship, 'Send ship').click();
    // The host's world is far off the chart: the pilot types its name in the list.
    const list = field(guest, 'Choose destination');
    await expect(list.getByRole('option', { name: 'Kaxa', exact: true })).toHaveCount(1, { timeout: 15_000 });
    await list.click();
    await guest.keyboard.type('Kaxa');
    await guest.keyboard.press('Enter');
    const review = guest.getByRole('dialog', { name: 'Review course' });
    // A trading ship founds nothing, so the review asks for no supplies.
    await expect(review.getByRole('region', { name: 'Founding supplies' })).toHaveCount(0);
    await button(review, 'Launch').click();
    await button(ship, 'Land').click({ timeout: flight });
    await expect(button(ship, 'Undock')).toBeVisible({ timeout: 30_000 });
    const store = button(ship, 'Store at this ally');
    await expect(store).toHaveCount(0);
    await shot(guest, '02-docked-no-room');

    // The offer appears once a room accepts guests.
    await button(host, 'Accept guests').click();
    await notice(host, 'Warehouse opted in');
    await shot(host, '03-host-room-open');
    await expect(store).toBeEnabled({ timeout: 30_000 });
    await reveal(guest, store);
    await expect(ship).toContainText('has a free place of this size');
    await shot(guest, '04-offer');

    // The same offer in French.
    await button(guest, 'Bridge settings').click();
    await guest.getByRole('radio', { name: 'Français', exact: true }).click();
    await guest.keyboard.press('Escape');
    const navire = guest.getByRole('complementary', { name: 'Premier cargo' });
    const remiser = button(navire, 'Remiser chez cet allié');
    await expect(remiser).toBeEnabled({ timeout: 20_000 });
    await reveal(guest, remiser);
    await shot(guest, '05-offre');
    await tabTo(guest, remiser);
    await guest.keyboard.press('Enter');
    await expect(remiser).toHaveCount(0, { timeout: 20_000 });
    // O1.89: Retrieve for stored hull is on its Berth tab.
    await openTab(navire, 'Berth');
    await expect(button(navire, /Récupérer/)).toBeVisible({ timeout: 20_000 });
    await shot(guest, '06-remise');
    expect(errors).toEqual([]);
  } finally {
    for (const context of contexts) await context.close();
  }
});
