/** @spec docs/BACKLOG.md#O1-68 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 */
/** @verifies docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/BROADCAST.md §7.1 | docs/MANUAL_PLAN.md §10.101 */
/**
 * One woman, one man and one androgynous engineer: the roster, the government
 * and the Relay describe each of them, in French with the right agreement or
 * without any. Technical fixture: the three are granted by the test endpoint.
 * proof/characterFaces.play.ts plays the same screens with paid recruits.
 */
import { devices, expect, test, type Page } from '@playwright/test';
import { GENDERS, type Gender } from '@atg/shared';
import { collectClipping } from './clipping.js';
import { rail, speak } from './frenchTour.js';
import { pickEmailByStarterSize, registerSovereign, shot } from './lib.js';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const VIEWS = {
  bridge: { viewport: { width: 1440, height: 900 } },
  laptop: { viewport: { width: 1152, height: 720 } },
  phone,
};
const runId = Date.now().toString(36);

const french: Record<Gender, { card: string[]; notice: string; bulletin: string }> = {
  she: {
    card: ['ingénieure', 'Humaine'], notice: 'Gouverneure nommée à vie.',
    bulletin: 'Une ingénieure du peuple Humain vient de prendre les fonctions de gouverneure sur',
  },
  he: {
    card: ['ingénieur', 'Humain'], notice: 'Gouverneur nommé à vie.',
    bulletin: 'Un ingénieur du peuple Humain vient de prendre les fonctions de gouverneur sur',
  },
  androgynous: {
    card: ['spécialiste technique', 'Peuple humain'], notice: 'Nomination à vie enregistrée.',
    bulletin: 'Une personne du peuple Humain gouverne désormais',
  },
};

async function talk(page: Page, lang: 'en' | 'fr') {
  await speak(page, lang);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

for (const [i, [view, use]] of Object.entries(VIEWS).entries()) {
  test.describe(view, () => {
    test.use(use);
    // Each view appoints another person, so the three notices are all seen.
    const chosen = GENDERS[i]!;

    test('each character is shown and named in agreement', async ({ page }) => {
      test.setTimeout(240_000);
      const planetId = await registerSovereign(page, pickEmailByStarterSize(`e2e-face-${view}-${runId}`, 'm'), 'Portraitist');
      for (const [face, gender] of GENDERS.entries()) {
        const made = await page.request.post('/api/test/grant-npc',
          { data: { role: 'engineer', rarity: 'rare', luck: 1 + face / 10, gender, face: face + 1 } });
        expect(made.ok()).toBe(true);
      }
      const { npcs } = (await (await page.request.get('/api/npcs')).json()) as { npcs: { role: string; gender: Gender; face: number }[] };
      expect(npcs.filter((n) => n.role === 'engineer').map((n) => [n.gender, n.face])).toEqual(GENDERS.map((g, n) => [g, n + 1]));

      const roster = page.locator('.roster-card').filter({ has: page.locator('strong', { hasText: /^(engineer|ingénieure?|spécialiste technique)$/ }) });
      await rail(page).getByRole('button', { name: 'Market', exact: true }).click();
      await page.getByRole('button', { name: 'Recruitment', exact: true }).click();
      await expect(roster).toHaveCount(GENDERS.length);
      for (const [n, own] of ['her', 'his', 'their'].entries()) {
        await expect(roster.nth(n)).toContainText('human');
        await expect(roster.nth(n)).toContainText(`On your world where ${own} ship is docked`);
      }
      await roster.last().scrollIntoViewIfNeeded();
      await shot(page, `faces-${view}-en-01-roster`);

      await talk(page, 'fr');
      await rail(page).getByRole('button', { name: 'Marché', exact: true }).click();
      await page.getByRole('button', { name: 'Recrutement', exact: true }).click();
      for (const [n, gender] of GENDERS.entries()) {
        const [role, people] = french[gender].card;
        await expect(roster.nth(n).locator('strong')).toHaveText(role!);
        await expect(roster.nth(n)).toContainText(new RegExp(`rare · ${people}(?![a-zé])`));
        expect(await roster.nth(n).evaluate(collectClipping)).toEqual([]);
      }
      await roster.last().scrollIntoViewIfNeeded();
      await shot(page, `faces-${view}-fr-01-roster`);

      // The appointment of one of them.
      await rail(page).getByRole('group', { name: 'Planètes', exact: true }).getByRole('button').first().click();
      const council = page.getByRole('region', { name: 'Gouvernance', exact: true });
      const chooser = council.getByRole('combobox');
      await expect(chooser).toBeVisible({ timeout: 30_000 });
      const wanted = french[chosen].card;
      const option = (await chooser.locator('option').allInnerTexts()).find((o) => o.startsWith(`${wanted[0]} · rare · ${wanted[1]} ·`));
      expect(option).toBeDefined();
      await chooser.selectOption({ label: option! });
      await council.getByRole('button', { name: 'Aperçu des autorisations' }).click();
      const { name } = (await (await page.request.get(`/api/planets/${planetId}`)).json()) as { name: string };
      await council.getByRole('textbox').fill(name);
      await council.getByRole('button', { name: 'Nommer à vie' }).click();
      await expect(page.locator('.planet-notice')).toHaveText(french[chosen].notice);
      const seated = council.getByTestId('governor');
      await expect(seated).toContainText(`${wanted[0]} · rare · ${wanted[1]} → industriel`, { timeout: 20_000 });
      await expect(seated.locator('.atg-portrait')).toBeVisible();
      await seated.scrollIntoViewIfNeeded();
      expect(await seated.evaluate(collectClipping)).toEqual([]);
      await shot(page, `faces-${view}-fr-02-in-office`);

      await page.keyboard.press('n');
      const tv = page.getByRole('region', { name: 'Récepteur du journal télévisé' });
      await expect(tv.locator('.relay-lines[data-event=governor] .relay-officer .atg-portrait')).toBeVisible({ timeout: 30_000 });
      await expect(tv).toContainText(french[chosen].bulletin);
      await shot(page, `faces-${view}-fr-03-relay`);
      await talk(page, 'en');
      await expect(page.getByRole('region', { name: 'Relay news receiver' })).toContainText('A Human engineer has taken office as governor on');
      await shot(page, `faces-${view}-en-03-relay`);
    });
  });
}
