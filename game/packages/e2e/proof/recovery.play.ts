/** @spec docs/BACKLOG.md#O1-67 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
/** @verifies docs/BACKLOG.md#O1-67 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
/** @verifies docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/OVERHAUL.md §O6.1/§O6.15 */
/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
import { expect, test } from '@playwright/test';
import { wheelTo } from './wheelTo';
import { openTab } from './shipTabs';
const compact = process.env.ATG_SMALL_VIEW === '1';
const viewport = compact ? { width: 1152, height: 720 } : { width: 1366, height: 840 };
test.use({ viewport, contextOptions: { reducedMotion: compact ? 'reduce' : 'no-preference' } });

test('Locate the derelict by its beacon and recover the physical hull or scattered cargo', async ({
  page,
}, info) => {
  test.setTimeout(400_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const key = (value: string) => page.keyboard.press(value);
  const button = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' });
  async function shot(name: string) {
    await page.waitForTimeout(540);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
    expect(errors).toEqual([]);
  }
  async function list(name: string, label: string) {
    const index = page.getByRole('combobox', { name });
    await index.click();
    await page.keyboard.type(label);
    await key('Enter');
  }
  expect(page.viewportSize()).toEqual(viewport);
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type('exchange-176@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await key('g');
  const index = 'Galaxy contact index';
  const wreck = page.getByRole('option', { name: /First hauler.*†/ });
  await expect(wreck).toHaveCount(1);
  const card = page.getByRole('complementary', { name: 'Recovery watch' });
  const first = process.env.ATG_RECOVERY === 'scrap' ? 'Debris' : 'First hauler';
  await list(index, first);
  await expect(card).toContainText(first === 'Debris' ? 'Junk collector' : 'Claim rig');
  if (first === 'Debris') await expect(button('Send a ship')).toBeVisible();
  else {
    await expect(card).toContainText(/75\.[0-9]{2} pc/);
    await expect(button('Review approach')).toBeVisible();
  }
  await page.waitForTimeout(850);
  const tag = (await card.locator('.watch-ident span').innerText()).split(' · ').pop()!;
  await shot('01-distress');
  await button('Zoom in').first().click();
  await button('Zoom in').first().click();
  await shot('02-beacon');
  await page.waitForTimeout(1400);
  await shot('03-drift');
  await key('Escape');
  await expect(card).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: index })).toBeFocused();
  const area = await page
    .getByRole('img', { name: (first === 'Debris' ? 'Debris ' : 'Wreck ') + tag, exact: true })
    .boundingBox();
  if (!area) throw Error('The receiver has no projected signal');
  await page.mouse.click(area.x + area.width / 2, area.y + area.height / 2);
  await expect(card).toContainText(first === 'Debris' ? 'Debris field' : 'Distress beacon');
  await expect(card.locator('.watch-ident')).toContainText(tag);
  await button('Close recovery watch').click();
  await expect(card).toHaveCount(0);
  await button('Fleet').click();
  const roster = page.getByRole('complementary', { name: 'Fleet roster' });
  const haulers = roster.getByRole('button', { name: /First hauler/ });
  await expect(haulers).toHaveCount(1);
  await haulers.click();
  await button('Command ship').click();
  const panel = page.getByRole('complementary', { name: 'First hauler' });
  await expect(panel).toBeVisible();
  await expect(panel).toContainText(/Refill target · 14 d/);
  await expect(panel).toContainText(/186 d in reserve/);
  await shot('03a-rations');
  await button('Send ship').click();
  const options = page.getByRole('combobox', { name: 'Choose destination' });
  await expect(options.getByRole('option', { name: /First hauler.*wreck/ })).toHaveCount(1);
  await list('Choose destination', first);
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review).toContainText(first === 'Debris' ? /Debris/i : /wreck/i);
  await expect(review).toContainText('14 d · +186 d extra');
  await shot('04-rescue');
  await key('Escape');
  await expect(page.getByRole('combobox', { name: 'Choose destination' })).toBeVisible();
  await key('Escape');
  await expect(button('Send ship')).toBeVisible();
  await list(index, first);
  if (first === 'Debris') {
    // O1.67. One order opens the list, the hull with the collector first.
    await button('Send a ship').click();
    const ready = card.locator('.watch-fleet li button').first();
    await expect(ready).toContainText(/Junk collector · 75\.\d pc/);
    await wheelTo(ready);
    await ready.click();
  } else await button('Review approach').click();
  await expect(review).toContainText(first === 'Debris' ? /Debris/i : /wreck/i);
  await button('Launch').click();
  await expect(page.locator('.galaxy-notice')).toContainText('Course plotted.');
  await shot('05-outbound');
  const claim = button(new RegExp('^Claim First hauler .*' + tag, 'i'));
  const scoop = button('Collect junk');
  await openTab(panel, 'Systems', { timeout: 340_000 });
  await expect(claim.or(scoop)).toBeVisible({ timeout: 340_000 });
  await expect(panel).toContainText(first === 'Debris' ? 'Collect junk' : 'Claim First hauler');
  // The Systems slip gives the tonnage. The hull gauge alone gives the wear.
  await expect(panel).toContainText(/Junk field here — [\d.]+ T/);
  await expect(panel).not.toContainText(/Junk field here[^.]*hazard/);
  await shot('06-site');
  const metal = await scoop.isVisible();
  if (metal) {
    // O2.31. The load is announced beside the order.
    await expect(panel).toContainText(/Loads (?:<?\d+(?:\.\d+)?) T\./);
    await wheelTo(scoop);
    await shot('06a-junk-forecast');
    await scoop.click();
    await expect(page.locator('.galaxy-notice')).toContainText('Scoop complete');
    await shot('07-cargo');
  } else {
    await expect(claim).toContainText('Reviewed signal');
    await claim.click();
    await expect(page.locator('.galaxy-notice')).toContainText('Claim under way');
    await expect(panel).toContainText('Claiming');
    await shot('07-secure');
    await expect(wreck).toHaveCount(0, { timeout: 35000 });
  }
  await shot('08-returned');
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  const aboard = page.getByRole('combobox', { name: index });
  await expect(aboard).toBeVisible();
  await expect(aboard.getByRole('option', { name: /First hauler/ })).toHaveCount(2);
  await button('Fleet').click();
  await expect(haulers).toHaveCount(metal ? 1 : 2);
  await shot('09-restored');
  if (metal) {
    await haulers.click();
    await button('Command ship').click();
    await openTab(page, 'Hold');
    await expect(panel.getByText(/^junk · (?:0\.[1-9]|[1-9]\d*\.\d) T$/i)).toBeVisible();
    await expect(panel).toContainText(/Junk collector/i);
    await expect(wreck).toHaveCount(1);
    await shot('10-collected');
  } else {
    await page.getByRole('searchbox', { name: 'Filter fleet' }).click();
    await page.keyboard.type(tag);
    await expect(haulers).toHaveCount(1);
    await haulers.click();
    await expect(page.getByRole('region', { name: 'Fleet telemetry' })).toContainText(tag);
    await shot('10-hull');
    await button('Command ship').click();
    await openTab(page, 'Hold');
    await expect(panel.getByText(/^ore · 1\.0 T$/i)).toBeVisible();
    await expect(panel).toContainText(/metamorphic hull/i);
    await expect(wreck).toHaveCount(0);
    await shot('11-rescued');
  }
});
