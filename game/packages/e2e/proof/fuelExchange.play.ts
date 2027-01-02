/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @verifies docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** prepareCareer.ts commerce fuel exchange. A captain at the berth, short of
 * the good each time, pays an order, a haulage reward, a premium, an exercise,
 * a manual offer and a sealed bid with the fuel of a star. The owner of the
 * port then reads the offer. One run plays one language (ATG_PROOF_LANG=fr) in
 * one view (ATG_SMALL_VIEW=1 or ATG_PHONE_VIEW=1). Each run needs a fresh copy
 * of the prepared database. */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { aboard, button, enter, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';
import { pickOption } from './pickOption';
import { wheelTo } from './wheelTo';
import { acceptFuelException } from './fuelSteps';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const view = process.env.ATG_PHONE_VIEW === '1' ? phone
  : { viewport: process.env.ATG_SMALL_VIEW === '1' ? { width: 1152, height: 720 } : { width: 1440, height: 900 } };
const fr = process.env.ATG_PROOF_LANG === 'fr';
const say = (en: string, french: string) => (fr ? french : en);
const hot = say('Hot star-fuel', 'Carburant stellaire chaud');
const confirmed = say('Confirmed', 'Confirmation reçue');

test('A captain pays the last prices of the port and of the Exchange in fuel', async ({ browser }, proof) => {
  test.setTimeout(295_000);
  const faults: string[] = [];
  const aboardAs = async (address: string) => {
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
  const market = (p: Page, station: string) =>
    button(p.getByRole('navigation', { name: say('Market', 'Marché'), exact: true }), station);
  const dialog = (p: Page) => p.getByRole('dialog');
  const plate = (p: Page) => dialog(p).locator('.fuel-tender');
  const read = async (p: Page, name: string) => {
    await p.waitForTimeout(350);
    await shot(p, proof, name);
    expect(await p.locator('body').evaluate(collectClipping), name).toEqual([]);
  };
  const show = async (target: Locator) => {
    await wheelTo(target);
    await expect(target).toBeVisible();
  };
  /** The plate opens with nothing chosen. The captain reads it, then picks a type. */
  const pickHot = async (p: Page, name: string) => {
    await show(plate(p));
    await expect(plate(p).getByRole('radio', { checked: true })).toHaveCount(0);
    await read(p, name + '-short');
    const choice = plate(p).locator('label').filter({ hasText: hot });
    await show(choice);
    await choice.click();
    await expect(choice.getByRole('radio')).toBeChecked();
    await show(plate(p).locator('dl > div').nth(2));
    await read(p, name + '-fuel');
  };
  const sign = async (p: Page, name: string, action: string) => {
    const primary = button(dialog(p), action);
    await expect(primary).toBeEnabled();
    await show(dialog(p).getByText(hot, { exact: false }).last());
    await read(p, name + '-receipt');
    await primary.click();
  };
  const close = async (p: Page) => {
    await key(p, 'Escape');
    await expect(dialog(p)).toHaveCount(0);
  };

  const captain = await aboardAs('freight-87');
  await button(rail(captain), new RegExp('^' + say('Exchange', 'Bourse'))).click();
  const desk = captain.getByRole('region', { name: say('Galactic Exchange', 'Bourse galactique'), exact: true });
  const tab = (name: string) => desk.getByRole('tab', { name: new RegExp('^' + name) });
  await expect(tab(say('Book', 'Carnet'))).toBeVisible({ timeout: 25_000 });

  // Line 11: an immediate order, the carbon short at home.
  const port = desk.getByRole('group', { name: say('Places', 'Places'), exact: true })
    .getByRole('button').filter({ hasNotText: say('Yours', 'À vous') }).first();
  await port.click();
  await pickOption(desk.getByRole('combobox', { name: say('I give', 'Je donne'), exact: true }), 'carbon');
  await pickOption(desk.getByRole('combobox', { name: say('I get', 'Je reçois'), exact: true }), 'ore');
  await enter(desk.getByRole('textbox', { name: new RegExp('^' + say('Quantity', 'Quantité')) }), '1');
  await enter(desk.getByRole('textbox', { name: new RegExp('^' + say('(Maximum|Minimum) price', 'Cours (maximal|minimal)')) }), '1');
  await pickOption(desk.getByRole('combobox', { name: say('Validity', 'Validité'), exact: true }), '0');
  await pickOption(desk.getByRole('combobox', { name: new RegExp('^' + say('Depot', 'Dépôt')) }), 1);
  await button(desk, say('Read receipt', 'Lire le reçu')).click();
  await pickHot(captain, '01-order');
  await sign(captain, '01-order', say('Sign order', 'Signer l’ordre'));
  await expect(dialog(captain).getByRole('status').filter({ hasText: confirmed })).toBeVisible();
  await read(captain, '01-order-signed');
  await close(captain);

  // Line 14: the reward of a haulage, more than the free carbon.
  await tab(say('Manifest', 'Manifeste')).click();
  await button(desk, say('Find a carrier', 'Trouver un transporteur')).first().click();
  await pickOption(dialog(captain).getByRole('combobox', { name: new RegExp('^' + say('Reward', 'Prime')) }), 'carbon');
  await pickOption(dialog(captain).getByRole('combobox', { name: new RegExp('^' + say('Depot', 'Dépôt')) }), 1);
  await enter(dialog(captain).getByRole('textbox', { name: new RegExp('^' + say('Quantity', 'Quantité')) }), '1');
  await button(dialog(captain), say('Review', 'Vérifier')).click();
  await pickHot(captain, '02-haulage');
  await sign(captain, '02-haulage', `${say('Confirm', 'Confirmer')} · ${say('Find a carrier', 'Trouver un transporteur')}`);
  await expect(dialog(captain).getByRole('status').filter({ hasText: confirmed })).toBeVisible();
  await close(captain);
  await read(captain, '02-haulage-manifest');

  // Line 12: the premium of the right on sale.
  await tab('Options').click();
  await pickOption(desk.getByRole('combobox', { name: say('Depot for the purchase', 'Dépôt pour l’achat'), exact: true }), 1);
  await button(desk, say('Review purchase', 'Vérifier l’achat')).click();
  await pickHot(captain, '03-premium');
  await sign(captain, '03-premium', say('Sign contract', 'Signer le contrat'));
  await expect(dialog(captain).getByRole('heading', { name: say('Contract recorded', 'Contrat enregistré') })).toBeVisible();
  await close(captain);

  // Line 13: the exercise of the right held since before.
  await button(desk, new RegExp('^' + say('My rights and cover', 'Mes droits et garanties'))).click();
  const exercise = desk.getByRole('combobox', { name: say('Depot for the exercise', 'Dépôt pour l’exercice du droit'), exact: true });
  await pickOption(exercise.first(), 1);
  await button(desk, say('Review exercise', 'Vérifier l’exercice du droit')).first().click();
  await pickHot(captain, '04-exercise');
  await sign(captain, '04-exercise', say('Sign contract', 'Signer le contrat'));
  await expect(dialog(captain).getByRole('heading', { name: say('Contract recorded', 'Contrat enregistré') })).toBeVisible();
  await close(captain);
  // The Exchange stays readable while the exercise waits for its settlement.
  const deposit = desk.locator('.b4-collateral').filter({ hasText: hot });
  await expect(deposit).toHaveCount(1);
  await show(deposit);
  await read(captain, '04-exercise-pending');

  // Line 7: a proposal for the carbon of the warehouse, the ore of the hold short.
  await button(rail(captain), new RegExp('^' + say('Market', 'Marché'))).click();
  await market(captain, say('Trading', 'Échanges')).click();
  await captain.getByRole('combobox', { name: say('Trading port', 'Port marchand'), exact: true }).press('End');
  await captain.getByRole('tab', { name: say('Warehouse', 'Entrepôt') }).click();
  await button(captain.getByRole('tabpanel'), say('Make a proposal', 'Faire une proposition')).first().click();
  const form = dialog(captain);
  await pickOption(form.getByRole('combobox', { name: say('Requested from the port', 'Demande au port') }), 'carbon');
  await pickOption(form.getByRole('combobox', { name: say('Offered from your hold', 'Offre depuis la soute') }), 'ore');
  await enter(form.getByRole('spinbutton', { name: say('You pay · Ore (T)', 'Vous payez · Minerai (T)'), exact: true }), '4');
  await pickHot(captain, '05-proposal');
  await button(form, say('Review transfer', 'Vérifier le transfert')).click();
  await sign(captain, '05-proposal', say('Send proposal', 'Envoyer la proposition'));
  await expect(dialog(captain)).toBeHidden({ timeout: 15_000 });
  await read(captain, '05-proposal-sent');

  // Line 9: a sealed bid above what the hold carries.
  await market(captain, say('Auctions', 'Enchères')).click();
  await button(captain.getByRole('tabpanel'), say('Place sealed bid', 'Enchérir sous pli fermé')).click();
  const fair = say('The seller does not own this port', 'Le vendeur ne possède pas ce port');
  const opening = say('A sealed sale keeps the rates', 'Une vente sous pli garde les taux');
  await show(form.getByText(fair, { exact: false }));
  await expect(form).toContainText(opening);
  await read(captain, '06-bid-rates');
  await enter(form.getByRole('spinbutton', { name: say('Maximum bid (T)', 'Enchère maximale (T)'), exact: true }), '4');
  await pickHot(captain, '06-bid');
  await acceptFuelException(plate(captain), process.env.ATG_PHONE_VIEW === '1');
  await button(form, say('Review bid', 'Vérifier l’enchère')).click();
  const receipt = form.locator('.ex-receipt');
  await show(receipt.getByText(fair, { exact: false }));
  await expect(receipt).toContainText(opening);
  const forOne = say('Rate for one tonne', 'Taux pour une tonne');
  const rateLine = (scope: Locator) => scope.locator('dt:text-is("' + forOne + '") + dd');
  await expect(rateLine(receipt)).toContainText(hot);
  const rates = await rateLine(receipt).innerText();
  expect(rates).not.toContain(hot + say(' 0.001 T', ' 0,001 T'));
  await read(captain, '06-bid-fair-value');
  await sign(captain, '06-bid', say('Place sealed bid', 'Enchérir sous pli fermé'));
  await expect(dialog(captain)).toBeHidden({ timeout: 15_000 });
  await read(captain, '06-bid-placed');

  // The lessons of the two screens.
  await button(captain, 'Codex').click();
  const lesson = dialog(captain).getByText(say('A sealed sale keeps', 'Une vente sous pli garde'), { exact: false }).first();
  await show(lesson);
  await read(captain, '07-codex-port');
  await captain.context().close();

  // The third captain reads the same terms from the sale history, away from the port.
  const seller = await aboardAs('gate-41');
  await button(rail(seller), new RegExp('^' + say('Market', 'Marché'))).click();
  await market(seller, say('Auctions', 'Enchères')).click();
  await seller.getByRole('tab', { name: new RegExp('^' + say('Sale history', 'Historique des ventes')) }).click();
  const sale = seller.getByRole('tabpanel').locator('.ex-sale').filter({ hasText: fair });
  await show(sale.getByText(fair, { exact: false }));
  await expect(sale).toContainText(opening);
  await expect(rateLine(sale)).toHaveText(rates);
  await show(rateLine(sale));
  await read(seller, '07-seller-rates');
  await seller.context().close();

  // The owner reads the proposal: the types and the rates, never a quantity held.
  const host = await aboardAs('exchange-176');
  await button(rail(host), new RegExp('^' + say('Market', 'Marché'))).click();
  await market(host, say('Trading', 'Échanges')).click();
  await host.getByRole('tab', { name: new RegExp('^' + say('Proposals', 'Propositions')) }).click();
  const offer = host.getByRole('tabpanel');
  await show(offer.getByText(hot, { exact: false }).first());
  await read(host, '08-owner-proposal');
  expect(faults).toEqual([]);
});
