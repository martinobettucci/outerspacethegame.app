/** @spec docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/MANUAL_PLAN.md §10.83 */
/** @verifies docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/SCHEMA.md §087 | docs/MANUAL_PLAN.md §10.83 */
/** A new captain opens the whole ore stock of the home world to the Exchange,
 * reads what a conquest can still take, signs, and finds it in the Codex. */
import { expect, test } from '@playwright/test';
import { awaken, LANGUAGES, VIEWS, wheelIn } from './views';
import { wheelTo } from './wheelTo';

const words = {
  en: { rail: /^Exchange/, depots: 'Depots', set: 'Set share · Ore', reach: 'Out of a conqueror’s reach, at most',
    raid: /A conqueror takes 25% of the stock left/, review: 'Review', confirm: 'Confirm · Set share',
    done: 'Confirmed', close: 'Close', guide: 'Codex', book: /A higher cap lets more of a stock/, exact: 'Exact limits' },
  fr: { rail: /^Bourse/, depots: 'Dépôts', set: 'Régler la part · Minerai', reach: 'Hors d’atteinte d’un conquérant, au plus',
    raid: /Le conquérant prend 25 % du stock resté/, review: 'Vérifier', confirm: 'Confirmer · Régler la part',
    done: 'Confirmation reçue', close: 'Fermer', guide: 'Codex', book: /Un plafond plus haut permet/, exact: 'Limites exactes' },
};

for (const [size, view] of VIEWS) {
  test.describe(size, () => {
    test.use(view);
    for (const lang of LANGUAGES) {
      test(`Open the whole ore stock and read what a conquest leaves (${lang})`, async ({ page }, info) => {
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        const w = words[lang];
        const shot = async (name: string) => {
          await page.waitForTimeout(700);
          await page.screenshot({ path: info.outputPath(`${size}-${lang}-${name}.jpeg`), type: 'jpeg', quality: 90 });
        };
        const nav = await awaken(page, `share-${size}-${lang}-${Date.now()}@atg.local`, lang);
        await nav.getByRole('button', { name: w.rail }).click();
        const desk = page.locator('.b4').first();
        await desk.getByRole('tab', { name: new RegExp('^' + w.depots) }).click();
        const open = page.getByRole('button', { name: w.set, exact: true });
        const table = desk.getByRole('region', { name: w.depots, exact: true });
        await wheelIn(table, open);
        await shot('depots');
        await open.click();
        const dialog = page.getByRole('dialog');
        const fader = dialog.getByRole('slider');
        await expect(fader).toHaveValue('50');
        await fader.click();
        await page.keyboard.press('End');
        await expect(fader).toHaveValue('100');
        await expect(dialog).toContainText(w.reach);
        await shot('fader');
        const raid = dialog.getByText(w.raid);
        await wheelTo(raid);
        await shot('raid');
        const next = dialog.getByRole('button', { name: w.review, exact: true });
        await wheelTo(next);
        await next.click();
        await expect(dialog).toContainText(lang === 'fr' ? '50 % → 100 %' : '50% → 100%');
        await wheelTo(dialog.getByText(w.raid));
        await shot('review');
        const confirm = dialog.getByRole('button', { name: w.confirm, exact: true });
        await wheelTo(confirm);
        await confirm.click();
        await expect(dialog.getByRole('status')).toHaveText(w.done);
        await dialog.getByRole('button', { name: w.close, exact: true }).last().click();
        await expect(dialog).toHaveCount(0);
        await expect(page.getByRole('row').filter({ has: open })).toContainText(lang === 'fr' ? '100 %' : '100%');
        await wheelIn(table, open);
        await shot('signed');

        await desk.getByRole('button', { name: w.guide, exact: true }).click();
        const paragraph = page.getByText(w.book);
        const reader = page.locator('.ls-codex-content');
        await wheelIn(reader, paragraph);
        await shot('codex');
        const exact = page.locator('.ls-book-exchange summary');
        await wheelTo(exact);
        await exact.click();
        await wheelTo(page.locator('.ls-book-exchange .ls-codex-fact').nth(9));
        await shot('codex-limits');
        expect(errors).toEqual([]);
      });
    }
  });
}
