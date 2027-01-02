/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** prepareCareer.ts commerce fuel limits at TIME_SCALE=1. Use a fresh copy
 * for each view in both languages. A docked hauler has 3 T of ore and
 * 60 units of hot fuel. A missing tonne costs 0.25 T. */
import { devices, expect, test, type Locator } from '@playwright/test';
import { aboard, button, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';
import { wheelTo } from './wheelTo';

const touch = process.env.ATG_PHONE_VIEW === '1';
const small = process.env.ATG_SMALL_VIEW === '1';
const fr = process.env.ATG_PROOF_LANG === 'fr';
const say = (en: string, french: string) => fr ? french : en;
const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const view = touch ? phone : { viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 } };

test('A captain sets two limits, tightens a purchase and crosses both limits exactly once', async ({ browser }, proof) => {
  test.setTimeout(280_000);
  const context = await browser.newContext({ ...view, baseURL: proof.project.use.baseURL });
  const page = await context.newPage();
  const faults: string[] = [];
  page.on('pageerror', e => faults.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && !/401 \(Unauthorized\)/.test(m.text())) faults.push(m.text());
  });
  const press = async (target: Locator) => {
    if (touch) await target.tap();
    else await target.click();
  };
  const write = async (target: Locator, text: string) => {
    await wheelTo(target);
    await press(target);
    await key(page, 'Control+a');
    await page.keyboard.type(text);
  };
  const read = async (name: string, target: Locator) => {
    await wheelTo(target);
    await page.waitForTimeout(300);
    await shot(page, proof, name);
    expect(await page.locator('body').evaluate(collectClipping), name).toEqual([]);
  };
  await aboard(page, 'freight-87');
  if (fr) {
    await press(button(page, 'Bridge settings'));
    await press(page.getByRole('radio', { name: 'Français', exact: true }));
    await key(page, 'Escape');
  }
  const main = page.getByRole('navigation', { name: say('Main', 'Navigation principale'), exact: true });
  const market = page.getByRole('navigation', { name: say('Market', 'Marché'), exact: true });
  await press(button(main, new RegExp('^' + say('Market', 'Marché'))));
  await press(button(market, say('Trading', 'Échanges')));
  const port = page.getByRole('combobox', { name: say('Trading port', 'Port marchand'), exact: true });
  await expect(port.locator('option')).toHaveCount(2);
  await port.press('End');
  await expect(page.locator('.ex-port')).toContainText(say('First hauler', 'Premier cargo'));
  const dialog = page.getByRole('dialog');
  const orders = button(page, say('Automatic orders', 'Ordres automatiques'));
  const ship = dialog.locator('.fuel-policy[data-scope="ship"]');
  const order = dialog.locator('.fuel-policy[data-scope="order"]');
  const price = (root: Locator) => root.getByRole('textbox', { name: say('Most in fuel (T)', 'Plafond en carburant (T)') });
  const keep = (root: Locator) => root.getByRole('textbox', { name: say('Keep in the tank (u)', 'À garder au réservoir (u)') });
  const save = async (action: string) => {
    await press(button(dialog, action));
    await expect(dialog).toBeHidden({ timeout: 15_000 });
    await expect(page.locator('.ex-telemetry')).not.toContainText(say('Updating balances', 'Mise à jour des soldes'));
  };
  const swap = button(page.getByRole('tabpanel'), say('Swap', 'Échanger'));
  await expect(swap).toBeEnabled();
  await press(orders);
  await expect(price(ship)).toHaveValue('');
  await expect(keep(ship)).toHaveValue('');
  await expect(ship).toContainText('30 T');
  await read('01-defaults', price(ship));
  await write(price(ship), say('0.2', '0,2'));
  await key(page, 'Tab');
  await expect(keep(ship)).toBeFocused();
  await page.keyboard.type('60');
  const review = button(dialog, say('Review ship limits', 'Vérifier les limites du vaisseau'));
  await read('02-ship', review);
  await press(review);
  const receipt = dialog.locator('.ex-receipt');
  await expect(receipt).toContainText(say('0.2 T', '0,2 T'));
  await expect(receipt).toContainText('60 u');
  await read('03-ship-review', receipt.locator('dd').last());
  await save(say('Save ship limits', 'Enregistrer les limites du vaisseau'));

  await press(orders);
  await expect(price(ship)).toHaveValue(say('0.2', '0,2'));
  await expect(keep(ship)).toHaveValue('60');
  await press(button(dialog, say('Add order', 'Ajouter un ordre')));
  await write(price(order), say('0.1', '0,1'));
  await write(keep(order), '50');
  // A lower reserve on the order cannot release the ship's own reserve.
  await expect(order.getByRole('status')).toContainText('60 u');
  await read('04-tighter-order', keep(order));
  await press(button(dialog, say('Review orders', 'Vérifier les ordres')));
  await expect(receipt).toContainText(say('0.1 T', '0,1 T'));
  await expect(receipt).toContainText('60 u');
  await read('05-order-review', receipt.locator('dd').last());
  await save(say('Save orders', 'Enregistrer les ordres'));

  await press(swap);
  const amount = dialog.getByRole('spinbutton', { name: say('You pay · Ore (T)', 'Vous payez · Minerai (T)'), exact: true });
  await write(amount, '4');
  const plate = dialog.locator('.fuel-tender');
  const hot = plate.locator('label').filter({ hasText: say('Hot star-fuel', 'Carburant stellaire chaud') });
  await press(hot);
  const accept = plate.getByRole('checkbox');
  const reviewSwap = button(dialog, say('Review swap', 'Vérifier l’échange'));
  await expect(plate).toContainText(say('59.75 u', '59,75 u'));
  await expect(plate).toContainText(say('Limit per missing tonne', 'Plafond par tonne manquante'));
  await expect(plate.getByRole('alert').locator('p')).toHaveCount(2);
  await expect(reviewSwap).toBeDisabled();
  await read('06a-balance', plate.locator('dl > div').nth(3));
  await read('06b-both-limits', accept);
  if (touch) await accept.tap();
  else {
    await key(page, 'Tab');
    await expect(accept).toBeFocused();
    await key(page, 'Space');
  }
  await expect(accept).toBeChecked();
  await expect(reviewSwap).toBeEnabled();
  await write(amount, '5');
  await expect(accept).not.toBeChecked();
  await expect(reviewSwap).toBeDisabled();
  await write(amount, '4');
  await expect(accept).not.toBeChecked();
  await read('07-new-signature', accept);
  await press(accept);
  await press(reviewSwap);
  const once = receipt.getByText(say('Exception for this payment only', 'Dérogation pour ce seul paiement'), { exact: true });
  await expect(receipt).toContainText(say('59.75 u', '59,75 u'));
  await read('08-exception', once);
  await save(say('Confirm swap', 'Confirmer l’échange'));

  // Read back the actual tank and an unchecked exception on a fresh bill.
  await press(swap);
  await press(hot);
  await expect(plate).toContainText(say('59.5 u', '59,5 u'));
  await expect(accept).not.toBeChecked();
  await expect(reviewSwap).toBeDisabled();
  await read('09-one-payment-only', accept);
  await key(page, 'Escape');
  await press(orders);
  await expect(price(order)).toHaveValue(say('0.1', '0,1'));
  await expect(keep(order)).toHaveValue('50');
  await expect(keep(ship)).toHaveValue('60');
  await press(button(ship, say('Restore defaults', 'Rétablir les valeurs par défaut')));
  await expect(price(ship)).toHaveValue('');
  await expect(keep(ship)).toHaveValue('');
  await press(review);
  await save(say('Save ship limits', 'Enregistrer les limites du vaisseau'));
  await press(orders);
  await expect(price(ship)).toHaveValue('');
  await expect(keep(ship)).toHaveValue('');
  await expect(order.getByRole('status')).toContainText('50 u');
  await read('10-independent-order', keep(order));
  expect(faults).toEqual([]);
  await context.close();
});
