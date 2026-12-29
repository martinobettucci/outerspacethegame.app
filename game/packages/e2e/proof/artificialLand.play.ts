/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** One owner builds a plot off the shore, reads a plan that the DNA of the
 * world lacks, builds the design there, then runs out of fuel cells.
 * Career `land`, TIME_SCALE=3600, a new base for each view: the works take 96
 * seconds and the cells left last about as long. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { ARTIFICIAL_LAND, term } from '@atg/shared';
import { aboard, button } from './channelSteps';
import { plan } from './phoneReadings';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { tabTo } from './tabTo';
import { wheelTo } from './wheelTo';
import { blockOf, openBlock } from '../tests/panelBlocks';

const expect = assertion.configure({ timeout: 25_000 });
const FOREIGN = 'obs_station';

for (const [view, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`a plot off the shore · ${view} ${lang}`, async ({ browser }, info) => {
    test.setTimeout(480_000);
    const phone = view === 'phone';
    const context = await browser.newContext({
      ...options,
      baseURL: info.project.use.baseURL,
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const say = (en: string, fr: string) => (lang === 'fr' ? fr : en);
    const press = async (target: Locator) => {
      if (phone) await target.tap();
      else if (view === 'small') { await tabTo(target); await page.keyboard.press('Enter'); }
      else await target.click();
    };
    const photo = async (name: string, scope?: Locator) => {
      if (scope) {
        await expect(scope).toBeVisible();
        await expect.poll(() => scope.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      }
      await page.screenshot({ path: info.outputPath(`${view}-${lang}-${name}.jpeg`), type: 'jpeg', quality: 94 });
    };
    const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
    const study = page.getByTestId('unlock-review'), spend = page.getByTestId('spend-review');
    const pay = async (review: Locator) => {
      const key = review.locator('.unlock-confirm');
      await expect(key).toHaveAttribute('aria-disabled', 'false');
      await press(key);
      await expect(review).toHaveCount(0);
    };
    const tree = page.getByRole('dialog').filter({ has: page.locator('.tech-dossier') });
    const dossier = tree.locator('.tech-dossier__glass');
    const openTree = async () => {
      await press(page.locator('.planet-tech-trigger'));
      await expect(tree).toBeVisible();
    };
    const choose = async (design: string) => {
      const node = tree.locator('.tech-tree-node').filter({ hasText: new RegExp('^\\s*' + term(lang, design), 'i') }).first();
      if (view !== 'small') await wheelTo(node);
      await press(node);
      await expect(node).toHaveAttribute('aria-pressed', 'true');
    };
    const closeTree = async () => {
      await page.keyboard.press('Escape');
      await expect(tree).toHaveCount(0);
    };
    const card = (design: string) => page.locator(`.ls-card-dock article[data-plan="${design}"]`);
    const placeKey = (design: string) => button(card(design), say('Place', 'Placer'));
    const raise = async (design: string) => {
      if (view === 'small') {
        await tabTo(card(design));
        await press(placeKey(design));
      } else await plan(page, phone, design, 'placeable');
    };
    const tiles = page.getByRole('group', { name: say('Planet surface tiles', 'Cases de la planète') });
    const panel = page.getByRole('region', { name: /^(Building settings|Réglages du bâtiment)$/ });
    const desk = panel.getByTestId('land-desk');
    try {
      await aboard(page, 'shore-builder');
      if (lang === 'fr') {
        await press(button(page, 'Bridge settings'));
        if (view === 'small') {
          await tabTo(page.getByRole('radio', { name: 'English', exact: true }));
          await page.keyboard.press('ArrowRight');
        } else await press(page.getByRole('radio', { name: 'Français', exact: true }));
        await expect(nav).toHaveAccessibleName('Navigation principale');
        await page.keyboard.press('Escape');
      }
      // The two other shores of this owner are already built.
      await press(nav.getByRole('group', { name: /^(Planets|Planètes)$/ }).getByRole('button')
        .filter({ hasNotText: /Long Quay|Low Tide/ }).first());
      await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
      await photo('01-bare-shore');

      // The plan is readable from the start, and says that no plot is open yet.
      await openTree();
      await choose(FOREIGN);
      await expect(dossier.locator('.plan-reader')).toContainText(say('Only on artificial land here.', 'Seulement sur une terre artificielle ici.'));
      await expect(dossier.locator('.plan-reader')).toContainText(say('No artificial plot is open here.', 'Aucune parcelle artificielle n’est ouverte ici.'));
      await photo('02-foreign-plan', dossier);
      await choose(ARTIFICIAL_LAND);
      await press(tree.locator('.tech-dossier__unlock'));
      await pay(study);
      // The key goes out once the world has the plan. The next one belongs to the window again.
      await expect(tree.locator('.tech-dossier__unlock')).toBeDisabled();
      await closeTree();

      // The structure takes no plot: its card opens the review at once.
      await raise(ARTIFICIAL_LAND);
      await expect(spend).toBeVisible();
      await expect(spend).toContainText(say('Without fuel cells, their buildings stop', 'Sans piles, leurs bâtiments s’arrêtent'));
      await photo('03-land-review', spend.locator('.unlock-body'));
      await pay(spend);
      const works = page.locator('.planet-active-works__list .work-row').filter({ hasText: new RegExp(term(lang, ARTIFICIAL_LAND), 'i') });
      await expect(works).toBeVisible();
      await photo('04-works');
      // 96 game hours at 3600 game seconds a second.
      await expect(works).toHaveCount(0, { timeout: 170_000 });

      // Now the reader counts a free plot, and teaches the design up to L2.
      await openTree();
      await choose(FOREIGN);
      const reader = dossier.locator('.plan-reader');
      await expect(reader).toContainText(say('Artificial plots free: 1 of 1.', 'Parcelles artificielles libres : 1 sur 1.'));
      await expect(reader).toContainText(say('The reader takes the L2 plan.', 'Le lecteur prend le plan N2.'));
      const review = button(reader, say('Review plan', 'Examiner le plan'));
      if (view !== 'small') await wheelIn(dossier, review);
      await press(review);
      await expect(study).toContainText(say('up to L2', 'jusqu’à N2'));
      await photo('05-read-review', study.locator('.unlock-body'));
      await pay(study);
      await expect(dossier.getByTestId('foreign-design')).toBeVisible();
      await closeTree();

      // Only the artificial plot offers itself to this design.
      await raise(FOREIGN);
      const plot = tiles.getByRole('button', { name: new RegExp(say('^Artificial plot 1 — build', '^Parcelle artificielle 1 — construire')) });
      await expect(plot).toHaveCount(1);
      await expect(tiles.getByRole('button', { name: new RegExp(say(' — build ', ' — construire ')) })).toHaveCount(1);
      if (view === 'small') await press(plot);
      else {
        // The picture itself takes the pointer and the finger, at the middle of the plot.
        const canvas = page.getByTestId('planet-canvas').locator('canvas');
        await photo('06-placing');
        const box = (await plot.boundingBox())!, frame = (await canvas.boundingBox())!;
        const position = { x: box.x + box.width / 2 - frame.x, y: box.y + box.height / 2 - frame.y };
        if (phone) await canvas.tap({ position });
        else await canvas.click({ position });
      }
      await expect(spend).toContainText(say('It goes on artificial plot 1.', 'parcelle artificielle 1'));
      await photo('07-station-review', spend.locator('.unlock-body'));
      await pay(spend);
      const station = tiles.getByRole('button', { name: new RegExp(say('^Artificial plot 1 — ', '^Parcelle artificielle 1 — ')) });
      await expect(station).toBeAttached();
      await photo('08-station');

      // The store runs dry. The alarm leads to the structure, dark.
      const alarm = page.getByTestId('land-alarm');
      await expect(alarm).toBeVisible({ timeout: 200_000 });
      await press(alarm);
      await openBlock(panel, 'land', press);
      await expect(desk).toHaveAttribute('data-power', 'off');
      await expect(desk).toContainText(say('No fuel cells: the plots are dark.', 'les parcelles sont éteintes'));
      await photo('09-dark-land', panel);
      await press(button(panel, say('Close', 'Fermer')));
      await tabTo(station);
      await page.keyboard.press('Enter');
      await expect(panel).toContainText(say('This plot has no power.', 'Cette parcelle n’a pas d’énergie.'));
      await expect(panel).toContainText(new RegExp(term(lang, 'unpowered'), 'i'));
      await photo('10-dark-station', panel);
      await press(button(panel, say('Show the artificial land', 'Montrer la terre artificielle')));
      await openBlock(panel, 'land', press);
      await press(blockOf(panel, 'land').locator('[data-help="land"]'));
      await expect(page.locator('[data-passage="land"]')).toBeVisible();
      await photo('11-guide');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}
