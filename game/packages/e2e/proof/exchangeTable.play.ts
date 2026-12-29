/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
/** A fresh migrated and seeded proof sky and meeting.sql for each language and
 * width. At ×600 a game day lasts 144 real seconds: the docking opens one day
 * before the date and stays open for two. Everything on the table was in the
 * holds of the seed. */
import { expect as assertion, test, type Locator, type Page } from '@playwright/test';
import { collectClipping } from '../tests/clipping';
import { button, key, shot } from './channelSteps';
import { LANGUAGES, VIEWS } from './views';

const expect = assertion.configure({ timeout: 35_000 });
const nav = (p: Page) => p.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
const panel = (p: Page) => p.locator('.meet-window');
const card = (p: Page) => p.locator('.meet-card');
const status = (p: Page) => panel(p).locator('h3[role="status"]');
const mine = (p: Page) => panel(p).locator('.table-side').first();
const theirs = (p: Page) => panel(p).locator('.table-side').last();
const holds = (p: Page) => panel(p).locator('.table-holds');
const agreeKey = (p: Page) => panel(p).locator('.table-agree');
const plate = (p: Page) => panel(p).locator('.table-plate');

for (const [view, use] of VIEWS) test.describe(view, () => {
  const phone = view === 'phone';
  const display = { viewport: phone ? { width: 390, height: 844 } : use.viewport, hasTouch: phone, isMobile: false };
  test.use({ ...display, actionTimeout: 40_000 });
  const press = (item: Locator) => phone ? item.tap() : item.click();
  for (const lang of LANGUAGES) test(view + ' ' + lang + ' · two captains exchange at the table', async ({ page, browser }, proof) => {
    test.setTimeout(600_000);
    const word = (en: string, fr: string) => lang === 'fr' ? fr : en;
    const failures: string[] = [];
    const ore = word('Ore', 'Minerai');
    const plan = word('Farm plan L2', 'Plan de ferme N2');
    const turret = word('Light turret L1', 'Tourelle légère N1');
    const suite = word('Survey suite', 'Instruments de prospection');
    const people = word('Passengers', 'Passagers');
    const adults = word('Working age 12k', 'Actifs 12k');
    const fits = word('Fits', 'Tout tient');
    const agree = word('Agree to this exchange', 'Accepter cet échange');

    async function read(p: Page, name: string, area = panel(p)) {
      await expect(area).toBeVisible();
      await p.evaluate(async () => { await document.fonts.ready; });
      await shot(p, proof, [view, lang, name].join('-'));
      expect(await area.evaluate(collectClipping), name).toEqual([]);
      const excess = await area.evaluate(el => Math.max(...[el, ...el.querySelectorAll(
        '.hw-window__glass,.table-head,.table-side,.table-chip,.table-good,.table-ship,.table-editor,button',
      )].map(e => e.scrollWidth - e.clientWidth)));
      expect(excess, name).toBeLessThanOrEqual(1);
      // Wherever my goods are read, both offers and the key stay on the screen.
      if (await area.locator('.table-agree').count())
        for (const part of [mine(p), theirs(p), agreeKey(p)]) await expect(part, name).toBeInViewport({ ratio: 1 });
    }
    async function enter(p: Page, field: Locator, text: string) {
      await press(field);
      await key(p, 'Control+a');
      await p.keyboard.type(text);
    }
    async function login(p: Page, name: 'horizon' | 'meridian', number = '') {
      p.on('pageerror', e => failures.push(e.message));
      p.on('console', m => {
        if (m.type() === 'error' && !/401 \(Unauthorized\)/.test(m.text())) failures.push(m.text());
      });
      await p.goto('/');
      await press(p.getByLabel('E-mail', { exact: true }));
      await p.keyboard.type(name + number + '@atg.local');
      await key(p, 'Tab');
      await p.keyboard.type(name === 'horizon' ? 'demo-password-4' : 'demo-password-5');
      await key(p, 'Enter');
      await expect(nav(p)).toBeVisible({ timeout: 60_000 });
      if (lang === 'fr') {
        await press(button(p, 'Bridge settings'));
        await press(p.getByRole('radio', { name: 'Français', exact: true }));
        await expect(nav(p)).toHaveAccessibleName('Navigation principale');
        await key(p, 'Escape');
      }
      await press(button(nav(p), new RegExp('^' + word('Comms', 'Communications'))));
      await expect(p.locator('.conversation-header')).toContainText(name === 'horizon' ? 'Meridian' : 'Horizon');
      await press(card(p));
    }
    async function muster(p: Page, ships: string[], send: string) {
      for (const ship of ships) {
        const row = panel(p).locator('.meet-ship').filter({ hasText: ship });
        await press(row);
        await expect(row.locator('input')).toBeChecked();
      }
      await press(button(panel(p), word('Review the flight', 'Vérifier le vol')));
      await press(button(panel(p), send));
    }
    async function depart(p: Page) {
      await expect(status(p)).toHaveText(word('Meeting agreed', 'Rendez-vous convenu'));
      await press(button(panel(p), word('Review departure', 'Vérifier le départ')));
      await press(button(panel(p), word('Confirm departure', 'Confirmer le départ')));
      await expect(button(panel(p), word('Confirm departure', 'Confirmer le départ'))).toHaveCount(0);
    }
    /** Levels hang on their name by a space that does not break. */
    const starts = (name: string) => new RegExp('^\\s*' + name.replaceAll(' ', '\\s'));
    /** The cell of one good in my holds, whatever is unfolded around it. */
    const cell = (p: Page, name: string) => holds(p).locator('.table-cell').filter({ hasText: starts(name) });
    async function lay(p: Page, name: string) {
      const good = cell(p, name).locator('.table-good');
      await press(good);
      await expect(good).toHaveAttribute('aria-pressed', 'true');
      await expect(mine(p)).toContainText(name);
    }

    const second = await browser.newContext({ ...display, baseURL: proof.project.use.baseURL });
    try {
      const guest = await second.newPage();
      await login(page, 'horizon');
      const other = await page.locator('.conversation-header__identity strong').innerText();
      const number = other.match(/^Meridian (\d+)$/i)?.[1];
      if (!number) throw new Error('Missing number on the channel');
      await login(guest, 'meridian', '-' + number);

      await press(button(panel(page), word('Propose a meeting', 'Proposer un rendez-vous')));
      await expect(panel(page).locator('canvas')).toBeVisible();
      await enter(page, panel(page).getByLabel('X (pc)', { exact: true }), '200006');
      await enter(page, panel(page).getByLabel('Y (pc)', { exact: true }), '500000');
      await enter(page, panel(page).locator('input[inputmode="numeric"]'), '3');
      await enter(page, panel(page).getByLabel(new RegExp('^' + word('Game hours', 'Heures de jeu'))), '48');
      await muster(page, ['Packhorse', 'Lantern'], word('Send proposal', 'Envoyer la proposition'));
      await expect(status(guest)).toHaveText(word('Your answer', 'À vous de répondre'));
      await press(button(panel(guest), word('Choose my fleet', 'Choisir ma flotte')));
      await muster(guest, ['Caravan', 'Heron'], word('Accept the meeting', 'Accepter le rendez-vous'));
      await depart(page);
      await depart(guest);
      const sit = (p: Page) => button(panel(p), word('Sit at the table', 'S’asseoir à la table'));
      await expect(sit(page)).toHaveCount(0);
      for (const p of [page, guest]) await expect(sit(p)).toBeVisible({ timeout: 300_000 });

      // One captain alone at the table, then both.
      await press(sit(page));
      await expect(plate(page)).toContainText(word('Away from the table', 'N’est pas à la table'));
      await expect(agreeKey(page)).toHaveAttribute('aria-disabled', 'true');
      await read(page, '01-alone');
      await expect(panel(guest)).toContainText(word('The other captain is at the table.', 'L’autre capitaine est à la table.'));
      await press(sit(guest));
      await expect(plate(page)).toContainText(word('Has not agreed', 'Pas encore d’accord'));

      // Too much for the other hold.
      await lay(page, plan);
      await lay(page, turret);
      const armour = cell(page, word('Armor L2', 'Blindage N2')).locator('.table-good');
      await armour.press('Space');
      await expect(armour).toHaveAttribute('aria-pressed', 'true');
      await expect(armour).toBeFocused();
      await press(cell(page, ore).locator('.table-good'));
      await expect(cell(page, ore).locator('input[inputmode]')).toBeFocused();
      await press(button(cell(page, ore), word('Everything', 'Tout')));
      await read(page, '02-amount');
      await key(page, 'Escape');
      await expect(cell(page, ore).locator('.table-good')).toBeFocused();
      await press(cell(page, ore).locator('.table-good'));
      await press(button(cell(page, ore), word('Everything', 'Tout')));
      await press(button(cell(page, ore), word('Put on the table', 'Poser sur la table')));
      await expect(mine(page)).toContainText(word('1.4 T', '1,4 T'));
      // Under my offer, the room of the captain who would receive it.
      await expect(mine(page).locator('.table-room')).toContainText(word('too much for their holds', 'de trop pour ses soutes'));
      await expect(theirs(guest).locator('.table-room')).toContainText(word('too much for my holds', 'de trop pour mes soutes'));
      await expect(theirs(guest)).toContainText(plan);
      await expect(panel(guest)).not.toContainText('Packhorse');
      await read(page, '03-too-much');

      // Less ore, in kilograms, and no armour.
      await press(cell(page, ore).locator('.table-good'));
      await press(cell(page, ore).getByRole('radio', { name: 'kg', exact: true }));
      await enter(page, cell(page, ore).locator('input[inputmode]'), '250');
      await key(page, 'Enter');
      await expect(mine(page)).toContainText('250 kg');
      await press(armour);
      await expect(armour).toHaveAttribute('aria-pressed', 'false');

      // People by age and a character by their face.
      const crowd = cell(page, people);
      await press(crowd.locator('.table-good'));
      await enter(page, crowd.getByLabel(new RegExp(word('Working age', 'Actifs'))), '12');
      await press(button(crowd, word('Put on the table', 'Poser sur la table')));
      await expect(mine(page)).toContainText(adults);
      const face = holds(page).locator('.table-ship').last().locator('.table-good');
      await press(face);
      await expect(face).toHaveAttribute('aria-pressed', 'true');
      await expect(theirs(guest).locator('.atg-portrait')).toBeVisible();

      await lay(guest, suite);
      await expect(theirs(guest)).toContainText(adults);
      for (const p of [page, guest]) for (const side of [mine(p), theirs(p)]) await expect(side.locator('.table-room')).toContainText(fits);
      await read(guest, '04-both-offers');
      if (phone) {
        // The same table on the telephone held sideways.
        await guest.setViewportSize(use.viewport!);
        await read(guest, '04-both-offers-sideways');
        await guest.setViewportSize(display.viewport!);
      }

      // A change after an agreement cancels it, and says why.
      await press(agreeKey(guest));
      await expect(agreeKey(guest)).toHaveAttribute('aria-pressed', 'true');
      await expect(plate(page)).toHaveAttribute('data-agreed', 'true');
      await read(guest, '05-agreed');
      await press(mine(page).getByRole('button', { name: turret }));
      await expect(mine(page)).not.toContainText(turret);
      await expect(mine(page).locator('button').nth(1)).toBeFocused();
      await expect(agreeKey(guest)).toHaveText(agree);
      await expect(panel(guest).locator('.table-lost')).toContainText(word('changed their offer', 'a changé son offre'));
      await read(guest, '06-cancelled');

      await press(agreeKey(page));
      await expect(plate(guest)).toHaveAttribute('data-agreed', 'true');
      await press(agreeKey(guest));
      for (const p of [page, guest]) {
        await expect(panel(p).locator('.table-done')).toBeVisible();
        await expect(panel(p).locator('.table-chip')).toHaveCount(0);
        await expect(panel(p).locator('.table-receipt')).toHaveCount(0);
      }
      await read(page, '07-done');

      // The goods are in the other hold.
      for (const name of [ore, plan, people]) await expect(cell(guest, name)).toBeVisible();
      await expect(cell(guest, people)).toContainText(adults);
      await expect(cell(page, suite)).toBeVisible();
      await expect(cell(page, plan)).toHaveCount(0);
      await cell(guest, people).locator('.table-good').hover();
      await read(guest, '08-other-hold');

      // Both keep a record in the conversation, and in the meeting.
      for (const [p, name] of [[page, '09-host-record'], [guest, '10-guest-record']] as const) {
        await press(button(panel(p), word('Leave the table', 'Quitter la table')));
        await press(panel(p).locator('.table-history summary'));
        await expect(panel(p).locator('.table-history .table-receipt')).toHaveCount(1);
        await key(p, 'Escape');
        const receipt = p.locator('.message-list .table-receipt');
        await expect(receipt).toHaveCount(1);
        await expect(receipt).toContainText(plan);
        await read(p, name, p.locator('.dip-conversation'));
      }
      expect(failures).toEqual([]);
    } finally {
      await second.close();
    }
  });
});
