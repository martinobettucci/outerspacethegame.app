/** @spec docs/BACKLOG.md#O1-132 | docs/DAT.md §14.247 */
/** @verifies docs/BACKLOG.md#O1-132 | docs/DAT.md §14.247 */
/** The card of an article and of a hull, then its confirmation, on one shipyard
 * with a short crew. Fresh seeded database with proof/realHours.sql. Nothing is
 * ordered. Mouse, finger and keyboard only. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { spendCopy } from '../../client/src/unlock/spendCopy';
import { collectClipping } from '../tests/clipping';
import { openBlock } from '../tests/panelBlocks';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });

/** The hours of a card: « · 12.5 h », « · 12,5 h ». */
const cardHours = (line: string) => Number(/·\s*([\d.,]+)\s*h/.exec(line)?.[1]?.replace(',', '.'));
/** The game time of a review: « 2 d 3 h », « 18 h 30 min », « 2 j 3 h ». */
function reviewHours(text: string) {
  const game = text.split(/ in game| en jeu/)[0]!;
  const part = (unit: RegExp) => Number(unit.exec(game)?.[1] ?? 0);
  return part(/(\d+)\s*[dj]\b/) * 24 + part(/(\d+)\s*h\b/) + part(/(\d+)\s*min\b/) / 60;
}
/** The card rounds to a tenth. The review drops the minutes past one day. */
function same(card: number, review: number) {
  expect(card).toBeGreaterThan(0);
  expect(card - review).toBeGreaterThanOrEqual(-0.07);
  expect(card - review).toBeLessThanOrEqual(review >= 24 ? 1.05 : 0.07);
}

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test.describe(`${size} ${lang}`, () => {
    test.use(options);
    test(`The card tells the time of its confirmation · ${size} ${lang}`, async ({ page }, info) => {
      test.setTimeout(420_000);
      const fr = lang === 'fr';
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const press = (item: Locator) => size === 'phone' ? item.tap() : item.click();
      const image = async (name: string, root: Locator) => {
        await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
        expect(await root.evaluate(collectClipping), name).toEqual([]);
      };

      await page.goto('/');
      for (const [field, value] of [['E-mail', 'demo@atg.local'], ['Password', 'demo-password-1']] as const) {
        await press(page.getByLabel(field, { exact: true }));
        await page.keyboard.type(value);
      }
      await page.keyboard.press('Enter');
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      await expect(nav).toBeVisible({ timeout: 60_000 });
      await press(page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }));
      await press(page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true }));
      await expect(nav).toHaveAccessibleName(fr ? 'Navigation principale' : 'Main');
      await page.keyboard.press('Escape');
      await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
      await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });

      // The shipyard stands on the first plot. Reach it by the keyboard.
      const panel = page.getByRole('region', { name: fr ? 'Réglages du bâtiment' : 'Building settings', exact: true });
      const yard = page.locator('.planet-tile-keyboard-target[data-occupied="true"]').first();
      await expect(yard).toHaveAccessibleName(/shipyard|chantier naval/i);
      await press(page.locator('.surface-zoom button').first());
      for (let n = 0; n < 48 && !(await yard.and(page.locator(':focus')).count()); n++)
        await page.keyboard.press('Shift+Tab');
      await expect(yard).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(panel).toBeVisible();

      const review = page.getByTestId('spend-review');
      const duration = review.locator('.unlock-block')
        .filter({ has: page.getByRole('heading', { name: spendCopy[lang].duration }) }).locator('p').first();
      const read = async (node: Locator) => (await node.textContent() ?? '').replace(/\s+/gu, ' ');
      const compare = async (card: Locator, key: Locator, name: string) => {
        await wheelTo(card);
        await image(name + '-card', panel);
        await wheelTo(key);
        await press(key);
        await expect(review).toBeVisible();
        same(cardHours(await read(card)), reviewHours(await read(duration)));
        await image(name + '-confirmation', review);
        await page.keyboard.press('Escape');
        await expect(review).toHaveCount(0);
      };

      // An article made by the yard: 24 hours in the catalogue.
      await openBlock(panel, 'gear', line => press(line));
      const article = panel.locator('[data-use-target="make:cargo_l1"]');
      const facts = article.locator('.cmd-fabrication-recipe__copy > small');
      await expect(facts).not.toContainText(/base/i);
      expect(cardHours(await read(facts))).not.toBe(24);
      await compare(facts, article.locator('[data-use-key]'), '01-article');

      // A hull of the same yard.
      await openBlock(panel, 'hulls', line => press(line));
      const hull = panel.locator('.yard-scope strong + span').first();
      await expect(hull).not.toContainText(/base/i);
      await compare(hull, panel.locator('.panel-block[data-block="hulls"] [data-use-key]'), '02-hull');
      expect(errors).toEqual([]);
    });
  });
}
