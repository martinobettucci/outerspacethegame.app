/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** Fresh conquest cargo career at ×120 for each view. A captain opens fire.
 * A third captain reads the field and chooses part of one material. */
import { expect, test, type Locator } from '@playwright/test';
import { COMBAT, resourceName } from '@atg/shared';
import { cargoWords, debrisLabels } from '../../client/src/i18n/debrisLabels';
import { collectClipping } from '../tests/clipping';
import { board, command, french, hauler, order, reach, screen, secondBridge, sight, t } from './conquestBridge';
import { openTab } from './shipTabs';
import { wheelTo } from './wheelTo';

test.use(screen);
const lang = french ? 'fr' : 'en';
const words = cargoWords[lang];
const touch = process.env.ATG_PHONE === '1';
const tab = { press: touch ? 'tap' : 'click' } as const;
const decimal = (n: number) => String(n).replace('.', t('.', ','));
const tonnage = (reading: string) => Number(/([\d.,]+)\s*T/.exec(reading)![1]!.replace(',', '.'));

async function readable(area: Locator) {
  await expect(area).toBeVisible();
  expect(await area.evaluate(collectClipping)).toEqual([]);
  expect(await area.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
}

test('A destroyed freighter leaves a choice for a passing captain', async ({ page, browser }, info) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  const gun = await board(page, info, 'flight-2628', errors);
  const deck = await sight(gun, 'Grapnel', 'Outbound');
  await gun.shot('01-contact');
  await order(gun, t('Engage', 'Engager'), '02-order');
  await gun.press(gun.button(t(/^Reports/, /^Rapports/), deck));
  const lost = t(/^Destroyed · /, /^Détruit · /);
  const loss = gun.button(lost, deck).first();
  await expect(loss).toBeVisible({ timeout: 150_000 });
  await gun.press(loss);
  await expect(deck.getByRole('heading', { name: lost })).toBeVisible();
  const report = deck.locator('.def-cockpit .drift-goods');
  const ore = resourceName(lang, 'ore');
  const carbon = resourceName(lang, 'carbon');
  await expect(report.locator('.drift-pile')).toHaveCount(2);
  for (const name of [ore, carbon]) {
    const row = report.locator('.drift-pile').filter({ hasText: name });
    expect(tonnage(await row.innerText())).toBeCloseTo(COMBAT.cargoSurvival, 3);
  }
  await wheelTo(report.locator('.drift-pile').first());
  await readable(report);
  await gun.shot('03-loss-report');

  // A passer-by has no loss report. Only the ship already at the field
  // lets this captain see the containers.
  const guest = await secondBridge(browser, info, 'freight-87', errors);
  try {
    const visitor = guest.page;
    await guest.press(guest.button(t('Defense', 'Défense'), guest.nav));
    const defense = visitor.getByRole('region', { name: t('Defense', 'Défense'), exact: true });
    await guest.press(guest.button(t(/^Reports/, /^Rapports/), defense));
    const mail = defense.locator('.def-reports');
    await expect(mail.locator('.def-choice').or(mail.getByText(t('No reports yet', 'Aucun rapport'), { exact: true }))
      .first()).toBeVisible({ timeout: 25_000 });
    await expect(guest.button(lost, defense)).toHaveCount(0);
    await guest.press(guest.button(t('Galaxy', 'Galaxie'), guest.nav));
    const index = visitor.getByRole('combobox', { name: t('Galaxy contact index', 'Contacts galactiques') });
    await expect(index.getByRole('option', { name: new RegExp(words.closed) })).toHaveCount(1, { timeout: 30_000 });
    await guest.pick(index, words.closed);
    const card = visitor.getByRole('complementary', { name: t('Recovery watch', 'Veille de récupération') });
    await expect(card).toContainText(ore);
    await expect(card).toContainText(carbon);
    await expect(card).not.toContainText(debrisLabels[lang].noCollector);
    await expect(visitor.getByRole('img', { name: new RegExp('^' + words.closed) })).toHaveCount(1);
    await wheelTo(card.locator('.drift-pile').first());
    await readable(card);
    await guest.shot('04-closed-containers');
    await reach(guest, guest.button(words.here, card));
    const ship = guest.button(new RegExp(hauler), card);
    await expect(ship).toContainText(words.room);
    await reach(guest, ship);
    const helm = visitor.getByRole('complementary', { name: hauler });
    const slip = helm.locator('[data-use-target="scoop"]');
    await expect(slip).toBeVisible();
    await expect(guest.button(t('Collect junk', 'Collecter les débris'), slip)).toHaveCount(0);
    const material = (name: string) => guest.button(new RegExp('^' + name), slip);
    await reach(guest, material(ore));
    const cap = slip.getByLabel(words.ceiling);
    await guest.press(cap);
    const take = 0.025;
    await visitor.keyboard.type(decimal(take));
    await expect(slip.locator('p')).toContainText(decimal(take) + ' T');
    const hold = await openTab(helm, 'Hold', tab);
    await expect(hold).toContainText(t('Hold empty', 'Soute vide'));
    await openTab(helm, 'Systems', tab);
    await expect(cap).toHaveValue(decimal(take));
    await wheelTo(cap);
    await readable(slip);
    await guest.shot('05-ore-choice');
    await reach(guest, guest.button(words.take, slip));
    await expect(visitor.locator('.galaxy-notice')).toContainText(decimal(take) + ' T');
    await expect.poll(async () => tonnage(await material(ore).innerText())).toBeLessThan(COMBAT.cargoSurvival - take / 2);
    expect(tonnage(await material(carbon).innerText())).toBeGreaterThan(COMBAT.cargoSurvival - take / 2);
    await guest.shot('06-remainder');

    // The order persists. The original report remains a record of the
    // loss while the field reads the smaller amount.
    await guest.reload();
    const vessel = await command(guest, hauler);
    const bay = await openTab(vessel, 'Hold', tab);
    const stock = bay.getByRole('region', { name: t('Cargo hold', 'Soute à marchandises') });
    await expect(stock.locator('.gx-figure')).toHaveCount(1);
    await expect(stock.locator('.gx-figure')).toContainText(new RegExp(ore, 'i'));
    await expect(stock.locator('.gx-figure')).toContainText(decimal(take) + ' T');
    await wheelTo(stock.locator('.gx-figure'));
    await readable(stock);
    await guest.shot('07-ore-aboard');
    await expect(report.locator('.drift-pile').filter({ hasText: ore })).toContainText(decimal(COMBAT.cargoSurvival) + ' T');
    expect(errors).toEqual([]);
  } finally {
    await guest.page.context().close();
  }
});
