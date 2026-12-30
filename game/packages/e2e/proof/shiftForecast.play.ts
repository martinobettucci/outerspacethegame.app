/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 | docs/MANUAL_PLAN.md §10.123 */
/** @verifies docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/**
 * A Portmaster moves the team and the rate of a smelter, reads what Apply
 * will give, applies, and reads the same figure in the panel and in the
 * planet ledger; then the same on a phone with the finger, in French. Play it
 * on a fresh `salvage` career at the pace of the game.
 */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { bridgeOrders } from './bridgeOrders';
import { tabTo } from './tabTo';
import { wheelTo } from './wheelTo';
import { blockOf } from '../tests/panelBlocks';

const NAV = /^(Main|Navigation principale)$/;
const SMELTER = /smelter|fonderie/i;

async function openWorks(page: Page) {
  await page.getByRole('navigation', { name: NAV })
    .getByRole('group', { name: /^(Planets|Planètes)$/ }).getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 45_000 });
  const tile = page.getByRole('button', { name: SMELTER }).first();
  await expect(tile).toBeAttached({ timeout: 45_000 });
  await tabTo(tile);
  await page.keyboard.press('Enter');
}

/** Every line of the forecast: good, then its figures. */
const lines = (forecast: Locator) => forecast.locator('tbody tr').evaluateAll((rows) =>
  rows.map((row) => [...row.children].map((cell) => (cell.textContent ?? '').trim())));
const number = (text: string) => Number(text.replace(/[\s\u00a0\u202f]/g, '').replace('−', '-').replace(',', '.'));

test('The output is read before the order is given', async ({ page, browser }, info) => {
  const { shot, login, key } = bridgeOrders(page, info);
  page.setDefaultTimeout(45_000);
  const small = process.env.ATG_SMALL_VIEW === '1';
  if (small) await page.setViewportSize({ width: 1152, height: 720 });
  const tag = small ? '1152' : '1440';
  await login('exchange-176@atg.local', 'OrbitStage-47');
  const panel = page.getByRole('region', { name: /^(Building settings|Réglages du bâtiment)$/ });
  const forecast = panel.getByRole('group', { name: /^(Forecast|Prévision)/ });
  const team = panel.locator('.production-workforce input');
  const rate = blockOf(panel, 'make').getByRole('slider', { name: /^(Run at|Régime)$/ });
  const apply = blockOf(panel, 'make').locator('button[data-preview]');
  const type = async (value: number) => {
    await wheelTo(team);
    await team.click();
    await key('Control+a');
    await page.keyboard.type(String(value));
  };

  await openWorks(page);
  await wheelTo(forecast);
  const staffed = Number(await team.inputValue());
  expect(staffed).toBeGreaterThan(1);
  // The smelter of this career stands at 0 %: why, and what it would give.
  await expect(forecast).toContainText('Paused at 0%');
  const standing = await lines(forecast);
  expect(standing.length).toBeGreaterThan(0);
  for (const [, now, would] of standing) expect(number(would!)).toBeGreaterThan(number(now!));
  await shot(`${tag}-en-1-paused`);
  // No workers means zero on the order, with no staffed example beside it (O5.43).
  await type(0);
  await expect(forecast).toContainText('No team · output zero');
  // Nothing now and nothing after: one figure is enough.
  for (const line of await lines(forecast)) expect(number(line.at(-1)!)).toBe(0);
  await expect(forecast).not.toContainText('With a team');
  await wheelTo(forecast);
  await shot(`${tag}-en-2-nobody`);

  // Back to its team, at full rate: the order is applied, and then gives what it says.
  await type(staffed);
  await tabTo(rate);
  await key('End');
  await wheelTo(apply);
  await apply.click();
  await expect(apply).toHaveAttribute('data-preview', 'false');
  // Nothing is left to compare: one figure for each good.
  await expect.poll(async () => (await lines(forecast)).every((line) => line.length === 2 && number(line[1]!) > 0))
    .toBe(true);
  await wheelTo(forecast);
  await shot(`${tag}-en-3-present`);

  // A smaller team at a lower rate.
  await type(Math.floor(staffed / 2));
  await tabTo(rate);
  for (let i = 0; i < 4; i++) await key('ArrowLeft');
  await wheelTo(forecast);
  const announced = await lines(forecast);
  const made = announced.find(([good]) => /made/.test(good!))!;
  expect(number(made[2]!)).toBeLessThan(number(made[1]!));
  await shot(`${tag}-en-4-forecast`);
  await wheelTo(apply);
  await apply.click();
  await expect(apply).toHaveAttribute('data-preview', 'false');
  await expect.poll(async () => (await lines(forecast)).map(([, now]) => now))
    .toEqual(announced.map(([, , after]) => after));
  await wheelTo(forecast);
  await shot(`${tag}-en-5-applied`);

  // The ledger of the planet reads the figure the server now serves.
  await key('Escape');
  await page.getByRole('button', { name: 'Planet stats' }).click();
  const stats = page.getByRole('dialog', { name: 'Planet stats' });
  const steel = stats.locator('li[data-resource="steel_l"]');
  await steel.locator('.ledger-row').click();
  const served = steel.getByTestId('resource-breakdown').locator('[data-source="building"]').filter({ hasText: /smelter/i });
  await expect(served.first()).toBeVisible();
  const text = await served.first().innerText();
  const figures = (text.replace(/L\d/g, '').match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  expect(figures.some((n) => Math.abs(n - number(made[2]!)) <= 0.05), `${text} / ${made[2]}`).toBe(true);
  await shot(`${tag}-en-6-ledger`);
  await key('Escape');

  // The manual says how to read it.
  await page.getByRole('navigation', { name: NAV }).getByRole('button', { name: 'Codex', exact: true }).click();
  const book = page.getByRole('dialog', { name: 'Codex' });
  await book.getByRole('button', { name: 'Efficiency & employment', exact: true }).click();
  const rule = book.getByText('what Apply will give', { exact: false }).first();
  await wheelTo(rule);
  await shot(`${tag}-en-7-codex`);
  await key('Escape');
  await expect(book).toHaveCount(0);

  await page.getByRole('button', { name: 'Bridge settings' }).click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await key('Escape');
  await openWorks(page);
  await type(staffed);
  await wheelTo(forecast);
  await expect(forecast).toContainText('Après Appliquer');
  await shot(`${tag}-fr-4-forecast`);
  await page.getByRole('navigation', { name: NAV }).getByRole('button', { name: 'Codex', exact: true }).click();
  await book.getByRole('button', { name: 'Salle des opérations', exact: true }).click();
  const regle = book.getByText('après avoir appliqué', { exact: false }).or(book.getByText('donnera', { exact: false })).first();
  await wheelTo(regle);
  await shot(`${tag}-fr-7-codex`);
  await key('Escape');
  if (small) return;

  // The same with the finger, on a phone, in French.
  const phone = await browser.newContext({ ...devices['Pixel 7'], baseURL: info.project.use.baseURL });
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
  await openWorks(hand);
  const sheet = hand.getByRole('region', { name: /^(Building settings|Réglages du bâtiment)$/ });
  const read = sheet.getByRole('group', { name: /^Prévision/ });
  const hands = sheet.locator('.production-workforce input');
  const key2 = blockOf(sheet, 'make').locator('button[data-preview]');
  const present = Number(await hands.inputValue());
  await hands.tap();
  await hand.keyboard.press('Control+a');
  await hand.keyboard.type(String(present + 1));
  const track = blockOf(sheet, 'make').getByRole('slider', { name: /^(Run at|Régime)$/ });
  const box = (await track.boundingBox())!;
  await track.tap({ position: { x: box.width * 0.8, y: box.height / 2 } });
  const promised = await lines(read);
  await wheelTo(read);
  await hand.screenshot({ path: info.outputPath('phone-fr-4-forecast.jpeg'), type: 'jpeg', quality: 94 });
  await key2.tap();
  await expect(key2).toHaveAttribute('data-preview', 'false');
  await expect.poll(async () => (await lines(read)).map(([, now]) => now))
    .toEqual(promised.map(([, , after]) => after));
  await wheelTo(read);
  await hand.screenshot({ path: info.outputPath('phone-fr-5-applied.jpeg'), type: 'jpeg', quality: 94 });
  expect(errors).toEqual([]);
  await phone.close();
});
