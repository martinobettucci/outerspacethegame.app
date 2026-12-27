/** @spec docs/BACKLOG.md#O6-38 | docs/OVERHAUL.md §§O6.32, O6.38 */
/** @verifies docs/BACKLOG.md#O6-38 | docs/OVERHAUL.md §§O6.32, O6.38 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @verifies docs/BACKLOG.md#O2-16 | docs/BACKLOG.md#O6-29 | docs/BACKLOG.md §P3 “Space junk” | docs/FLIGHT.md §8/10/12/15 | docs/GAME_BOOK.md §12/22 | docs/DESIGN_SYSTEM_APP.md §5/14.31 | docs/MANUAL_PLAN.md §10.7/10.9 */
import { expect, test, type Locator } from '@playwright/test';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  actionTimeout: 45000,
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Respect the starter exclusion zone and identify the debris left by a partial dump', async ({
  page,
}, info) => {
  test.setTimeout(600000);
  const errors: string[] = [];
  let expected = '',
    refused = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && expected && m.text().includes(expected)) {
      refused++;
      return;
    }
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
  await button('No account? Awaken a new Sovereign').click();
  await input(page.getByLabel('E-mail', { exact: true }), 'cato-' + Date.now() + '@atg.local');
  await key('Tab');
  await page.keyboard.type('Starter-' + Date.now());
  await input(page.getByLabel('Sovereign name', { exact: true }), 'Cato');
  await expect(page.getByRole('radio', { name: 'Industrialist' })).toBeChecked();
  await button('Awaken').click();
  await expect(nav).toBeVisible({ timeout: 60000 });
  const index = page.getByRole('combobox', { name: 'Galaxy contact index' });
  const choose = async (menu: Locator, text: string) => {
    await menu.click();
    await page.keyboard.type(text);
    await key('Enter');
  };
  const hold = page.getByRole('region', { name: 'Cargo hold' });
  const notice = page.locator('.galaxy-notice');
  const command = async () => {
    await expect(index.getByRole('option', { name: 'First hauler', exact: true })).toHaveCount(1, {
      timeout: 60000,
    });
    await choose(index, 'First hauler');
    await openTab(page, 'Hold');
    await expect(hold).toBeVisible({ timeout: 45000 });
  };
  const home = nav.getByRole('group', { name: 'Planets' }).getByRole('button').first();
  const world = await home.getAttribute('aria-label');
  if (!world) throw Error('The starter needs a name in the rail');
  await command();
  await expect(hold).toContainText('Hold empty');
  await expect(hold).toContainText('0/3 containers');
  const resource = hold.getByRole('combobox', { name: 'Resource', exact: true });
  const tons = hold.getByRole('spinbutton', { name: 'Tons', exact: true });
  await choose(resource, 'ore');
  await expect(resource).toHaveValue('ore');
  await input(tons, '4');
  expected = '409 (Conflict)';
  await button('Load', hold).click();
  await expect(notice).toContainText('Transfer refused');
  await expect(notice).toContainText('This load needs 4 containers. The hold has 3. Reduce the load.');
  await expect.poll(() => refused).toBe(1);
  expected = '';
  await expect(hold).toContainText('Hold empty');
  await shot('01-no-room');

  await input(tons, '1');
  await button('Load', hold).click();
  await expect(notice).toContainText('Cargo transferred.');
  await expect(hold).toContainText('ore · 1.0 T');
  await expect(hold).toContainText('1/3 containers');
  await openTab(page, 'Berth');
  await button('Undock').click();
  await expect(notice).toContainText('Airborne — hovering.');
  await openTab(page, 'Hold');
  const dump = button('Dump', hold);
  const quantity = hold.getByRole('spinbutton', { name: 'Dump tons' });
  await expect(hold.getByLabel('Dump resource')).toHaveValue('ore');
  await input(quantity, '0.5');
  expected = '403 (Forbidden)';
  await dump.click();
  const order = page.getByTestId('spend-review');
  await order.locator('.unlock-confirm').click();
  await expect(order.getByRole('alert')).toContainText(
    'Protected area. No dumping within 50 pc of a founding planet while it is its Sovereign’s only world.',
  );
  await expect.poll(() => refused).toBe(2);
  await order.locator('.unlock-cancel').click();
  expected = '';
  await expect(hold).toContainText('ore · 1.0 T');
  await expect(index.getByRole('option', { name: /^Debris ·/ })).toHaveCount(0);
  await shot('02-protected');

  await button('Send ship').click();
  await choose(page.getByRole('combobox', { name: 'Choose destination' }), world);
  const review = page.getByRole('dialog', { name: 'Review course' });
  const launch = button('Launch', review);
  await expect(review).toContainText('Choose a more distant point.');
  await expect(launch).toBeDisabled();
  await shot('03-already-here');
  await button('Adjust course', review).click();

  const chart = page.getByLabel(/^Interactive galaxy map/);
  const aim = async (arrow: string, steps: number) => {
    await expect(chart).toBeFocused();
    for (let n = 0; n < steps; n++) await key(arrow);
    await key('Enter');
    await expect(review).toContainText('Deep space');
    const range = review.locator('dt').filter({ hasText: 'Distance' }).locator('+ dd');
    return parseFloat(await range.innerText());
  };
  const aimOutside = async () => {
    let distance = await aim('ArrowRight', 7);
    // A camera at the edge of the sector can stop short. Turn back into the map.
    if (distance < 52) {
      await button('Adjust course', review).click();
      distance = await aim('ArrowLeft', 14);
    }
    expect(distance).toBeGreaterThan(50);
    return distance;
  };
  const course = await aimOutside();
  await expect(review).toContainText('Refuel or choose a closer destination.');
  await expect(launch).toBeDisabled();
  await shot('04-empty-tank');
  await key('Escape');
  await expect(chart).toBeFocused();
  await key('Escape');
  const deck = page.getByRole('complementary', { name: 'First hauler', exact: true });
  await openTab(deck, 'Berth');
  await button('Refuel', deck).click();
  await expect(notice).toContainText('Tank refueled.');
  await expect(deck).toContainText('60.0/60');
  await openTab(deck, 'Hold');
  await button('Send ship', deck).click();
  expect(await aimOutside()).toBeCloseTo(course, 1);
  await expect(launch).toBeEnabled();
  await shot('05-clear-course');
  await launch.click();
  await expect(notice).toContainText('Course plotted.');
  await expect(
    hold.getByRole('button', { name: 'Dump', exact: true, includeHidden: true }),
  ).toHaveCount(0);
  await openTab(deck, 'Hold', { timeout: 180_000 });
  await expect(dump).toBeVisible({ timeout: 180000 });
  await expect(hold).toContainText('ore · 1.0 T');
  await input(quantity, '0.5');
  await dump.click();
  await confirmSpend(page);
  await expect(notice).toContainText('Cargo jettisoned — a junk field spreads here.');
  await expect(hold).toContainText('ore · 0.5 T');
  await expect(hold).toContainText('1/3 containers');
  const hazard = page.getByText(/^Junk field here —/);
  await expect(hazard).toContainText('HP/day', { timeout: 45000 });
  const debris = index.getByRole('option', { name: /^Debris ·/ });
  await expect(debris).toHaveCount(1);
  await shot('06-half-aboard');
  await openTab(deck, 'Systems');
  await expect(hazard).toBeInViewport();
  await shot('07-hazard');

  const inspect = async () => {
    await choose(index, 'Debris');
    const watch = page.getByRole('complementary', { name: 'Recovery watch' });
    await expect(watch).toContainText('Debris field');
    await expect(watch).toContainText('Fit a junk collector to a ship in storage');
    await expect(watch).toContainText('HP/d');
    const fragments = watch.locator('dt').filter({ hasText: 'Fragments' }).locator('+ dd');
    const mass = parseFloat(await fragments.innerText());
    expect(mass).toBeGreaterThan(0);
    expect(mass).toBeLessThanOrEqual(0.5);
    return { cell: await watch.locator('.watch-ident').innerText(), mass };
  };
  const before = await inspect();
  await reconnect();
  await command();
  await expect(hold).toContainText('ore · 0.5 T');
  await expect(hazard).toContainText('HP/day', { timeout: 45000 });
  const after = await inspect();
  expect(after.cell).toBe(before.cell);
  // Debris loses mass while the pilot reconnects. Compare the cell, not a frozen tonnage.
  expect(after.mass).toBeLessThanOrEqual(before.mass);
  await shot('08-same-field');
  expect(refused).toBe(2);
  expect(errors).toEqual([]);
});
