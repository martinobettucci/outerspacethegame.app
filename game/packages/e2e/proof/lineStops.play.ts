/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @verifies docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
import { devices, expect, test, type Locator } from '@playwright/test';
import { collectClipping } from '../tests/clipping';

// Fresh seeded sky and proof/lineStops.sql per view, ×3600. Each compulsory day lasts 24 s.
// The return through Vesper and Barca has ordinary stops, all the way to the point of origin.
const fr = process.env.ATG_PROOF_LANG === 'fr', phone = process.env.ATG_PHONE_VIEW === '1';
const say = (en: string, french: string) => fr ? french : en;
const { defaultBrowserType: _, ...mobile } = devices['Pixel 7 landscape'];
test.use(phone ? mobile : { viewport: process.env.ATG_SMALL_VIEW === '1'
  ? { width: 1152, height: 720 } : { width: 1440, height: 900 } });

test('see one stop, pay at the next and come back free from the last', async ({ page }, info) => {
  test.setTimeout(410_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const press = (item: Locator) => phone ? item.tap() : item.click();
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const image = async (name: string, root: Locator) => {
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
    expect(await root.evaluate(collectClipping), name).toEqual([]);
  };
  const index = page.getByRole('combobox', { name: say('Galaxy contact index', 'Contacts galactiques'), exact: true });
  const destinations = page.getByRole('combobox', { name: say('Choose destination', 'Choisir la destination'), exact: true });
  const panel = page.locator('.line-panel');
  const held = (where: string) => panel.getByText(say('Held at ', 'En escale à ') + where, { exact: true });
  const free = say('No toll', 'Sans péage');
  const unpaid = say('Toll unpaid', 'Péage à régler');
  const paid = say('Toll paid', 'Péage réglé');
  const ship = button(say('Send ship', 'Envoyer le vaisseau'));
  const world = (name: string) => index.getByRole('option', { name, exact: true });
  const stop = async (where: string) => {
    await expect(held(where)).toBeVisible({ timeout: 82_000 });
    await press(button(say('Stop orders', 'Ordres d’escale')));
    await expect(panel).toBeFocused();
  };

  async function choose(list: Locator, name: string) {
    await expect(list.getByRole('option', { name }).first()).toBeAttached();
    const steps = (await list.getByRole('option').allTextContents()).findIndex(label => label.trim().startsWith(name));
    expect(steps, name).toBeGreaterThan(0);
    await list.click();
    await page.keyboard.press('Home');
    for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
  }

  await page.goto('/');
  await press(page.getByLabel('E-mail', { exact: true }));
  await page.keyboard.type('demo@atg.local');
  await press(page.getByLabel('Password', { exact: true }));
  await page.keyboard.type('demo-password-1');
  await page.keyboard.press('Enter');
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60_000 });
  if (fr) {
    await press(button('Bridge settings'));
    await press(page.getByRole('radio', { name: 'Français', exact: true }));
    await page.keyboard.press('Escape');
  }
  await choose(index, 'Northbank');
  const toll = page.locator('details.line-price');
  await expect(toll).toContainText(free);
  await press(toll.locator('summary'));
  await press(toll.getByLabel(say('Mass in kg', 'Masse en kg')));
  await page.keyboard.type('125');
  await press(toll.getByRole('button', { name: fr ? /^Fixer le péage/ : /^Post the toll/ }));
  const remove = button(say('Remove the toll', 'Retirer le péage'));
  await expect(remove).toBeEnabled({ timeout: 15_000 });
  await expect(toll.locator('summary')).toContainText('125');
  await image('01-toll', toll);
  await press(remove);
  await expect(toll.locator('summary')).toContainText(free, { timeout: 15_000 });
  await choose(index, 'Oriel');
  await expect(world('Barca')).toHaveCount(1);
  await expect(world('Vesper')).toHaveCount(0);
  await expect(world('Tycho')).toHaveCount(0);
  await press(ship);
  await choose(destinations, 'Lantern');
  const review = page.getByRole('dialog', { name: say('Review course', 'Vérifier la route') });
  const list = review.locator('.line-stops');
  await expect(list.locator('li')).toHaveCount(1);
  await expect(list).toContainText('Barca');
  await expect(list).toContainText('125');
  await expect(list).toContainText(say('unknown world', 'monde inconnu'));
  await expect(list).toContainText(say('Hover fuel', 'Carburant de survol'));
  await expect(review).not.toContainText(/Vesper|Tycho/);
  await image('02-review', list);
  await press(button(say('Launch', 'Lancer')));
  await stop('Barca');
  await expect(panel).toContainText(paid);
  await expect(panel).toContainText(say('Earliest departure', 'Départ au plus tôt'));
  await expect(world('Vesper')).toHaveCount(0);
  await image('03-automatic', panel);
  await expect(world('Vesper')).toHaveCount(1, { timeout: 55_000 });
  await expect(panel.locator('.line-stops')).toContainText('Vesper', { timeout: 15_000 });
  await image('04-discovery', panel);
  await stop('Vesper');
  await expect(panel).toContainText(unpaid);
  await image('05-held', panel);
  const nav = page.getByRole('navigation', { name: say('Main', 'Navigation principale'), exact: true });
  await press(nav.getByRole('button', { name: say('Defense', 'Défense'), exact: true }));
  await press(page.getByRole('button', { name: fr ? /^Rapports/ : /^Reports/ }).first());
  const history = page.getByRole('region', { name: say('Report history', 'Historique des rapports') });
  await press(history.getByRole('button', { name: /Oriel · Vesper/ }).first());
  const detail = page.getByRole('region', { name: say('Event detail', 'Détail de l’événement') });
  await expect(detail).toContainText(say('The toll is unpaid', 'Le péage reste dû'));
  await image('06-orders', detail);
  await press(button(say('Open ship orders', 'Ouvrir les ordres du vaisseau')));
  await stop('Vesper');
  await press(button(say('Stay until I give the order', 'Rester jusqu’à mon ordre')));
  await expect(panel.getByRole('radio')).toHaveCount(3);
  const cold = panel.locator('.fuel-tender label').filter({ hasText: say('Cold star-fuel', 'Carburant stellaire froid') });
  await press(cold);
  await expect(cold.getByRole('radio')).toBeChecked();
  const pay = panel.getByRole('button', { name: fr ? /^Payer / : /^Pay / });
  await expect(pay).toBeEnabled();
  await press(pay);
  const confirm = panel.getByRole('button', { name: fr ? /^Confirmer le paiement/ : /^Confirm payment/ });
  await expect(confirm).toContainText('10');
  if (!phone) {
    await page.keyboard.press('Tab');
    await expect(confirm).toBeFocused();
  }
  await image('07-price', panel);
  if (phone) await press(confirm);
  else await page.keyboard.press('Enter');
  await expect(panel).toContainText(paid, { timeout: 15_000 });
  await expect(held('Vesper')).toBeVisible();
  await press(button(say('Continue the flight', 'Poursuivre le vol')));
  await stop('Tycho');
  await expect(panel).toContainText(unpaid);
  await image('08-refusal', panel);
  await press(panel.getByRole('button', { name: fr ? /^Refuser et revenir/ : /^Refuse and return/ }));
  await expect(panel).toContainText(say('Return ordered', 'Retour ordonné'), { timeout: 15_000 });
  await image('09-return', panel);
  for (const name of ['Vesper', 'Barca']) {
    await stop(name);
    await expect(panel).toContainText(free);
    await expect(panel.locator('.line-payment')).toHaveCount(0);
    await image('10-free-' + name, panel);
  }
  await expect(ship).toBeVisible({ timeout: 60_000 });
  await expect(panel).toHaveCount(0);
  expect(errors).toEqual([]);
});
