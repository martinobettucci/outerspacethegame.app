/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
/** @verifies docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
/** A fresh migrated and seeded proof sky and meeting.sql for each language and
 * width. ×600 brings the fleets together. A turn of battle lasts one game
 * minute, so the captain slows the shared pace to ×4 on the Durations dial
 * before the attack, then sets it back for the way home. */
import { expect as assertion, test, type Locator, type Page } from '@playwright/test';
import { collectClipping } from '../tests/clipping';
import { button, key, shot } from './channelSteps';
import { LANGUAGES, VIEWS } from './views';

const expect = assertion.configure({ timeout: 35_000 });
const nav = (p: Page) => p.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
const panel = (p: Page) => p.locator('.meet-window');
const card = (p: Page) => p.locator('.meet-card');
const status = (p: Page) => panel(p).locator('h3[role="status"]');
const strike = (p: Page) => panel(p).locator('.meet-strike');
const plate = (p: Page) => panel(p).locator('.meet-attack[class~="hw-block"]');

for (const [view, use] of VIEWS) test.describe(view, () => {
  const phone = view === 'phone';
  const display = { viewport: phone ? { width: 390, height: 844 } : use.viewport, hasTouch: phone, isMobile: false };
  test.use({ ...display, actionTimeout: 40_000 });
  const press = (item: Locator) => phone ? item.tap() : item.click();
  for (const lang of LANGUAGES) test(view + ' ' + lang + ' · one captain attacks at the meeting', async ({ page, browser }, proof) => {
    test.setTimeout(720_000);
    const word = (en: string, fr: string) => lang === 'fr' ? fr : en;
    const failures: string[] = [];
    const attacked = word('attacked your fleet at the meeting.', 'a attaqué votre flotte au rendez-vous.');
    const struck = word('You attacked the other fleet at the meeting.', 'Vous avez attaqué l’autre flotte au rendez-vous.');
    const shield = word('lose the initial protection of your account', 'perdent la protection initiale de votre compte');
    const comms = (p: Page) => button(nav(p), new RegExp('^' + word('Comms', 'Communications')));

    async function read(p: Page, name: string, area = panel(p)) {
      await expect(area).toBeVisible();
      await p.evaluate(async () => { await document.fonts.ready; });
      await shot(p, proof, [view, lang, name].join('-'));
      expect(await area.evaluate(collectClipping), name).toEqual([]);
      const excess = await area.evaluate(el => Math.max(...[el, ...el.querySelectorAll(
        '.hw-window__glass,.meet-stack,.meet-facts,.meet-attack,.meet-slip,button',
      )].map(e => e.scrollWidth - e.clientWidth)));
      expect(excess, name).toBeLessThanOrEqual(1);
    }
    async function enter(p: Page, field: Locator, text: string) {
      await press(field);
      await key(p, 'Control+a');
      await p.keyboard.type(text);
    }
    async function login(p: Page, name: 'horizon' | 'meridian', number = '') {
      p.on('pageerror', e => failures.push(e.message));
      p.on('console', m => {
        if (m.type() === 'error' && !/401 \(Unauthorized\)|409 \(Conflict\)/.test(m.text())) failures.push(m.text());
      });
      // The attack ends the meeting. The table that an open window keeps on its own, or a reading of the attack asked
      // meanwhile, is told so. No order of the player may be refused.
      p.on('response', async r => {
        if (r.status() !== 409) return;
        const key = (await r.json().catch(() => undefined))?.detail?.key;
        const over = r.url().endsWith('/table') ? 'tableClosed' : r.url().endsWith('/meetings/attack') && 'attackOver';
        if (!over || key?.replace('notices.', '') !== over) failures.push(r.url() + ' ' + key);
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
      await press(comms(p));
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
    async function depart(p: Page, name: string) {
      await expect(status(p)).toHaveText(word('Meeting agreed', 'Rendez-vous convenu'));
      await press(button(panel(p), word('Review departure', 'Vérifier le départ')));
      const warning = panel(p).locator('.meet-line').filter({ hasText: shield });
      await expect(warning).toBeVisible();
      await press(warning);
      await read(p, name);
      await press(button(panel(p), word('Confirm departure', 'Confirmer le départ')));
      await expect(button(panel(p), word('Confirm departure', 'Confirmer le départ'))).toHaveCount(0);
    }
    /** The pace is a control on the bridge, shared by both captains. */
    async function pace(p: Page, keyName: 'ArrowLeft' | 'ArrowRight', stops: number[]) {
      const title = word('Durations', 'Durées');
      await press(button(p, title));
      const face = p.getByRole('dialog', { name: title, exact: true });
      const dial = face.getByRole('slider', { name: word('Shared pace', 'Rythme commun') });
      for (const stop of stops) {
        await dial.press(keyName);
        await expect(dial).toHaveAttribute('aria-valuetext', '×' + stop);
        await expect(face.locator('.dev-dial')).toHaveAttribute('aria-busy', 'false');
      }
      await press(button(face, word('Close durations', 'Fermer les durées')));
      await expect(face).toHaveCount(0);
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
      await muster(page, ['Packhorse', 'Sentinel'], word('Send proposal', 'Envoyer la proposition'));
      await expect(status(guest)).toHaveText(word('Your answer', 'À vous de répondre'));
      await press(button(panel(guest), word('Choose my fleet', 'Choisir ma flotte')));
      await muster(guest, ['Caravan', 'Kestrel'], word('Accept the meeting', 'Accepter le rendez-vous'));
      await depart(page, '01-host-warning');
      await depart(guest, '02-guest-warning');
      await expect(strike(page)).toHaveCount(0);
      for (const p of [page, guest]) await expect(strike(p)).toBeVisible({ timeout: 300_000 });
      await key(page, 'Escape');
      await pace(page, 'ArrowLeft', [240, 60, 4]);
      await press(card(page));

      // The key is last, far from the table, and Cancel comes first.
      await expect(panel(page).locator('button').last()).toHaveText(word('Attack the other fleet', 'Attaquer l’autre flotte'));
      await strike(page).press('Shift+Tab');
      await key(page, 'Tab');
      await expect(strike(page)).toBeFocused();
      await read(page, '03-key');
      await key(page, 'Enter');
      const confirm = button(panel(page), word('Attack now', 'Attaquer maintenant'));
      const cancel = button(panel(page), word('Cancel', 'Annuler'));
      await expect(confirm).toBeVisible();
      await expect(cancel).toBeFocused();
      const fleet = panel(page).locator('.meet-facts .hw-block');
      await expect(fleet.first()).toContainText('Sentinel');
      await expect(fleet.last()).toContainText('Packhorse');
      await expect(panel(page)).toContainText(word('2 ships docked opposite', '2 vaisseaux à quai en face'));
      await expect(panel(page)).toContainText(word('ends the initial protection', 'met fin à la protection initiale'));
      for (const name of ['Kestrel', 'Caravan']) await expect(panel(page)).not.toContainText(name);
      await read(page, '04-confirmation');
      await confirm.press('Shift+Tab');
      await key(page, 'Tab');
      await expect(confirm).toBeFocused();
      await read(page, '05-confirm-key');
      await press(cancel);
      await expect(status(page)).toHaveText(word('Fleets together', 'Flottes réunies'));

      // The other captain is at the table when the attack comes.
      await press(button(panel(guest), word('Sit at the table', 'S’asseoir à la table')));
      await expect(strike(guest)).toHaveCount(0);
      await read(guest, '06-table');
      await press(strike(page));
      await press(confirm);
      // One confirmed attack closes both tables and gives each captain one battle.
      for (const p of [page, guest]) {
        await expect(plate(p)).toHaveCount(1);
        await expect(button(plate(p), word('Open the battle', 'Ouvrir la bataille'))).toHaveCount(1);
      }
      await expect(plate(page)).toContainText(struck);
      await expect(plate(guest)).toContainText(attacked);
      await expect(plate(guest)).toContainText('Horizon');
      for (const p of [page, guest]) {
        await expect(plate(p)).toContainText(word('Your commander is safe and on the way home.',
          'Votre commandant est à l’abri et sur le chemin du retour.'));
        await expect(strike(p)).toHaveCount(0);
      }
      for (const p of [page, guest]) await expect(panel(p).locator('.meet-terms')).toHaveCount(0);
      await read(guest, '07-attacked');

      // One key leads to the ordinary monitor.
      for (const p of [guest, page]) {
        await press(button(plate(p), word('Open the battle', 'Ouvrir la bataille')));
        await expect(p.locator('.fw-tuner')).toBeVisible();
        await expect(p.locator('.fw-bank.own')).toBeVisible();
      }
      await expect(guest.locator('.fw-bank.own')).toContainText('Kestrel');
      await expect(page.locator('.fw-bank.own')).toContainText('Sentinel');
      await read(guest, '08-battle', guest.locator('.fw-bay'));
      await read(page, '09-battle', page.locator('.fw-bay'));

      // Ships that were given no other order leave after their term.
      for (const p of [page, guest]) await expect(p.locator('.fw-empty')).toBeVisible({ timeout: 180_000 });
      for (const [p, title, name] of [
        [page, word('Attack at the meeting', 'Attaque au rendez-vous'), '10-attacker-report'],
        [guest, word('Attacked at the meeting', 'Attaque subie au rendez-vous'), '11-victim-report'],
      ] as const) {
        await press(button(p.locator('.fw-empty'), word('Open reports', 'Ouvrir les rapports')));
        const line = p.getByRole('button').filter({ hasText: title });
        await press(line.first());
        await expect(p.locator('.def-cockpit h2')).toHaveText(title);
        await read(p, name, p.locator('.def-cockpit'));
      }
      await expect(guest.locator('.def-cockpit')).toContainText(word('Horizon attacked your fleet.', 'Horizon a attaqué votre flotte.'));

      await press(comms(page));
      await pace(page, 'ArrowRight', [60, 240, 600]);
      await press(comms(guest));
      for (const [p, says, name] of [[page, struck, '12-host'], [guest, attacked, '13-guest']] as const) {
        await expect(p.locator('.message-list .meet-slip')).toHaveCount(1);
        await expect(p.locator('.message-list .meet-slip')).toContainText(says);
        await read(p, name + '-conversation', p.locator('.dip-conversation'));
        await press(card(p));
        await expect(status(p)).toHaveText(word('Commander home', 'Commandant rentré'), { timeout: 120_000 });
        await expect(plate(p)).toContainText(word('Your commander is safe at home.', 'Votre commandant est à l’abri, rentré à bon port.'));
        await read(p, name + '-home');
      }
      expect(failures).toEqual([]);
    } finally {
      await second.close();
    }
  });
});
