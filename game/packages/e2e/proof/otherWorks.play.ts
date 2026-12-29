/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** Fresh otherWorks career, ×1 for each screen and language. The captain
 * orders armour without heavy steel and stops a partly paid keel. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { resourceName, term } from '@atg/shared';
import { aboard, button } from './channelSteps';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { tabTo } from './tabTo';
import { wheelTo } from './wheelTo';
import { openBlock } from '../tests/panelBlocks';

const expect = assertion.configure({ timeout: 25_000 });
for (const [view, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`pay as the yard advances · ${view} ${lang}`, async ({ browser }, info) => {
    test.setTimeout(300_000);
    const context = await browser.newContext({ ...options, baseURL: info.project.use.baseURL });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const say = (en: string, fr: string) => lang === 'fr' ? fr : en;
    const press = async (target: Locator) => {
      if (view === 'phone') await target.tap();
      else if (view === 'small') { await tabTo(target); await page.keyboard.press('Enter'); }
      else await target.click();
    };
    const photo = async (name: string, scope: Locator) => {
      await expect(scope).toBeVisible();
      await expect.poll(() => scope.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await page.screenshot({ path: info.outputPath(`${view}-${lang}-${name}.jpeg`), type: 'jpeg', quality: 94 });
    };
    const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
    const list = page.locator('.planet-active-works__list');
    const hull = list.locator('.work-row').filter({ hasText: 'Alcyon' });
    const panel = page.getByRole('region', { name: /^(Building settings|Réglages du bâtiment)$/ });
    const review = page.getByTestId('spend-review'), glass = review.locator('.unlock-body');
    const modal = page.getByTestId('order-detail'), account = modal.getByTestId('works-account');
    const toggle = modal.getByTestId('work-toggle');
    const pause = say('Suspend works', 'Suspendre les travaux'), resume = say('Resume works', 'Reprendre les travaux');
    const stopped = say('Suspended by you', 'Suspendu par vous');
    const giveUp = say('Abandon the works', 'Abandonner les travaux');
    const confirm = async () => {
      const key = review.locator('.unlock-confirm');
      await expect(key).toHaveAttribute('aria-disabled', 'false');
      await press(key);
      await expect(review).toHaveCount(0);
    };
    try {
      await aboard(page, 'flight-2628');
      if (lang === 'fr') {
        await press(button(page, 'Bridge settings'));
        const french = page.getByRole('radio', { name: 'Français', exact: true });
        // One Tab stop holds the two languages: the arrow moves between them.
        if (view === 'small') {
          await tabTo(page.getByRole('radio', { name: 'English', exact: true }));
          await page.keyboard.press('ArrowRight');
        } else await press(french);
        await expect(nav).toHaveAccessibleName('Navigation principale');
        await page.keyboard.press('Escape');
      }
      await press(nav.getByRole('group', { name: /^(Planets|Planètes)$/ }).getByRole('button').first());
      await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
      const openHull = hull.locator('[data-order="ship"]');
      await press(openHull);
      await expect(account).toHaveAttribute('data-state', 'running');
      await expect(account).toContainText(resourceName(lang, 'steel_l'));
      await expect(account).toContainText(say('an hour', 'par heure'));
      await photo('01-keel', modal.locator('.unlock-body'));
      await tabTo(toggle);
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAccessibleName(resume);
      await expect(toggle).toBeFocused();
      await expect(account).toContainText(stopped);
      await expect(modal.getByRole('timer')).toHaveCount(0);
      const frozen = await account.locator('li strong').allTextContents();
      await photo('02-held', account);
      await page.keyboard.press('Escape');
      await expect(hull).toContainText(stopped);
      await expect(modal).toHaveCount(0);

      // Ground tiles support keyboard selection even behind a three-dimensional building.
      const tiles = page.getByRole('group', { name: say('Planet surface tiles', 'Cases de la planète') });
      const yard = tiles.getByRole('button', { name: new RegExp(term(lang, 'shipyard') + '|shipyard', 'i') }).first();
      await tabTo(yard);
      await page.keyboard.press('Enter');
      const shop = await openBlock(panel, 'gear', press);
      const make = button(shop, say('Fabricate ', 'Fabriquer ') + term(lang, 'armor_l3'));
      await expect(make).toBeEnabled();
      await wheelTo(make);
      await press(make);
      await expect(review.locator('.unlock-cancel')).toBeFocused();
      await expect(review.getByTestId('works-short')).toContainText(resourceName(lang, 'steel_h'));
      await expect(review.getByTestId('works-short-soon')).toBeVisible();
      await expect(glass.locator('.unlock-bill')).toContainText(say('a day', 'par jour'));
      // At the ordinary clock both times are the same: one figure says it.
      await expect(glass).toContainText(say('2 d 6 h', '2 j 6 h'));
      await expect(glass).not.toContainText(say('real time', 'temps réel'));
      await wheelIn(glass, glass.locator('.unlock-bill'));
      await photo('03-warning', glass);
      await page.keyboard.press('Escape');
      await expect(review).toHaveCount(0);
      await expect(list.locator('[data-order="item"]')).toHaveCount(0);
      await press(make);
      await confirm();
      const armour = panel.locator('[data-order="item"]');
      await expect(armour.getByTestId('works-account')).toHaveAttribute('data-state', 'waiting');
      await expect(armour).toContainText(resourceName(lang, 'steel_h'));
      await wheelTo(armour.getByTestId('work-toggle'));
      await photo('04-awaiting-steel', panel);
      await press(button(panel, say('Close', 'Fermer')));
      await expect(panel).toHaveCount(0);
      const waiting = list.locator('.work-row').filter({ has: page.locator('[data-order="item"]') });
      await expect(waiting).toContainText(resourceName(lang, 'steel_h'));
      await press(waiting.getByTestId('work-toggle'));
      await expect(waiting).toContainText(stopped);
      await press(waiting.getByTestId('work-toggle'));
      await expect(waiting).toContainText(resourceName(lang, 'steel_h'));
      await photo('05-queue', list);

      await press(openHull);
      await expect(account.locator('li strong')).toHaveText(frozen);
      await press(toggle);
      await expect(toggle).toHaveAccessibleName(pause);
      await expect(account).toHaveAttribute('data-state', 'running');
      await press(toggle);
      await expect(toggle).toHaveAccessibleName(resume);
      await press(button(modal, giveUp));
      const refund = glass.locator('[data-part="refund"]');
      await expect(refund).toContainText(resourceName(lang, 'steel_l'));
      await expect(refund.locator('tbody tr')).toHaveCount(2);
      for (const row of await refund.locator('tbody tr').all()) {
        const [taken, back] = (await row.locator('td').allTextContents())
          .map(t => Math.round(Number.parseFloat(t.replace(/\s/g, '').replace(',', '.')) * 1e6));
        expect(taken).toBeGreaterThan(0);
        // The two figures are written to the kilogram: half of a rounded one is right to within one.
        expect(Math.abs(back! - taken! / 2)).toBeLessThanOrEqual(1000);
      }
      await photo('06-return', glass);
      await confirm();
      await expect(hull).toHaveCount(0);
      await expect(waiting).toContainText(resourceName(lang, 'steel_h'));
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}
