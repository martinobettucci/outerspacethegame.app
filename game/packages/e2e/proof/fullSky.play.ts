/** @spec docs/BACKLOG.md#O6-43 | docs/BACKLOG.md §P0.4 | docs/MVP.md §1 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §2.2 | docs/OVERHAUL.md §O6.1 | docs/DESIGN_SYSTEM_APP.md §8 */
/** @verifies docs/BACKLOG.md#O6-43 | docs/BACKLOG.md §P0.4 | docs/MVP.md §1 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §2.2 | docs/OVERHAUL.md §O6.1 | docs/DESIGN_SYSTEM_APP.md §8 */
import { expect as check, test, type Locator } from '@playwright/test';

/**
 * A newcomer founds a world although five scouts crowd every free place.
 * Prepare a new database with prepareCareer.ts saturated for each run.
 */
const expect = check.configure({ timeout: 20_000 });
const small = process.env.ATG_SMALL_VIEW === '1';
const WARDEN = { email: 'full-sky@atg.local', password: 'OrbitStage-47' };
const LATE = { email: 'late-sovereign@atg.local', password: 'Watch-bridge-47' };
const SCOUTS = 5;

test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Five scouts on station do not keep a new Sovereign out', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const nav = page.getByRole('navigation', { name: 'Main' });
  const roster = page.getByRole('complementary', { name: 'Fleet roster' });
  const scouts = roster.getByRole('button', { name: /probe/i });
  const owned = page.locator('.galaxy-label--owned');
  const shot = async (name: string) => {
    await page.waitForTimeout(350);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  async function enter(field: Locator, text: string) {
    await field.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.type(text);
  }
  async function identify(who: { email: string; password: string }) {
    await enter(page.getByLabel('E-mail', { exact: true }), who.email);
    await enter(page.getByLabel('Password', { exact: true }), who.password);
  }
  async function logIn(who: { email: string; password: string }) {
    await identify(who);
    await page.keyboard.press('Enter');
    await expect(nav).toBeVisible({ timeout: 25_000 });
    await expect(owned).toHaveCount(1);
  }
  async function logOut() {
    await button('Log out').click();
    await expect(button('Enter the Silence')).toBeVisible();
  }
  /** The Warden's own roster shows the blockade, before and after. */
  async function blockade(name: string) {
    await logIn(WARDEN);
    await page.keyboard.press('f');
    await expect(roster).toBeVisible();
    await expect(scouts).toHaveCount(SCOUTS);
    await shot(name);
    await logOut();
  }

  await page.goto('/');
  await blockade('01-five-scouts');

  await button('No account? Awaken a new Sovereign').click();
  await identify(LATE);
  await enter(page.getByLabel('Sovereign name', { exact: true }), 'Maren');
  await button('Awaken').click();
  await expect(nav).toBeVisible({ timeout: 25_000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(owned).toHaveCount(1);
  const home = (await owned.locator('span').innerText()).trim();
  await shot('02-newcomer-chart');

  // The world is hers to build on.
  await nav.getByRole('group', { name: 'Planets' }).getByRole('button', { name: home, exact: true }).click();
  await expect(page.getByRole('heading', { level: 2, name: home, exact: true })).toBeVisible();
  await expect(page.locator('.planet-plaque')).toContainText('Colony grace until');
  await expect(page.getByTestId('first-steps-hint')).toContainText('place a Mine');
  await page.waitForTimeout(1500);
  await shot('03-newcomer-home');

  // The account and its world are kept.
  await logOut();
  await logIn(LATE);
  await expect(owned.locator('span')).toHaveText(home);
  await logOut();

  // Nothing was taken from the Sovereign who was there first.
  await blockade('04-scouts-unmoved');
  expect(errors).toEqual([]);
});
