/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DAT.md §14.98 (the notice names each food) */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { expect, test, type Locator } from '@playwright/test';
import { bridgeOrders } from './bridgeOrders';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';
import { openBlock } from '../tests/panelBlocks';
const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: compact ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: compact ? 'reduce' : 'no-preference' },
});
test('Launch Warden, staff and provision her, transfer fuel and protect a merchant', async ({
  page,
}, info) => {
  const { button, input, pick, key, wait, shot, login, open, stop, desk } = bridgeOrders(page, info);
  await login('jump-17936@atg.local', 'OrbitStage-47');
  const shipName = 'Warden';
  const nav = page.getByRole('navigation', { name: 'Main' });
  const fleet = page.getByRole('complementary', { name: 'Fleet roster' });
  const helm = (name: string) => page.getByRole('complementary', { name, exact: true });
  const notice = page.locator('.galaxy-notice');
  await button(/Ormir/, nav).click();
  await page.getByTestId('planet-canvas').locator('canvas').waitFor();
  const focus = async (item: Locator) => {
    await expect(item).toBeAttached();
    for (let i = 0; i < 110; i++) {
      if (await item.and(page.locator(':focus')).count()) return;
      await key('Tab');
    }
    await expect(item).toBeFocused();
  };
  await wait(1800);
  await focus(button(/Tile \d+ — shipyard L3/i));
  await key('Enter');
  const yard = await openBlock(page, 'hulls');
  for (const [field, seek, value] of [
    ['Category', 'End', 'combat'],
    ['Size', 'Home', 's'],
  ] as const) {
    const select = yard.getByLabel(field, { exact: true });
    await select.click();
    await key(seek);
    await key('Enter');
    await expect(select).toHaveValue(value);
  }
  await input(page.getByLabel('Ship name', { exact: true }), shipName);
  await shot('01-quote');
  await button('Lay the keel', yard).click();
  await confirmSpend(page);
  await expect(page.getByRole('region', { name: 'Hull · Warden' })).toBeVisible();
  await shot('02-order');
  await key('Escape');
  await button('Fleet', nav).click();
  await expect(button(/Warden/, fleet)).toBeVisible({ timeout: 118000 });
  await button(/Warden/, fleet).click();
  await shot('03-christened');
  await button(/Crew manifest/).click();
  const crew = page.getByRole('dialog', { name: /Crew manifest.*Warden/ });
  const ready = crew.locator('.crew-list').getByRole('button');
  await ready.first().click();
  await button('Assign crew', crew).click();
  await expect(crew).toContainText('All stations staffed');
  await shot('04-crew');
  await key('Escape');
  await button('Command ship').click();
  console.log('WARDEN', (await helm(shipName).innerText()).slice(0, 800));
  await shot('05-helm');
  await openTab(helm(shipName), 'Berth');
  await button('Provision', helm(shipName)).click();
  // The first recruit may be a Forged, who takes cells and water instead of meals.
  await expect(notice).toContainText(/Loaded · .*(Staple rations|Preserved food|Cultured meals|Fuel cells) /);
  await button('Refuel', helm(shipName)).click();
  await expect(notice).toContainText('Tank refueled.');
  await shot('09-full');
  await openTab(helm(shipName), 'Flight');
  await open();
  await button('Refuel', desk).click();
  const field = (label: string) => desk.getByLabel(label, { exact: true });
  await pick(field('Lead ship'), 'First');
  await pick(field('Active propellant'), 'Gas');
  await input(field('Most per transfer (u)'), '4');
  await input(field('Keep aboard (u)'), '38');
  await button('Prepare review', desk).click();
  await expect(button('Sign programme', desk)).toBeEnabled();
  await shot('10-check');
  await button('Sign programme', desk).click();
  await expect(button('Stop', desk)).toBeVisible();
  await wait(3400);
  await shot('11-assist');
  console.log('ASSIST', (await desk.innerText()).slice(0, 875));
  await expect(desk.getByText(/Supplied 2 u/).first()).toBeVisible();
  await stop();
  await button('Escort', desk).click();
  await pick(field('Lead ship'), 'First');
  await field('Return fire if attacked').click();
  await shot('12-escort-order');
  await button('Prepare review', desk).click();
  await button('Sign programme', desk).click();
  await expect(desk.getByText(/Escort on watch/).first()).toBeVisible();
  await shot('13-guard');
  await stop();
  await key('Escape');
  await expect(desk).not.toBeVisible();
  await expect(button(/Flight programmes/)).toBeFocused();
  await shot('14-sentry');
});
