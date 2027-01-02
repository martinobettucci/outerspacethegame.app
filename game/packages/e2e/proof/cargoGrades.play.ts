/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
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

// Fresh local "flight cargo" career. The shared login starts at / and types into the visible form.
test('Order at the warehouse and yard, inspect both extensions, fit and remove them', async ({ page }, info) => {
  const { button, key, shot, login } = bridgeOrders(page, info);
  test.setTimeout(420_000);
  page.setDefaultTimeout(45_000);
  await login('flight-2628@atg.local', 'Hold-demo-' + (process.env.ATG_E2E_CLIENT_PORT ?? '5183'));
  const nav = page.getByRole('navigation', { name: 'Main' });
  await button('Codex', nav).click();
  const manual = page.getByRole('dialog', { name: 'Codex' });
  await button('Cargo & the hold', manual).click();
  await manual.getByText('Exact rule & formula').first().click();
  for (const counts of ['3 → 6 → 9', '6 → 12 → 18', '24 → 48 → 72']) {
    await expect(manual.getByText(counts, { exact: true })).toBeVisible();
  }
  await shot('00-codex-cargo');
  await button('Ship gear', manual).click();
  await manual.getByText('Exact rule & formula').first().click();
  await expect(manual.getByText(/Cargo L2 · fabrication/)).toBeVisible();
  await shot('00-codex-gear');
  await button('Close the Codex', manual).click();
  await nav.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().press('Enter');
  const tiles = page.getByRole('group', { name: 'Planet surface tiles' });
  const panel = page.getByRole('region', { name: 'Building settings' });
  const shop = blockOf(panel, 'gear');
  // A paid order runs in the list of the works, not in the block that took it.
  const works = page.getByLabel('Active works');
  const open = async (label: RegExp) => {
    const tile = button(label, tiles).first();
    // The projected tile buttons appear when the surface has finished loading.
    await expect(tile).toBeVisible({ timeout: 45_000 });
    await tile.press('Enter');
    await openBlock(panel, 'gear');
  };

  await open(/Tile .*warehouse/i);
  await expect(button('Fabricate cargo netting enhanced', shop)).toBeDisabled();
  await button('Fabricate cargo netting', shop).click();
  await confirmSpend(page);
  await expect(works).toContainText(/cargo netting/i);
  await shot('01-warehouse');
  await key('Escape');
  await open(/Tile .*shipyard/i);
  await button('Fabricate cargo L1', shop).click();
  await confirmSpend(page);
  await expect(works).toContainText(/cargo L1/i);
  await button('Fabricate cargo L2', shop).click();
  await confirmSpend(page);
  await expect(works).toContainText(/cargo L2/i);
  await shot('02-shipyard');
  await key('Escape');

  await button('Fleet', nav).click();
  const roster = page.getByRole('complementary', { name: 'Fleet roster' });
  await button(/First hauler/i, roster).click();
  await button('Command ship').click();
  const helm = page.getByRole('complementary', { name: 'First hauler' });
  const deck = page.getByRole('dialog', { name: /Open hull First hauler/ });
  const inspect = async () => {
    await openTab(helm, 'Flight');
    const openHull = button('Open hull', helm);
    await expect(openHull).toBeVisible();
    await openHull.press('Enter');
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
    await inspect();
  };
  await park();
  const reserve = deck.getByRole('region', { name: 'Available fabricated items' });
  const installed = deck.getByRole('region', { name: 'Installed ship equipment' });
  const capacity = async (amount: number) => {
    await expect(deck.getByRole('region', { name: 'Cargo containers' })).toContainText(
      '/' + amount + ' containers', { timeout: 45_000 },
    );
  };
  await capacity(3);
  for (const [level, boxes] of [[1, 6], [2, 9]] as const) {
    const grade = new RegExp('cargo l' + level, 'i');
    await expect(button(grade, reserve)).toBeVisible({ timeout: 120_000 });
    await button(grade, reserve).click();
    // The sheet is taller than the window: its keys stay in sight without a scroll.
    // @verifies docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139
    await expect(button('Install in cargo bay', deck)).toBeInViewport({ ratio: 0.95 });
    await expect(button('Preview on hull', deck)).toBeInViewport({ ratio: 0.95 });
    if (level === 2) await expect(deck.getByText(/consumes the mounted/)).toBeInViewport({ ratio: 0.95 });
    await shot('0' + (level * 2 + 1) + '-sheet');
    await button('Preview on hull', deck).click();
    await expect(deck).toContainText(`After fitting · ${boxes - 3} → ${boxes} containers`);
    if (level === 2) await expect(deck).toContainText('consumes');
    await expect(installed.getByText(/\d+\/\d+ HP$/)).toBeInViewport({ ratio: 0.95 });
    await expect(button('Install in cargo bay', deck)).toBeInViewport({ ratio: 0.95 });
    await shot('0' + (level * 2 + 1) + '-preview');
    await button('Show fitted hull', deck).click();
    await button('Install in cargo bay', deck).click();
    await confirmSpend(page);
    await capacity(boxes);
    await expect(button(grade, installed)).toBeVisible();
    await shot('0' + (level * 2 + 2) + '-installed');
  }
  await button(/cargo netting/i, reserve).click();
  await expect(deck).toContainText('cargo slots full');
  await expect(button('Install in cargo bay', deck)).toBeDisabled();
  await shot('06-slots-full');

  // Load more than the bare hold, then return to the same workshop.
  const meter = deck.getByRole('region', { name: 'Quayside transfer' });
  const rack = deck.getByRole('region', { name: 'Cargo containers' });
  await retrieve();
  await button(/Light steel/i, deck.getByRole('region', { name: 'Supplies ashore' })).first().click();
  await expect(meter).not.toContainText('Reading…');
  await deck.getByLabel('Transfer tonnes').click();
  await key('Control+a');
  await page.keyboard.type('4');
  await button('Load 4 T', meter).click();
  await expect(rack).toContainText('4/9 containers', { timeout: 20_000 });
  await button('Close hull', deck).click();
  await park();
  await button(/cargo l2/i, installed).click();
  await expect(deck).toContainText('The manifest uses 4 containers and the remaining hold fits 3.');
  await expect(button('Remove from hull', deck)).toBeDisabled();
  await shot('06-overflow');

  // One free box is enough. Prove that the three remaining tonnes survive removal.
  await retrieve();
  await button(/Light steel/i, rack).first().click();
  await expect(meter).not.toContainText('Reading…');
  await deck.getByLabel('Transfer tonnes').click();
  await key('Control+a');
  await page.keyboard.type('1');
  await button('Unload 1 T', meter).click();
  await expect(rack).toContainText('3/9 containers', { timeout: 20_000 });
  await button('Close hull', deck).click();
  await park();
  await button(/cargo l2/i, installed).click();
  await expect(deck).toContainText('After removal · 9 → 3 containers');
  await button('Remove from hull', deck).click();
  await shot('07-removal');
  await confirmSpend(page);
  await capacity(3);
  await expect(rack).toContainText('3/3 containers');
  await expect(button(/cargo l2/i, reserve)).toBeVisible();
  await expect(button(/cargo l1/i, reserve)).toHaveCount(0);
  await shot('08-returned');
});

// The same career continues in French: Codex, host building and hull dossier.
test('Read the same orders, rules and hull dossier in French', async ({ page }, info) => {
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
  await manual.getByText('Règle et formule exactes').first().click();
  await expect(manual.getByText(/Extension de soute N2 · fabrication/i)).toBeVisible();
  await expect(manual).not.toContainText(/fabrication cost|Cargo L2/);
  await shot('09-fr-codex');
  await key('Escape');
  await nav.getByRole('group', { name: 'Planètes', exact: true }).getByRole('button').first().press('Enter');
  const tiles = page.getByRole('group', { name: 'Cases de la planète' });
  const yard = button(/chantier naval|shipyard/i, tiles).first();
  await expect(yard).toBeVisible({ timeout: 45_000 });
  await yard.press('Enter');
  const shop = await openBlock(page, 'gear');
  await expect(button('Fabriquer extension de soute N1', shop)).toBeEnabled();
  await expect(button('Fabriquer extension de soute N2', shop)).toBeEnabled();
  await expect(shop).toContainText('Soute d’origine ×3 avant le filet');
  await wheelTo(button('Fabriquer extension de soute N2', shop));
  await shot('10-fr-chantier');
  await key('Escape');
  await button('Flotte', nav).click();
  await button(/Premier cargo/i, page.getByRole('complementary', { name: 'Liste des vaisseaux' })).click();
  await button('Commander le vaisseau').click();
  const helm = page.getByRole('complementary', { name: 'Premier cargo' });
  await openTab(helm, 'Flight');
  await button('Examiner la coque', helm).press('Enter');
  const deck = page.getByRole('dialog', { name: /Premier cargo/ });
  await button(/extension de soute N2/i, deck.getByRole('region', { name: 'Objets fabriqués disponibles' })).click();
  await button('Aperçu sur la coque', deck).click();
  await expect(deck).toContainText('Après le montage · 3 → 9 conteneurs');
  await expect(deck).toContainText('Conteneurs ×3, cargos seulement');
  await shot('11-fr-coque');
});
