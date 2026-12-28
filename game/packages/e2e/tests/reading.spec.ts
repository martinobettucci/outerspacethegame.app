/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.55, 14.81 | docs/MANUAL_PLAN.md §§5–6 */
/** @verifies docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.55, 14.81 | docs/MANUAL_PLAN.md §§5–6 */
/**
 * Ten reading defects of the solo career, measured in the browser at both
 * reference sizes and in both languages. The device clock is far from UTC, so
 * any instant still written in local time shows.
 *
 * Orders last three seconds on the technical clock. The four works of the list
 * are therefore added to the real answer of the planet route, as is the empty
 * shift; every other value comes from the server. The played career
 * (proof/soloWorld.play.ts) reads the same screens without this instrument.
 */
import { expect as check, test, type Page } from '@playwright/test';
import { registerSovereign, shot } from './lib.js';

// The surface scene can hold the main thread for several seconds on software rendering.
const expect = check.configure({ timeout: 20_000 });

test.use({ timezoneId: 'Asia/Kolkata' });

const SIZES = [
  { width: 1440, height: 900 },
  { width: 1152, height: 720 },
] as const;
const DATED = /\d{1,2}:\d{2}(?::\d{2})?\sUTC/;

interface Building {
  id: string;
  key: string;
  status: string;
  tileIndex: number;
  completesAt: string | null;
}
interface World {
  tiles: number;
  population: number;
  popCap: number;
  workforceAssignable: number;
  buildings: Building[];
  demographics: Record<string, number>;
}

/** Vertical distance by which an element leaves the box that scrolls it, or the window. */
async function hidden(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true }).evaluate((node) => {
    const own = node.getBoundingClientRect();
    let top = 0, bottom = innerHeight;
    for (let up = node.parentElement; up; up = up.parentElement) {
      if (!/auto|scroll|hidden/.test(getComputedStyle(up).overflowY)) continue;
      const box = up.getBoundingClientRect();
      top = Math.max(top, box.top);
      bottom = Math.min(bottom, box.bottom);
    }
    return Math.max(0, top - own.top, own.bottom - bottom);
  });
}

for (const size of SIZES) {
  test(`ten readings at ${size.width}×${size.height}`, async ({ page }) => {
    test.setTimeout(420_000);
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const run = Date.now().toString(36);
    const planetId = await registerSovereign(page, `e2e-reading-${size.width}-${run}@test.local`, 'Lector', 'Civic');
    const url = '/api/planets/' + planetId;
    const detail = async () => (await (await page.request.get(url)).json()) as World;
    const placed = await page.request.post(url + '/build', {
      data: { building: 'mine', tileIndex: 0, recipe: 'extract:ore' },
    });
    expect(placed.ok(), await placed.text()).toBe(true);
    await expect
      .poll(async () => (await detail()).buildings.find((b) => b.key === 'mine')?.status, { timeout: 40_000 })
      .toBe('active');

    let works = false, vacant = false, crowded = false;
    await page.route('**' + url, async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const answer = await route.fetch();
      const world = (await answer.json()) as World;
      if (works) {
        const mine = world.buildings.find((b) => b.key === 'mine')!;
        for (let i = 1; i <= 4; i++) {
          world.buildings.push({
            ...mine, id: `00000000-0000-4000-8000-00000000000${i}`, status: 'constructing',
            tileIndex: i, completesAt: new Date(Date.now() + 3_600_000 * i).toISOString(),
          });
        }
      }
      if (crowded) world.workforceAssignable = 96;
      if (vacant) Object.assign(world.demographics, { employedActives: 0, employmentRate: 0, meanEfficiency: 0.7 });
      await route.fulfill({ response: answer, json: world });
    });

    for (const lang of ['en', 'fr'] as const) {
      const fr = lang === 'fr';
      const tag = `reading-${size.width}-${lang}-`;
      const at = (words: string) => `${lang} ${words}`;
      works = false;
      vacant = false;
      crowded = false;
      if (fr) {
        await page.getByRole('button', { name: 'Bridge settings' }).click();
        await page.getByRole('radio', { name: 'Français', exact: true }).click();
        await page.keyboard.press('Escape');
      }
      const open = async () => {
        await page.reload();
        await page.getByRole('navigation', { name: fr ? 'Navigation principale' : 'Main' })
          .getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true })
          .getByRole('button').first().click();
        await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });
        await expect(page.locator('.planet-plaque')).toBeVisible();
      };
      await open();

      // 4. The protection ends at an hour, not on a day. 5. Every clock is named.
      await expect.soft(page.locator('.grace-plaque'), at('protection')).toHaveText(DATED);
      const inspector = page.locator('.planet-inspector');
      await expect.soft(inspector.getByTestId('storage-curve').locator('time'), at('forecast')).toHaveText(DATED);
      const dry = inspector.getByText(fr ? /épuisement le/ : /dry on/).first();
      await expect.soft(dry, at('deposit')).toHaveText(DATED);

      // 6. One symbol for a tonne on the whole colony screen.
      const mass = async (where: string) => {
        const text = await page.locator('body').innerText();
        expect.soft(text.match(/\d[\d.,\s]*[\s\u00a0\u202f]t(?![\p{L}\d])/gu) ?? [], at(where + ' tonnes')).toEqual([]);
      };
      await mass('colony');
      await shot(page, tag + '01-colony');

      // 8. The hint names the card in hand.
      const hand = page.getByRole('region', { name: fr ? 'Cartes de construction' : 'Construction cards' });
      const depot = hand.getByRole('article', { name: fr ? /^dépôt/i : /^depot/i });
      await depot.hover({ position: { x: 16, y: 70 } });
      await depot.getByRole('button', { name: fr ? 'Placer' : 'Place', exact: true }).click();
      const hint = page.locator('.planet-placement-hint');
      await expect.soft(hint, at('placement')).toContainText(fr ? /dépôt/i : /depot/i);
      await expect.soft(hint, at('placement')).not.toContainText(/Select a card|Choisissez une carte/);
      await shot(page, tag + '02-placement');
      await page.keyboard.press('Escape');

      // 2, 3. The ledger: only what will run out above the tabs, whole residents.
      const ledgerName = fr ? 'Bilan planétaire' : 'Planet stats';
      const world = await detail();
      const readLedger = async () => {
        await page.getByRole('button', { name: ledgerName }).click();
        const dialog = page.getByRole('dialog', { name: ledgerName });
        await expect(dialog).toBeVisible();
        return dialog;
      };
      let ledger = await readLedger();
      // A line above the tabs is always a shortage: how long is left, or that nothing is.
      for (const time of await ledger.locator('.shortages__time').allInnerTexts())
        expect.soft(time.trim(), at('time left')).toMatch(fr ? /^Reste |^Réserve vide$/ : / left$/);
      await mass('ledger');
      await ledger.getByRole('tab', { name: 'Population' }).click();
      const residents = await ledger.locator('.residents-total').innerText();
      expect.soft(residents, at('residents')).toMatch(fr ? /^\d+k sur \d+k$/ : /^\d+k of \d+k$/);
      expect.soft(Math.abs(parseInt(residents, 10) - world.population)).toBeLessThan(5);
      for (const age of await ledger.getByTestId('residents').locator('.people-flow__box b').allInnerTexts()) {
        expect.soft(age, at('age group')).toMatch(/^(0|\d+([.,]\d{1,3})?k)$/);
      }
      await mass('ledger residents');
      for (const stamp of await ledger.locator('.shortages__who').allInnerTexts()) {
        if (/\d{1,2}:\d{2}/.test(stamp)) expect.soft(stamp, at('reserve date')).toMatch(DATED);
      }
      await shot(page, tag + '03-ledger');
      await page.keyboard.press('Escape');

      // 7. An empty shift has no efficiency.
      vacant = true;
      works = true;
      await open();
      ledger = await readLedger();
      await ledger.getByRole('tab', { name: fr ? 'Travail' : 'Work' }).click();
      const employment = ledger.getByTestId('work-adults');
      await expect(employment.locator('[data-part="posts"]')).toHaveCount(0);
      await expect.soft(employment, at('empty shift')).not.toContainText(/70[.,]0/);
      await employment.scrollIntoViewIfNeeded();
      await shot(page, tag + '04-empty-shift');
      await ledger.getByRole('tab', { name: 'Population' }).click();
      const births = ledger.getByTestId('births-health');
      await expect.soft(births, at('empty shift')).toContainText(fr ? 'Personne au travail' : 'Nobody at work');
      await expect.soft(births, at('empty shift')).not.toContainText(/70[.,]0/);
      await page.keyboard.press('Escape');

      // 1. Four jobs, a two-row window, and a control that says and shows the rest.
      const list = page.getByRole('region', { name: fr ? 'Chantiers en cours' : 'Active works' });
      await expect(list.locator('header strong')).toHaveText('4');
      const more = list.getByRole('button', { name: fr ? /en bas/ : /below/ });
      await expect.soft(more, at('works')).toBeVisible();
      await shot(page, tag + '05-works');
      if (await more.count()) {
        await expect.soft(more).toContainText('2');
        await more.focus();
        await page.keyboard.press('Enter');
        const last = list.locator('.planet-active-works__list > button').last();
        await expect.soft(last, at('last work')).toBeInViewport({ ratio: 0.95 });
        await expect.soft(more, at('end of works')).toHaveCount(0);
        await expect.soft(list.getByRole('button', { name: fr ? /en haut/ : /above/ })).toBeVisible();
        await shot(page, tag + '06-works-end');
      }

      // 10. A refused shift keeps its reason and Apply on screen.
      works = false;
      vacant = false;
      crowded = true;
      await open();
      await page.getByRole('button', { name: fr ? /^Case 1 —/ : /^Tile 1 —/ }).press('Enter');
      const panel = page.getByRole('region', { name: fr ? 'Réglages du bâtiment' : 'Building settings' });
      await expect(panel).toBeVisible();
      const clean = panel.locator('.ls-limiting-line[data-tone=success]');
      if (await clean.count()) {
        await expect.soft(clean.locator('.lucide-triangle-alert, .lucide-alert-triangle'), at('clean run')).toHaveCount(0);
      }
      const crew = panel.getByRole('spinbutton', { name: fr ? /Effectif/ : /Workforce/ });
      // Digit by digit, as a player types: refused at 99, then the longer
      // staffing reading of 999 wraps and pushes the key down again.
      await crew.click();
      await page.keyboard.press('Control+a');
      await page.keyboard.type('999');
      await expect(panel.getByRole('alert')).toBeVisible();
      await expect(crew).toBeInViewport({ ratio: 1 });
      const apply = fr ? 'Appliquer' : 'Apply';
      await expect.soft.poll(() => hidden(page, apply), { message: at('Apply hidden px') }).toBeLessThan(1);
      await expect.soft(panel.getByRole('alert')).toBeInViewport({ ratio: 1 });
      await mass('station');
      await shot(page, tag + '07-shift-refused');
      await page.keyboard.press('Escape');

      // 9. Every name of the constellation is whole.
      await page.getByRole('button', { name: fr ? /ADN technologique/ : /Technology DNA/ }).click();
      const map = page.locator('.tech-tree-map');
      await expect(map).toBeVisible();
      const cut = await map.locator('.tech-tree-node__copy > *').evaluateAll((nodes) =>
        nodes
          .filter((n) => {
            const card = n.closest('.tech-tree-node')!;
            const a = n.getBoundingClientRect(), b = card.getBoundingClientRect();
            return n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1 ||
              a.top < b.top || a.bottom > b.bottom;
          })
          .map((n) => n.textContent),
      );
      expect.soft(cut, at('cut names')).toEqual([]);
      await shot(page, tag + '08-constellation');
      await page.keyboard.press('Escape');
    }
    // The bridge keeps polling. No answer may be in flight once the test ends.
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });
}
