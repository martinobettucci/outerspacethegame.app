/** @spec docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 */
/** @verifies docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 */
/** @verifies docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2-18 | docs/FLIGHT.md §16 | docs/GAME_BOOK.md §16/§21/§22 | docs/EXCHANGE.md §4–6 | docs/OBSERVATORY.md §4 | docs/MANUAL_PLAN.md §10.12 */
/** @verifies docs/BACKLOG.md#O2-19 | docs/FLIGHT.md §17 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §2 | docs/DESIGN_SYSTEM_APP.md §14.34 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §10.13 */
/** @spec docs/BACKLOG.md#O2-19 | docs/FLIGHT.md §17 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §2 | docs/DESIGN_SYSTEM_APP.md §14.34 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §10.13 */
import { expect, test, type Page, type Locator } from '@playwright/test';
import { openTab } from './shipTabs';

const full = process.env.ATG_SOLAR_END === 'full';
const reduced = process.env.ATG_SMALL_VIEW === '1';
if (reduced)
  test.use({ contextOptions: { reducedMotion: 'reduce' }, viewport: { width: 1152, height: 720 } });
test('Read the flare, set a heat-safe working distance, stow and reopen the rig, survive at the rim', async ({
  page,
}, info) => {
  test.setTimeout(300_000);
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
  await page.goto('/');
  await auth();
  const sun = page.locator('.galaxy-label[data-body=star]').filter({ hasText: 'Ryne Alpha' }).first();
  const home = page.locator('.galaxy-label--owned').filter({ hasText: 'Zemi' }).first();
  const fleet = page.getByRole('complementary', { name: 'Fleet roster' });
  const findShip = async () => {
    await button('Fleet').click();
    await button(/First hauler/i, fleet).click();
    await button('Command ship').click();
  };
  await expect(home).toBeVisible();
  await expect(sun).toBeVisible();
  await sun.click();
  const flare = page.getByText(/UNSTABLE — the star is flaring/);
  await expect(flare).toBeVisible();
  await page.waitForTimeout(980);
  await shot('01-emission');
  await button('Close contact').click();
  await button('Codex').click();
  await button(/Flight & settlement/).click();
  const warning = page.getByText(/Evacuate ships from warehouses/);
  await expect(warning).toBeAttached();
  await warning.hover();
  await shot('02-evacuate');
  await key('Escape');
  await findShip();
  await button('Send ship').click();
  await sun.click();
  const review = page.getByRole('dialog', { name: 'Review course' });
  const toggle = page.getByRole('checkbox', { name: /Collector approach/ });
  await toggle.click();
  const slide = page.getByRole('slider', { name: 'Working distance' });
  await expect(slide).toHaveValue('5');
  await expect(review).toContainText('Deep space');
  await key('Tab');
  await expect(slide).toBeFocused();
  const rect = (await slide.boundingBox())!;
  const cx = rect.x + rect.width * 0.6,
    cy = rect.y + rect.height * 0.5;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - rect.width * 0.28, cy, { steps: 10 });
  await page.mouse.up();
  expect(Number(await slide.inputValue())).toBeLessThan(4);
  await expect(slide).toBeFocused();
  await key('Home');
  await expect(slide).toHaveValue('0.25');
  await expect(review).toContainText('−72.2 HP/d');
  await shot('03-close');
  await key('End');
  await expect(slide).toHaveValue('7.75');
  for (let i = 0; i < 11; i++) await key('ArrowLeft');
  await expect(slide).toHaveValue('5');
  await expect(review).toContainText('16.88 u/d');
  await expect(review).toContainText('0.0 HP/d');
  await expect(button('Launch')).toBeEnabled();
  await shot('04-launch');
  await button('Launch').click();
  const operations = page.getByRole('region', { name: 'Active fleet operations' });
  await expect(operations).toBeVisible();
  await shot('05-approach');
  const rig = button(/Harvest Ryne Alpha/);
  await openTab(page, 'Systems', { timeout: 172_000 });
  await expect(rig).toBeVisible({ timeout: 172_000 });
  await expect(rig).toContainText('+16.7');
  await shot('06-soundings');
  await rig.click();
  await expect(button('Stop harvest')).toBeVisible();
  const counter = page.getByRole('region', { name: 'Stellar collector' });
  await expect(counter).toContainText('INTAKE');
  await expect(counter).toContainText('FLARE');
  await shot('07-rig');
  await button('Stop harvest').click();
  await expect(rig).toBeVisible();
  await expect(counter).toContainText('STANDBY');
  await shot('08-stop');
  await rig.click();
  await expect(button('Stop harvest')).toBeVisible();
  if (full) {
    await expect(button('Stop harvest')).toHaveCount(0, { timeout: 60_000 });
    await expect(counter).toContainText('STANDBY');
    await expect(counter).toContainText(/Tank (59\.9[0-9]|60\.00) \/ 60 u/);
    await expect(sun).toBeVisible();
    await shot('09-full');
    await button('Log out').click();
    await auth();
    await expect(sun).toBeVisible();
    await findShip();
    await openTab(page, 'Systems');
    await expect(counter).toContainText('STANDBY');
    await expect(counter).toContainText(/Tank 59\.\d+ \/ 60 u/);
    await expect(button(/Harvest Ryne Alpha/)).toBeEnabled();
    await expect(button('Stop harvest')).toHaveCount(0);
    await shot('10-intact');
    expect(errors).toEqual([]);
    return;
  }
  await sun.click();
  await expect(flare).toBeVisible();
  await shot('09-watch');
  await expect(sun).toHaveCount(0, { timeout: 60_000 });
  await expect(flare).toHaveCount(0);
  await expect(home).toBeVisible();
  await expect(page.getByText(/Starfall · Ryne Alpha/)).toBeVisible();
  await page.waitForTimeout(425);
  await shot('10-glow');
  await page.waitForTimeout(795);
  await shot('10-shell');
  await page.waitForTimeout(1130);
  await shot('10-cinder');
  await page.waitForTimeout(2510);
  await shot('10-after');
  await button('Defense').click();
  await button('Reports').click();
  const history = page.getByRole('region', { name: 'Report history' });
  await expect(button(/Starfall/, history)).toHaveCount(1);
  await button(/Starfall/, history).click();
  await expect(page.getByRole('region', { name: 'Event detail' })).toContainText(
    '1 ship lost to a supernova',
  );
  await shot('10-report');
  await button('Fleet').click();
  await expect(fleet).toBeVisible();
  await expect(button(/First hauler/i, fleet)).toHaveCount(0);
  await shot('11-fleet');
  await button('Log out').click();
  await auth();
  await expect(home).toBeVisible();
  await expect(sun).toHaveCount(0);
  await expect(page.getByText(/Starfall · Ryne Alpha/)).toHaveCount(0);
  await home.click();
  await shot('12-home');
  expect(errors).toEqual([]);
});
