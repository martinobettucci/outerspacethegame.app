/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/MANUAL_PLAN.md §10.192 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.207 | docs/MANUAL_PLAN.md §10.192 */
/** Fresh migrated and seeded proof database at ×1 per visit. Apply
 * hailWaiting.sql just before launch. The captain never presses Refresh. */
import { expect as check, test, type Locator, type Page } from '@playwright/test';
import { button, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';
import { LANGUAGES, VIEWS } from './views';

const expect = check.configure({ timeout: 30_000 });
const nav = (page: Page) => page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });

for (const [view, use] of VIEWS.filter(([name]) => name !== 'small')) test.describe(view, () => {
  const phone = view === 'phone';
  test.use({ ...use, actionTimeout: 40_000 });
  const press = (item: Locator) => phone ? item.tap() : item.click();
  for (const lang of LANGUAGES) test(view + ' ' + lang + ' · the sentence takes the place of every hail key',
    async ({ page, browser }, proof) => {
      test.setTimeout(420_000);
      const failures: string[] = [];
      const word = (en: string, fr: string) => lang === 'fr' ? fr : en;
      const sentence = word('A hail is already awaiting their reply.', 'Un appel attend déjà sa réponse.');
      const said = (root: Locator) => root.getByText(sentence, { exact: true });
      const read = (name: string) => shot(page, proof, [view, lang, name].join('-'));
      const pingKey = word('Ping', 'Appeler');
      const factionKey = word('Hail faction', 'Appeler la faction');
      const shipKey = word('Hail ship', 'Appeler le vaisseau');
      const announcementKey = word('Hail', 'Appeler');
      function watch(p: Page) {
        p.on('pageerror', (e) => failures.push(e.message));
        p.on('console', (message) => {
          if (message.type() === 'error' && !/401 \(Unauthorized\)/.test(message.text())) failures.push(message.text());
        });
      }
      async function login(p: Page, account: 'demo' | 'neighbor', tap: (item: Locator) => Promise<void>) {
        watch(p);
        await p.goto('/');
        await tap(p.getByLabel('E-mail', { exact: true }));
        await p.keyboard.type(account + '@atg.local');
        await key(p, 'Tab');
        await p.keyboard.type(account === 'demo' ? 'demo-password-1' : 'demo-password-2');
        await key(p, 'Enter');
        await expect(nav(p)).toBeVisible({ timeout: 60_000 });
      }
      const station = (name: string) => press(button(nav(page), new RegExp('^' + name)));

      /** The card of the neighbour's home, read again from the chart. */
      async function world() {
        await station(word('Galaxy', 'Galaxie'));
        const index = page.getByRole('combobox', { name: word('Galaxy contact index', 'Contacts galactiques'), exact: true });
        const wanted = index.getByRole('option', { name: 'Solenne', exact: true });
        await expect(wanted).toHaveCount(1);
        const selected = index.locator('option:checked');
        if (await selected.textContent() !== await wanted.textContent()) {
          await index.press('Home');
          const limit = await index.getByRole('option').count();
          for (let step = 0; step < limit && await selected.textContent() !== await wanted.textContent(); step++) {
            await index.press('ArrowDown');
          }
        }
        const card = page.getByRole('complementary', { name: 'Solenne', exact: true });
        await expect(card.getByRole('region', { name: word('Local diplomacy', 'Diplomatie locale') })).toBeVisible();
        return card;
      }
      const charter = (card: Locator) => card.getByText(word('Public charter', 'Charte publique'), { exact: true });

      /** The hauler of the neighbour, in the contacts of the Defense station. */
      async function contact() {
        await station(word('Defense', 'Défense'));
        const lane = page.locator('.def-right');
        await press(lane.locator('.def-index').getByRole('button', { name: /Lanterne/ }));
        await expect(lane.locator('.def-subject')).toContainText('Lanterne');
        return lane;
      }

      const board = page.locator('.ex-announcements');
      const theirs = board.locator('article').filter({ hasText: 'Sovereign Neighbor' });
      async function announcements() {
        await station(word('Market', 'Marché'));
        await press(button(page.locator('.market-tabs'), word('Announcements', 'Annonces')));
        await expect(theirs).toHaveCount(1);
      }

      const context = await browser.newContext({ baseURL: proof.project.use.baseURL, viewport: { width: 1440, height: 900 } });
      try {
        const neighbor = await context.newPage();
        await login(neighbor, 'neighbor', (item) => item.click());
        const incoming = neighbor.getByRole('region', { name: 'Incoming hails' });
        /** The neighbour reads the hail that waits and answers it or lets it go. */
        async function reply(choice: 'dismiss' | 'answer') {
          await neighbor.bringToFront();
          await button(nav(neighbor), /^Comms/).click();
          await neighbor.getByRole('tab', { name: /^Signals/ }).click();
          await button(neighbor, 'Refresh communications').click();
          if (choice === 'dismiss') {
            await button(incoming, 'Dismiss hail from Sovereign Demo').click();
            const dialog = neighbor.getByRole('dialog');
            await button(dialog, 'Dismiss hail').click();
            await expect(dialog).toHaveCount(0);
          } else await button(incoming, 'Ping back').click();
          await expect(button(incoming, 'Ping back')).toHaveCount(0);
          await page.bringToFront();
        }

        await login(page, 'demo', press);
        if (lang === 'fr') {
          await press(button(page, 'Bridge settings'));
          await press(page.getByRole('radio', { name: 'Français', exact: true }));
          await expect(nav(page)).toHaveAccessibleName('Navigation principale');
          await key(page, 'Escape');
        }

        // The faction of this world is founded by its owner: one hail covers
        // both, and the sentence is written once.
        let card = await world();
        await expect(button(card, pingKey)).toBeVisible();
        await press(charter(card));
        await press(button(card, factionKey));
        await expect(said(card)).toHaveCount(1);
        await expect(said(card)).toBeFocused();
        await expect(button(card, factionKey)).toHaveCount(0);
        await expect(button(card, pingKey)).toHaveCount(0);
        await read('01-faction');

        await announcements();
        await expect(said(theirs)).toHaveCount(1);
        await expect(button(theirs, announcementKey)).toHaveCount(0);
        expect(await board.evaluate(collectClipping)).toEqual([]);
        await read('02-announcement-waits');

        let lane = await contact();
        await expect(said(lane)).toHaveCount(1);
        await expect(button(lane, shipKey)).toHaveCount(0);
        await read('03-ship-waits');

        // Dismissed: the key comes back on the open screen.
        await reply('dismiss');
        await expect(button(lane, shipKey)).toBeVisible();
        await expect(said(lane)).toHaveCount(0);
        await press(button(lane, shipKey));
        await expect(said(lane)).toHaveCount(1);
        await expect(said(lane)).toBeFocused();
        await expect(button(lane, shipKey)).toHaveCount(0);
        await read('04-ship-pressed');

        card = await world();
        await expect(said(card)).toHaveCount(1);
        await expect(button(card, pingKey)).toHaveCount(0);
        await read('05-planet-waits');

        await reply('dismiss');
        await expect(button(card, pingKey)).toBeVisible();
        await press(button(card, pingKey));
        await expect(said(card)).toHaveCount(1);
        await expect(said(card)).toBeFocused();
        await read('06-planet-pressed');

        // Answered: the row has its key again, and the signature takes it away.
        await announcements();
        await expect(said(theirs)).toHaveCount(1);
        await reply('answer');
        await expect(button(theirs, announcementKey)).toBeVisible();
        await press(button(theirs, announcementKey));
        const review = page.locator('dialog.ex-dialog[open]');
        await press(button(review, word('Send hail', 'Envoyer l’appel')));
        await expect(review).toHaveCount(0);
        await expect(said(theirs)).toHaveCount(1);
        await expect(said(theirs)).toBeFocused();
        await expect(button(theirs, announcementKey)).toHaveCount(0);
        await expect(board.getByRole('status').filter({ hasText: word('Hail sent', 'Appel envoyé') })).toHaveCount(0);
        expect(await board.evaluate(collectClipping)).toEqual([]);
        await read('07-announcement-pressed');

        // A review left open while the same account hails from another tab: the
        // sentence takes the place of the signature key.
        await reply('dismiss');
        await expect(button(theirs, announcementKey)).toBeVisible();
        await press(button(theirs, announcementKey));
        await expect(button(review, word('Send hail', 'Envoyer l’appel'))).toBeVisible();
        const second = await page.context().newPage();
        watch(second);
        await second.goto('/');
        await expect(nav(second)).toBeVisible({ timeout: 60_000 });
        // The account keeps its language: the second tab is read in either one.
        await press(button(nav(second), /^(Market|Marché)/));
        await press(button(second.locator('.market-tabs'), /^(Announcements|Annonces)/));
        const other = second.locator('.ex-announcements article').filter({ hasText: 'Sovereign Neighbor' });
        await press(button(other, /^(Hail|Appeler)$/));
        await press(button(second.locator('dialog.ex-dialog[open]'), /^(Send hail|Envoyer l’appel)$/));
        await expect(button(other, /^(Hail|Appeler)$/)).toHaveCount(0);
        await second.close();
        await page.bringToFront();
        await expect(said(review)).toHaveCount(1);
        await expect(button(review, word('Send hail', 'Envoyer l’appel'))).toHaveCount(0);
        await read('08-review-waits');
        await press(button(review, word('Cancel', 'Annuler')));
        await expect(review).toHaveCount(0);
        await expect(said(theirs)).toBeFocused();
        expect(failures).toEqual([]);
      } finally {
        await context.close();
      }
    });
});
