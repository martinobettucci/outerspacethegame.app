/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @verifies docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
import { expect, test, type Locator } from '@playwright/test';
import { openTab } from './shipTabs';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Hand a visitor the stored hull, unit and crew member and recover them from Velix', async ({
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
    await enter('E-mail', 'combat-1288@atg.local');
    await key('Tab');
    await key('Control+a');
    await page.keyboard.type('OrbitStage-47');
    await key('Enter');
    await expect(button(/Velix/, nav)).toBeVisible();
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  };
  await page.goto('/');

  const open = async () => {
    await button('Registry', nav).click();
    await button('Custody').click();
    await expect(page.locator('.ccx-case')).toBeVisible();
  };

  const drawer = page.getByRole('group', { name: 'Reserve categories' });
  const holder = page.locator('.ccx-row');
  if (!process.env.ATG_RECEIVED) {
    await login();
    await open();
    for (const [index, name] of ['Ground units', 'Ships', 'Personnel'].entries()) {
      await button(name, drawer).click();
      if (process.env.ATG_REMAINDER && (await page.locator('.cr-empty').isVisible())) continue;
      await expect(holder).toHaveCount(1);
      await expect(holder).toContainText('Sealed');
      await expect(page.locator('.seal-clock-root')).toContainText('Transfer available');
      await shot('01-sealed-' + index);
      await button('Review release').click();
      const choices = page.getByRole('radiogroup');
      await expect(choices.getByRole('radio')).toHaveCount(2);
      await choices.locator('label').filter({ hasText: 'Vanguard' }).click();
      await expect(button('Confirm release')).toHaveAttribute('aria-disabled', 'false');
      await shot('02-guest-' + index);
      await button('Confirm release').press('Enter');
      await expect(holder).toHaveCount(0);
      await expect(page.locator('.cr-empty')).toBeVisible();
    }
    await button('Receipts').click();
    await expect(page.locator('.custody-archive .ca-toggle').filter({ hasText: 'Released' })).toHaveCount(
      3,
    );
    await shot('03-handed');
    await button('Log out').click();
  }
  const guest = async () => {
    await enter('E-mail', 'combat-watch@atg.local');
    await key('Tab');
    await key('Control+a');
    await page.keyboard.type('OrbitStage-47');
    await key('Enter');
    await expect(nav).toBeVisible();
  };
  await guest();
  await open();
  await button('Personnel', drawer).click();
  await expect(holder).toHaveCount(1);
  await expect(holder).toContainText(/pilot.*vess/i);
  await expect(page.locator('.ppass')).toContainText('Personal reserve');
  await shot('04-reserve');
  await button('Defense', nav).click();
  await button('Garrison').click();
  const worlds = page.getByRole('region', { name: 'Worlds', exact: true });
  await button(/Velix/, worlds).click();
  const garrison = page.getByRole('region', { name: 'Surface command' });
  await expect(garrison.getByRole('heading', { name: 'Velix' })).toBeVisible();
  const unit = button(/Light turret/i, garrison);
  if (!process.env.ATG_CARRIED) {
    await unit.click();
    await shot('05-visitor');
    await button('Load').click();
  }
  await button('Carriers', garrison).click();
  await expect(unit).toContainText('Aboard');
  await unit.click();
  await expect(button('Unload')).toBeVisible();
  await shot('06-carried');
  const fleet = async () => {
    await button('Fleet', nav).click();
    const roster = page.getByRole('complementary', { name: 'Fleet roster' });
    await expect(button(/First hauler/i, roster)).toHaveCount(2);
    const stored = button(/First hauler.*in the warehouse/i, roster);
    await stored.click();
    await expect(page.getByRole('region', { name: 'Fleet telemetry' })).toContainText('Velix');
    await shot('07-berthed');
    await button('Command ship').click();
  };
  await fleet();
  const ship = page.getByRole('complementary', { name: /First hauler/i });
  await expect(ship).toBeVisible();
  await shot('08-right');
  if (await button(/Crew manifest.*0.*1/, ship).isVisible()) {
    await button(/Crew manifest/i, ship).click();
    const pass = page.getByRole('dialog', { name: /Crew manifest/ });
    await button(/Pilot.*Vess/i, pass).click();
    await shot('08-assignment');
    await button('Assign crew', pass).press('Enter');
    await button('Return to ship', pass).click();
    await expect(button(/Crew manifest/, ship)).toContainText('1/1');
  }
  // O1.89: Retrieve for stored hull is on its Berth tab.
  await openTab(ship, 'Berth');
  if (await button('Retrieve', ship).isVisible()) await button('Retrieve', ship).click();
  await expect(ship).toContainText(/Redeploying/);
  await expect(
    ship.getByRole('button', { name: 'Retrieve', exact: true, includeHidden: true }),
  ).toHaveCount(0);
  await shot('09-start');
  await button('Log out').click();
  await guest();
  await fleet();
  await expect(
    ship.getByRole('button', { name: 'Retrieve', exact: true, includeHidden: true }),
  ).toHaveCount(0);
  await expect(ship).toContainText(/Redeploying/);
  await shot('10-reconnect');
  expect(errors).toEqual([]);
});
