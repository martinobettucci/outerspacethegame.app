/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
/** @verifies docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { confirmSpend } from './confirmUnlock';
import { cardsKeepApart } from './cardBoxes';
import { blockOf, openBlock } from '../tests/panelBlocks';

test.use({ viewport: { width: 1280, height: 800 } });

test('Invest materials, earn a permanent grade and preserve it on reconnection', async ({
  page,
}, info) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)'))
      failures.push(message.text());
  });
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  const enter = async (label: string, value: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(value);
  };

  await page.goto('/');
  await expect(page.getByLabel('E-mail', { exact: true }))
    .toBeVisible()
    .catch((e) => {
      throw failures.length ? new Error(failures.join(' / ')) : e;
    });
  test.setTimeout(185_000);
  await enter('E-mail', 'globe-3772@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await button(/Sarim/, nav).click();
  await page.getByTestId('planet-canvas').locator('canvas').waitFor();
  const pressTile = async (tile: Locator) => {
    await expect(tile).toBeAttached();
    for (let i = 0; i < 90; i++) {
      if (await tile.and(page.locator(':focus')).count()) {
        await key('Enter');
        return;
      }
      await key('Tab');
    }
    throw new Error('Surface cannot be reached by keyboard');
  };

  const review = page.getByRole('dialog', { name: 'Research delivery · Terraformer' });
  const control = blockOf(page, 'climate');
  const tech = button(/Technology DNA/);
  const node = button(/^Terraformer, tier 4,/);
  const hand = page.getByRole('article', { name: /^terraformer · /i });
  const resume = async () => {
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
    ]);
    await button(/Sarim/, nav).click();
    await page.getByTestId('planet-canvas').locator('canvas').waitFor();
  };
  const aim = async () => {
    await page.mouse.move(3, 3);
    await hand.hover({ position: { x: 12, y: 70 }, timeout: 6000 });
    await wait(340);
  };
  const approve = async () => {
    await button('Review delivery', review).click();
    await expect(button('Back', review)).toBeFocused();
    await key('Tab');
    await expect(button('Confirm delivery', review)).toBeFocused();
    await key('Enter');
    await expect(review).toHaveCount(0, { timeout: 7500 });
  };
  await wait(1900);
  await shot('01-sarim');
  await expect(button('Review cycle')).toHaveCount(0);
  await expect(hand).toHaveAttribute('data-state', 'unlockable');
  {
    await tech.click();
    await node.click();
    const dossier = page.getByRole('complementary', { name: 'Terraformer details' });
    await expect(dossier).toContainText('Research contributions');
    await shot('02-ledger');
    const fund = button('Review funding', dossier);
    await fund.click();
    await expect(review).toBeVisible();
    await expect(button('Close delivery', review)).toBeFocused();
    const steel = review.getByRole('spinbutton', { name: 'Deliver Heavy steel' });
    await expect(steel).toHaveValue('100');
    {
      await expect(review.getByRole('spinbutton', { name: 'Deliver Colonizers' })).toHaveValue('1');
      await shot('03-all-lines');
      await enter('Deliver Heavy steel', '101');
      await expect(button('Review delivery', review)).toBeDisabled();
      await enter('Deliver Heavy steel', '64');
      await key('Shift+Tab');
      await key('ArrowLeft');
      await expect(steel).toHaveValue('63');
      await enter('Deliver Colonizers', '0');
      await button('Review delivery', review).click();
      await expect(review).toContainText('Part payment');
      await wait(500);
      await shot('04-offer');
      await key('Escape');
      await expect(steel).toHaveValue('63');
      await key('Escape');
      await expect(fund).toBeFocused();
      await key('Enter');
      await expect(steel).toHaveValue('100');
      await enter('Deliver Heavy steel', '63');
      await enter('Deliver Colonizers', '0');
      await approve();
      await expect(dossier).toContainText('/ 37 T');
      await key('Escape');
      await resume();
      await aim();
      await shot('05-funding-card');
      await button('Review funding', hand).click();
    }
    await expect(steel).toHaveValue('37');
    await expect(review.getByRole('spinbutton', { name: 'Deliver Colonizers' })).toHaveValue('1');
    await expect(review).toContainText('This delivery unlocks');
    await shot('06-last-payment');
    await approve();
    await expect(hand).toBeFocused();
  }

  const existing = button(/Tile \d+ — terraformer L1/i);
  await expect(existing).toHaveCount(0);
  {
    await expect(hand).toHaveAttribute('data-state', 'placeable');
    await aim();
    await shot('07-build');
    await cardsKeepApart(page, shot);
    await aim();
    await button('Place', hand).click();
    await pressTile(button(/Tile \d+ — build terraformer/i).first());
    await confirmSpend(page);
    await button('Inspect terraformer constructing').click();
    await shot('08-site');
    // The world has its machine: the refusal holds the foot of the card, under its costs.
    await cardsKeepApart(page, (name) => shot('08b-' + name));
  }
  await openBlock(page, 'climate');
  await expect(control).toBeVisible({ timeout: 35500 });
  await openBlock(page, 'climate');
  await expect(button('Review cycle', control)).toBeVisible();
  await expect(control).toContainText('20,400k → 26,400k');
  await shot('09-machine');
  // A work lasts 24 game hours divided by the service of the machine (DESIGN_GUIDE
  // §3.4.1): the captain gives it the recommended crew before the cycle.
  const shift = blockOf(page, 'shift');
  await button(/^(Best crew|Take everyone)/, shift).click();
  // Nothing to apply when the machine already holds every free adult: the
  // announced time below is then longer.
  const apply = button('Apply', shift);
  if (await apply.isEnabled()) await apply.click();
  await expect(apply).toBeDisabled();
  await shot('09b-crew');
  await button('Review cycle', control).click();
  const check = page.getByRole('dialog', { name: 'Review atmospheric cycle' });
  await expect(check).toContainText('Grade D → C');
  await expect(button('Cancel', check)).toBeFocused();
  await wait(450);
  await shot('10-decision');
  await key('Escape');
  await expect(button('Review cycle', control)).toBeFocused();
  await key('Enter');
  await key('Tab');
  await expect(button('Begin cycle', check)).toBeFocused();
  const start = Date.now();
  await key('Enter');
  await expect(control).toContainText('Atmospheric cycle');
  await expect(button('Locate', control)).toBeFocused();
  // The wall time the screen announces: longer when the world lacks adults.
  const timer = control.locator('.ls-operation-timer__value > span:last-child');
  await expect(timer).toHaveText(/\d\d:\d\d:\d\d/);
  const [, days = '0', hours, minutes, seconds] = /(?:(\d+)d )?(\d\d):(\d\d):(\d\d)/.exec(await timer.innerText())!;
  const announced = (((Number(days) * 24 + Number(hours)) * 60 + Number(minutes)) * 60 + Number(seconds)) * 1000;
  test.setTimeout(185_000 + announced);
  await key('Enter');
  await page.mouse.move(2, 2);
  await wait(2950);
  await shot('11-processing');
  await wait(1750);
  await shot('12-vapour');
  await resume();
  await pressTile(existing);
  await expect(control).toContainText('Atmospheric cycle');
  await wait(1500);
  await shot('13-recovered');
  await expect(control).toContainText('Permanent improvement recorded', {
    timeout: Math.max(44000, announced + 20_000),
  });
  const elapsed = Date.now() - start;
  expect(elapsed).toBeGreaterThanOrEqual((24 * 3600000) / Number(process.env.TIME_SCALE) - 200);
  await expect(control).toContainText('Grade C');
  await expect(control).toContainText('26,400k');
  await expect(button('Review cycle', control)).toHaveCount(0);
  await shot('14-complete');
  await resume();
  await pressTile(existing);
  await expect(control).toContainText('Grade C');
  await expect(control).toContainText('26,400k');
  await expect(control).toContainText('Permanent improvement recorded');
  await expect(button('Review cycle', control)).toHaveCount(0);
  await wait(900);
  await shot('15-permanent');
  expect(failures).toEqual([]);
  console.log(JSON.stringify({ elapsed, grade: 'C', capacity: 26400, failures }));
});
