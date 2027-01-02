/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';

test.use({ viewport: { width: 1280, height: 800 } });

test('Two new Sovereigns fuel a real round trip with a split orbital purchase', async ({
  page,
  browser,
}, info) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)'))
      failures.push(message.text());
  });
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  const enter = async (label: string, value: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(value);
  };

  test.setTimeout(520_000);
  const merchant = await browser.newPage({
    baseURL: info.project.use.baseURL,
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    recordVideo: { dir: info.outputDir, size: { width: 1440, height: 900 } },
  });
  merchant.on('pageerror', (e) => failures.push(e.message));
  merchant.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)'))
      failures.push(message.text());
  });
  const main = (p: Page) => p.getByRole('navigation', { name: 'Main' });
  const input = async (field: Locator, what: string) => {
    await field.click();
    await field.press('Control+a');
    await field.pressSequentially(what);
  };
  async function awaken(p: Page, identity: string, name: string, politics: string) {
    await p.bringToFront();
    await p.goto('/');
    await button('No account? Awaken a new Sovereign', p).click();
    await input(p.getByLabel('E-mail', { exact: true }), identity + '@atg.local');
    await p.keyboard.press('Tab');
    await p.keyboard.type('Watch-bridge-47');
    await input(p.getByLabel('Sovereign name', { exact: true }), name);
    const affiliation = p.getByRole('radio', { name: politics, exact: true });
    await affiliation.click();
    await expect(affiliation).toBeChecked();
    await button('Awaken', p).click();
    await expect(main(p)).toBeVisible({ timeout: 25_000 });
    await expect(p.locator('.galaxy-label--owned').first()).toBeVisible();
  }
  const trading = async (p: Page) => {
    await button('Market', main(p)).click();
    await button('Trading', p.getByRole('navigation', { name: 'Market', exact: true })).click();
  };
  const hospitality = (p: Page) => p.getByRole('tab', { name: /^Hospitality/ });
  const sellerShot = (name: string) =>
    merchant.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  try {
    // No prepared players or goods. One telescope and two fresh starters.
    await awaken(page, 'opening-0', 'Pathfinder', 'Civic');
    await button(/Nuvon/, main(page)).click();
    await page.getByTestId('planet-canvas').waitFor();
    const telescope = page
      .locator('.ls-card-dock')
      .getByRole('article', { name: /^telescope/i })
      .first();
    await telescope.hover({ position: { x: 16, y: 70 } });
    await wait(300);
    await button('Place', telescope).click();
    const site = button(/^Tile 3 —/i);
    await site.waitFor();
    const tile = (await site.boundingBox())!;
    await page.mouse.click(tile.x + tile.width / 2, tile.y + tile.height / 2);
    await confirmSpend(page);
    await expect(site).toHaveAttribute('data-occupied', 'true', { timeout: 10_000 });
    await expect(page.getByLabel('Active works')).toHaveCount(0, { timeout: 32_000 });
    await wait(700);
    await shot('01-telescope');
    await awaken(merchant, 'outpost-0', 'Waypoint', 'Mercantile');
    await expect(button(/Orrur/, main(merchant))).toBeVisible();
    await trading(merchant);
    await hospitality(merchant).click();
    await button('Offer supplies', merchant).click();
    const form = merchant.getByRole('dialog');
    const what = form.getByRole('combobox', { name: 'Planet pays' });
    await what.press('h');
    await expect(what).toHaveValue('fuel_hot');
    await expect(form.getByRole('combobox', { name: 'Visitor pays' })).toHaveValue('ore');
    await input(form.getByRole('spinbutton', { name: 'Keep for the colony (T)' }), '70');
    await input(form.getByRole('spinbutton', { name: 'Payment per tonne' }), '0.02');
    await button('Review transfer', form).click();
    await sellerShot('02-host-terms');
    await button('Save terms', form).click();
    await expect(
      merchant.getByRole('status').filter({ hasText: 'Hospitality offers updated.' }),
    ).toBeVisible();
    await sellerShot('03-host-offer');
    await page.bringToFront();
    const board = async () => {
      await key('f');
      await button('Command ship').click();
    };
    await board();
    const ship = page.getByRole('complementary', { name: /First hauler/i });
    const hold = ship.getByRole('region', { name: 'Cargo hold' });
    await button(/^Open hull/, ship).click();
    const hull = page.getByRole('dialog', { name: /Open hull/ });
    await button(/Ore/i, hull.getByRole('region', { name: 'Supplies ashore' }))
      .first()
      .click();
    const meter = hull.getByRole('region', { name: 'Quayside transfer' });
    await button('Load 1 T', meter).click();
    await expect(meter.getByRole('status')).toContainText('Loaded');
    await wait(680);
    await shot('04-payment');
    await button('Close hull').click();
    await openTab(ship, 'Hold');
    await expect(hold).toContainText('ore · 1.0');
    const plot = async (world: string, frame: string) => {
      await button('Send ship', ship).click();
      const select = page.getByRole('combobox', { name: 'Choose destination' });
      await expect(select.getByRole('option', { name: world, exact: true })).toHaveCount(1, {
        timeout: 15_000,
      });
      await select.click();
      await page.keyboard.type(world);
      await key('Enter');
      const review = page.getByRole('dialog', { name: 'Review course' });
      await expect(review).toContainText(world);
      await expect(review).toContainText('178.65 pc');
      await expect(review).toContainText('Return shortfall');
      await expect(button('Launch', review)).toBeEnabled();
      await wait(600);
      await shot(frame);
      await button('Launch', review).click();
      await expect(page.locator('.galaxy-notice')).toContainText('Course plotted.');
      await expect(page.getByRole('region', { name: 'Active fleet operations' })).toContainText(world);
    };
    await openTab(ship, 'Flight');
    const signal = ship.locator('.helm-signal');
    const gauge = ship.getByRole('progressbar', { name: 'Fuel', exact: true });
    const fuel = async () => Number(await gauge.getAttribute('aria-valuenow'));
    await plot('Orrur', '05-shortfall');
    // The tank empties along the way: the panel already says what stays at the arrival.
    await expect(ship.locator('dt').filter({ hasText: 'Left at the arrival' }).locator('+dd')).toHaveText(/^[0-7]\.\d u$/);
    await wait(1800);
    await shot('06-outbound');
    const lock = button(/^(Follow|Following) ship$/, ship);
    await expect(lock).toHaveAttribute('aria-pressed', 'true');
    const boardBox = (await page.locator('.galaxy-canvas canvas').boundingBox())!;
    const x = boardBox.x + boardBox.width * 0.7,
      y = boardBox.y + boardBox.height * 0.42;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 100, y - 60, { steps: 10 });
    await page.mouse.up();
    await expect(lock).toHaveAttribute('aria-pressed', 'false');
    await wait(5500);
    await expect(lock).toHaveAttribute('aria-pressed', 'false');
    await shot('06-free');
    await lock.click();
    await expect(lock).toHaveAttribute('aria-pressed', 'true');
    await wait(800);
    await shot('06-return-to-track');

    await expect(signal).toContainText('in orbit', { timeout: 230_000 });
    await expect(signal).toContainText('Orrur');
    await expect(page.locator('.galaxy-label').filter({ hasText: 'Orrur' })).toBeInViewport();
    await openTab(ship, 'Trade');
    const seller = ship.getByRole('region', { name: 'Hospitality', exact: true });
    await expect(seller).toContainText('Hot star-fuel');
    await expect(seller).toContainText('0.02 T Ore per tonne');
    const direct = seller.getByRole('checkbox', { name: /Direct delivery/ });
    await input(seller.getByRole('spinbutton', { name: 'Buy Hot star-fuel' }), '20');
    await expect(button('Buy', seller)).toBeDisabled();
    await direct.click();
    await expect(direct).toBeChecked();
    await wait(700);
    await shot('07-tank');
    await button('Buy', seller).click();
    const receipt = page.getByRole('dialog', { name: 'Review supplies' });
    await expect(receipt).toContainText('0.4 T · Ore');
    await expect(receipt).toContainText('Fuel tank');
    await expect(receipt).toContainText('ends initial protection for both Sovereigns');
    await shot('08-ceiling');
    await key('Escape');
    await expect(receipt).toHaveCount(0);
    await openTab(ship, 'Hold');
    await expect(hold).toContainText('ore · 1.0');
    await openTab(ship, 'Trade');
    await button('Buy', seller).click();
    await button('Confirm purchase', receipt).click();
    await expect(page.locator('.galaxy-notice')).toContainText('Hospitality honored');
    await openTab(ship, 'Hold');
    await expect(hold).toContainText('ore · 0.6');
    await openTab(ship, 'Flight');
    await expect.poll(fuel).toBeGreaterThan(26);
    await wait(650);
    await shot('09-split');
    await trading(page);
    const port = page.getByRole('complementary', { name: 'Port and vessel' });
    const dest = port.getByRole('combobox', { name: 'Trading port' });
    await expect(dest.getByRole('option', { name: /Orrur.*Visitor/ })).toHaveCount(1);
    await dest.press('End');
    await hospitality(page).click();
    await button('Buy', page.getByRole('tabpanel')).click();
    const market = page.getByRole('dialog');
    const divert = market.getByRole('checkbox', { name: /Direct delivery/ });
    await divert.click();
    await expect(divert).toBeChecked();
    await input(market.getByRole('spinbutton', { name: /Hot star-fuel/ }), '30');
    await button('Review transfer', market).click();
    await expect(market).toContainText('0.6 T');
    await expect(market).toContainText('You can receive 80 T more today (UTC).');
    await expect(market).not.toContainText('ends initial protection');
    await expect(market).toContainText(/57\.\d{2} u/);
    await wait(600);
    await shot('10-market');
    await button('Buy', market).click();
    await expect(page.getByRole('status').filter({ hasText: 'Swap settled.' })).toBeVisible();
    await expect(port.getByText('0 / 3', { exact: true })).toBeVisible();
    await shot('11-quay');
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
    ]);
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
    await board();
    await openTab(ship, 'Hold');
    await expect(hold).toContainText('Hold empty');
    await openTab(ship, 'Flight');
    await expect.poll(fuel).toBeGreaterThan(55);
    await plot('Nuvon', '12-return');
    await wait(1900);
    await shot('13-homebound');
    await expect(signal).toContainText('in orbit', { timeout: 230_000 });
    await expect(signal).toContainText('Nuvon');
    await expect.poll(fuel).toBeGreaterThan(10);
    await expect.poll(fuel).toBeLessThan(14);
    await expect(page.locator('.galaxy-label--owned').filter({ hasText: 'Nuvon' })).toBeInViewport();
    await expect(page.locator('.galaxy-notice')).toHaveCount(0);
    await wait(800);
    await shot('14-home');
    await merchant.bringToFront();
    await button('Refresh exchange', merchant).click();
    await expect(merchant.getByRole('article').filter({ hasText: 'Hot star-fuel' })).toContainText('30 T');
    await sellerShot('15-stock');
  } finally {
    await merchant.close();
  }
  await expect(failures).toEqual([]);
});
