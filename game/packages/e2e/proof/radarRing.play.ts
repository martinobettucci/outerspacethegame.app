/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§6/10.89 */
/** @spec docs/BACKLOG.md#O1-65 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.9/14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @verifies docs/BACKLOG.md#O1-65 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.9/14.97 | docs/MANUAL_PLAN.md §10.79 */
/** Played from the home page: read the radar rule, see the circle, frame it, then fly with it. */
import { devices, expect, test, type Locator } from '@playwright/test';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const words = {
  en: {
    codex: 'Codex', chapter: /Discovery & telescopes/, circle: /Select a ship to see its radar on the chart/, follows: /The circle travels with the ship/,
    fleet: 'Fleet', roster: 'Fleet roster', hauler: /First hauler/i, command: 'Command ship', radar: 'Ship radar', frame: 'Frame range',
    send: 'Send ship', review: 'Review course', launch: 'Launch', turn: 'Change course',
  },
  fr: {
    codex: 'Codex', chapter: /Observatoire/, circle: /Sélectionnez un vaisseau pour voir son radar/, follows: /Le cercle suit le vaisseau/,
    fleet: 'Flotte', roster: 'Liste des vaisseaux', hauler: /First hauler|Premier cargo/i, command: 'Commander le vaisseau', radar: 'Radar de bord', frame: 'Cadrer la portée',
    send: 'Envoyer le vaisseau', review: 'Vérifier la route', launch: 'Lancer', turn: 'Changer de cap',
  },
};

for (const [name, lang, use] of [
  ['desktop-en', 'en', { viewport: { width: 1440, height: 900 } }],
  ['small-fr', 'fr', { viewport: { width: 1152, height: 720 } }],
  ['phone-en', 'en', phone],
  ['phone-fr', 'fr', phone],
] as const)
  test.describe(name, () => {
    test.use(use);
    test('see the radar of a ship, frame it, and fly with it', async ({ page }, info) => {
      test.setTimeout(280_000);
      const w = words[lang];
      const finger = name.startsWith('phone');
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const press = (at: Locator) => (finger ? at.tap() : at.click());
      const button = (label: string | RegExp) => page.getByRole('button', { name: label, exact: true });
      const shot = async (label: string) => {
        await page.waitForTimeout(800);
        await page.screenshot({ path: info.outputPath(label + '.jpeg'), type: 'jpeg', quality: 92 });
      };
      const write = async (label: string, value: string) => {
        await press(page.getByLabel(label, { exact: true }));
        await page.keyboard.type(value);
      };
      await page.goto('/');
      await press(button('No account? Awaken a new Sovereign'));
      await write('E-mail', `${name}-${Date.now()}@atg.local`);
      await write('Password', 'Radar-' + Date.now() + '-helm');
      await write('Sovereign name', 'Mirzam');
      await press(button('Awaken'));
      const sun = page.locator('.galaxy-label[data-body=star] span').first();
      await expect(sun).toBeVisible({ timeout: 60_000 });
      const star = (await sun.innerText()).trim();
      if (lang === 'fr') {
        await press(button('Bridge settings'));
        await press(page.getByRole('radio', { name: 'Français', exact: true }));
        await page.keyboard.press('Escape');
      }
      await press(button(w.codex));
      await press(page.getByRole('button', { name: w.chapter }).first());
      for (const [i, text] of [w.circle, w.follows].entries()) {
        await page.getByText(text).hover();
        await expect(page.getByText(text)).toBeInViewport();
        if (i) await shot('0-codex');
      }
      await page.keyboard.press('Escape');

      await press(button(w.fleet));
      await press(page.getByRole('complementary', { name: w.roster }).getByRole('button', { name: w.hauler }));
      await press(button(w.command));
      await expect(page.getByText(w.radar, { exact: true })).toBeInViewport();
      await shot('1-selected');
      const zoom = page.locator('.hw-zoom-value');
      const before = await zoom.innerText();
      await press(button(w.frame));
      await expect(button(w.frame)).toHaveText(/^\d+ pc$/);
      await expect(zoom).not.toHaveText(before);
      await shot('2-framed');
      await shot('3-beam-turns');

      // Free space: the keyboard aims at the centre of the chart.
      await press(button(w.send));
      await page.keyboard.press('Home');
      for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog', { name: w.review })).toBeVisible();
      const launch = button(w.launch);
      await expect(launch).toBeEnabled();
      await press(launch);
      await expect(button(w.turn)).toBeVisible({ timeout: 30_000 });
      // Under way, the circle keeps its place around the moving hull.
      await press(button(w.frame));
      const readout = page.locator('.galaxy-scene__readout');
      const first = await readout.innerText();
      await shot('4-under-way');
      await expect(readout).not.toHaveText(first, { timeout: 30_000, useInnerText: true });
      await expect(page.getByText(w.radar, { exact: true })).toBeInViewport();
      await shot('5-further');
      expect(errors).toEqual([]);
    });
  });
