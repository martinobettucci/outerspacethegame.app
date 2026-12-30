/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §9 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §9 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
import { expect, test } from '@playwright/test';
import { bridgeOrders } from './bridgeOrders';
import { wheelTo } from './wheelTo';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';
import { blockOf, openBlock } from '../tests/panelBlocks';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

// Fresh local "flight cargo" career, reached by the login form and visible controls only.
test('Read the lost output, enlarge the hold and run the same order without loss', async ({ page }, info) => {
  const { button, key, shot, login } = bridgeOrders(page, info);
  test.setTimeout(480_000);
  page.setDefaultTimeout(45_000);
  await login('flight-2628@atg.local', 'Hold-demo-' + (process.env.ATG_E2E_CLIENT_PORT ?? '5183'));
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().press('Enter');
  const tiles = page.getByRole('group', { name: 'Planet surface tiles' });
  const shop = blockOf(page, 'gear');
  for (const [host, item] of [[/Tile .*workshop/i, 'electrolyzer'], [/Tile .*shipyard/i, 'cargo L2']] as const) {
    const tile = button(host, tiles).first();
    // The projected tile buttons appear when the surface has finished loading.
    await expect(tile).toBeVisible({ timeout: 45_000 });
    await tile.press('Enter');
    await openBlock(page, 'gear');
    await button('Fabricate ' + item, shop).click();
    await confirmSpend(page);
    await expect(page.getByLabel('Active works')).toContainText(new RegExp(item, 'i'));
    await key('Escape');
  }
  await button('Fleet', nav).click();
  await button(/First hauler/i, page.getByRole('complementary', { name: 'Fleet roster' })).click();
  await button('Command ship').click();
  const helm = page.getByRole('complementary', { name: 'First hauler' });
  const deck = page.getByRole('dialog', { name: /Open hull First hauler/ });
  const installed = deck.getByRole('region', { name: 'Installed ship equipment' });
  const reserve = deck.getByRole('region', { name: 'Available fabricated items' });
  const rack = deck.getByRole('region', { name: 'Cargo containers' });
  const inspect = async () => {
    await openTab(helm, 'Flight');
    await expect(button('Open hull', helm)).toBeVisible();
    await button('Open hull', helm).press('Enter');
    await expect(deck).toBeVisible({ timeout: 20_000 });
  };
  const park = async () => {
    await openTab(helm, 'Berth');
    await button('Warehouse', helm).click();
    await expect(button('Retrieve', helm)).toBeVisible();
    await inspect();
  };
  const retrieve = async () => {
    await button('Close hull', deck).click();
    await openTab(helm, 'Berth');
    await button('Retrieve', helm).click();
    await expect(button('Warehouse', helm)).toBeVisible({ timeout: 30_000 });
  };
  const refuel = async () => {
    await openTab(helm, 'Berth');
    await button('Refuel', helm).click();
    await expect(page.locator('.galaxy-notice')).toContainText('Tank refueled.');
    await inspect();
  };
  const fit = async (name: RegExp) => {
    await expect(button(name, reserve)).toBeVisible({ timeout: 130_000 });
    await button(name, reserve).click();
    await button(/^Install in /, deck).click();
    await confirmSpend(page);
    await expect(button(name, installed)).toBeVisible({ timeout: 45_000 });
  };
  const forecast = deck.locator('.cmd-output-forecast');
  const chooseFullOutput = async () => {
    await button(/electrolyzer/i, installed).click();
    await deck.getByRole('slider', { name: 'Output throttle' }).press('End');
  };

  // The small freighter has one accessory slot, taken by its original hull skin.
  await park();
  await button(/metamorphic hull/i, installed).click();
  await button('Remove from hull', deck).click();
  await confirmSpend(page);
  await expect(button(/metamorphic hull/i, installed)).toHaveCount(0, { timeout: 45_000 });
  await fit(/electrolyzer/i);
  await retrieve();
  await inspect();
  await button(/Water/i, deck.getByRole('region', { name: 'Supplies ashore' })).first().click();
  const meter = deck.getByRole('region', { name: 'Quayside transfer' });
  await expect(meter).not.toContainText('Reading…');
  await deck.getByLabel('Transfer tonnes').click();
  await key('Control+a');
  await page.keyboard.type('3');
  await button('Load 3 T', meter).click();
  await expect(rack).toContainText('3/3 containers', { timeout: 20_000 });
  await chooseFullOutput();
  await expect(deck).toContainText('Missing aboard: Fuel');
  await shot('00-empty-tank');
  await button('Close hull', deck).click();
  await refuel();
  await chooseFullOutput();
  await expect(forecast).toHaveAttribute('data-forecast', 'clipped');
  await expect(forecast).toContainText('3 T will be lost');
  await expect(button('Activate system', deck)).toBeEnabled();
  await wheelTo(forecast);
  await shot('01-lost-output');
  await button('Close hull', deck).click();

  await park();
  await fit(/cargo l2/i);
  await expect(rack).toContainText('3/9 containers');
  await retrieve();
  await inspect();
  await chooseFullOutput();
  await expect(forecast).toHaveAttribute('data-forecast', 'fits');
  await expect(forecast).not.toContainText('lost');
  await wheelTo(forecast);
  await shot('02-enlarged-hold');
  await button('Activate system', deck).click();
  await expect(rack).toContainText('6/9 containers', { timeout: 45_000 });
  await expect(rack.getByRole('button', { name: /hydrogen/i })).toHaveCount(3);
  await shot('03-delivered');
});

// The same career continues in French, with the enlarged hold and the electrolyzer in place.
test('Read the same forecast in French before the order', async ({ page }, info) => {
  const { button, key, shot, login } = bridgeOrders(page, info);
  page.setDefaultTimeout(45_000);
  await login('flight-2628@atg.local', 'Hold-demo-' + (process.env.ATG_E2E_CLIENT_PORT ?? '5183'));
  await button('Bridge settings').click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await key('Escape');
  const nav = page.getByRole('navigation', { name: 'Navigation principale' });
  await button('Codex', nav).click();
  const manual = page.getByRole('dialog', { name: 'Codex' });
  await button('Atelier d’équipement', manual).click();
  const rule = manual.getByText(/Avant de lancer une conversion/);
  await wheelTo(rule);
  await shot('10-fr-codex');
  await key('Escape');
  await button('Flotte', nav).click();
  await button(/Premier cargo/i, page.getByRole('complementary', { name: 'Liste des vaisseaux' })).click();
  await button('Commander le vaisseau').click();
  const helm = page.getByRole('complementary', { name: 'Premier cargo' });
  await openTab(helm, 'Flight');
  await button('Examiner la coque', helm).press('Enter');
  const deck = page.getByRole('dialog', { name: /Premier cargo/ });
  const rack = deck.getByRole('region', { name: 'Conteneurs de fret' });
  const system = button(/électrolyseur/i, deck.getByRole('region', { name: 'Équipement installé à bord' }));
  const full = async () => {
    await system.click();
    await deck.getByRole('slider', { name: 'Cadence de production' }).press('End');
  };
  await expect(rack).toContainText('6/9 conteneurs');
  await full();
  await expect(deck.locator('[data-forecast="missing"]')).toHaveText('Il manque à bord : Eau');
  await shot('11-fr-missing');
  await button(/Eau/, deck.getByRole('region', { name: 'Stocks à terre' })).first().click();
  const meter = deck.getByRole('region', { name: 'Transfert à quai' });
  await expect(meter).not.toContainText('Lecture');
  await deck.getByLabel('Tonnes à transférer').click();
  await key('Control+a');
  await page.keyboard.type('3');
  await button('Charger 3 T', meter).click();
  await expect(rack).toContainText('9/9 conteneurs', { timeout: 20_000 });
  await full();
  const forecast = deck.locator('.cmd-output-forecast');
  await expect(forecast).toHaveAttribute('data-forecast', 'clipped');
  await expect(forecast).toContainText('Prochaines 24 heures de jeu à ce réglage');
  await expect(forecast).toContainText('Perte de 3 T');
  await expect(forecast).toContainText('Déchargez d’abord ou agrandissez la soute.');
  await expect(forecast).not.toContainText(/lost|Hydrogen|Oxygen|hours/);
  await wheelTo(forecast);
  await shot('12-fr-lost');
  await button('Activer le système', deck).click();
  await expect(button(/Oxygène/i, rack)).toHaveCount(6, { timeout: 45_000 });
  await shot('13-fr-delivered');
});
