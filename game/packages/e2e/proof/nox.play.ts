/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @verifies docs/BACKLOG.md#O2-22 | docs/FLIGHT.md §19.1 | docs/GAME_BOOK.md §8/22/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/ANIMATION.md §5.2 | docs/DESIGN_SYSTEM_APP.md §14.37 | docs/MANUAL_PLAN.md §10.16 */
/** @spec docs/BACKLOG.md#O2-22 | docs/FLIGHT.md §19.1 | docs/GAME_BOOK.md §8/22/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/ANIMATION.md §5.2 | docs/DESIGN_SYSTEM_APP.md §14.37 | docs/MANUAL_PLAN.md §10.16 */
/** @verifies docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @verifies docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
import { expect, test, type Page, type Locator } from '@playwright/test';
import { openTab } from './shipTabs';
const reduced = process.env.ATG_SMALL_VIEW === '1';
const limit = process.env.ATG_LOAD_LIMIT === '1';
const heavy = process.env.ATG_RADIO_HOLD === '1';
if (reduced)
  test.use({ contextOptions: { reducedMotion: 'reduce' }, viewport: { width: 1152, height: 720 } });
test('Winch crystals from orbit and unload a real hauler at home', async ({ page }, info) => {
  test.setTimeout(520_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const key = (value: string) => page.keyboard.press(value);
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), quality: 95, type: 'jpeg' });
  const auth = async () => {
    await page.getByLabel('E-mail', { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type('exchange-176@atg.local');
    await key('Tab');
    await page.keyboard.type('OrbitStage-47');
    await key('Enter');
    await page.getByRole('navigation', { name: 'Main' }).waitFor();
  };
  const fleet = page.getByRole('complementary', { name: 'Fleet roster' });
  const label = heavy ? /Longshore/i : /First hauler/i;
  const helm = page.getByRole('complementary', { name: label });
  const inspect = async () => {
    await button('Fleet').click();
    await button(label, fleet).click();
    await button('Command ship').click();
    await expect(helm).toBeVisible();
  };
  const plot = async (world: string, frame: string) => {
    await button('Send ship', helm).click();
    const select = page.getByRole('combobox', { name: 'Choose destination' });
    await expect(select.getByRole('option', { name: world, exact: true })).toHaveCount(1, {
      timeout: 18_000,
    });
    await select.click();
    await page.keyboard.type(world);
    await key('Enter');
    const review = page.getByRole('dialog', { name: 'Review course' });
    await expect(review).toBeVisible();
    if (frame === '01-approach') await expect(review).toContainText('Poison world');
    if (frame === '10-return') {
      await expect(review).toContainText(home);
      await expect(review).toContainText('At the arrival');
    }
    await expect(button('Launch', review)).toBeEnabled();
    await shot(frame);
    await button('Launch', review).click();
    await expect(review).toHaveCount(0);
  };
  await page.goto('/');
  await auth();
  await inspect();
  const poison = 'Aldoth',
    home = 'Zemi';
  const deck = page.getByRole('region', { name: 'Nox extraction' });
  const lower = button('Lower winch', deck),
    raise = button('Raise winch', deck);
  await plot(poison, '01-approach');
  await expect(page.getByRole('region', { name: 'Active fleet operations' })).toBeVisible();
  await shot('02-route');
  await openTab(helm, 'Systems', { timeout: 200_000 });
  await expect(lower).toBeEnabled({ timeout: 200_000 });
  await lower.hover();
  await expect(deck).toContainText(poison);
  await expect(deck).toContainText(heavy ? 'Radio shield online' : 'Toxic wear');
  const slide = deck.getByRole('slider', { name: 'Nox order in kilograms' });
  await expect(slide).toHaveValue('1000');
  await shot('03-lock');
  await slide.click();
  await key('Home');
  await expect(slide).toHaveValue('1');
  await key('End');
  await key('ArrowLeft');
  if (!heavy) await expect(slide).toHaveValue('2999');
  await button('One pull').click();
  await expect(slide).toHaveValue('1000');
  await lower.click();
  await expect(raise).toBeEnabled();
  await expect(button('Show active winch', helm)).toBeVisible();
  await button('Show active winch', helm).click();
  await expect(raise).toBeFocused();
  await shot('04-lowering');
  await page.waitForTimeout(1200);
  await raise.click();
  await expect(lower).toBeEnabled();
  await expect(deck).toContainText(/In hold\s*0 kg/);
  await shot('05-stowed');
  await button('Fill hold', deck).click();
  if (!heavy) await expect(slide).toHaveValue('3000');
  const gauge = deck.getByRole('region', { name: 'Loaded return' });
  await expect(gauge).toContainText('Home · ' + home);
  if (heavy) {
    await expect(gauge).toContainText('Shortfall');
    await expect(slide).toHaveValue('24000');
  }
  if (limit) {
    await gauge.hover();
    await shot('05-limit');
    await button(/Return limit/, gauge).click();
    await expect(slide).toHaveValue(heavy ? '8000' : '3000');
    await expect(gauge).toContainText('After arrival');
    await shot('05-laden');
  }
  await lower.click();
  await expect(raise).toBeEnabled();
  await openTab(helm, 'Flight');
  await button('Open hull', helm).first().click();
  const hull = page.getByRole('dialog', { name: /Open hull/ });
  const scene = hull.getByLabel('Hull inspection');
  await expect(scene.first()).toBeVisible();
  await page.waitForTimeout(2050);
  await shot('06-extractor');
  if (limit && heavy) {
    await button('Rotate left', scene.first()).click();
    const instrument = scene.first().getByRole('img', { name: /3D view/ });
    await instrument.click();
    await key('ArrowDown');
    await key('ArrowLeft');
    await key('+');
    await shot('06-angle');
    await key('Home');
    await expect(instrument).toBeFocused();
    await shot('06-bridge');
  }
  await button('Close hull').click();
  await button('Log out').click();
  await auth();
  await inspect();
  await openTab(helm, 'Systems');
  await expect(raise).toBeEnabled();
  await raise.hover();
  await shot('07-resume');
  await expect(deck).toContainText(/Recovered 1,000 kg of/, { timeout: 40_000 });
  await shot('08-aboard');
  if (heavy && !limit) {
    await expect(deck).toContainText(/Recovered 2,000 kg of/, { timeout: 40_000 });
    await raise.click();
    await expect(lower).toBeEnabled();
  } else await expect(raise).toHaveCount(0, { timeout: heavy ? 100_000 : 55_000 });
  const tons = heavy ? (limit ? 8 : 2) : 3;
  await expect(deck).toContainText('In hold' + tons + ',000 kg');
  await shot('09-full');
  await plot(home, '10-return');
  await expect(page.getByRole('region', { name: 'Nox extraction', includeHidden: true })).toHaveCount(0);
  await openTab(helm, 'Berth', { timeout: 240_000 });
  await expect(button('Land', helm)).toBeEnabled({ timeout: 240_000 });
  await button('Land', helm).click();
  await expect(helm.locator('.helm-signal')).toContainText(/at the dock/i);
  await openTab(helm, 'Flight');
  await button('Open hull', helm).first().click();
  const meter = hull.getByRole('region', { name: 'Quayside transfer' });
  const stock = hull.getByRole('region', { name: 'Cargo containers' });
  await button(/nox/i, stock).first().click();
  await expect(meter).not.toContainText('Reading…');
  await button('All ' + tons + ' T', meter).click();
  await shot('11-quay');
  await button('Unload ' + tons + ' T', meter).click();
  await expect(meter.getByRole('status')).toContainText('Unloaded');
  await shot('12-unloaded');
  await button('Close hull').click();
  await button('Log out').click();
  await auth();
  await inspect();
  await openTab(helm, 'Hold');
  await expect(helm.getByRole('region', { name: 'Cargo hold' })).toContainText('Hold empty');
  await shot('13-home');
  expect(errors).toEqual([]);
});
