/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 | docs/BROADCAST.md §7.1 */
/** @spec docs/BACKLOG.md#O6-83 */
/** @verifies docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 | docs/BROADCAST.md §7.1 */
/** Career `conquest council`, TIME_SCALE=1, one copy of the base per view.
 * Every person comes out of a paid pod. A captain logs in from the home page,
 * opens a pod, reads the same person on the reveal, the roster, the manifest
 * and in office, in both languages, then sees the appointment on the Relay.
 * The gender is read from the page's own reply, the words from the screen. */
import { expect, test, type Locator } from '@playwright/test';
import { characterTerm, type Gender } from '@atg/shared';
import { openTab } from './shipTabs';
import { LANGUAGES, VIEWS, type Lang } from './views';
import { wheelTo } from './wheelTo';

interface Person { id: string; role: string; people: string; rarity: string; gender: Gender; face: number; boundHostType: string | null }

for (const [view, use] of VIEWS) test.describe(view, () => {
  test.use(use);
  test('a character keeps the same gender, in the picture and in the words, on every screen', async ({ page }, info) => {
    test.setTimeout(600_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text()); });
    const missing: string[] = [];
    page.on('response', (r) => { if (r.url().includes('/generated/crew') && !r.ok()) missing.push(r.url()); });

    let lang: Lang = 'en';
    const say = <T,>(en: T, fr: T): T => (lang === 'fr' ? fr : en);
    const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
    const button = (name: string | RegExp, root?: Locator) =>
      (root ?? page).getByRole('button', { name, exact: typeof name === 'string' });
    const press = async (target: Locator) => {
      await expect(target).toBeEnabled({ timeout: 25_000 });
      if (view === 'phone') await target.tap(); else await target.click();
    };
    /** A phone has no wheel: a finger brings the control into view. */
    const reach = async (target: Locator) => { if (view !== 'phone') await roll(target); await press(target); };
    const roll = async (target: Locator) => {
      await expect(target).toBeVisible({ timeout: 30_000 });
      const middle = (await page.evaluate(() => window.innerHeight)) / 2;
      // The panels of a phone stop above the middle of the window.
      const aim = view === 'phone' ? middle * 0.75 : middle, near = view === 'phone' ? 20 : middle * 0.6;
      // A loaded machine answers the wheel late: only three still readings mean the end.
      for (let turn = 0, still = 0; turn < 90 && still < 3; turn++) {
        const box = (await target.boundingBox())!, away = box.y + box.height / 2 - aim;
        if (Math.abs(away) < near) break;
        await page.mouse.move(box.x + box.width / 2, aim);
        await page.mouse.wheel(0, Math.max(-600, Math.min(600, away)));
        await page.waitForTimeout(100);
        still = Math.abs((await target.boundingBox())!.y - box.y) < 1 ? still + 1 : 0;
      }
      if (view === 'phone') await expect(target).toBeInViewport({ ratio: 0.99 }); else await wheelTo(target);
    };
    const shot = async (name: string) => {
      await page.waitForTimeout(700);
      await page.screenshot({ path: info.outputPath(`${view}-${lang}-${name}.jpeg`), type: 'jpeg', quality: 92 });
      expect(errors).toEqual([]);
    };
    const speak = async (next: Lang) => {
      await press(button(say('Bridge settings', 'Réglages de passerelle')));
      await press(page.getByRole('radio', { name: next === 'fr' ? 'Français' : 'English', exact: true }));
      await page.keyboard.press('Escape');
      lang = next;
      await expect(nav).toHaveAccessibleName(say('Main', 'Navigation principale'));
    };
    /** What the game received, never what the test asked for. */
    let people: Person[] = [];
    page.on('response', (r) => {
      if (new URL(r.url()).pathname === '/api/npcs' && r.ok()) void r.json().then((b) => { people = b.npcs; }).catch(() => undefined);
    });
    const words = (n: Person, keys: (keyof Person)[]) => keys.map((k) => characterTerm(lang, n.gender, String(n[k])));
    /** Every card of a list says its own person, without a French form of the other gender. */
    const agrees = async (cards: Locator, among: Person[]) => {
      await expect(cards).toHaveCount(among.length, { timeout: 30_000 });
      for (const [i, n] of among.entries())
        for (const word of words(n, ['role', 'rarity', 'people'])) await expect(cards.nth(i)).toContainText(new RegExp(word, 'i'));
      // « lié au compte » under the name of a woman: every line of a card serves anybody.
      await expect(page.locator('main')).not.toContainText(/(^|[^\wÀ-ÿ])liée? au compte/i);
    };

    await page.goto('/');
    await press(page.getByLabel('E-mail', { exact: true }));
    await page.keyboard.type('atlas-30476766@atg.local');
    await page.keyboard.press('Tab');
    await page.keyboard.type('OrbitStage-47');
    await page.keyboard.press('Enter');
    await expect(nav).toBeVisible({ timeout: 45_000 });

    // A new recruit: the reveal and the roster.
    await press(button('Market', nav));
    await press(button('Recruitment'));
    const cards = page.locator('.roster-card');
    await expect(cards.first()).toBeVisible({ timeout: 30_000 });
    const before = await cards.count();
    const pays = page.getByLabel(/^Pay with/);
    const names = await pays.locator('option').allInnerTexts();
    await pays.press('Home');
    // The three views may share one base. Draxath holds uranium for three pods
    // in a row; its lithium pays for two only.
    for (let i = 0; i < names.findIndex((n) => /^uranium/i.test(n)); i++) await pays.press('ArrowDown');
    await pays.press('Enter');
    await reach(button(/^Open pod/));
    await expect(cards).toHaveCount(before + 1, { timeout: 25_000 });
    await expect.poll(() => people.length).toBe(before + 1);
    const recruit = people.at(-1)!;
    const reveal = page.locator('.pod-reveal');

    for (const next of LANGUAGES) {
      if (next !== lang) await speak(next);
      await press(button(say('Market', 'Marché'), nav));
      await press(button(say('Recruitment', 'Recrutement')));
      if (next === 'en') {
        for (const word of words(recruit, ['role', 'rarity', 'people'])) await expect(reveal).toContainText(word);
        await roll(reveal);
        await shot('1-reveal');
      }
      await agrees(cards, people);
      await roll(cards.first());
      await shot('2-roster');
      await roll(cards.last());
      await shot('3-roster-end');

      await reach(button(say('Codex: Specialities', 'Codex : Spécialités')));
      const book = page.getByRole('dialog', { name: 'Codex', exact: true });
      await expect(book.getByText(say(/^Every character is she, he or androgynous/, /^Chaque personnage est féminin, masculin ou androgyne/)))
        .toBeInViewport({ timeout: 30_000 });
      await shot('4-codex');
      await page.keyboard.press('Escape');
      await expect(book).toHaveCount(0);

      // The same people on board.
      await press(button(say('Fleet', 'Flotte'), nav));
      const hauler = say('First hauler', 'Premier cargo');
      await press(page.getByRole('complementary', { name: say('Fleet roster', 'Liste des vaisseaux') })
        .getByRole('button', { name: new RegExp(hauler) }).first());
      await press(button(say('Command ship', 'Commander le vaisseau')));
      const helm = page.getByRole('complementary', { name: hauler });
      await openTab(helm, 'Flight', { press: view === 'phone' ? 'tap' : 'click' });
      await reach(button(say(/Crew manifest/, /Registre de l’équipage/), helm));
      const crew = page.getByRole('dialog');
      await expect(crew.locator('.crew-ticket').first()).toBeVisible({ timeout: 30_000 });
      const aboard = people.filter((n) => n.boundHostType === 'ship');
      const first = crew.locator('.crew-ticket').first();
      const text = (await first.innerText()).toLowerCase();
      expect(aboard.some((n) => words(n, ['role', 'rarity', 'people']).every((w) => text.includes(w.toLowerCase())))).toBe(true);
      await shot('5-manifest');
      await page.keyboard.press('Escape');
      await expect(crew).toHaveCount(0);

      // In office, and on the Relay.
      await press(nav.getByRole('button', { name: /Rysh/ }));
      const council = page.getByRole('region', { name: say('Governance', 'Gouvernance'), exact: true });
      const seated = council.getByTestId('governor');
      await expect(council.getByTestId('governance-g')).toBeVisible({ timeout: 45_000 });
      if (next === 'en' || view !== 'wide') {
        const chooser = council.getByRole('combobox');
        if (await chooser.count()) {
          await roll(chooser);
          const options = await chooser.locator('option').allInnerTexts();
          expect(options.length).toBeGreaterThan(1);
          await chooser.press('Home');
          await chooser.press('ArrowDown');
          await chooser.press('Enter');
          await shot('6-candidate');
          const seats = await seated.count();
          await reach(button(say('Preview mask', 'Aperçu des autorisations'), council));
          await reach(council.getByRole('textbox'));
          await page.keyboard.type('Rysh');
          await reach(button(say('Install forever', 'Nommer à vie'), council));
          await expect(page.locator('.planet-notice')).toHaveText(say(/^Governor installed/,
            /^(Gouverneure nommée à vie|Gouverneur nommé à vie|Nomination à vie enregistrée)\.$/), { timeout: 25_000 });
          await shot('7-notice');
          await expect(seated).toHaveCount(seats + 1, { timeout: 25_000 });
        }
      }
      await roll(seated.last());
      await shot('8-in-office');
      await press(button(say('News TV', 'Télévision')));
      const tv = page.getByRole('region', { name: say('Relay news receiver', 'Récepteur du journal télévisé') });
      await expect(tv.locator('.relay-lines[data-event=governor]')).toBeVisible({ timeout: 25_000 });
      await expect(tv.locator('.relay-officer .atg-portrait')).toBeVisible();
      await shot('9-relay');
      await press(button(say('Full report', 'Bulletin complet'), tv));
      // The desk may have moved on to the next bulletin: go back to this one.
      for (let back = 0; back < 4 && !(await tv.locator('.relay-lines[data-event=governor]').count()); back++) {
        await press(button(say('Previous bulletin', 'Bulletin précédent'), tv));
        await page.waitForTimeout(500);
      }
      await expect(tv).toContainText(say(/A (Human|Forged|Vess) \w+ has taken office as governor on Rysh/,
        /(Une? .+ du peuple .+ vient de prendre les fonctions de gouverneure? sur Rysh|Une personne du peuple .+ gouverne désormais Rysh\. Métier : )/));
      await shot('10-relay-full');
      await press(button(say('Close TV', 'Fermer la télévision'), tv));
    }
    expect(missing).toEqual([]);
    expect(errors).toEqual([]);
  });
});
