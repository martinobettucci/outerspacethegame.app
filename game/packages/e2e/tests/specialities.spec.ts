/** @verifies docs/BACKLOG.md#O1-68 | docs/DESIGN_SYSTEM_APP.md §14.120 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§6, 11.4 | docs/DESIGN_SYSTEM_APP.md §14.116 | docs/MANUAL_PLAN.md §10.97 | docs/DAT.md §14.97 */
/** @verifies docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§6, 11.4 | docs/DESIGN_SYSTEM_APP.md §14.116 | docs/MANUAL_PLAN.md §10.97 | docs/DAT.md §14.97 */
/**
 * Two people of one type and rarity carry different figures, and every screen
 * that shows a person says the same thing: the roster, the crew manifest and
 * the government. Technical fixture: the draws come from the test endpoint.
 * test/integration/speciality.test.ts proves that the server applies them.
 */
import { SETTLER_TRIP_RISK_BASE, settlerTripRisk, specialityHails, specialityRoll, type NpcRole } from '@atg/shared';
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { openTab } from '../proof/shipTabs.js';
import { collectClipping } from './clipping.js';
import { rail, speak, type Lang } from './frenchTour.js';
import { pickEmailByStarterSize, registerSovereign, shot } from './lib.js';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const VIEWS = {
  bridge: { viewport: { width: 1440, height: 900 } },
  laptop: { viewport: { width: 1152, height: 720 } },
  phone,
};
const runId = Date.now().toString(36);
/** The worst and the best draw of a rare person: 12 % × 0.5 and × 1.5. */
const LUCK = [0.5, 1.5] as const;
const ROLES: NpcRole[] = ['engineer', 'scientist', 'diplomat', 'merchant', 'soldier', 'pilot'];
const roll = (luck: number) => 0.12 * luck;

const share = (lang: Lang, value: number) =>
  value.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', { style: 'percent', maximumFractionDigits: 2 });

/** What a free person of each type promises, in both languages. */
const promise: Record<Exclude<NpcRole, 'pilot'>, Record<Lang, (luck: number) => string>> = {
  engineer: {
    en: (l) => `Construction time −${share('en', roll(l))}`,
    fr: (l) => `Durée de construction −${share('fr', roll(l))}`,
  },
  scientist: {
    en: (l) => `Unlock cost −${share('en', roll(l))}`,
    fr: (l) => `Coût de déblocage −${share('fr', roll(l))}`,
  },
  diplomat: {
    en: (l) => `+${specialityHails(roll(l))} hails per window`,
    fr: (l) => `+${specialityHails(roll(l))} appels par période`,
  },
  merchant: {
    en: (l) => `House fee you pay in pools −${share('en', roll(l))}`,
    fr: (l) => `Frais de marché payés dans les fonds −${share('fr', roll(l))}`,
  },
  soldier: {
    en: (l) => `Battery fire +${share('en', roll(l))}`,
    fr: (l) => `Tir des batteries +${share('fr', roll(l))}`,
  },
};
/** A pilot card gives the points taken off the risk, not the figure drawn. */
function pilot(lang: Lang, drawn: number) {
  const points = +(100 * (SETTLER_TRIP_RISK_BASE - settlerTripRisk([drawn]))).toFixed(2);
  const locale = lang === 'fr' ? 'fr-FR' : 'en-US';
  const unit = new Intl.PluralRules(locale).select(points) === 'one' ? 'point' : 'points';
  const text = `−${points.toLocaleString(locale)} ${unit}`;
  return lang === 'fr' ? `Pertes de colons en vol ${text}` : `Settler losses in flight ${text}`;
}

const words = {
  en: {
    market: 'Market', recruit: 'Recruitment', roster: 'Your characters', fleet: 'Fleet',
    command: 'Command ship', manifest: /Crew manifest/,
    seat: 'On the world they govern', idle: 'No effect in office', preview: 'Preview mask',
    confirm: 'Type the planet name to confirm — this is irreversible', install: 'Install forever',
    chapter: 'Specialities', mark: 'Codex: Specialities', hauler: 'First hauler',
  },
  fr: {
    market: 'Marché', recruit: 'Recrutement', roster: 'Votre personnel', fleet: 'Flotte',
    command: 'Commander le vaisseau', manifest: /Registre de l’équipage/,
    seat: 'Sur le monde sous son gouvernement', idle: 'Aucun effet au gouvernement', preview: '',
    confirm: '', install: '', chapter: 'Spécialités', mark: 'Codex : Spécialités', hauler: 'Premier cargo',
  },
};

const button = (root: Page | Locator, name: string | RegExp) =>
  root.getByRole('button', { name, exact: typeof name === 'string' });

/** Choose the language, then leave the settings. */
async function talk(page: Page, lang: Lang) {
  await speak(page, lang);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** No sentence of a card is cut. */
async function whole(cards: Locator) {
  for (const card of await cards.all()) expect(await card.evaluate(collectClipping)).toEqual([]);
}

async function showsBothDraws(root: Locator, lang: Lang, pilots: number[]) {
  for (const role of ROLES) {
    if (role === 'pilot') {
      const lines = pilots.map((drawn) => pilot(lang, drawn));
      for (const line of new Set(lines))
        await expect(root.getByText(line, { exact: true })).toHaveCount(lines.filter((l) => l === line).length);
      expect(pilot(lang, roll(LUCK[0]))).not.toBe(pilot(lang, roll(LUCK[1])));
      continue;
    }
    const [worst, best] = LUCK.map(promise[role][lang]);
    expect(worst).not.toBe(best);
    await expect(root.getByText(worst!, { exact: true })).toHaveCount(1);
    await expect(root.getByText(best!, { exact: true })).toHaveCount(1);
  }
}

for (const [view, use] of Object.entries(VIEWS)) {
  test.describe(view, () => {
    test.use(use);

    test('one figure per person on the roster, the manifest and the government', async ({ page }) => {
      test.setTimeout(300_000);
      const planetId = await registerSovereign(page, pickEmailByStarterSize(`e2e-spec-${view}-${runId}`, 'm'), 'Assessor');
      for (const role of ROLES) for (const luck of LUCK) {
        const made = await page.request.post('/api/test/grant-npc', { data: { role, rarity: 'rare', luck, gender: 'androgynous' } });
        expect(made.ok()).toBe(true);
      }
      // A draw outside the published spread is refused, even here.
      const refused = await page.request.post('/api/test/grant-npc', { data: { role: 'pilot', rarity: 'rare', luck: 1.6 } });
      expect(refused.status()).toBe(400);
      // The card reads what the server holds, to the last digit.
      const { npcs } = (await (await page.request.get('/api/npcs')).json()) as {
        npcs: { role: NpcRole; rarity: string; statRolls: Record<string, number> }[];
      };
      for (const role of ROLES) {
        const held = npcs.filter((n) => n.role === role && n.rarity === 'rare').map((n) => specialityRoll(n.role, n.statRolls)).sort((a, b) => a - b);
        expect(held).toEqual(LUCK.map((l) => +roll(l).toFixed(6)));
      }

      // The pilot of the first ship came with the world: its card counts too.
      const pilots = npcs.filter((n) => n.role === 'pilot').map((n) => specialityRoll('pilot', n.statRolls));

      for (const lang of ['en', 'fr'] as const) {
        const w = words[lang];
        if (lang === 'fr') await talk(page, 'fr');

        await button(rail(page), w.market).click();
        await button(page, w.recruit).click();
        const roster = page.getByRole('region', { name: w.roster });
        await showsBothDraws(roster, lang, pilots);
        await roster.locator('.speciality').first().scrollIntoViewIfNeeded();
        await whole(roster.locator('.speciality, .speciality-rule'));
        await shot(page, `specialities-${view}-${lang}-01-roster`);

        const mark = button(page, w.mark);
        await mark.scrollIntoViewIfNeeded();
        await mark.click();
        const book = page.getByRole('dialog', { name: 'Codex', exact: true });
        await expect(book.getByRole('article').getByRole('heading', { name: w.chapter, exact: true })).toBeFocused({ timeout: 30_000 });
        await shot(page, `specialities-${view}-${lang}-02-codex`);
        await page.keyboard.press('Escape');
        await expect(book).toHaveCount(0);

        await button(rail(page), w.fleet).click();
        await page.getByRole('button', { name: new RegExp(w.hauler) }).first().click();
        await button(page, w.command).click();
        const helm = page.getByRole('complementary', { name: w.hauler });
        await openTab(helm, 'Flight');
        await button(helm, w.manifest).click();
        const crew = page.getByRole('dialog');
        await expect(crew.locator('.crew-ticket')).toHaveCount(npcs.length);
        await showsBothDraws(crew, lang, pilots);
        await whole(crew.locator('.speciality'));
        await shot(page, `specialities-${view}-${lang}-03-manifest`);
        await page.keyboard.press('Escape');
        await expect(crew).toHaveCount(0);
      }

      // The two engineers are told apart in the list, before the choice for ever.
      await talk(page, 'en');
      await rail(page).getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
      const gov = page.getByRole('region', { name: 'Governance' });
      const chooser = gov.getByRole('combobox');
      await expect(chooser).toBeVisible({ timeout: 30_000 });
      // The longest candidate does not push the panel out of the screen.
      await chooser.scrollIntoViewIfNeeded();
      await expect(chooser).toBeInViewport({ ratio: 1 });
      const engineers = (await chooser.locator('option').allInnerTexts()).filter((o) => o.startsWith('engineer')).sort();
      expect(engineers).toEqual([...LUCK].reverse().map((l) => `engineer · rare · human · ${promise.engineer.en(l)}`));
      await chooser.selectOption({ label: 'pilot · rare · human' });
      await expect(gov.getByText(words.en.idle, { exact: true })).toBeVisible();
      await chooser.selectOption({ label: engineers[0]! });
      await expect(gov.locator('.speciality')).toContainText(promise.engineer.en(1.5));
      await expect(gov.locator('.speciality')).toContainText(words.en.seat);
      await gov.locator('.speciality').scrollIntoViewIfNeeded();
      await whole(gov.locator('.speciality'));
      await shot(page, `specialities-${view}-en-04-candidate`);
      await button(gov, words.en.preview).click();
      const { name } = (await (await page.request.get(`/api/planets/${planetId}`)).json()) as { name: string };
      await gov.getByLabel(words.en.confirm).fill(name);
      await button(gov, words.en.install).click();
      const seated = gov.getByTestId('governor');
      await expect(seated).toContainText(promise.engineer.en(1.5), { timeout: 20_000 });
      await seated.scrollIntoViewIfNeeded();
      await shot(page, `specialities-${view}-en-05-in-office`);
      await talk(page, 'fr');
      await expect(page.getByTestId('governor')).toContainText(promise.engineer.fr(1.5));
      await expect(page.getByTestId('governor')).toContainText(words.fr.seat);
      await whole(page.getByTestId('governor').locator('.speciality'));
      await page.getByTestId('governor').scrollIntoViewIfNeeded();
      await shot(page, `specialities-${view}-fr-05-in-office`);
    });
  });
}
