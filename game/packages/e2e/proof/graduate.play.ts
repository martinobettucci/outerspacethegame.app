/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/** @verifies docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
import { expect, test, type Locator } from '@playwright/test';
import { confirmSpend, confirmUnlock } from './confirmUnlock';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Earn a first watch through seven live observations on two new accounts', async ({ page }, info) => {
  test.setTimeout(345000);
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
  const school = page.getByRole('dialog', { name: 'Training receiver' });
  const panel = page.locator('.flight-school');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const room = () => button('First watch', nav);
  const enter = async (label: string, text: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(text);
  };
  const auth = async (id: string, name?: string) => {
    if (name) await button('No account? Awaken a new Sovereign').click();
    await enter('E-mail', id + '@atg.local');
    await key('Tab');
    await key('Control+a');
    await page.keyboard.type('Watch-bridge-47');
    if (name) {
      await enter('Sovereign name', name);
      await page.getByRole('radio', { name: 'Civic', exact: true }).click();
      await button('Awaken').click();
    } else await button('Enter the Silence').click();
    await expect(nav).toBeVisible({ timeout: 25000 });
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  };
  const exit = async () => {
    await button('Log out').click();
    await expect(button('Enter the Silence')).toBeVisible();
  };
  await page.goto('/');
  await auth('opening-0', 'Pathfinder');
  await exit();
  await auth('outpost-0', 'Waypoint');
  await exit();
  await auth('opening-0');
  await expect(button(/Nuvon/, nav)).toBeVisible();
  await key('p');
  await page.getByTestId('planet-canvas').waitFor();
  await wait(1400);
  const hand = page.locator('.ls-card-dock');
  const choose = async (key: string, action = 'Place') => {
    await page.mouse.move(2, 2);
    const card = hand.getByRole('article', { name: new RegExp('^' + key, 'i') }).first();
    await card.hover({ position: { x: 16, y: 70 } });
    await wait(280);
    await shot('card-' + key);
    await button(action, card).click();
  };

  const tag = (i: number) => button(new RegExp('^Tile ' + i + ' —', 'i'));
  const plot = async (i: number) => {
    const box = (await tag(i).boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  const insert = async (name: string, i: number, recipe?: RegExp) => {
    await choose(name);
    if (recipe) await button(recipe, page.getByRole('dialog')).first().click();
    await tag(i).waitFor();
    await plot(i);
    await confirmSpend(page);
    await expect(tag(i)).toHaveAttribute('data-occupied', 'true', { timeout: 8500 });
  };
  const unlock = async (name: string) => {
    await choose(name, 'Unlock');
    await confirmUnlock(page);
    await expect(
      hand.getByRole('article', { name: new RegExp('^' + name + ' · placeable', 'i') }),
    ).toBeVisible({ timeout: 8000 });
  };
  await insert('mine', 2, /Extract ore/i);
  await insert('depot', 6);
  await insert('telescope', 3);

  await unlock('waterworks');
  await insert('waterworks', 7, /^water/i);
  await unlock('farm');
  await insert('farm', 5, /^cultured meals/i);
  await choose('probe pad');
  await confirmSpend(page);
  await wait(850);
  await shot('building');
  await expect(page.getByLabel('Active works')).toHaveCount(0, { timeout: 65000 });
  await page.mouse.move(2, 2);
  await wait(1500);
  await shot('settled');
  const station = page.getByRole('region', { name: 'Building settings' });
  const tune = async (i: number, pct: number, crew?: number) => {
    await plot(i);
    const analog = station.getByRole('slider', { name: 'Run at' });
    await analog.click();
    await key('Home');
    for (let n = 0; n < pct / 5; n++) await key('ArrowRight');
    await expect(analog).toHaveValue(String(pct));
    if (crew !== undefined) {
      const edit = station.getByRole('spinbutton', { name: /Workforce/ });
      await edit.click();
      await key('Control+a');
      await page.keyboard.type(String(crew));
    }
    await wait(340);
    await shot('adjust-' + i);
    await button('Apply', station).click();
    await expect(station.locator('button[data-preview=false]')).toBeVisible({ timeout: 6000 });
    await key('Escape');
    await plot(i);
    await expect(analog).toHaveValue(String(pct));
    await wait(300);
    await shot('saved-' + i);
    await key('Escape');
  };

  await tune(7, 15);
  await tune(5, 15, 20);
  await tune(2, 100, 21);
  await room().click();
  await expect(button(/^Lesson 1, .*completed/, school)).toBeVisible();
  await expect(button(/^Lesson 2, .*completed/, school)).toBeVisible();
  await button(/^Lesson 6,/, school).click();
  await shot('01-crew');
  if (await button('Learn the curve', school).isVisible()) {
    await button('Learn the curve', school).click();
    await expect(page.locator('.planet-inspector .ls-efficiency')).toBeFocused();
    await shot('02-curve');
    await key('h');
  }
  await expect(button(/^Lesson 6, .*completed/, school)).toBeVisible();
  await expect(button(/^Lesson 4, .*completed/, school)).toBeVisible({ timeout: 15000 });
  await expect(button(/^Lesson 5, .*completed/, school)).toBeVisible({ timeout: 15000 });
  await button(/^Lesson 4,/, school).click();
  await shot('03-output');
  await button('Watch production', school).click();
  await expect(station).toBeVisible();
  await expect(station).toContainText(/mine/i);
  await key('Escape');
  await room().click();
  await button(/^Lesson 3,/, school).click();
  await button('Open orbital chart', school).click();
  const rack = page.getByRole('region', { name: 'Survey operations' });
  await button('Probe level 1', rack).click();
  await expect(button('Build probe', rack)).toBeEnabled();
  await button('Build probe', rack).click();
  await confirmSpend(page);
  await expect(rack).toContainText('1 in orbit');
  await shot('04-launchpad');
  await room().click();
  await expect(button(/^Lesson 7, .*completed/, school)).toBeVisible();
  await expect(button(/^Lesson 3, .*completed/, school)).toHaveCount(0);
  await button(/^Lesson 3,/, school).click();
  await expect(school).toContainText('Select Send probe');
  await shot('05-signal');
  await key('Escape');
  await button('Send probe', rack).click();
  const select = page.getByRole('combobox', { name: 'Choose destination' });
  await expect(page.locator('.galaxy-canvas canvas')).toBeFocused();
  await key('h');
  await expect(button('Resume targeting', school)).toBeVisible();
  await key('Escape');
  await expect(page.locator('.galaxy-canvas canvas')).toBeFocused();
  await expect(select).toBeVisible();
  await room().click();
  await button('Resume targeting', school).click();
  await expect(select).toBeVisible();
  await expect(select.getByRole('option', { name: 'Orrur', exact: true })).toHaveCount(1);
  await select.click();
  await page.keyboard.type('Orrur');
  await key('Enter');
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review).toContainText('Orrur');
  await shot('06-course');
  await button('Launch', review).click();
  await expect(page.locator('.galaxy-notice')).toContainText('Probe away.');
  await room().click();
  await button(/^Lesson 3,/, school).click();
  await expect(school).toContainText('in flight');
  await shot('07-flight');
  if (small) {
    await expect(school).toContainText('on station', { timeout: 55000 });
    await expect(button(/^Lesson 3, .*completed/, school)).toHaveCount(0);
    await button('Open sector chart', school).click();
  } else {
    await key('Escape');
    const contacts = page.getByRole('combobox', { name: 'Galaxy contact index' });
    await contacts.click();
    await page.keyboard.type('Orrur');
    await key('Enter');
    await expect(page.getByRole('region', { name: /Intel L[123]/ })).toBeVisible();
    await shot('07a-prior');
  }
  await expect(page.getByRole('region', { name: 'Intel L4' })).toBeVisible({ timeout: 55000 });
  await shot('08-findings');
  await room().click();
  await expect(school).toContainText('7 of 7 complete');
  await button(/^Lesson 3,/, school).click();
  await expect(school).toContainText('survey is complete');
  await wait(4000);
  const courseBox = (await school.boundingBox())!;
  const reportBox = (await page.getByRole('region', { name: 'Intel L4' }).boundingBox())!;
  expect(courseBox.x + courseBox.width).toBeLessThan(reportBox.x);
  await shot('09-earned');
  await key('Escape');
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await expect(nav).toBeVisible();
  await expect(panel).toHaveCount(0);
  await key('h');
  await expect(school).toContainText('7 of 7 complete');
  await shot('10-log');
  expect(errors).toEqual([]);
});
