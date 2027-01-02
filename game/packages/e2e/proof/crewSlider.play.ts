/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM.md §6.9 bis | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/**
 * A Portmaster sets the crew of a smelter with its one slider: the mark and the
 * key that moves to it, the arrows and page keys, a typed number, a narrow
 * window in French, then a finger on a phone. Nothing leaves before Apply.
 * Play it on a fresh `salvage` career at the pace of the game.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { bridgeOrders } from './bridgeOrders';
import { tabTo } from './tabTo';
import { VIEWS } from './views';
import { wheelTo } from './wheelTo';
import { blockOf } from '../tests/panelBlocks';

const NAV = /^(Main|Navigation principale)$/;
const PANEL = /^(Building settings|Réglages du bâtiment)$/;

async function openSmelter(page: Page) {
  await page.getByRole('navigation', { name: NAV })
    .getByRole('group', { name: /^(Planets|Planètes)$/ }).getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 45_000 });
  const tile = page.getByRole('button', { name: /smelter|fonderie/i }).first();
  await expect(tile).toBeAttached({ timeout: 45_000 });
  await tabTo(tile);
  await page.keyboard.press('Enter');
}

/** The number written on a mark, a bound or a key, without its unit. */
const count = (text: string) => Number(text.replace(/\D/g, ''));

/** The number stays inside the track, above it, clear of the two bounds. */
async function clearMark(desk: Locator) {
  const track = (await desk.locator('.crew-slider__track').boundingBox())!;
  const mark = (await desk.locator('.crew-slider__mark').boundingBox())!;
  const rail = (await desk.locator('.crew-slider .hw-range').boundingBox())!;
  const ends = (await desk.locator('.crew-slider__ends').boundingBox())!;
  expect(mark.x).toBeGreaterThanOrEqual(track.x - 0.5);
  expect(mark.x + mark.width).toBeLessThanOrEqual(track.x + track.width + 0.5);
  expect(mark.y + mark.height).toBeLessThanOrEqual(rail.y + 0.5);
  expect(ends.y).toBeGreaterThanOrEqual(rail.y + rail.height - 0.5);
}

test('One slider sets the crew, and only Apply orders it', async ({ page, browser }, info) => {
  const { shot, login, key } = bridgeOrders(page, info);
  page.setDefaultTimeout(45_000);
  const small = process.env.ATG_SMALL_VIEW === '1';
  if (small) await page.setViewportSize({ width: 1152, height: 720 });
  const tag = small ? '1152' : '1440';
  await login('exchange-176@atg.local', 'OrbitStage-47');
  await openSmelter(page);
  const panel = page.getByRole('region', { name: PANEL });
  const desk = blockOf(panel, 'make');
  const slider = desk.getByRole('slider', { name: /^(Crew|Équipe) / });
  const field = desk.locator('.production-workforce input');
  const best = desk.locator('.crew-slider__best');
  const apply = desk.locator('button[data-preview]');

  await wheelTo(best);
  const crew = Number(await field.inputValue());
  const limit = Number(await slider.getAttribute('max'));
  const marked = count((await desk.locator('.crew-slider__mark').textContent())!);
  expect(marked).toBeGreaterThan(0);
  await expect(best).toHaveText(marked > limit ? 'Take everyone free' : 'Best crew');
  await clearMark(desk);
  await shot(`${tag}-en-1-desk`);

  // The key moves the slider and the number. It orders nothing.
  await best.click();
  await expect(field).toHaveValue(String(Math.min(marked, limit)));
  await expect(slider).toHaveValue(String(Math.min(marked, limit)));
  await expect(apply).toHaveAttribute('data-preview', String(Math.min(marked, limit) !== crew));

  // The keyboard: both ends, one step, a larger one.
  await tabTo(slider);
  await key('End');
  await expect(field).toHaveValue(String(limit));
  await clearMark(desk);
  await key('Home');
  await expect(field).toHaveValue('0');
  await key('ArrowRight');
  await expect(field).toHaveValue('1');
  await key('PageUp');
  const leap = Number(await field.inputValue());
  expect(leap).toBeGreaterThanOrEqual(1 + Math.max(1, Math.floor(limit / 10)));
  // The browser rounds its large step to a whole person: back near the start.
  await key('PageDown');
  expect(Number(await field.inputValue())).toBeLessThan(leap);
  await key('Home');
  await key('ArrowRight');
  await expect(field).toHaveValue('1');
  await wheelTo(best);
  await shot(`${tag}-en-2-one-hand`);

  // A typed number moves the grip. Past the mark stays allowed.
  await field.click();
  await key('Control+a');
  await page.keyboard.type(String(limit));
  await expect(slider).toHaveValue(String(limit));
  await expect(field).toHaveAttribute('aria-invalid', 'false');
  await field.click();
  await key('Control+a');
  await page.keyboard.type(String(limit + 1));
  await expect(desk.getByRole('alert')).toContainText('Choose a whole number up to');
  await expect(apply).toBeDisabled();
  await wheelTo(apply);
  await shot(`${tag}-en-3-too-many`);

  // A narrow window, in French.
  await field.click();
  await key('Control+a');
  await page.keyboard.type(String(crew));
  await key('Escape');
  await page.getByRole('button', { name: 'Bridge settings' }).click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await key('Escape');
  await openSmelter(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await wheelTo(best, 700);
  await expect(best).toHaveText(/^(Meilleure équipe|Prendre tout le personnel libre)$/);
  await clearMark(desk);
  await shot('390-fr-4-desk');
  if (small) return;

  // The same with a finger, on a phone, in French.
  const phone = await browser.newContext({ ...VIEWS[2][1], baseURL: info.project.use.baseURL });
  const hand = await phone.newPage();
  const errors: string[] = [];
  hand.on('pageerror', (error) => errors.push(error.message));
  await hand.goto('/');
  for (const [label, value] of [['E-mail', 'exchange-176@atg.local'], ['Password', 'OrbitStage-47']] as const) {
    await hand.getByLabel(label, { exact: true }).tap();
    await hand.keyboard.type(value);
  }
  await hand.getByRole('button', { name: 'Enter the Silence' }).tap();
  await expect(hand.getByRole('navigation', { name: NAV })).toBeVisible({ timeout: 30_000 });
  await hand.getByRole('button', { name: /^(Bridge settings|Réglages.*)$/ }).tap();
  await hand.getByRole('radio', { name: 'Français', exact: true }).tap();
  await hand.keyboard.press('Escape');
  await openSmelter(hand);
  const sheet = hand.getByRole('region', { name: PANEL }).locator('.panel-block[data-block="make"]');
  const track = sheet.getByRole('slider', { name: /^Équipe / });
  const hands = sheet.locator('.production-workforce input');
  await wheelTo(track);
  const top = Number(await track.getAttribute('max'));
  const box = (await track.boundingBox())!;
  // A tap beside the grip sets the crew there.
  const share = Number(await hands.inputValue()) > top / 2 ? 0.2 : 0.8;
  const before = await hands.inputValue();
  await track.tap({ position: { x: box.width * share, y: box.height / 2 } });
  await expect(hands).not.toHaveValue(before);
  await expect(track).toHaveValue(await hands.inputValue());
  await sheet.locator('.crew-slider__best').tap();
  await clearMark(sheet);
  await hand.screenshot({ path: info.outputPath('phone-fr-5-desk.jpeg'), type: 'jpeg', quality: 94 });
  expect(errors).toEqual([]);
  await phone.close();
});
