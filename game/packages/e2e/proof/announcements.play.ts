/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 */
/** @verifies docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** Fresh migrated and seeded proof database at ×1 per visit. Apply
 * announcements.sql just before launch. No change to the world during play. */
import { expect as check, test, type Locator, type Page } from '@playwright/test';
import { button, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';
import { LANGUAGES, VIEWS } from './views';

const expect = check.configure({ timeout: 30_000 });
const author = 'Ariane des Confins de la Grande Couronne';
const banner = 'Navigateurs des derniers soleils d’hiver';
const board = (page: Page) => page.locator('.ex-announcements');
const rows = (page: Page) => board(page).locator('article');
const mine = (page: Page) => rows(page).filter({ hasText: author });
const modal = (page: Page) => page.locator('dialog.ex-dialog[open]');
const nav = (page: Page) => page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });

for (const [view, use] of VIEWS) test.describe(view, () => {
  const phone = view === 'phone';
  const display = { viewport: phone ? { width: 390, height: 844 } : use.viewport, hasTouch: phone, isMobile: false };
  test.use({ ...display, actionTimeout: 40_000 });
  const press = (item: Locator) => phone ? item.tap() : item.click();
  for (const lang of LANGUAGES) test(view + ' ' + lang + ' · a request, a reply and a private copy',
    async ({ page, browser }, proof) => {
      test.setTimeout(360_000);
      const failures: string[] = [];
      const word = (en: string, fr: string) => lang === 'fr' ? fr : en;
      const title = word('Announcements', 'Annonces');
      const amount = word('125.5 kg', '125,5 kg');
      const water = word('Water', 'Eau');
      const post = word('New announcement', 'Nouvelle annonce');
      const withdraw = word('Withdraw', 'Retirer');
      const review = word('Review announcement', 'Vérifier l’annonce');
      async function read(p: Page, name: string, root = board(p)) {
        await expect(root).toBeVisible();
        await p.evaluate(async () => { await document.fonts.ready; });
        await shot(p, proof, [view, lang, name].join('-'));
        expect(await root.evaluate(collectClipping), name).toEqual([]);
        expect(await root.evaluate(el => el.scrollWidth - el.clientWidth), name).toBeLessThanOrEqual(1);
      }
      async function login(p: Page, account: 'demo' | 'neighbor') {
        p.on('pageerror', e => failures.push(e.message));
        p.on('console', message => {
          if (message.type() === 'error' && !/401 \(Unauthorized\)/.test(message.text())) failures.push(message.text());
        });
        await p.goto('/');
        await press(p.getByLabel('E-mail', { exact: true }));
        await p.keyboard.type(account + '@atg.local');
        await key(p, 'Tab');
        await p.keyboard.type(account === 'demo' ? 'demo-password-1' : 'demo-password-2');
        await key(p, 'Enter');
        await expect(nav(p)).toBeVisible({ timeout: 60_000 });
        if (lang === 'fr') {
          await press(button(p, 'Bridge settings'));
          await press(p.getByRole('radio', { name: 'Français', exact: true }));
          await expect(nav(p)).toHaveAccessibleName('Navigation principale');
          await key(p, 'Escape');
        }
        await press(button(nav(p), new RegExp('^' + word('Market', 'Marché'))));
        const tabs = p.locator('.market-tabs');
        if (phone) await press(button(tabs, title));
        else await button(tabs, word('Census', 'Recensement')).press('End');
        await expect(button(tabs, title)).toHaveAttribute('aria-current', 'page');
        await expect(rows(p)).toHaveCount(2);
        expect(await tabs.evaluate(collectClipping)).toEqual([]);
      }

      // Leave the clock running on the seed. The captain never presses Refresh.
      await login(page, 'demo');
      await expect(mine(page)).toContainText('125 kg');
      await expect(mine(page)).toContainText(banner);
      await expect(mine(page)).toContainText(word('Looking for', 'Recherche'));
      await expect(rows(page).filter({ hasText: water })).toContainText('2 T');
      await expect(mine(page).locator('img')).toBeVisible();
      await button(mine(page), withdraw).press('Shift+Tab');
      await key(page, 'Tab');
      await expect(button(mine(page), withdraw)).toBeFocused();
      await read(page, '01-live-seed');
      await expect(mine(page)).toHaveCount(0, { timeout: 135_000 });
      await expect(rows(page)).toHaveCount(1);
      await read(page, '02-expired');

      const filters = board(page).locator('.ex-announcement-filters');
      for (const label of [word('Mine', 'Mes annonces'), word('Known', 'Connus'), word('Reachable', 'À portée')]) {
        await press(button(filters, label));
        await expect(button(filters, label)).toHaveAttribute('aria-pressed', 'true');
      }
      await expect(board(page).locator('.ex-empty')).toContainText(word('No matches', 'Aucun résultat'));
      await read(page, '03-empty-filters');
      await press(button(filters, word('Clear filters', 'Effacer les filtres')));
      await expect(rows(page)).toHaveCount(1);
      await press(board(page).locator('[data-help="announcements"]'));
      const passage = page.locator('[data-passage="announcements"]');
      await expect(passage).toHaveText(title);
      await read(page, '04-guide', passage);
      await key(page, 'Escape');

      // Inspect a plan, then choose a resource and correct the terms before signing.
      await press(button(board(page), post));
      const form = modal(page);
      const family = form.locator('select[name="family"]');
      await family.press('End');
      await family.press('ArrowUp');
      await expect(family).toHaveValue('schema');
      await press(form.locator('.ex-good-pick'));
      await expect(form.locator('.ex-good-list img').first()).toBeVisible();
      await read(page, '05-plans', form);
      await key(page, 'Escape');
      await expect(form).toBeVisible();
      await family.press('Home');
      await press(form.locator('.ex-good-pick'));
      await press(form.getByRole('option', { name: water, exact: true }));
      await form.locator('select[name="unit"]').press('End');
      await form.locator('select[name="days"]').press('End');
      const field = form.locator('input[name="amount"]');
      await press(field);
      await page.keyboard.type(word('125.5', '125,5'));
      await press(button(form, review));
      await expect(form.locator('.ex-receipt')).toContainText(amount);
      await expect(form.locator('.ex-receipt')).toContainText(word('7 real days', '7 jours réels'));
      await read(page, '06-review', form);
      await press(button(form, word('Back to terms', 'Revoir les conditions')));
      await expect(field).toHaveValue(word('125.5', '125,5'));
      await press(button(form, review));
      await press(button(form, word('Publish', 'Publier')));
      await expect(form).toHaveCount(0);
      await expect(mine(page)).toContainText(amount);
      await read(page, '07-published');

      const context = await browser.newContext({ ...display, baseURL: proof.project.use.baseURL });
      try {
        const visitor = await context.newPage();
        await login(visitor, 'neighbor');
        const find = board(visitor).locator('.ex-announcement-filters');
        await find.locator('select[name="kind"]').press('ArrowDown');
        await find.locator('select[name="family"]').press('ArrowDown');
        await press(find.locator('.ex-good-pick'));
        await press(find.getByRole('option', { name: water, exact: true }));
        await expect(rows(visitor)).toHaveCount(1);
        await expect(mine(visitor)).toContainText(amount);
        await expect(mine(visitor)).toContainText(banner);
        await expect(button(mine(visitor), withdraw)).toHaveCount(0);
        await read(visitor, '08-matching-author');
        await press(button(mine(visitor), word('Hail', 'Appeler')));
        await expect(modal(visitor)).toContainText(author);
        await press(button(modal(visitor), word('Send hail', 'Envoyer l’appel')));
        // The sentence takes the key of the row until the author answers.
        await expect(mine(visitor)).toContainText(word('A hail is already awaiting their reply.',
          'Un appel attend déjà sa réponse.'));
        await expect(button(mine(visitor), word('Hail', 'Appeler'))).toHaveCount(0);
        await read(visitor, '08-waiting');
        await press(button(nav(visitor), new RegExp('^' + word('Comms', 'Communications'))));
        await expect(visitor.locator('.dip-receipt .dip-announcement')).toContainText(amount);

        // A withdrawal before the reply removes the public row and leaves the quote intact.
        await press(button(mine(page), withdraw));
        await press(button(form, withdraw));
        await expect(form).toHaveCount(0);
        await expect(rows(page)).toHaveCount(0);
        await read(page, '09-withdrawn');
        await press(button(nav(page), new RegExp('^' + word('Comms', 'Communications'))));
        const incoming = page.locator('.dip-hail-row');
        await expect(incoming.locator('.dip-announcement')).toContainText(amount);
        await expect(incoming).toContainText('Sovereign Neighbor');
        await read(page, '10-hail', incoming);
        await press(button(incoming, word('Ping back', 'Répondre à l’appel')));
        const copy = (p: Page) => p.locator('.message-bubble .dip-announcement');
        await expect(copy(page)).toContainText(author);
        await expect(copy(page)).toContainText(water);
        await expect(copy(visitor)).toContainText(amount);
        await expect(copy(visitor)).toHaveCount(1);
        const reply = word('I have water.', 'J’ai de l’eau.');
        await press(visitor.locator('.message-composer textarea'));
        await visitor.keyboard.type(reply);
        await key(visitor, 'Enter');
        await expect(page.locator('.message-bubble').last()).toContainText(reply);
        await read(page, '11-answered', page.locator('.dip-conversation'));
        await read(visitor, '12-shared-copy', visitor.locator('.dip-conversation'));
        expect(failures).toEqual([]);
      } finally {
        await context.close();
      }
    });
});
