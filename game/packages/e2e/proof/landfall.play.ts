/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { expect, test, type Locator } from '@playwright/test';

const watch = process.env.ATG_WATCH_SURVEY === '1';
const hostile = process.env.ATG_HOSTILE === '1';
const narrow = process.env.ATG_SMALL_PORT === '1';
const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Deliver settlers and stores to a charter and bring the transport home', async ({ page }, info) => {
  test.setTimeout(510000);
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
    await enter('E-mail', 'jump-17936@atg.local');
    await key('Tab');
    await key('Control+a');
    await page.keyboard.type('OrbitStage-47');
    await key('Enter');
    await expect(button(/Ormir/, nav)).toBeVisible();
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  };
  await page.goto('/');
  await login();
  await key('r');
  const office = page.getByRole('region', { name: 'Planetary registry' });
  const rows = office.locator('.rg-roll button');
  let destination = '';
  for (let turn = 0; turn < 4 && !destination; turn++) {
    if (turn) await button('New charter', office).click();
    await office.getByRole('radio', { name: '5 worlds' }).click();
    await button('Reserve this quote', office).click();
    await office.getByRole('switch', { name: 'Arm the purchase' }).click();
    await button('Confirm fictional purchase').click();
    await expect(rows).toHaveCount(5);
    let best = 67;
    for (const row of await rows.all()) {
      const climate = await row.locator('span').innerText();
      if (hostile ? !['cold', 'hot'].includes(climate) : climate !== 'temperate') continue;
      const range = Number.parseFloat(await row.locator('small').innerText());
      if (range < best) {
        best = range;
        destination = await row.locator('strong').innerText();
      }
    }
    if (destination) await rows.filter({ hasText: destination }).first().click();
  }
  expect(destination).not.toEqual('');
  const image = office.getByRole('img', { name: 'Orbital survey of ' + destination });
  await expect(image).toBeVisible();
  await wait(1350);
  await shot('01-choice');
  const watcher = watch ? await page.context().newPage() : null;
  if (watcher) {
    watcher.on('pageerror', (e) => errors.push(e.message));
    await watcher.goto('/');
    await watcher
      .getByRole('navigation', { name: 'Main' })
      .getByRole('button', { name: destination, exact: true })
      .click();
    await expect(watcher.getByRole('button', { name: 'Civil transport' })).toBeVisible();
  }
  await button('Civil transport').click();
  let helm = page.getByRole('complementary', { name: /Invitation/i });
  const settlers = helm.getByRole('region', { name: 'Settlers' });
  let hold = helm.getByRole('region', { name: 'Cargo hold' });
  const move = async (item: string, dir: 'Load' | 'Unload') => {
    const sel = hold.getByRole('combobox', { name: 'Resource' });
    await sel.click();
    await page.keyboard.type(item);
    await key('Enter');
    await expect(sel).toHaveValue(item.replace(' ', '_'));
    await button(dir, hold).click();
    if (dir === 'Load') await expect(hold).toContainText(item + ' · 1.0 T');
    else await expect(hold).not.toContainText(item + ' · 1.0 T');
  };
  const plot = async (name: string, frame: string) => {
    await button('Send ship', helm).click();
    const select = page.getByRole('combobox', { name: 'Choose destination' });
    await expect(select.getByRole('option', { name, exact: true })).toHaveCount(1);
    await select.click();
    await page.keyboard.type(name);
    await key('Enter');
    const review = page.getByRole('dialog', { name: 'Review course' });
    await expect(review).toContainText(name);
    await expect(button('Launch', review)).toBeEnabled();
    if (narrow)
      await expect(review).toContainText(
        (name === 'Ormir' ? 'Arrival' : 'Return') + ' dock · Ormir · Hull M needs spaceport L2',
      );
    const port = review.locator('.dock-observation').filter({ hasText: 'Ormir' });
    await expect(port).toHaveCount(1);
    if (!narrow) await expect(port.locator('summary').first()).toContainText('Fits current port');
    await port.locator('summary').first().click();
    await expect(port.locator('.port-clearance')).toContainText(narrow ? 'Too small' : 'Can dock');
    await port.locator('.port-clearance').hover();
    await shot(frame + '-docks');
    await port.locator('summary').first().click();
    await shot(frame);
    await button('Launch', review).click();
    await expect(review).toHaveCount(0);
    await expect(button('Land', helm)).toBeEnabled({ timeout: 180000 });
    if (narrow && name === 'Ormir') expect(errors).toEqual([]);
    await button('Land', helm).click();
    if (narrow && name === 'Ormir') {
      await expect(page.locator('.galaxy-notice')).toContainText('Landing refused');
      await expect(helm.locator('.helm-signal')).toContainText(/hovering/i);
      expect(errors).toEqual([
        expect.stringMatching(/server responded with a status of 409 \(Conflict\)/),
      ]);
      errors.pop();
      await shot('08-denied');
      return;
    }
    await expect(helm.locator('.helm-signal')).toContainText(/docked/i);
  };
  await expect(settlers).toContainText('211/800');
  await expect(hold).toContainText('Hold empty');
  await move('water', 'Load');
  await move('food 3', 'Load');
  await hold.hover();
  await shot('02-stores');
  await plot(destination, '03-outbound');
  await move('food 3', 'Unload');
  await move('water', 'Unload');
  await expect(hold).toContainText('Hold empty');
  if (hostile) {
    await expect(settlers).toContainText('Shortage: surface oxygen does not cover one day.');
    await expect(button('Review landing', settlers)).toBeDisabled();
    await settlers.getByText('Vital reserves', { exact: true }).hover();
    await shot('03-air-short');
    await button('Fleet', nav).click();
    const roster = page.getByRole('complementary', { name: 'Fleet roster' });
    await button(/First hauler/i, roster).click();
    await button('Command ship').click();
    helm = page.getByRole('complementary', { name: /First hauler/i });
    hold = helm.getByRole('region', { name: 'Cargo hold' });
    await move('oxygen', 'Load');
    await move('food 3', 'Load');
    await move('water', 'Load');
    await plot(destination, '03-freight');
    await move('oxygen', 'Unload');
    await move('water', 'Unload');
    await move('food 3', 'Unload');
    await expect(hold).toContainText('Hold empty');
    await shot('03-supplied');
    helm = page.getByRole('complementary', { name: /Invitation/i });
    hold = helm.getByRole('region', { name: 'Cargo hold' });
  }
  await button(destination, nav).click();
  await expect(image).toBeVisible();
  await expect(button('Disembark settlers')).toBeVisible();
  await wait(850);
  await shot('04-flotilla');
  if (watcher) {
    await expect(watcher.getByRole('button', { name: 'Disembark settlers' })).toBeVisible({
      timeout: 15000,
    });
    await watcher.screenshot({ path: info.outputPath('04-live-tender.jpeg'), type: 'jpeg', quality: 94 });
  }
  await button('Disembark settlers').click();
  const review = button('Review landing', settlers);
  await expect(review).toBeEnabled();
  const reserves = settlers.getByText('Vital reserves', { exact: true });
  await expect(reserves).toBeVisible();
  await reserves.hover();
  await shot('04-reserves');
  await review.click();
  await expect(settlers).toContainText('Land on ' + destination + '?');
  await shot('05-review');
  await button('Cancel', settlers).click();
  await expect(settlers).toContainText('Review closed.');
  await review.click();
  await button('Confirm landing', settlers).click();
  await expect(page.locator('.galaxy-notice')).toContainText('Colony founded · ' + destination);
  await expect(settlers).toContainText('0/800');
  await expect(settlers).toContainText('Activate a spaceport');
  await shot('06-landed');
  if (watcher) {
    await expect(watcher.getByRole('button', { name: 'Open planet' })).toBeVisible({ timeout: 18000 });
    await watcher.screenshot({ path: info.outputPath('06-live-colony.jpeg'), type: 'jpeg', quality: 94 });
    await watcher.close();
  }
  await plot('Ormir', '07-return');
  await expect(settlers).toContainText('0/800');
  if (!narrow) await shot('08-back');
  await button('Log out').click();
  await login();
  await button(new RegExp(destination), nav).click();
  const surface = page.getByRole('group', { name: 'Planet surface tiles' });
  await expect(surface).toBeVisible();
  await expect(button(/Tile .*spaceport/i, surface)).toHaveCount(0);
  await wait(2200);
  await shot('09-open');
  expect(errors).toEqual([]);
});
