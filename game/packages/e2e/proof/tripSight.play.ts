/** @spec docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8/9/21 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/MANUAL_PLAN.md §10.78 */
/** @verifies docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8/9/21 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/MANUAL_PLAN.md §10.78 */
import { devices, expect, test, type Locator } from '@playwright/test';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const words = {
  en: {
    codex: 'Codex', flight: /Flight & settlement/, seen: /Review course opens with its picture/, unseen: /A plain silhouette marked/,
    fleet: 'Fleet', roster: 'Fleet roster', hauler: /First hauler/i, command: 'Command ship', send: 'Send ship', list: 'Choose destination',
    review: 'Review course', adjust: 'Adjust course', launch: 'Launch', known: 'No known contact at this point.', picture: 'Picture of ',
    turn: 'Change course', target: 'Target', unsurveyed: 'Not surveyed',
  },
  fr: {
    codex: 'Codex', flight: /Tour de contrôle/, seen: /La vérification s’ouvre avec son image/, unseen: /Une simple silhouette marquée/,
    fleet: 'Flotte', roster: 'Liste des vaisseaux', hauler: /First hauler|Premier cargo/i, command: 'Commander le vaisseau', send: 'Envoyer le vaisseau', list: 'Choisir la destination',
    review: 'Vérifier la route', adjust: 'Modifier la route', launch: 'Lancer', known: 'Aucun contact connu à cet endroit.', picture: 'Image de ',
    turn: 'Changer de cap', target: 'Cible', unsurveyed: 'Non exploré',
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
    test('see the target, look around, then leave for an empty point', async ({ page }, info) => {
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
      await write('Password', 'Sight-' + Date.now() + '-helm');
      await write('Sovereign name', 'Ankaa');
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
      await press(page.getByRole('button', { name: w.flight }).first());
      for (const [i, text] of [w.seen, w.unseen].entries()) {
        await page.getByText(text).hover();
        await expect(page.getByText(text)).toBeInViewport();
        if (i) await shot('0-codex');
      }
      await page.keyboard.press('Escape');

      await press(button(w.fleet));
      await press(page.getByRole('complementary', { name: w.roster }).getByRole('button', { name: w.hauler }));
      await press(button(w.command));
      await press(button(w.send));
      const review = page.getByRole('dialog', { name: w.review });
      const target = review.getByRole('region', { name: 'Destination' });
      const zoom = page.locator('.hw-zoom-value');
      const list = page.getByRole('combobox', { name: w.list, exact: true });
      const choose = async (starts: string) => {
        const options = (await list.getByRole('option').allTextContents()).map((s) => s.trim());
        const steps = options.findIndex((s) => s.startsWith(starts));
        expect(steps).toBeGreaterThan(0);
        await list.click();
        await page.keyboard.press('Home');
        for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await expect(review).toBeVisible();
      };
      await page.waitForTimeout(700);
      const kept = await zoom.innerText();

      await choose(star);
      await expect(target).toContainText(star);
      await expect(target.getByRole('img', { name: w.picture + star })).toBeInViewport();
      await expect(page.locator('.galaxy-label', { hasText: star })).toBeInViewport();
      await shot('1-star');
      await press(button(w.adjust));
      await expect(review).toBeHidden();
      await expect(zoom).toHaveText(kept);

      // Straight from the chart: the plate of another world.
      const world = page.locator('.galaxy-label[data-body=planet]:not(.galaxy-label--owned)').first();
      const planet = (await world.locator('span').first().innerText()).trim();
      await press(world);
      await expect(target).toContainText(planet);
      await expect(target).toContainText(w.unsurveyed);
      await shot('2-world');
      // Look around beside the sheet. The chart keeps the place it was given.
      const area = (await page.getByTestId('galaxy-canvas').boundingBox())!;
      await page.mouse.move(area.x + 90, area.y + area.height / 2);
      await page.mouse.down();
      await page.mouse.move(area.x + 170, area.y + area.height / 2 + 30, { steps: 6 });
      await page.mouse.up();
      await expect(review).toBeVisible();
      const readout = page.locator('.galaxy-scene__readout');
      const moved = await readout.innerText();
      await shot('3-look-around');
      await press(button(w.adjust));
      await expect(review).toBeHidden();
      await expect(readout).toHaveText(moved, { useInnerText: true });

      // Free space: the keyboard aims at the centre of the chart.
      for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(target).toContainText(w.known);
      await shot('4-empty');
      const launch = button(w.launch);
      await expect(launch).toBeVisible();
      // Too far for the tank on some skies: adjust the course and aim closer.
      for (let i = 0; i < 4 && (await launch.isDisabled()); i++) {
        await press(button(w.adjust));
        await expect(review).toBeHidden();
        await page.keyboard.press('ArrowUp');
        await page.keyboard.press('Enter');
        await expect(target).toContainText(w.known);
      }
      await expect(launch).toBeEnabled();
      await press(launch);
      await expect(button(w.turn)).toBeVisible({ timeout: 30_000 });
      await shot('5-under-way');
      expect(errors).toEqual([]);
    });
  });
