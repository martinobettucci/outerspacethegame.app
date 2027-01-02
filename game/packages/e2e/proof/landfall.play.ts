/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { worksOver } from '../tests/panelBlocks.js';
import { printMine } from './printMine';
const printed = process.env.ATG_PRINT_PLAN === '1';
/** @verifies docs/BACKLOG.md#O5-5b | docs/OPTIONAL_SERVICES.md §5.4 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.39 | docs/MANUAL_PLAN.md §10.18 */
/** @spec docs/BACKLOG.md#O5-5b | docs/OPTIONAL_SERVICES.md §5.4 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.39 | docs/MANUAL_PLAN.md §10.18 */
/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { expect, test, type Locator } from '@playwright/test';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
import { openTab } from './shipTabs';

const convoy = process.env.ATG_CONVOY === '1';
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
  if (printed) await printMine(page, info);
  await key('r');
  const office = page.getByRole('region', { name: 'Planetary registry' });
  const rows = office.locator('.rg-roll button');
  let destination = convoy ? (process.env.ATG_CONVOY_TARGET ?? '') : '';
  if (destination) await button(destination, nav).click();
  for (let turn = 0; turn < (convoy ? 12 : 4) && !destination; turn++) {
    if (turn) await button('New charter', office).click();
    await office.getByRole('radio', { name: '5 worlds' }).click();
    await button('Reserve this quote', office).click();
    await office.getByRole('switch', { name: 'Arm the purchase' }).click();
    await button('Confirm fictional purchase').click();
    await expect(rows).toHaveCount(5);
    let best = convoy ? 30 : 67;
    for (const row of await rows.all()) {
      const climate = await row.locator('span').innerText();
      if (hostile ? !['cold', 'hot'].includes(climate) : climate !== 'temperate') continue;
      let range = Number.parseFloat(await row.locator('small').innerText());
      if (convoy) {
        const world = await row.locator('strong').innerText();
        await row.click();
        const leg = office.getByText('Invitation → ' + world + ' ·');
        await expect(leg).toBeVisible();
        const match = (await leg.innerText()).match(/· ([0-9.]+) pc/);
        if (!match) throw Error('Missing bearing from the port');
        range = Number(match[1]);
      }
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
  const move = async (item: string, dir: 'Load' | 'Unload', tons = 1) => {
    await openTab(helm, 'Hold');
    const sel = hold.getByRole('combobox', { name: 'Resource' });
    await sel.click();
    await page.keyboard.type(item);
    await key('Enter');
    // The hold names each material; `food_3` is written "cultured meals".
    await expect(sel).toHaveValue(item === 'cultured meals' ? 'food_3' : item);
    await button(dir, hold).click();
    if (dir === 'Load') await expect(hold).toContainText(item + ' · ' + tons.toFixed(1) + ' T');
    else await expect(hold).not.toContainText(item + ' · ' + tons.toFixed(1) + ' T');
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
    await openTab(helm, 'Berth', { timeout: 180_000 });
    await expect(button('Land', helm)).toBeEnabled({ timeout: 180000 });
    if (narrow && name === 'Ormir') expect(errors).toEqual([]);
    await button('Land', helm).click();
    if (narrow && name === 'Ormir') {
      await expect(page.locator('.galaxy-notice')).toContainText('Landing refused');
      await expect(helm.locator('.helm-signal')).toContainText(/in orbit/i);
      expect(errors).toEqual([
        expect.stringMatching(/server responded with a status of 409 \(Conflict\)/),
      ]);
      errors.pop();
      await shot('08-denied');
      return;
    }
    // Ormir has a spaceport; the world to settle has none.
    await expect(helm.locator('.helm-signal')).toContainText(name === 'Ormir' ? 'at the dock' : 'on the ground');
  };
  const shipping = async (direction: 'Load' | 'Unload') => {
    const roster = page.getByRole('complementary', { name: 'Fleet roster' });
    await button(/Freightline/i, roster).click();
    await button('Command ship').click();
    helm = page.getByRole('complementary', { name: /Freightline/i });
    hold = helm.getByRole('region', { name: 'Cargo hold' });
    // The load is taken at the home port, the unload made on the new colony.
    await expect(helm.locator('.helm-signal')).toContainText(direction === 'Load' ? 'at the dock' : 'on the ground');
    await openTab(helm, 'Hold');
    if (printed) {
      if (direction === 'Load') {
        const items = hold.getByRole('combobox', { name: 'Load item' });
        await items.click();
        await page.keyboard.type('mine plan');
        await key('Enter');
        await expect(items).toHaveValue(/^plan_mine(_l[23])?$/);
        await button('Load item', hold).click();
        await expect(hold).toContainText(/Item hold\s*:\s*mine plan/);
      } else {
        await expect(hold).toContainText(/Item hold\s*:\s*mine plan/);
        await button('Unload first item', hold).click();
        await expect(hold).not.toContainText('Item hold');
      }
    }
    const field = hold.getByRole('spinbutton', { name: 'Tons' });
    await field.click();
    await key('Control+a');
    await page.keyboard.type(printed ? '8' : '23');
    await move('ore', direction, printed ? 8 : 23);
    if (direction === 'Load') {
      await shot('01-ore');
      await plot(destination, '01-delivery');
      await openTab(helm, 'Hold');
      await expect(hold).toContainText(printed ? 'ore · 8.0 T' : 'ore · 23.0 T');
      await shot('01-berthed');
    } else await expect(hold).toContainText('Hold empty');
  };
  if (convoy) {
    await button('Fleet', nav).click();
    await shipping('Load');
    await button(destination, nav).click();
    await button('Civil transport').click();
    helm = page.getByRole('complementary', { name: /Invitation/i });
    hold = helm.getByRole('region', { name: 'Cargo hold' });
  }
  await expect(settlers).toContainText('211k/800k');
  await openTab(helm, 'Hold');
  await expect(hold).toContainText('Hold empty');
  await move('water', 'Load');
  await move('cultured meals', 'Load');
  await hold.hover();
  await shot('02-stores');
  await plot(destination, '03-outbound');
  await move('cultured meals', 'Unload');
  await move('water', 'Unload');
  await expect(hold).toContainText('Hold empty');
  if (hostile) {
    await openTab(helm, 'Cabin');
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
    await move('cultured meals', 'Load');
    await move('water', 'Load');
    await plot(destination, '03-freight');
    await move('oxygen', 'Unload');
    await move('water', 'Unload');
    await move('cultured meals', 'Unload');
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
  await expect(settlers).toContainText('0/800k');
  await expect(settlers).toContainText('Activate a spaceport');
  await shot('06-landed');
  if (watcher) {
    await expect(watcher.getByRole('button', { name: 'Open planet' })).toBeVisible({ timeout: 18000 });
    await watcher.screenshot({ path: info.outputPath('06-live-colony.jpeg'), type: 'jpeg', quality: 94 });
    await watcher.close();
  }
  await plot('Ormir', '07-return');
  await openTab(helm, 'Cabin');
  await expect(settlers).toContainText('0/800k');
  if (!narrow) await shot('08-back');
  await button('Log out').click();
  await login();
  await button(new RegExp(destination), nav).click();
  const surface = page.getByRole('group', { name: 'Planet surface tiles' });
  await expect(surface).toBeVisible();
  await expect(button(/Tile .*spaceport/i, surface)).toHaveCount(0);
  await wait(2200);
  await shot('09-open');
  if (convoy) {
    const manifest = page.locator('.first-manifest');
    const pick = manifest.getByRole('combobox', { name: 'First workshop' });
    await expect(pick).toHaveValue('mine');
    const row = manifest.getByRole('row').filter({ hasText: 'Ore' });
    await expect(row.locator('td')).toHaveText(['0', '15', '8', '23 T']);
    await pick.click();
    await page.keyboard.type('Depot');
    await key('Enter');
    await expect(pick).toHaveValue('depot');
    await expect(row.locator('td')).toHaveText(['0', '10', '10', '20 T']);
    await shot('10-depot');
    await key('Home');
    await expect(pick).toHaveValue('mine');
    await button('Technology DNA', manifest).click();
    await expect(button('Close technology constellation')).toBeVisible();
    await shot('11-dna');
    await key('Escape');
    await expect(button('Close technology constellation')).toHaveCount(0);
    await button('Fleet', manifest).click();
    await shipping('Unload');
    await shot('12-offloaded');
    await button(new RegExp(destination), nav).click();
    await expect(surface).toBeVisible();
    if (printed) {
      await expect(manifest).toContainText('Printed plan');
      await expect(row.locator('td')).toHaveText(['8', '0', '8', '0 T']);
      await shot('12-orbit-copy');
      await button('Technology DNA', manifest).click();
      const reader = page.locator('.plan-reader');
      const selected = page.locator('.tech-tree-node[data-selected]');
      await expect(selected).toBeInViewport({ ratio: 0.96 });
      await expect(selected).toHaveAccessibleName(/Mine, tier 0, Plan held/i);
      await expect(page.locator('.tech-dossier__status')).toContainText('Research with materials');
      const review = button('Review plan', reader);
      await review.click();
      const paid = page.getByTestId('unlock-review');
      await expect(paid).toContainText('The plan is used up.');
      await key('Escape');
      await expect(paid).toHaveCount(0);
      await expect(review).toBeFocused();
      await review.click();
      await shot('12-read');
      await confirmUnlock(page);
      await expect(reader).toHaveCount(0);
      await shot('12-learned');
      await button('Close technology constellation').click();
    }
    await expect(manifest).toHaveCount(0);
    const hand = page.locator('.ls-card-dock');
    const choose = async (name: string, action: string) => {
      const card = hand.getByRole('article', { name: new RegExp('^' + name, 'i') }).first();
      await card.hover({ position: { x: 16, y: 70 } });
      await wait(330);
      await shot('13-' + action);
      await button(action, card).click();
    };
    if (!printed) {
      await choose('mine', 'Unlock');
      await confirmUnlock(page);
    }
    await expect(hand.getByRole('article', { name: /^mine · placeable/i })).toBeVisible({ timeout: 8000 });
    await choose('mine', 'Place');
    await button(/Extract ore/i, page.getByRole('dialog'))
      .first()
      .click();
    const tile = button(/^Tile 1 —/i, surface);
    const pressTile = async () => {
      await tile.waitFor();
      const box = (await tile.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    };
    await pressTile();
    await confirmSpend(page);
    await expect(tile).toHaveAttribute('data-occupied', 'true', { timeout: 14000 });
    await shot('14-mine');
    await button('Log out').click();
    await login();
    await button(new RegExp(destination), nav).click();
    await expect(tile).toHaveAttribute('data-occupied', 'true');
    await pressTile();
    await shot('15-inspection');
    const inspector = page.locator('.ls-building-panel');
    await worksOver(inspector, 34000);
    await expect(inspector).toContainText(/Extracting ore/i);
    await shot('16-active');
  }

  expect(errors).toEqual([]);
});
