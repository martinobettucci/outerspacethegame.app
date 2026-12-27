/** @spec docs/BACKLOG.md#O6-38 | docs/OVERHAUL.md §§O6.32, O6.38 */
/** @verifies docs/BACKLOG.md#O6-38 | docs/OVERHAUL.md §§O6.32, O6.38 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @verifies docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 */
// Register the first pilot in a freshly migrated development universe.
// The standard populated demonstration intentionally has real neighbours.
import { expect, test, type Locator } from '@playwright/test';
import { confirmSpend } from './confirmUnlock';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  actionTimeout: 45000,
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Follow Sector watch alone by keyboard without earning a foreign signal', async ({ page }, info) => {
  test.setTimeout(1200000);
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
    expect(errors).toEqual([]);
  };
  const button = (name: string | RegExp, parent?: Locator) =>
    (parent ?? page).getByRole('button', { name, exact: typeof name === 'string' });
  const nav = page.getByRole('navigation', { name: 'Main', exact: true });
  const reach = async (target: Locator) => {
    await expect(target).toBeAttached({ timeout: 45000 });
    for (let i = 0; i < 120; i++) {
      if (await target.and(page.locator(':focus')).count()) return;
      await key('Tab');
    }
    await expect(target).toBeFocused();
  };
  const press = async (target: Locator) => {
    await reach(target);
    await key('Enter');
  };
  const school = page.getByRole('dialog', { name: 'Training receiver' });
  const lesson = button(/^Lesson 7, Sector watch$/, school);
  const title = school.getByRole('heading', { name: 'Sector watch', exact: true });
  const chart = button('Open sector chart', school);
  const open = async () => {
    await key('h');
    await expect(school).toBeFocused({ timeout: 45000 });
    const dial = school.getByRole('slider', { name: 'Lesson tuner' });
    await reach(dial);
    await key('End');
    await expect(dial).toHaveAttribute('aria-valuetext', 'Sector watch');
    await expect(lesson).toHaveAttribute('aria-current', 'step');
    await expect(title).toBeVisible();
  };
  const quiet = async () => {
    await expect(school).toContainText('Open the chart to see what is recorded so far.');
    await expect(school).toContainText('2 of 7 complete');
    await expect(lesson).toBeVisible();
    await expect(chart).toBeEnabled();
  };

  await page.goto('/');
  await press(button('No account? Awaken a new Sovereign'));
  await reach(page.getByLabel('E-mail', { exact: true }));
  await page.keyboard.type('mira-' + Date.now() + '@atg.local');
  await key('Tab');
  await expect(page.getByLabel('Password', { exact: true })).toBeFocused();
  await page.keyboard.type('Starter-' + Date.now());
  await reach(page.getByLabel('Sovereign name', { exact: true }));
  await page.keyboard.type('Mira');
  await expect(page.getByRole('radio', { name: 'Industrialist' })).toBeChecked();
  await press(button('Awaken'));
  await expect(nav).toBeVisible({ timeout: 60000 });
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60000 });
  await open();
  await expect(school).toContainText('0 of 7 complete');
  await expect(school).toContainText('Build the telescope to add your first observations.');
  await shot('01-no-lens');
  await press(button('Find the telescope', school));
  const card = page.getByRole('article', { name: /^telescope · placeable/i });
  await expect(card).toBeFocused({ timeout: 45000 });
  await expect(page.getByLabel('Active works')).toHaveCount(0);
  await key('Enter');
  const cancel = button('Cancel placement');
  await expect(cancel).toBeVisible();
  await key('Escape');
  await expect(cancel).toHaveCount(0);
  await expect(page.getByLabel('Active works')).toHaveCount(0);
  await expect(button(/^Tile .* — telescope L/i)).toHaveCount(0);
  await shot('02-cancelled');

  await expect(card).toBeFocused();
  await key('Enter');
  await expect(cancel).toBeVisible();
  // Jump to the last card before tabbing back through the bridge to the parcels.
  await key('End');
  await press(page.getByRole('link', { name: 'Skip to game view' }));
  await expect(page.getByRole('main')).toBeFocused();
  const tile = button(/^Tile 3 — build telescope/i);
  await reach(tile);
  await expect(tile).toBeInViewport();
  await shot('03-parcel');
  await key('Enter');
  await confirmSpend(page, 'keyboard');
  const placed = button(/^Tile 3 — telescope L/i);
  await expect(placed).toHaveAttribute('data-occupied', 'true', { timeout: 45000 });
  await open();
  await expect(button(/^Lesson 2, .*completed/, school)).toBeVisible({ timeout: 85000 });
  await quiet();
  await shot('04-listening');
  await press(chart);
  await expect(school).toHaveCount(0);
  await expect(button('Galaxy', nav)).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60000 });

  const reconnect = page.getByRole('link', { name: 'Reconnect to bridge' });
  await reach(reconnect);
  await Promise.all([page.waitForEvent('load'), key('Enter')]);
  await expect(nav).toBeVisible({ timeout: 60000 });
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60000 });
  await key('p');
  await expect(placed).toHaveAttribute('data-occupied', 'true', { timeout: 45000 });
  await open();
  await quiet();
  await shot('05-still-quiet');
  await press(chart);
  await expect(page.getByRole('combobox', { name: 'Galaxy contact index' })).toBeVisible();
  await key('c');
  const quietDesk = page.getByRole('region', { name: 'First contact' });
  await expect(quietDesk.getByRole('heading', { name: 'Break the Silence' })).toBeVisible({
    timeout: 45000,
  });
  await expect(quietDesk).toContainText('Their reply opens a private channel.');
  await expect(page.getByRole('log')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Open channels' })).toHaveCount(0);
  await shot('06-alone');
  await press(button('Open the galaxy', quietDesk));
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60000 });
  expect(errors).toEqual([]);
});
