/** @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O2-41 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §§5, 10.105 */
/**
 * Portmaster reads what its world can learn, in both languages, then unlocks
 * one accessory and makes it. Play it on a fresh `salvage` career: each test
 * pays for a different accessory with the goods of that world.
 */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { term, titleTerm } from '@atg/shared';
import { collectClipping } from '../tests/clipping';
import { bridgeOrders } from './bridgeOrders';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
import { tabTo } from './tabTo';
import { wheelTo } from './wheelTo';
import { blockOf, openBlock } from '../tests/panelBlocks';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
interface Visit {
  hand: 'mouse' | 'keyboard';
  site: 'workshop' | 'telescope';
  item: string;
  /** The screen that pays: the card of the site, or its file in Technology DNA. */
  from: 'site' | 'tree';
}

async function career(page: Page, info: TestInfo, { hand, site, item, from }: Visit) {
  const { shot, login } = bridgeOrders(page, info);
  page.setDefaultTimeout(45_000);
  const press = async (key: Locator) => {
    await expect(key).toBeAttached({ timeout: 45_000 });
    if (hand === 'mouse') return key.click();
    await tabTo(key);
    await page.keyboard.press('Enter');
  };
  /** Bring a key into its panel: the wheel, or Tab for a captain without a pointer. */
  const reach = (key: Locator) => (hand === 'mouse' ? wheelTo(key) : tabTo(key));
  await login('exchange-176@atg.local', 'OrbitStage-47');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  const tree = page.getByRole('dialog').filter({ has: page.locator('.tech-dossier') });
  const review = page.getByRole('dialog', { name: /^(Unlock |Débloquer)/ });
  const shop = blockOf(page, 'gear');
  const unclipped = async (root: Locator) => expect(await root.evaluate(collectClipping)).toEqual([]);

  for (const lang of ['en', 'fr'] as const) {
    const fr = lang === 'fr';
    const say = (en: string, french: string) => (fr ? french : en);
    const pays = fr;
    if (fr) {
      await press(page.getByRole('button', { name: 'Bridge settings' }));
      await page.getByRole('radio', { name: 'Français', exact: true }).click();
      await page.keyboard.press('Escape');
    }

    // The book tells the rule before the workshop asks for it.
    await press(nav.getByRole('button', { name: 'Codex', exact: true }));
    const book = page.getByRole('dialog', { name: 'Codex' });
    await press(book.getByRole('button', { name: say('Ship gear', 'Atelier d’équipement'), exact: true }));
    await book.getByText(say('Exact rule & formula', 'Règle et formule exactes')).first().click();
    await shot(lang + '-1-codex');
    await page.keyboard.press('Escape');
    await expect(book).toHaveCount(0);

    // The card of the site.
    await press(nav.getByRole('group', { name: say('Planets', 'Planètes'), exact: true }).getByRole('button').first());
    const tiles = page.getByRole('group', { name: say('Planet surface tiles', 'Cases de la planète') });
    const tile = tiles.getByRole('button', { name: new RegExp(term(lang, site) + '|' + site, 'i') }).first();
    const openSite = async () => {
      await expect(tile).toBeAttached({ timeout: 60_000 });
      // The tiles of the ground are keyboard keys: Tab, then Enter.
      await tabTo(tile);
      await page.keyboard.press('Enter');
      await expect(shop).toBeVisible({ timeout: 20_000 });
      await openBlock(page, 'gear', press);
    };
    await openSite();
    // The enhanced grade offers the same unlock on its own card.
    const unlock = shop.getByRole('button', { name: say('Unlock ', 'Débloquer ') + term(lang, item), exact: true }).first();
    const make = shop.getByRole('button', { name: say('Fabricate ', 'Fabriquer ') + term(lang, item), exact: true });
    await expect(make).toHaveCount(0);
    await reach(unlock);
    await shot(lang + '-2-site');
    await unclipped(shop);
    const lost = shop.getByText(say('Absent from world DNA. This world cannot make it.', 'Absent de l’ADN. Ce monde ne peut pas le fabriquer.'));
    if (await lost.count()) {
      await wheelTo(lost.first());
      await shot(lang + '-3-absent');
    }
    if (from === 'site') {
      await press(unlock);
      await expect(review).toContainText(say('learns to make', 'apprend à fabriquer'));
      await shot(lang + '-4-review');
      await unclipped(review);
      if (pays) await confirmUnlock(page, hand);
      else await page.keyboard.press('Escape');
      await expect(review).toHaveCount(0);
    }
    await page.keyboard.press('Escape');

    // The same accessory in the file of its site.
    await press(page.getByRole('button', { name: say('Technology DNA', 'ADN technologique') }).first());
    await press(tree.getByRole('button', { name: new RegExp('^' + term(lang, site) + ', ', 'i') }).first());
    const entry = tree.locator('.tech-dossier__accessories').getByRole('button').filter({ hasText: titleTerm(lang, item) });
    await expect(entry).toContainText(from === 'site' && pays ? 'Débloqué' : say('Ready', 'Prêt'));
    await reach(entry);
    await shot(lang + '-5-file');
    await press(entry);
    await expect(tree.locator('.tech-dossier')).toContainText(say('Made at', 'Fabriqué par'));
    await expect(tree.locator('.tech-dossier')).toContainText(say('Each copy is fitted on one ship', 'Chaque exemplaire se monte sur un seul vaisseau'));
    await shot(lang + '-6-accessory');
    await unclipped(tree.locator('.tech-dossier'));
    if (from === 'tree') {
      await press(tree.locator('.tech-dossier__unlock'));
      await expect(review).toContainText(say('learns to make', 'apprend à fabriquer'));
      await shot(lang + '-7-review');
      await unclipped(review);
      if (pays) await confirmUnlock(page, hand);
      else await page.keyboard.press('Escape');
      await expect(review).toHaveCount(0);
      if (pays) await expect(tree.locator('.tech-dossier__unlock')).toBeDisabled();
    }
    await page.keyboard.press('Escape');
    await expect(tree).toHaveCount(0);
    if (!pays) continue;

    // Unlocked once: the site makes it, and keeps offering it.
    await openSite();
    await expect(unlock).toHaveCount(0);
    await reach(make);
    await shot('fr-8-known');
    await press(make);
    await confirmSpend(page, hand);
    await expect(shop.locator('.cmd-fabrication-balance').first()).toContainText(term('fr', item), { timeout: 60_000, ignoreCase: true });
    await expect(make).toBeVisible();
    await shot('fr-9-made');
  }
}

test('Unlock from the card of the workshop with the mouse', ({ page }, info) =>
  career(page, info, { hand: 'mouse', site: 'workshop', item: 'repair_cassette', from: 'site' }));
test.describe('compact desk', () => {
  test.use({ viewport: { width: 1152, height: 720 } });
  test('Unlock from Technology DNA with the keyboard', ({ page }, info) =>
    career(page, info, { hand: 'keyboard', site: 'workshop', item: 'hull_patch_kit', from: 'tree' }));
});
test.describe('phone', () => {
  test.use(phone);
  test('Unlock from the card of the telescope on a phone held sideways', ({ page }, info) =>
    career(page, info, { hand: 'mouse', site: 'telescope', item: 'signal_mirror', from: 'site' }));
});
