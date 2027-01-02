/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/MANUAL_PLAN.md §10.125 */
/** Prepared `diplomacy court` career, at the speed of the game. Three sovereigns look at their own world
 * within the same minutes: three hours, one clock. Each reads the hour in the header, opens the bulletin and
 * its Codex key, then finds the world on the star chart. ATG_SMALL_VIEW=1 uses the small desktop in French,
 * ATG_PHONE=1 a phone held sideways in French, with a finger. The north neighbour drew nearly the hour of the
 * host (5.205 and 5.211), hence the east one. */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { localRun } from '../localRun';
import { collectClipping } from '../tests/clipping';
import { shot } from './channelSteps';
import { VIEWS } from './views';

const small = process.env.ATG_SMALL_VIEW === '1', phone = process.env.ATG_PHONE === '1', fr = small || phone;
test.use({
  ...VIEWS[phone ? 2 : small ? 1 : 0][1],
  launchOptions: { executablePath: localRun('played').executablePath, args: ['--enable-unsafe-swiftshader'] },
});
const words = fr
  ? { nav: 'Navigation principale', hour: /^Heure locale (\d\d):(\d\d), (.+?)\. /, title: 'Heure et météo d’un monde', rules: /changent seulement l’image/ }
  : { nav: 'Main', hour: /^Local hour (\d\d):(\d\d), (.+?)\. /, title: 'Hour and weather of a world', rules: /change the picture only/ };
const press = (target: Locator) => (phone ? target.tap() : target.click());

async function visit(page: Page, account: string) {
  await page.goto('/');
  await press(page.getByLabel('E-mail', { exact: true }));
  await page.keyboard.type(account + '@atg.local');
  await page.keyboard.press('Tab');
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ })).toBeVisible({ timeout: 45_000 });
  if (fr) {
    await press(page.getByRole('button', { name: 'Bridge settings' }));
    await press(page.getByRole('radio', { name: 'Français', exact: true }));
    await page.keyboard.press('Escape');
  }
  const nav = page.getByRole('navigation', { name: words.nav, exact: true });
  await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
  await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
  await page.waitForTimeout(2500);
  return nav;
}

test('Three sovereigns see three hours at the same time', async ({ browser }, proof) => {
  test.setTimeout(290_000);
  const errors: string[] = [], seen: { minutes: number; weather: string }[] = [];
  const started = Date.now();
  for (const [i, account] of ['embassy-1123', 'embassy-east', 'embassy-south'].entries()) {
    const page = await browser.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    const nav = await visit(page, account);
    const reading = page.locator('button.sky-reading');
    await expect(reading).toHaveAccessibleName(words.hour, { timeout: 30_000 });
    const [, hour, minute, weather] = (await reading.getAttribute('aria-label'))!.match(words.hour)!;
    seen.push({ minutes: Number(hour) * 60 + Number(minute), weather: weather! });
    expect(await page.locator('.planet-stage').evaluate(collectClipping)).toEqual([]);
    await shot(page, proof, `${i + 1}-colony`);
    if (i === 0) {
      await press(reading);
      const bulletin = page.getByRole('dialog', { name: fr ? 'Bulletin météo' : 'Weather bulletin' });
      await expect(bulletin.locator('.sky-sun')).toBeVisible();
      await press(bulletin.getByRole('button', { name: /^Codex/ }));
      const codex = page.getByRole('dialog').filter({ hasText: words.title });
      await expect(codex).toBeVisible();
      await expect(codex.getByText(words.title, { exact: true }).last()).toBeInViewport();
      await expect(codex).toContainText(words.rules);
      await shot(page, proof, '1-codex');
      await page.keyboard.press('Escape');
      await expect(codex).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(bulletin).toHaveCount(0);
      await expect(reading).toBeFocused();
    }
    await press(nav.getByRole('button', { name: fr ? /^Galaxie/ : /^Galaxy/ }));
    await expect(page.getByTestId('galaxy-canvas').locator('canvas').first()).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(2500);
    await shot(page, proof, `${i + 1}-chart`);
    await page.close();
  }
  console.info(JSON.stringify({ seen, minutes: (Date.now() - started) / 60_000 }));
  // The visits last a few minutes, four times less than what separates two steps of the reading.
  expect(new Set(seen.map(({ minutes }) => minutes)).size, 'three different hours').toBe(3);
  expect(errors).toEqual([]);
});
