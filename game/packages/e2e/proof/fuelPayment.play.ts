/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @verifies docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1–11.3, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1–11.3, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** prepareCareer.ts commerce fuel. The owner sets a rate, then a captain with
 * 3 T of ore and 3.4 T of fuel pays a pair, hospitality, a sale and a gate toll.
 * One run plays one language (ATG_PROOF_LANG=fr) in one view (ATG_SMALL_VIEW=1
 * or ATG_PHONE_VIEW=1). Each run needs a fresh copy of the prepared database. */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { aboard, button, enter, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';
import { openTab } from './shipTabs';
import { wheelTo } from './wheelTo';
import { acceptFuelException } from './fuelSteps';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const view = process.env.ATG_PHONE_VIEW === '1' ? phone
  : { viewport: process.env.ATG_SMALL_VIEW === '1' ? { width: 1152, height: 720 } : { width: 1440, height: 900 } };
const fr = process.env.ATG_PROOF_LANG === 'fr';
const say = (en: string, french: string) => (fr ? french : en);
const vessel = say('First hauler', 'Premier cargo');
const hot = say('Hot star-fuel', 'Carburant stellaire chaud');

test('An owner sets a fuel rate and a captain pays four prices with the tank', async ({ browser }, proof) => {
  test.setTimeout(290_000);
  const faults: string[] = [];
  const captain = async (address: string) => {
    const page = await (await browser.newContext({ ...view, baseURL: proof.project.use.baseURL })).newPage();
    page.on('pageerror', (e) => faults.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/401 \(Unauthorized\)/.test(m.text())) faults.push(m.text());
    });
    await aboard(page, address);
    if (fr) {
      await button(page, 'Bridge settings').click();
      await page.getByRole('radio', { name: 'Français', exact: true }).click();
      await key(page, 'Escape');
    }
    await expect(rail(page)).toBeVisible();
    return page;
  };
  const rail = (p: Page) => p.getByRole('navigation', { name: say('Main', 'Navigation principale'), exact: true });
  const station = (p: Page, name: string) =>
    button(p.getByRole('navigation', { name: say('Market', 'Marché'), exact: true }), name);
  const market = async (p: Page) => {
    await button(rail(p), new RegExp('^' + say('Market', 'Marché'))).click();
    await station(p, say('Trading', 'Échanges')).click();
  };
  const dialog = (p: Page) => p.getByRole('dialog');
  const plate = (root: Page | Locator) => root.locator('.fuel-tender');
  const read = async (p: Page, name: string) => {
    await p.waitForTimeout(350);
    await shot(p, proof, name);
    expect(await p.locator('body').evaluate(collectClipping), name).toEqual([]);
  };
  const pickHot = async (root: Page | Locator) => {
    const choice = plate(root).locator('label').filter({ hasText: hot });
    await wheelTo(choice);
    await choice.click();
    await expect(choice.getByRole('radio')).toBeChecked();
    await acceptFuelException(plate(root), process.env.ATG_PHONE_VIEW === '1');
  };
  const taken = say('From the tank', 'Pris au réservoir');

  // The owner reads the proposal and sets a rate of their own.
  const host = await captain('exchange-176');
  await market(host);
  await host.getByRole('tab', { name: say('Fuel rates', 'Taux du carburant') }).click();
  const panel = host.getByRole('tabpanel');
  await expect(panel.getByText(say('Every rate follows the proposal.', 'Tous les taux suivent la proposition.'))).toBeVisible();
  await read(host, '01-proposal');
  const rate = panel.getByRole('spinbutton', { name: `${hot} (T)`, exact: true });
  await enter(rate, '0.25');
  await key(host, 'Tab');
  await wheelTo(button(panel, say('Review rates', 'Vérifier les taux')));
  await read(host, '02-own-rate');
  await button(panel, say('Review rates', 'Vérifier les taux')).click();
  await read(host, '03-rate-receipt');
  await button(dialog(host), say('Save rates', 'Enregistrer les taux')).click();
  await expect(panel.getByText(say('Set by you', 'Fixé par vous'), { exact: true })).toHaveCount(1);
  await button(host, 'Codex').click();
  const lesson = dialog(host).getByText(say('Payment in fuel', 'Paiement en carburant'), { exact: true }).first();
  await wheelTo(lesson);
  await read(host, '04-codex');
  await key(host, 'Escape');
  await host.context().close();

  // The captain reads the rate at the same port.
  const guest = await captain('freight-87');
  await market(guest);
  const port = guest.getByRole('combobox', { name: say('Trading port', 'Port marchand'), exact: true });
  await port.press('End');
  await guest.getByRole('tab', { name: say('Fuel rates', 'Taux du carburant') }).click();
  await expect(guest.getByRole('tabpanel').getByText(say('0.25 T', '0,25 T'), { exact: true })).toBeVisible();
  await read(guest, '05-visitor');

  // A pair: 4 T of ore asked, 3 T in the hold.
  await guest.getByRole('tab', { name: say('Pairs', 'Paires') }).click();
  await button(guest.getByRole('tabpanel'), say('Swap', 'Échanger')).click();
  const d = dialog(guest);
  await enter(d.getByRole('spinbutton', { name: say('You pay · Ore (T)', 'Vous payez · Minerai (T)'), exact: true }), '4');
  await expect(plate(d)).toContainText(say('Missing · 1 T Ore', 'Il manque · 1 T Minerai'));
  await expect(button(d, say('Review swap', 'Vérifier l’échange'))).toBeDisabled();
  await read(guest, '06-pair-short');
  await pickHot(d);
  await expect(plate(d)).toContainText(taken + say('0.25 T', '0,25 T'));
  await wheelTo(plate(d).locator('dl > div').nth(3));
  await read(guest, '07-pair-in-fuel');
  await button(d, say('Review swap', 'Vérifier l’échange')).click();
  await read(guest, '08-pair-receipt');
  await button(d, say('Confirm swap', 'Confirmer l’échange')).click();
  await expect(d).toBeHidden({ timeout: 15_000 });

  // Hospitality: 0.4 T of water at 2 T of ore a tonne.
  await guest.getByRole('tab', { name: say('Hospitality', 'Accueil') }).click();
  await button(guest.getByRole('tabpanel'), say('Buy', 'Acheter')).click();
  await enter(d.getByRole('spinbutton').first(), '0.4');
  await pickHot(d);
  await expect(plate(d)).toContainText(taken + say('0.2 T', '0,2 T'));
  await wheelTo(plate(d).locator('dl > div').nth(3));
  await read(guest, '09-hospitality-in-fuel');
  await button(d, say('Review transfer', 'Vérifier le transfert')).click();
  await button(d, say('Buy', 'Acheter')).click();
  await expect(d).toBeHidden({ timeout: 15_000 });

  // A sale at a fixed price of 3 T.
  await station(guest, say('Auctions', 'Enchères')).click();
  await button(guest.getByRole('tabpanel'), say('Buy now', 'Acheter')).click();
  await pickHot(d);
  await expect(plate(d)).toContainText(taken + say('0.75 T', '0,75 T'));
  await wheelTo(plate(d).locator('dl > div').nth(3));
  await read(guest, '10-sale-in-fuel');
  await button(d, say('Review purchase', 'Vérifier l’achat')).click();
  const saleTerms = d.locator('.ex-receipt').getByText(
    say('The seller owns this port', 'Le vendeur possède ce port'), { exact: false });
  await wheelTo(saleTerms);
  await expect(saleTerms).toBeVisible();
  await expect(d.locator('.ex-receipt')).toContainText(
    say('The rate at purchase applies', 'Le taux du moment de l’achat'));
  await read(guest, '10-sale-port-rate');
  await button(d, say('Buy now', 'Acheter')).click();
  await expect(d).toBeHidden({ timeout: 15_000 });

  // The gate, from the berth of the ship.
  await key(guest, 'f');
  await button(guest, new RegExp(vessel)).first().click();
  await button(guest, say('Command ship', 'Commander le vaisseau')).click();
  const helm = guest.getByRole('complementary', { name: vessel });
  await openTab(helm, 'Berth');
  const passage = helm.getByRole('region', { name: say('Available gates', 'Portes disponibles') });
  await pickHot(passage);
  const cross = button(passage, new RegExp('^' + say('Traverse gate →', 'Franchir la porte →')));
  await expect(cross).toBeEnabled();
  await wheelTo(cross);
  await expect(cross).toContainText(say(`With 1 T ${hot}`, `Avec 1 T · ${hot}`));
  await read(guest, '11-gate-in-fuel');
  await cross.click();
  await expect(guest.getByRole('status').filter({ hasText: say('Gate crossed', 'Porte franchie') })).toBeVisible();
  await read(guest, '12-crossed');
  expect(faults).toEqual([]);
});
