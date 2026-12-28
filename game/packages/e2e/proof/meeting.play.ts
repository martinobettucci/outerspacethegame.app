/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @verifies docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** A fresh migrated and seeded proof sky and meeting.sql for each
 * language and width. At ×1200 a game day lasts 72 real seconds. */
import { expect as assertion, test, type Locator, type Page } from '@playwright/test';
import { collectClipping } from '../tests/clipping';
import { button, key, shot } from './channelSteps';
import { LANGUAGES, VIEWS } from './views';

const expect = assertion.configure({ timeout: 35_000 });
const nav = (p: Page) => p.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
const panel = (p: Page) => p.locator('.meet-window');
const card = (p: Page) => p.locator('.meet-card');
const status = (p: Page) => panel(p).locator('h3[role="status"]');

for (const [view, use] of VIEWS) test.describe(view, () => {
  const phone = view === 'phone';
  const display = { viewport: phone ? { width: 390, height: 844 } : use.viewport, hasTouch: phone, isMobile: false };
  test.use({ ...display, actionTimeout: 40_000 });
  const press = (item: Locator) => phone ? item.tap() : item.click();
  for (const lang of LANGUAGES) test(view + ' ' + lang + ' · two fleets meet and return home', async ({ page, browser }, proof) => {
    test.setTimeout(360_000);
    const word = (en: string, fr: string) => lang === 'fr' ? fr : en;
    const failures: string[] = [];
    const ship = word('First hauler', 'Premier cargo');
    const command = word('Sovereign anchor', 'Ancre souveraine');
    const ready = word('Meeting agreed', 'Rendez-vous convenu');
    const together = word('Fleets together', 'Flottes réunies');
    const answer = word('Your answer', 'À vous de répondre');
    const proposed = word('Waiting for an answer', 'En attente de réponse');
    const stop = word('Close', 'Fermer');
    const send = word('Review the flight', 'Vérifier le vol');
    const sailing = word('On passage', 'En voyage');
    const absence = word('Commander away at a meeting.', 'Commandant parti en rendez-vous.');
    const fleetKey = (p: Page) => button(nav(p), word('Fleet', 'Flotte'));
    const planetKey = (p: Page) => nav(p).getByRole('group', { name: word('Planets', 'Planètes'), exact: true })
      .getByRole('button').first();
    const government = (p: Page) => p.getByRole('region', { name: word('Governance', 'Gouvernance'), exact: true });

    async function read(p: Page, name: string, area = panel(p)) {
      await expect(area).toBeVisible();
      await p.evaluate(async () => { await document.fonts.ready; });
      await shot(p, proof, [view, lang, name].join('-'));
      expect(await area.evaluate(collectClipping), name).toEqual([]);
      const excess = await area.evaluate(el => Math.max(...[el, ...el.querySelectorAll(
        '.hw-window__glass,.meet-stack,.meet-terms,.meet-ship,.meet-actions,button',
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
      await expect(card(p)).toBeVisible();
    }

    async function muster(p: Page) {
      const row = panel(p).locator('.meet-ship');
      await expect(row.first()).toContainText(command);
      await expect(row.first().locator('input')).toBeDisabled();
      await press(row.filter({ hasText: ship }));
      await expect(row.filter({ hasText: ship }).locator('input')).toBeChecked();
      await press(button(panel(p), send));
      await expect(button(panel(p), word('Cancel', 'Annuler'))).toBeFocused();
      await expect(panel(p).locator('.meet-times:visible').first()).toContainText('UTC');
      await expect(panel(p)).toContainText(word('real time', 'temps réel'));
    }

    async function depart(p: Page, name: string) {
      await expect(status(p)).toHaveText(ready);
      await press(button(panel(p), word('Review departure', 'Vérifier le départ')));
      const action = button(panel(p), word('Confirm departure', 'Confirmer le départ'));
      await expect(action).toBeEnabled();
      await expect(button(panel(p), word('Cancel', 'Annuler'))).toBeFocused();
      await expect(panel(p)).toContainText(word('long sight', 'longue portée'));
      await expect(panel(p)).toContainText(word('help', 'aide'));
      await action.press('Shift+Tab');
      await read(p, name);
      await key(p, 'Tab');
      await expect(action).toBeFocused();
      await key(p, 'Enter');
      await expect(status(p)).toHaveText(new RegExp([sailing, together, word('Your commander has docked', 'Votre commandant est amarré')].join('|')));
    }

    async function checkAbsence(p: Page) {
      await press(button(panel(p), stop));
      await press(fleetKey(p));
      const pilot = p.locator('.atg-roster .fleet-choice').filter({ hasText: command });
      await expect(pilot).toContainText(sailing);
      await press(pilot);
      const note = p.locator('.atg-fleet-details p[role="status"]').filter({ hasText: absence });
      await press(note);
      await expect(note).toBeInViewport({ ratio: 0.9 });
      await read(p, '07a-away', note);
      await press(planetKey(p));
      const missing = government(p).locator('.insp-note').filter({ hasText: absence });
      await press(missing);
      await expect(missing).toBeInViewport({ ratio: 0.9 });
      await read(p, '07b-world', missing);
      await press(button(nav(p), new RegExp('^' + word('Comms', 'Communications'))));
      await press(card(p));
    }

    async function home(p: Page, port: string) {
      await expect(status(p)).toHaveText(word('Commander home', 'Commandant rentré'), { timeout: 75_000 });
      await expect(panel(p)).toContainText(port);
      await press(button(panel(p), stop));
      await press(fleetKey(p));
      const rows = p.locator('.atg-roster .fleet-choice');
      for (const name of [command, ship]) {
        const vessel = rows.filter({ hasText: name });
        await expect(vessel.locator('.watch-location')).toContainText(port, { timeout: 75_000 });
        await press(vessel);
        await expect(p.locator('.atg-fleet-heading h2')).toHaveText(name);
        await expect(p.locator('.atg-fleet-details')).not.toContainText(absence);
        await read(p, 'home-' + port + '-' + (name === command ? 'command' : 'cargo'), p.locator('.atg-roster'));
      }
      await press(planetKey(p));
      await expect(government(p).getByTestId('governance-g')).toContainText('G ×1');
      await expect(government(p)).not.toContainText(absence);
    }

    const second = await browser.newContext({ ...display, baseURL: proof.project.use.baseURL });
    try {
      const guest = await second.newPage();
      await login(page, 'horizon');
      // The public bridge name carries the same demo number as the login.
      const other = await page.locator('.conversation-header__identity strong').innerText();
      const number = other.match(/^Meridian (\d+)$/i)?.[1];
      if (!number) throw new Error('Missing number on the channel');
      await login(guest, 'meridian', '-' + number);
      const draft = word('Ready to leave?', 'Prêt à partir ?');
      await press(page.locator('.message-composer textarea'));
      await page.keyboard.type(draft);
      await press(card(page));
      await press(button(panel(page), word('Propose a meeting', 'Proposer un rendez-vous')));
      const map = panel(page).locator('canvas');
      await expect(map).toBeVisible();
      const rect = await map.boundingBox();
      if (!rect) throw new Error('Missing chart');
      const position = { x: rect.width / 2 + 18, y: rect.height / 2 + 7 };
      if (phone) await map.tap({ position }); else await map.click({ position });
      const fix = (p: Page, axis: string) => panel(p).getByLabel(axis + ' (pc)', { exact: true });
      await expect(fix(page, 'X')).not.toHaveValue('');
      await read(page, '01-place');
      const tapped = await fix(page, 'X').inputValue();
      await map.press('ArrowRight');
      await map.press('Enter');
      await expect(fix(page, 'X')).not.toHaveValue(tapped);
      await enter(page, fix(page, 'X'), word('200006.5', '200006,5'));
      await enter(page, fix(page, 'Y'), '500000');
      await enter(page, panel(page).locator('input[inputmode="numeric"]'), '1');
      await muster(page);
      await expect(panel(page)).toContainText(word('stay nearby', 'restent à proximité'));
      await read(page, '02-over-limit');
      await press(button(panel(page), word('Send proposal', 'Envoyer la proposition')));
      await expect(status(page)).toHaveText(proposed);
      await key(page, 'Escape');
      await expect(page.locator('.message-composer textarea')).toHaveValue(draft);
      await read(page, '03-channel', page.locator('.dip-conversation'));

      await expect(card(guest)).toContainText(answer);
      await press(card(guest));
      await expect(status(guest)).toHaveText(answer);
      await expect(panel(guest)).not.toContainText('Aster');
      await expect(panel(guest)).not.toContainText(ship);
      await press(button(panel(guest), word('Change the terms', 'Modifier les conditions')));
      await enter(guest, fix(guest, 'X'), '200006');
      await enter(guest, panel(guest).locator('input[inputmode="numeric"]'), '2');
      await enter(guest, panel(guest).getByLabel(new RegExp('^' + word('Game hours', 'Heures de jeu'))), '48');
      await muster(guest);
      await press(button(panel(guest), word('Send new terms', 'Envoyer les modifications')));
      await expect(status(guest)).toHaveText(proposed);
      await expect(card(page)).toContainText(answer);
      await press(button(page, word('Durations', 'Durées')));
      const diary = page.locator('.sim-clock-panel');
      const agenda = button(diary, /Meridian/);
      await expect(agenda).toContainText(answer);
      await agenda.press('Shift+Tab');
      await key(page, 'Tab');
      await read(page, '04-time', diary);
      await press(agenda);
      await expect(status(page)).toHaveText(answer);
      await press(panel(page).locator('.meet-history summary'));
      await expect(panel(page).locator('.meet-history li')).toHaveCount(2);
      await read(page, '05-history');
      await press(button(panel(page), word('Choose my fleet', 'Choisir ma flotte')));
      await expect(panel(page).locator('canvas')).toHaveCount(0);
      await muster(page);
      await press(button(panel(page), word('Accept the meeting', 'Accepter le rendez-vous')));
      await depart(page, '06-host-cost');
      await depart(guest, '07-guest-cost');
      await checkAbsence(page);
      for (const [p, name] of [[page, '08-host-docked'], [guest, '09-guest-docked']] as const) {
        await expect(status(p)).toHaveText(together, { timeout: 145_000 });
        await expect(panel(p).locator('article').filter({ hasText: command })).toHaveCount(2);
        await expect(panel(p).locator('article').filter({ hasText: '2 / 2' })).toHaveCount(2);
        await read(p, name);
      }
      await press(button(panel(page), word('Set course home', 'Mettre le cap sur le retour')));
      await expect(button(panel(page), word('Cancel', 'Annuler'))).toBeFocused();
      await read(page, '10-turn');
      await press(button(panel(page), word('Confirm return', 'Confirmer le retour')));
      await expect(status(guest)).toHaveText(new RegExp([
        word('Returning home', 'Sur le chemin du retour'), word('Commander home', 'Commandant rentré'),
      ].join('|')));
      await home(page, 'Aster');
      await home(guest, 'Vega');
      expect(failures).toEqual([]);
    } finally {
      await second.close();
    }
  });
});
