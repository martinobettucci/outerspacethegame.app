/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @verifies docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 */
/** @verifies docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/**
 * A new Sovereign reads what a mine is for before placing one, an industrialist
 * what a bilge purifier is for before making it, in both languages, then the same on a
 * phone with the finger. Play it on a fresh `flight` career, whose world has a
 * waterworks.
 */
import { devices, expect, test, type Browser, type Locator, type Page, type TestInfo } from '@playwright/test';
import { gearEffect, levelLines, purposeOf } from '@atg/shared';
import { spendCopy } from '../../client/src/unlock/spendCopy';
import { bridgeOrders } from './bridgeOrders';
import { confirmUnlock } from './confirmUnlock';
import { tabTo } from './tabTo';
import { wheelTo } from './wheelTo';
import { blockOf, openBlock } from '../tests/panelBlocks';

const NAV = /^(Main|Navigation principale)$/;
const HAND = /^(Construction cards|Cartes de construction)$/;
const WATER = /waterworks|station de pompage/i;

async function colony(page: Page) {
  const planets = page.getByRole('navigation', { name: NAV })
    .getByRole('group', { name: /^(Planets|Planètes)$/ });
  await planets.getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 45_000 });
}

/** A new world has free plots: the mine says what it is for on its card, then
 * first in the review that opens before it is placed. */
async function mineBeforeItIsPlaced(browser: Browser, info: TestInfo, tag: string,
  view: { width: number; height: number } | 'phone') {
  const phone = view === 'phone';
  const context = await browser.newContext({ baseURL: info.project.use.baseURL,
    ...(phone ? devices['Pixel 7'] : { viewport: view }) });
  const page = await context.newPage();
  const press = (target: Locator) => (phone ? target.tap() : target.click());
  page.setDefaultTimeout(45_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await press(page.getByRole('button', { name: 'No account? Awaken a new Sovereign' }));
  for (const [label, value] of [['E-mail', 'purpose-' + Date.now() + '@atg.local'],
    ['Password', 'Purpose-' + Date.now() + '-ore'], ['Sovereign name', 'Reader']] as const) {
    await press(page.getByLabel(label, { exact: true }));
    await page.keyboard.type(value);
  }
  await press(page.getByRole('button', { name: 'Awaken', exact: true }));
  await expect(page.getByRole('navigation', { name: NAV })).toBeVisible({ timeout: 30_000 });
  const review = page.getByTestId('spend-review');
  const about = review.locator('[data-part="about"]');
  for (const lang of phone ? ['fr'] as const : ['en', 'fr'] as const) {
    const fr = lang === 'fr';
    if (fr) {
      await press(page.getByRole('button', { name: 'Bridge settings' }));
      await press(page.getByRole('radio', { name: 'Français', exact: true }));
      await page.keyboard.press('Escape');
    }
    await colony(page);
    const card = page.getByRole('region', { name: HAND }).getByRole('article').filter({ hasText: /^mine/i }).first();
    if (phone) await card.tap({ position: { x: 16, y: 70 } });
    else {
      await page.mouse.move(2, 2);
      await card.hover({ position: { x: 16, y: 70 } });
    }
    await page.waitForTimeout(350);
    await expect(card).toContainText(purposeOf('building', 'mine', lang));
    await page.screenshot({ path: info.outputPath(`${tag}-${lang}-1-card.jpeg`), type: 'jpeg', quality: 94 });
    await press(card.getByRole('button', { name: fr ? 'Placer' : 'Place', exact: true }));
    // A mine first asks what it extracts.
    const recipes = page.getByRole('dialog').getByRole('button', { name: fr ? /minerai/i : /Extract ore/ });
    await recipes.or(review).first().waitFor();
    if (await recipes.count()) {
      await press(recipes.first());
      // A free plot lies a little above the middle of the ground.
      const ground = page.getByTestId('planet-canvas');
      const box = (await ground.boundingBox())!;
      const position = { x: box.width / 2, y: box.height / 2 - 20 };
      if (phone) await ground.tap({ position });
      else await ground.click({ position });
    }
    await expect(about).toContainText(purposeOf('building', 'mine', lang));
    // One table of figures, its three levels, then the one limit; nothing twice.
    const table = about.locator('.about-levels');
    await expect(table).toHaveCount(1);
    await expect(table.locator('thead th')).toHaveText(fr
      ? [/./, 'Niveau 1', 'Niveau 2', 'Niveau 3'] : [/./, 'Level 1', 'Level 2', 'Level 3']);
    await expect(table.locator('tbody th')).toHaveText(levelLines('mine', { population: 0, tiles: 0, recipe: 'extract:ore' })
      .map(({ id }) => spendCopy[lang].rows[id]));
    await expect(about.locator('.about-limit')).toHaveText(fr ? 'Une par gisement.' : 'One per deposit.');
    await expect(review.locator('.level-table')).toHaveCount(0);
    // The table fits the window: nothing to scroll sideways.
    expect(await table.evaluate((node) => node.parentElement!.scrollWidth - node.parentElement!.clientWidth)).toBeLessThanOrEqual(0);
    await wheelTo(table);
    await page.screenshot({ path: info.outputPath(`${tag}-${lang}-2-mine.jpeg`), type: 'jpeg', quality: 94 });
    await press(review.locator('.unlock-cancel'));
    await expect(review).toHaveCount(0);
    // The card stays in hand for another plot: put it down.
    const hint = page.locator('.planet-placement-hint button');
    await press(hint);
    await expect(hint).toHaveCount(0);
  }
  expect(errors).toEqual([]);
  await context.close();
}

test('What a thing is for is read before it is paid', async ({ page, browser }, info) => {
  const { shot, login } = bridgeOrders(page, info);
  test.setTimeout(480_000);
  page.setDefaultTimeout(45_000);
  const small = process.env.ATG_SMALL_VIEW === '1';
  if (small) await page.setViewportSize({ width: 1152, height: 720 });
  const tag = small ? '1152' : '1440';
  await mineBeforeItIsPlaced(browser, info, tag,
    small ? { width: 1152, height: 720 } : { width: 1440, height: 900 });
  await login('flight-2628@atg.local', 'OrbitStage-47');
  const review = page.getByTestId('spend-review');
  const shop = blockOf(page, 'gear');
  const about = review.locator('[data-part="about"]');
  const openWaterworks = async () => {
    const tile = page.getByRole('button', { name: WATER }).first();
    await tabTo(tile);
    await page.keyboard.press('Enter');
    await expect(shop).toBeVisible({ timeout: 30_000 });
    await openBlock(page, 'gear');
  };
  const recipe = shop.locator('.cmd-fabrication-recipe').filter({ hasText: /bilge purifier|purificateur de cale/i }).first();

  for (const lang of ['en', 'fr'] as const) {
    const fr = lang === 'fr';
    if (fr) {
      await page.getByRole('button', { name: 'Bridge settings' }).click();
      await page.getByRole('radio', { name: 'Français', exact: true }).click();
      await page.keyboard.press('Escape');
    }
    await colony(page);

    // The purifier, in the list of the waterworks, before any order.
    await openWaterworks();
    await wheelTo(recipe.locator('summary'));
    await expect(recipe.locator('.purpose-line')).toHaveText(purposeOf('gear', 'bilge_purifier', lang));
    // The detail stays open from one language to the other.
    if (await recipe.locator('details.about-more').getAttribute('open') === null) {
      await recipe.locator('summary').click();
    }
    await expect(recipe.locator('.about')).toContainText(gearEffect('bilge_purifier', lang)!);
    await wheelTo(recipe.locator('.about'));
    await shot(`${tag}-${lang}-3-purifier`);

    if (!fr) {
      const unlock = recipe.getByRole('button', { name: /^Unlock / });
      if (await unlock.count()) {
        await wheelTo(unlock);
        await unlock.click();
        const study = page.getByRole('dialog', { name: /^Unlock / });
        await expect(study.locator('[data-part="about"]')).toContainText(purposeOf('gear', 'bilge_purifier', 'en'));
        await shot(`${tag}-en-4-unlock`);
        await confirmUnlock(page);
      }
    }
    const make = recipe.getByRole('button', { name: fr ? /^Fabriquer / : /^Fabricate / });
    await wheelTo(make);
    await make.click();
    await expect(about).toContainText(purposeOf('gear', 'bilge_purifier', lang));
    await shot(`${tag}-${lang}-5-make`);
    await review.locator('.unlock-cancel').click();
    await expect(review).toHaveCount(0);

    // The manual says where to read it.
    await page.getByRole('navigation', { name: NAV }).getByRole('button', { name: 'Codex', exact: true }).click();
    const book = page.getByRole('dialog', { name: 'Codex' });
    await book.getByRole('button', { name: fr ? 'Atelier d’équipement' : 'Ship gear', exact: true }).click();
    const rule = book.getByText(fr ? 'Ce que ça change' : 'What it changes', { exact: false }).first();
    await expect(rule).toBeVisible();
    await shot(`${tag}-${lang}-6-codex`);
    await page.keyboard.press('Escape');
    await expect(book).toHaveCount(0);
  }
  if (small) return;
  await mineBeforeItIsPlaced(browser, info, 'phone', 'phone');

  // The same words with the finger, on a phone, in French.
  const phone = await browser.newContext({ ...devices['Pixel 7'], baseURL: info.project.use.baseURL });
  const hand = await phone.newPage();
  const errors: string[] = [];
  hand.on('pageerror', (error) => errors.push(error.message));
  await hand.goto('/');
  for (const [label, value] of [['E-mail', 'flight-2628@atg.local'], ['Password', 'OrbitStage-47']] as const) {
    await hand.getByLabel(label, { exact: true }).tap();
    await hand.keyboard.type(value);
  }
  await hand.getByRole('button', { name: 'Enter the Silence' }).tap();
  await expect(hand.getByRole('navigation', { name: NAV })).toBeVisible({ timeout: 30_000 });
  await hand.getByRole('button', { name: /^(Bridge settings|Réglages.*)$/ }).tap();
  await hand.getByRole('radio', { name: 'Français', exact: true }).tap();
  await hand.keyboard.press('Escape');
  await colony(hand);
  await hand.getByRole('button', { name: WATER }).first().press('Enter');
  await openBlock(hand, 'gear', (line) => line.tap());
  const line = hand.locator('.cmd-fabrication-recipe').filter({ hasText: /purificateur de cale/i }).first();
  await line.locator('summary').tap();
  await expect(line.locator('.about')).toContainText(gearEffect('bilge_purifier', 'fr')!);
  await hand.screenshot({ path: info.outputPath('phone-fr-3-purifier.jpeg'), type: 'jpeg', quality: 94 });
  await line.getByRole('button', { name: /^Fabriquer / }).tap();
  const order = hand.getByTestId('spend-review');
  await expect(order.locator('[data-part="about"]')).toContainText(purposeOf('gear', 'bilge_purifier', 'fr'));
  await hand.screenshot({ path: info.outputPath('phone-fr-5-make.jpeg'), type: 'jpeg', quality: 94 });
  await order.locator('.unlock-cancel').tap();
  await expect(order).toHaveCount(0);
  expect(errors).toEqual([]);
  await phone.close();
});
