/** @spec docs/BACKLOG.md §P0.4 | docs/BACKLOG.md#O6-26 | docs/MVP.md §1 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §2.2 | docs/OVERHAUL.md §O6.1 | docs/DESIGN_SYSTEM_APP.md §8 */
/** @verifies docs/BACKLOG.md §P0.4 | docs/BACKLOG.md#O6-26 | docs/MVP.md §1 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §2.2 | docs/OVERHAUL.md §O6.1 | docs/DESIGN_SYSTEM_APP.md §8 */
import { expect as check, test, type Locator } from '@playwright/test';

/**
 * A registration refused because no region can hold a founding world.
 * Prepare a separate database with prepareCareer.ts saturated.
 */
const expect = check.configure({ timeout: 20_000 });
const small = process.env.ATG_SMALL_VIEW === '1';
const LATE = 'late-sovereign@atg.local';
const PASSWORD = 'Watch-bridge-47';
const REFUSED =
  'No free region can hold a founding world right now. Nothing was created. Try again later.';

test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('A full sky refuses a new Sovereign and keeps nothing of the attempt', async ({ page }, info) => {
  const errors: string[] = [];
  let refusals = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (m.text().includes('503 (Service Unavailable)')) refusals++;
    else if (!m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const alert = page.getByRole('alert');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const email = page.getByLabel('E-mail', { exact: true });
  const password = page.getByLabel('Password', { exact: true });
  const shot = async (name: string) => {
    await page.waitForTimeout(350);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  async function enter(field: Locator, text: string) {
    await field.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.type(text);
  }

  await page.goto('/');
  await button('No account? Awaken a new Sovereign').click();
  await enter(email, LATE);
  await enter(password, PASSWORD);
  await enter(page.getByLabel('Sovereign name', { exact: true }), 'Maren');
  await button('Awaken').click();
  await expect(alert).toHaveText(REFUSED);
  await expect(alert).toBeInViewport();
  await expect(nav).toHaveCount(0);
  // The form is kept, so a later attempt costs one key.
  await expect(email).toHaveValue(LATE);
  await shot('01-refused');

  // The keyboard gets the same answer. A kept account would say that the address is taken.
  await password.click();
  await page.keyboard.press('Enter');
  await expect.poll(() => refusals).toBe(2);
  await expect(alert).toHaveText(REFUSED);

  // There is nobody to log in as.
  await button('Already awake? Log in').click();
  await expect(alert).toHaveCount(0);
  await button('Enter the Silence').click();
  await expect(alert).toHaveText('Unknown e-mail or wrong password.');
  await expect(nav).toHaveCount(0);
  await shot('02-no-account');

  // The Sovereign already here is unaffected and still alone.
  await enter(email, 'full-sky@atg.local');
  await enter(password, 'OrbitStage-47');
  await page.keyboard.press('Enter');
  await expect(nav).toBeVisible({ timeout: 25_000 });
  await expect(page.locator('.galaxy-label--owned')).toHaveCount(1);
  await shot('03-the-only-sovereign');
  expect(errors).toEqual([]);
});
