/** @spec docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 | docs/MANUAL_PLAN.md §10.187 */
/** @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 | docs/MANUAL_PLAN.md §10.187 */
/** A new captain reads, on each screen that speaks of an unlock, that it belongs
 * to one planet: the unlock review, the file of an accessory and the Codex, on
 * three screens and in both languages. Nothing is paid. Mouse, keyboard and
 * finger only. A migrated database is enough. */
import { titleTerm } from '@atg/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { collectClipping } from '../tests/clipping';
import { awaken, LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const words = {
  en: {
    planets: 'Planets', dna: /Technology DNA/, cancel: 'Cancel',
    grant: /Only .+ learns to build .+, for good\. Nothing is built yet\./,
    fitted: /Each copy is fitted on one ship, for .+\. The ship must be stored in a warehouse or docked on your large combat hull\./,
    old: /one of your worlds/,
    chapter: 'Buildings',
    learned: 'Each planet learns for itself, and what it makes can be used elsewhere. Only a printed plan carries a building design to another planet.',
  },
  fr: {
    planets: 'Planètes', dna: /ADN technologique/, cancel: 'Annuler',
    grant: /Seule la planète .+ apprend à construire, pour toujours\s: .+\. Rien n’est encore bâti\./,
    fitted: /Chaque exemplaire se monte sur un seul vaisseau, pour .+\. Le vaisseau doit être rangé dans un entrepôt ou amarré à votre grand vaisseau de combat\./,
    old: /un de vos mondes/,
    chapter: 'Chantier de construction',
    learned: 'Chaque planète apprend pour elle-même, et ce qu’elle fabrique peut servir ailleurs. Seul un plan imprimé porte le modèle d’un bâtiment sur une autre planète.',
  },
};

const unclipped = async (root: Locator) => expect(await root.evaluate(collectClipping)).toEqual([]);

for (const [view, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`an unlock belongs to its planet · ${view} ${lang}`, async ({ browser }, info) => {
    test.setTimeout(240_000);
    const w = words[lang];
    const context = await browser.newContext({ ...options, baseURL: info.project.use.baseURL });
    const page = await context.newPage();
    const errors: string[] = [];
    let paid = 0;
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().endsWith('/unlock')) paid++;
    });
    const press = (target: Locator) => (view === 'phone' ? target.tap() : target.click());
    const shot = async (label: string) => {
      await page.waitForTimeout(700);
      await page.screenshot({ path: info.outputPath(`${view}-${lang}-${label}.jpeg`), type: 'jpeg', quality: 94 });
    };

    const nav = await awaken(page, `planet-unlock-${view}-${lang}-${Date.now()}@atg.local`, lang);
    await press(nav.getByRole('group', { name: w.planets, exact: true }).getByRole('button').first());
    await press(page.getByRole('button', { name: w.dna }).first());
    const tree = page.getByRole('dialog').filter({ has: page.locator('.tech-dossier') });
    const dossier = tree.locator('.tech-dossier');
    const key = (name: string) =>
      tree.locator('.tech-tree-node').filter({ has: page.locator('strong', { hasText: new RegExp(`^${name}$`) }) });

    // The review names the planet and says that it alone learns.
    // Which designs a new world can pay for follows its DNA: take the first one.
    await press(tree.locator('.tech-tree-node:not(.tech-tree-node--accessory)[data-state="unlockable"]').first());
    await press(dossier.locator('.tech-dossier__unlock'));
    const review = page.getByRole('dialog', { name: /^(Unlock |Débloquer)/ });
    await expect(review).toContainText(w.grant);
    await wheelTo(review.locator('[data-part="grant"] p'));
    await unclipped(review);
    await shot('1-review');
    await press(review.getByRole('button', { name: w.cancel, exact: true }));
    await expect(review).toHaveCount(0);

    // The file of an accessory speaks of one ship, never of the worlds of the captain.
    await press(key(titleTerm(lang, 'hull_patch_kit')));
    await expect(dossier).toContainText(w.fitted);
    await expect(dossier).not.toContainText(w.old);
    await wheelTo(dossier.locator('.about-line').filter({ hasText: w.fitted }));
    await unclipped(dossier);
    await shot('2-accessory');
    await page.keyboard.press('Escape');
    await expect(tree).toHaveCount(0);

    // The book says what stays on a planet and what travels.
    await press(nav.getByRole('button', { name: 'Codex', exact: true }));
    const book = page.getByRole('dialog', { name: 'Codex', exact: true });
    await press(book.getByRole('button', { name: w.chapter, exact: true }));
    const passage = book.getByRole('article').getByText(w.learned, { exact: true });
    await expect(passage).toHaveCount(1);
    await wheelTo(passage);
    await shot('3-codex');

    expect(paid).toBe(0);
    expect(errors).toEqual([]);
    await context.close();
  });
}
