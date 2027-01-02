/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.6–§O6.7 | docs/MASTER_PLAN.md §W7 | docs/DESIGN_GUIDE.md §3/§5/§9.3/§17/§19 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { tabTo } from './tabTo';
import { people } from '@atg/shared';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';
import { blockOf, lineOf, openBlock } from '../tests/panelBlocks';

test.use({ viewport: { width: 1280, height: 800 } });

test('Build a paid yard and an interplanetary link, set a toll and cross the aperture', async ({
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
  // The gate takes up to 250 real seconds at ×3600, not 48: the yard shares the
  // crew of the works with a level-3 shipyard, and this small world cannot man
  // both (O5.23).
  test.setTimeout(420_000);
  await enter('E-mail', 'jump-17936@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(button(/Draliv/, nav)).toBeVisible();
  await button(/Ormir/, nav).click();
  await page.getByTestId('planet-canvas').locator('canvas').waitFor();
  // The surface keys come after every reading of the world sheet: more stops
  // than a short loop of Tab, but none of them holds the focus.
  const pressTile = async (tile: Locator) => {
    await tabTo(tile);
    await key('Enter');
  };
  const scope = page.getByRole('region', { name: 'Gate inspection' });
  const yard = button(/Tile \d+ — stargate yard L1/i);
  const routes = blockOf(page, 'gates');
  await wait(3000);
  await shot('01-ormir');
  await pressTile(button(/Tile \d+ — shipyard L3/i));
  await expect(blockOf(page, 'hulls')).toBeVisible();
  await shot('02-shipyard');
  const shift = blockOf(page, 'shift');
  const allocation = shift.getByRole('slider', { name: /^Crew/ });
  const assigned = Number(await allocation.inputValue());
  const revised = Math.max(0, assigned - 3);
  await expect(allocation).toBeEnabled();
  await allocation.click();
  await key('Home');
  for (let i = 0; i < revised; i++) await key('ArrowRight');
  await expect(shift.getByRole('spinbutton', { name: 'Workforce' })).toHaveValue(String(revised));
  await shot('02a-shift');
  if (revised !== assigned) {
    await button('Apply', shift).click();
    await expect(button('Apply', shift)).toHaveAttribute('data-preview', 'false');
  }
  // A closed line keeps the figure of its block.
  await lineOf(shift).click();
  await expect(shift.locator('.panel-block__figure')).toHaveText(people(revised, 'en'));
  await key('Escape');
  const card = page.getByRole('article', { name: /^stargate yard · placeable/i });
  await card.hover({ position: { x: 16, y: 70 } });
  await wait(340);
  await shot('03-yard-price');
  await button('Place', card).click();
  const free = button(/Tile \d+ — build stargate yard/i).first();
  await pressTile(free);
  await confirmSpend(page);
  await button('Inspect stargate yard constructing').click();
  await openBlock(page, 'gates');
  await expect(routes).toContainText('Routing controls come online when this yard is active.');
  await expect(page.getByRole('progressbar', { name: 'Payments made' }).first()).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Payments made' }).first()).toHaveAttribute(
    'aria-valuenow',
    /^[1-9]\d?$/,
    { timeout: 10000 },
  );
  await shot('04-progress');

  const destination = page.getByRole('combobox', { name: 'Destination (your worlds)' });
  await expect(destination).toBeVisible({ timeout: 26000 });
  await expect(button('Build gate', routes)).toBeDisabled();
  await destination.click();
  await key('End');
  await key('Enter');
  await expect(destination.locator('option:checked')).toHaveText('Draliv');
  await shot('05-destination');
  await button('Build gate', routes).click();
  await confirmSpend(page);
  await expect(scope).toContainText('Assembling frame');
  await button('Inspect gate', scope).click();
  await wait(3000);
  await shot('06-assembly');
  // A paused estimate must disappear on confirmed activation. No reload.
  const tv = page.getByRole('region', { name: 'Relay news receiver' });
  const picture = tv.locator('.relay-tube');
  await key('n');
  await expect(tv).toContainText('Gate under construction');
  await key('2');
  await expect(tv).toContainText('Sable Nine');
  await expect(picture).toHaveAttribute('data-reception', 'studio');
  await button('Full report', tv).click();
  await expect(tv).toContainText(/Ormir.*Draliv/);
  await expect(button('Resume bulletin', tv)).toBeVisible();
  await button('Move receiver', tv).click();
  await expect(tv).toContainText('Est.');
  await shot('06b-countdown');
  const box = await tv.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(800);
  await expect(button('Next bulletin', tv)).toBeEnabled();
  await key('ArrowDown');
  await expect(tv).toContainText('Colony established');
  await key('ArrowUp');
  await expect(tv).toContainText('Gate under construction');
  await expect(scope).toContainText('Charging coils', { timeout: 190_000 });
  await wait(2000);
  await shot('07-charge');
  await expect(scope).toContainText('Passage online', { timeout: 90_000 });
  await wait(1750);
  await expect(tv).not.toContainText('Gate under construction', { timeout: 12000 });
  await expect(button('Resume bulletin', tv)).toBeVisible();
  if (!(await tv.getByText('Gate online', { exact: true }).isVisible()))
    await button('Next bulletin', tv).click();
  await expect(tv).toContainText('Gate online');
  await shot('08a-retired');
  await key('Escape');
  await expect(button('News TV')).toBeFocused();
  await shot('08-online');

  await button('Close gate view', scope).click();
  const rate = page.getByRole('combobox', { name: /Toll \(resource/ });
  await rate.click();
  await key('o');
  await key('r');
  await key('e');
  await key('Enter');
  await expect(rate.locator('option:checked')).toHaveText(/Ore/i);
  await enter('Toll amount', '0.5');
  await button('Apply toll').click();
  await expect(routes).toContainText('toll 0.5 ore');
  await shot('09-toll');
  await key('Escape');
  await key('g');
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  await wait(2900);
  await shot('10-orbit');
  await button('News TV').click();
  await expect(tv).toContainText('Gate toll posted');
  await key('3');
  await expect(tv).toContainText('Iri Vaal');
  await expect(picture).toHaveAttribute('data-reception', 'studio');
  await button('Full report', tv).click();
  await expect(tv).toContainText(/0\.5 T of Ore/i);
  await shot('10b-posted');
  await expect(tv).toContainText('1 / 3');
  await key('Escape');
  await expect(tv).toHaveCount(0);
  await key('f');
  await button(/Sovereign/, page.getByRole('complementary', { name: 'Fleet roster' })).click();
  await button('Command ship').click();
  const passage = page.getByRole('region', { name: 'Available gates' });
  await openTab(page, 'Berth');
  await expect(passage).toContainText('Owner passage · no toll');
  await button('Inspect gate', passage).click();
  await wait(1680);
  await shot('11-bridge');
  await button(/Traverse gate → Draliv · No toll/i, passage).click();
  await expect(page.getByText(/Gate crossed/)).toBeVisible();
  await shot('11a-jump');
  await expect(page.getByRole('region', { name: 'Available gates', includeHidden: true })).toHaveCount(0);
  await wait(1600);
  await shot('12-exit');
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  await button(/Ormir/, nav).click();
  await pressTile(yard);
  await expect(routes).toContainText('toll 0.5 ore');
  await expect(scope).toContainText('Passage online');
  await shot('13-saved');
  await button('News TV').click();
  await expect(button(/Channel 3/, tv)).toHaveAttribute('aria-pressed', 'true');
  await expect(tv).toContainText('Gate toll posted');
  await button('Close TV', tv).click();
  await key('Escape');
  await pressTile(button(/Tile \d+ — shipyard L3/i));
  await expect(shift.getByRole('spinbutton', { name: 'Workforce' })).toHaveValue(String(revised));
  await expect(failures).toEqual([]);
});
