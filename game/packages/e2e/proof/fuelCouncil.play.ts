/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @verifies docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** prepareCareer.ts commerce fuel council. A founder short of cells ratifies a
 * charter with cold fuel, then lists an object whose bond is paid in fuel. A
 * captain with 3 T of ore buys a report of 4 T with the tank. Same settings and
 * same views as fuelPayment.play.ts. Each run needs a fresh copy of the database. */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { aboard, button, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';
import { wheelTo } from './wheelTo';
import { acceptFuelException } from './fuelSteps';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const view = process.env.ATG_PHONE_VIEW === '1' ? phone
  : { viewport: process.env.ATG_SMALL_VIEW === '1' ? { width: 1152, height: 720 } : { width: 1440, height: 900 } };
const fr = process.env.ATG_PROOF_LANG === 'fr';
const say = (en: string, french: string) => (fr ? french : en);
const cold = say('Cold star-fuel', 'Carburant stellaire froid');
const hot = say('Hot star-fuel', 'Carburant stellaire chaud');

test('A charter, the bond of a sale and a scan report are paid in fuel', async ({ browser }, proof) => {
  test.setTimeout(290_000);
  const faults: string[] = [];
  const rail = (p: Page) => p.getByRole('navigation', { name: say('Main', 'Navigation principale'), exact: true });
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
  const comms = async (p: Page, station: string) => {
    await button(rail(p), new RegExp('^' + say('Comms', 'Communications'))).click();
    await p.getByRole('tab', { name: new RegExp('^' + station) }).click();
  };
  const plate = (root: Page | Locator) => root.locator('.fuel-tender');
  const read = async (p: Page, name: string) => {
    await p.waitForTimeout(350);
    await shot(p, proof, name);
    expect(await p.locator('body').evaluate(collectClipping), name).toEqual([]);
  };
  const pick = async (root: Page | Locator, fuel: string) => {
    const choice = plate(root).locator('label').filter({ hasText: fuel });
    await wheelTo(choice);
    await choice.click();
    await expect(choice.getByRole('radio')).toBeChecked();
  };
  const told = (p: Page, text: string) =>
    expect(p.getByRole('status').filter({ hasText: text }).first()).toBeVisible({ timeout: 15_000 });

  // The seat holds 123 T of cells for a fee of 500 T.
  const host = await captain('exchange-176');
  await comms(host, 'Factions');
  const founding = host.locator('.dip-founding');
  const ratify = button(founding, say('Ratify charter', 'Ratifier la charte'));
  await expect(ratify).toBeDisabled();
  await expect(plate(founding)).toBeVisible();
  await wheelTo(plate(founding));
  await read(host, '20-charter-short');
  // Hot fuel is dear and the stock of the world is short of it.
  await pick(founding, hot);
  await expect(founding.getByRole('status').last()).toContainText(say('The stock of this world is short of', 'dans le stock de ce monde'));
  await expect(ratify).toBeDisabled();
  await pick(founding, cold);
  await expect(plate(founding)).toContainText(say('From the stock', 'Pris dans le stock'));
  await wheelTo(plate(founding).locator('dl'));
  await read(host, '21-charter-in-fuel');
  await wheelTo(ratify);
  await ratify.click();
  const dialog = host.getByRole('dialog');
  await expect(dialog).toContainText(cold);
  await dialog.getByRole('checkbox', { name: say('I confirm this choice', 'Je confirme ce choix') }).click();
  await read(host, '22-charter-decision');
  await button(dialog, say('Ratify charter', 'Ratifier la charte')).click();
  await expect(dialog).toHaveCount(0);
  await told(host, 'Harbour League');
  await read(host, '23-charter-founded');

  // The cells are spent: the bond of the next sale takes fuel too.
  await button(rail(host), new RegExp('^' + say('Market', 'Marché'))).click();
  await button(host.getByRole('navigation', { name: say('Market', 'Marché'), exact: true }), say('Auctions', 'Enchères')).click();
  await host.getByRole('tab', { name: say('Sell an asset', 'Mettre en vente'), exact: true }).click();
  const list = button(host, say('List an asset', 'Proposer à la vente')).first();
  await wheelTo(list);
  await list.click();
  await expect(plate(dialog)).toBeVisible();
  await pick(dialog, cold);
  await wheelTo(plate(dialog).locator('dl'));
  await read(host, '24-bond-in-fuel');
  await button(dialog, say('Review listing', 'Vérifier l’annonce')).click();
  await expect(dialog.locator('.ex-receipt')).toContainText(cold);
  const saleTerms = dialog.locator('.ex-receipt').getByText(
    say('The seller owns this port', 'Le vendeur possède ce port'), { exact: false });
  await wheelTo(saleTerms);
  await expect(saleTerms).toBeVisible();
  await expect(dialog.locator('.ex-receipt')).toContainText(
    say('The rate at purchase applies', 'Le taux du moment de l’achat'));
  await read(host, '25-listing-port-rate');
  await wheelTo(dialog.locator('.ex-receipt').getByText(cold, { exact: false }).last());
  await read(host, '25-bond-receipt');
  await button(dialog, say('Create listing', 'Publier l’annonce')).click();
  await expect(dialog).toHaveCount(0, { timeout: 15_000 });
  await host.context().close();

  // The captain owes 4 T of ore and carries 3 T.
  const guest = await captain('freight-87');
  await comms(guest, say('Charts', 'Cartes'));
  const offer = button(guest, /Zemi.*Portmaster/).first();
  await wheelTo(offer);
  await offer.click();
  const sheet = guest.locator('.dip-sheet');
  const buy = button(sheet, say('Buy report', 'Acheter le rapport'));
  await expect(buy).toBeDisabled();
  await pick(sheet, hot);
  await acceptFuelException(plate(sheet), process.env.ATG_PHONE_VIEW === '1');
  await expect(plate(sheet)).toContainText(say('From the tank', 'Pris au réservoir'));
  await expect(buy).toBeEnabled();
  await wheelTo(plate(sheet).locator('dl > div').nth(3));
  await read(guest, '26-report-in-fuel');
  await wheelTo(buy);
  await buy.click();
  await read(guest, '27-report-decision');
  await button(guest.getByRole('dialog'), say('Pay and open', 'Payer et ouvrir')).click();
  await told(guest, say('Payment received. The report is open.', 'Paiement reçu. Le rapport est ouvert.'));
  await read(guest, '28-report-open');
  expect(faults).toEqual([]);
});
