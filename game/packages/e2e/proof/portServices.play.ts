/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** commerce services, TIME_SCALE=1. A fresh copy per view and language.
 * The two captains see different sides of one order, with an intervening
 * price change. A third, empty visitor is available in the demonstration. */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { aboard, button, enter, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';
import { openTab } from './shipTabs';
import { wheelTo } from './wheelTo';
import { acceptFuelException } from './fuelSteps';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const touch = process.env.ATG_PHONE_VIEW === '1', small = process.env.ATG_SMALL_VIEW === '1';
const view = touch ? phone : { viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 } };
const fr = process.env.ATG_PROOF_LANG === 'fr';
const say = (en: string, french: string) => fr ? french : en;
const desk = (p: Page) => p.locator('.port-window');
const line = (p: Page, service: string) => desk(p).locator(`[data-port-line="${service}"]`);
const choose = async (target: Locator) => {
  await wheelTo(target);
  if (touch) await target.tap();
  else await target.click();
};
const services = say('Port services', 'Services du port');
const history = say('Port receipts', 'Reçus du port');
const offered = say('Hot star-fuel', 'Carburant stellaire chaud');
const vessel = say('First hauler', 'Premier cargo');
const review = (p: Page) => desk(p).locator('.port-review');
const recent = (p: Page) => desk(p).locator('.port-receipts');
const sign = (p: Page) => desk(p).locator('.port-sign');
const back = (p: Page) => button(desk(p), say('Back to prices', 'Retour aux tarifs'));
async function hot(p: Page, index = 0) {
  const tender = review(p).locator('.fuel-tender').nth(index);
  const fuel = tender.locator('label').filter({ hasText: offered });
  await choose(fuel);
  await expect(fuel.getByRole('radio')).toBeChecked();
  await acceptFuelException(review(p), touch);
}

test('Two captains agree on a new landing price, work and stores, then read the early return', async ({ browser }, proof) => {
  test.setTimeout(300_000);
  const faults: string[] = [];
  const read = async (p: Page, caption: string) => {
    await p.waitForTimeout(300);
    await shot(p, proof, caption);
    expect(await p.locator('body').evaluate(collectClipping), caption).toEqual([]);
  };
  const market = async (name: string) => {
    const p = await (await browser.newContext({ ...view, baseURL: proof.project.use.baseURL })).newPage();
    p.on('pageerror', e => faults.push(e.message));
    p.on('console', m => {
      if (m.type() === 'error' && !/401 \(Unauthorized\)|409 \(Conflict\)/.test(m.text())) faults.push(m.text());
    });
    await aboard(p, name);
    if (fr) {
      await button(p, 'Bridge settings').click();
      await p.getByRole('radio', { name: 'Français', exact: true }).click();
      await key(p, 'Escape');
    }
    const nav = (label: string) => p.getByRole('navigation', { name: label, exact: true });
    await button(nav(say('Main', 'Navigation principale')), new RegExp('^' + say('Market', 'Marché'))).click();
    await button(nav(say('Market', 'Marché')), say('Trading', 'Échanges')).click();
    if (name === 'freight-87') {
      const location = p.getByRole('combobox', { name: say('Trading port', 'Port marchand'), exact: true });
      await expect(location.locator('option')).toHaveCount(2);
      await location.press('End');
      await expect(p.locator('.ex-port')).toContainText(vessel);
    }
    await choose(button(p.locator('.ex-port'), services));
    return p;
  };

  const host = await market('exchange-176');
  const owner = desk(host);
  await expect(line(host, 'parking')).toContainText(say('Half price', 'Demi-tarif'));
  await read(host, '01-posted-prices');
  await choose(owner.locator('.port-reserves-key'));
  await expect(owner.locator('.port-floor')).toHaveValue('1000');
  await enter(owner.locator('.port-floor'), '2000');
  await choose(owner.locator('.port-save'));
  await expect(owner.getByRole('status')).toContainText(say('Terms saved', 'Tarifs enregistrés'));
  await expect(owner.locator('.port-material option:checked')).toContainText('2 T');
  await read(host, '02-private-floor');
  await choose(owner.locator('.port-prices-key'));
  await choose(line(host, 'water').getByRole('button'));
  const waterPrice = owner.locator('.port-charge');
  await expect(waterPrice).toHaveValue('1000');
  await enter(waterPrice, say('2.5', '2,5'));
  await expect(owner.locator('.port-owner dl')).toContainText(say('2.5 kg', '2,5 kg'));
  await expect(owner.locator('.port-owner dl')).toContainText('100 kg');
  await choose(owner.locator('.port-save'));
  await expect(owner.getByRole('status')).toContainText(say('Terms saved', 'Tarifs enregistrés'));
  await wheelTo(waterPrice);
  await read(host, '02a-water-price');
  await choose(owner.locator('.port-prices-key'));
  await expect(line(host, 'water')).toContainText(say('2.5 kg', '2,5 kg'));

  const visitor = await market('freight-87');
  const counter = desk(visitor);
  await expect(counter.locator('.port-owner')).toHaveCount(0);
  await expect(line(visitor, 'parking')).toContainText('1 T');
  await expect(line(visitor, 'water')).toContainText('100 kg');
  await expect(line(visitor, 'water')).toContainText(say('2.5 kg', '2,5 kg'));
  await read(visitor, '03-in-orbit');
  await counter.locator('[data-help="portServices"]').click();
  const chapter = visitor.locator('[data-passage="portServices"]');
  await wheelTo(chapter);
  await expect(chapter).toContainText(services);
  await read(visitor, '04-codex');
  await key(visitor, 'Escape');
  await choose(line(visitor, 'landing').getByRole('button'));
  await expect(button(review(visitor), say('Cancel', 'Annuler'))).toBeFocused();
  await enter(review(visitor).locator('.port-amount'), '2');
  await expect(sign(visitor)).toBeEnabled();
  await wheelTo(review(visitor).locator('.port-left h3'));
  await read(visitor, '05-three-tonnes-in-goods');

  // Change the posted price after the captain has read the bill.
  await choose(line(host, 'landing').getByRole('button'));
  await enter(owner.locator('.port-charge'), '2000');
  await choose(owner.locator('.port-save'));
  await expect(owner.getByRole('status')).toContainText(say('Terms saved', 'Tarifs enregistrés'));
  await read(host, '06-new-price');
  await choose(sign(visitor));
  await expect(counter.getByRole('alert')).toContainText(say('price or your access changed', 'tarif ou vos droits ont changé'));
  await expect(sign(visitor)).toBeDisabled();
  await expect(review(visitor).locator('.port-payment').first()).toContainText('2 T');
  await read(visitor, '07-review-again');
  await hot(visitor);
  await expect(review(visitor).locator('.fuel-tender dl')).toContainText('250 kg');
  await wheelTo(review(visitor).locator('.port-left h3'));
  await read(visitor, '08-what-remains');
  await choose(sign(visitor));
  await expect(recent(visitor).locator('.hw-block')).toHaveCount(2);
  await expect(recent(visitor)).toContainText(say('From the tank', 'Pris au réservoir'));
  await read(visitor, '09-berth-receipt');

  // A separate water order leaves room for the rest of the crew stores.
  await back(visitor).click();
  await choose(line(visitor, 'water').getByRole('button'));
  const water = review(visitor).locator('.port-amount');
  await enter(water, say('2,0', '2.0'));
  await expect(sign(visitor)).toBeDisabled();
  const bill = review(visitor).locator('.port-payment');
  await expect(bill).toContainText('100 kg');
  await expect(bill).toContainText(say('0.05 kg', '0,05 kg'));
  await hot(visitor);
  await expect(bill).toContainText(say('0.0125 kg', '0,0125 kg'));
  await wheelTo(water);
  await read(visitor, '09a-two-kilos');
  await choose(sign(visitor));
  const slip = recent(visitor);
  await expect(slip.locator('.hw-block')).toHaveCount(1);
  await expect(slip).toContainText(say('2.5 kg', '2,5 kg'));
  await expect(slip).toContainText('100 kg');
  await expect(slip).toContainText('2 kg');
  await expect(slip).toContainText(say('0.0125 kg', '0,0125 kg'));
  await read(visitor, '09b-water-receipt');

  await back(visitor).click();
  await choose(counter.locator('.port-crew'));
  await expect(review(visitor).locator('.port-payment')).toHaveCount(2);
  await expect(review(visitor)).toContainText(say('Water', 'Eau'));
  await hot(visitor);
  await hot(visitor, 1);
  await wheelTo(review(visitor).locator('.port-left h3'));
  await read(visitor, '10-forged-stores');
  await choose(sign(visitor));
  await expect(recent(visitor).locator('.hw-block')).toHaveCount(2);
  await read(visitor, '11-stores-aboard');

  await back(visitor).click();
  await choose(line(visitor, 'repair').getByRole('button'));
  await enter(review(visitor).locator('.port-amount'), '8');
  await hot(visitor);
  await expect(review(visitor).locator('.fuel-tender dl')).toContainText('1 T');
  await wheelTo(review(visitor).locator('.port-left h3'));
  await read(visitor, '12-repair-advance');
  await choose(sign(visitor));
  await expect(recent(visitor)).toContainText(say('In progress', 'En cours'));
  await read(visitor, '13-work-started');
  await key(visitor, 'Escape');
  await expect(counter).toBeHidden();

  // Leave before the work and the second day. Neither retains the hull.
  await key(visitor, 'f');
  await button(visitor, new RegExp(vessel)).first().click();
  await button(visitor, say('Command ship', 'Commander le vaisseau')).click();
  const helm = visitor.getByRole('complementary', { name: vessel });
  await openTab(helm, 'Berth');
  await choose(button(helm, say('Undock', 'Décoller')));
  await expect(button(helm, say('Land', 'Atterrir'))).toBeVisible();
  await choose(button(helm, services));
  await button(counter, history).click();
  const returned = recent(visitor).getByText(say('In Claims', 'Aux Retraits'), { exact: true });
  await expect(returned).toHaveCount(2);
  await wheelTo(returned.first());
  await read(visitor, '14-unused-work-and-days');

  await button(owner, say('Read again', 'Relire')).click();
  await choose(owner.locator('.port-reading-key'));
  const book = owner.locator('.port-lines');
  await expect(book).toContainText(say('Landing', 'Atterrissage'));
  await expect(book).toContainText(say('Hull repair', 'Réparation de la coque'));
  await expect(book).toContainText(say('Water', 'Eau'));
  await expect(book.locator('.hw-block').filter({ hasText: say('Water', 'Eau') })).toContainText('kg');
  await wheelTo(book.locator('h4').first());
  await read(host, '15-owner-earnings');
  await wheelTo(book.locator('h4').last());
  await read(host, '16-materials-used');
  expect(faults).toEqual([]);
  await visitor.context().close();
  await host.context().close();
});
