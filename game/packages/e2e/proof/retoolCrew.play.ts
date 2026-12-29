/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.198 | docs/MANUAL_PLAN.md §10.176 */
/** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.198 | docs/MANUAL_PLAN.md §10.176 */
/** Prepared `flight` career, ×1: a farm, a shipyard, an industrial government
 * and free adults. One fresh career per language and view. */
import { expect as check, test, type Locator } from '@playwright/test';
import { WORK_CREWS } from '@atg/shared';
import { aboard, button } from './channelSteps';
import { pickOption } from './pickOption';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { wheelTo } from './wheelTo';

const expect = check.configure({ timeout: 25_000 });
/** A shipyard and a farm of level 1 take the same full crew. */
const FULL = WORK_CREWS[0];

for (const [view, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`a crew shortens a retool · ${view} ${lang}`, async ({ browser }, info) => {
    test.setTimeout(360_000);
    const context = await browser.newContext({ ...options, baseURL: info.project.use.baseURL });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    const say = (en: string, fr: string) => lang === 'fr' ? fr : en;
    const touch = view === 'phone';
    const press = (key: Locator) => touch ? key.tap() : key.click();
    const shot = async (label: string) => {
      await page.waitForTimeout(450);
      await page.screenshot({ path: info.outputPath(`${view}-${lang}-${label}.jpeg`), type: 'jpeg', quality: 94 });
    };
    const fits = async (element: Locator) =>
      expect(await element.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    const panel = page.getByRole('region', { name: say('Building settings', 'Réglages du bâtiment'), exact: true });
    const review = page.getByTestId('spend-review'), glass = review.locator('.unlock-body');
    const account = panel.getByTestId('works-account'), dial = panel.getByTestId('work-crew');
    const timer = panel.getByRole('timer');
    /** The end written on the countdown of the site. */
    const end = async () => Date.parse((await timer.locator('time').getAttribute('datetime'))!);
    const onSite = (crew: number) => say(crew + 'k adults on site.', crew + 'k adultes sur place.');
    const open = async (site: RegExp) => {
      const plot = page.locator('.planet-tile-keyboard-target').and(button(page, site));
      await tabTo(plot);
      await page.keyboard.press('Enter');
      await expect(panel).toBeVisible();
    };
    const close = async () => {
      await press(button(panel, say('Cancel', 'Annuler')));
      await expect(panel).toHaveCount(0);
    };
    const sign = async () => {
      const key = review.locator('.unlock-confirm');
      await expect(key).toHaveAttribute('aria-disabled', 'false');
      await press(key);
      await expect(review).toHaveCount(0);
    };
    const slide = async (range: Locator, fraction: number) => {
      const box = (await range.boundingBox())!;
      // A scaled phone rounds the measure by a hair.
      expect(box.height).toBeGreaterThan(43.99);
      const position = { x: box.width * fraction, y: box.height / 2 };
      if (touch) await range.tap({ position }); else await range.click({ position });
    };
    /** The review of a timed change: pointer or finger first, then the keyboard. */
    const man = async (label: string) => {
      const slider = review.getByTestId('work-crew'), result = review.locator('.crew-dial__result strong');
      await expect(slider).toHaveValue('0');
      // The site takes its full crew, or every free adult when there are fewer.
      await expect.poll(async () => Number(await slider.getAttribute('max'))).toBeGreaterThan(FULL / 2);
      const crew = Number(await slider.getAttribute('max'));
      expect(crew).toBeLessThanOrEqual(FULL);
      await expect(glass).toContainText(say('Normal duration', 'Durée normale'));
      // The duration is written once, by the crew block.
      await expect(review.locator('.crew-dial__result')).toHaveCount(1);
      await expect(review.locator('.unlock-block h3').filter({ hasText: /^(Duration|Durée)$/ })).toHaveCount(0);
      const alone = await result.innerText();
      await wheelIn(glass, slider);
      await slide(slider, 0.6);
      await expect(slider).not.toHaveValue('0');
      await expect(result).not.toHaveText(alone);
      await expect(glass.locator('[data-saving="workers"]')).toBeVisible();
      await fits(glass);
      await shot(label + '-review');
      await tabTo(slider);
      await page.keyboard.press('End');
      await expect(slider).toHaveValue(String(crew));
      await wheelIn(glass, result);
      await shot(label + '-full-crew');
      return crew;
    };
    /** Sends the people of the open building back among the free adults. */
    const lend = async () => {
      const desk = panel.locator('.production-tuning'), hands = desk.getByRole('slider').first();
      await wheelTo(hands);
      await tabTo(hands);
      await page.keyboard.press('Home');
      const free = desk.locator('button[data-preview]');
      await wheelTo(free);
      await press(free);
      await expect(free).toHaveAttribute('data-preview', 'false');
    };
    const line = panel.getByTestId('farm-lines').locator('.farm-line[data-line="0"]');
    /** Changes the food of the first line, up to the review. */
    const refit = async () => {
      const key = line.getByRole('button', { name: /^(Change |Changer · )/ });
      await wheelTo(key);
      await press(key);
      const list = page.locator('.ls-recipe-list'), food = list.locator('.ls-recipe-option').first();
      await wheelIn(list, food);
      await press(food);
      await expect(review).toBeVisible();
    };

    try {
      await aboard(page, 'flight-2628');
      if (lang === 'fr') {
        await press(button(page, 'Bridge settings'));
        await press(page.getByRole('radio', { name: 'Français', exact: true }));
        await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
        await page.keyboard.press('Escape');
      }
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      await press(nav.getByRole('group', { name: say('Planets', 'Planètes'), exact: true }).getByRole('button').first());
      await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });

      // The instant change of an industrial government asks for nobody.
      await open(/farm L1|ferme N1/i);
      const first = (await line.getAttribute('data-food'))!;
      await refit();
      await expect(review).toContainText(say('At once', 'Immédiatement'));
      await expect(review.getByTestId('work-crew')).toHaveCount(0);
      await shot('01-instant');
      await sign();
      await expect(line).not.toHaveAttribute('data-food', first);
      await expect(timer).toHaveCount(0);
      await close();

      // Every adult is at work: the water plant lends its people first.
      await open(/waterworks L1|station de pompage N1/i);
      await lend();
      await close();

      // A shipyard changes its engines with a crew.
      await open(/shipyard L1|chantier naval N1/i);
      const engines = panel.getByLabel(say('Retool engines', 'Changer l’outillage moteur'), { exact: true });
      await wheelTo(engines);
      const fitted = await engines.inputValue();
      await pickOption(engines, fitted === 'gas' ? 'hot' : 'gas');
      const retool = button(panel, say('Retool engines', 'Changer l’outillage moteur'));
      await wheelTo(retool);
      await press(retool);
      await expect(review).toBeVisible();
      const yard = await man('02-yard');
      await sign();
      await expect(account).toHaveAttribute('data-state', 'running');
      await expect(dial).toHaveValue(String(yard));
      await expect(account).toContainText(onSite(yard));
      // One countdown for one work.
      await expect(timer).toHaveCount(1);
      const manned = await end();
      await fits(panel);
      await wheelTo(dial);
      await shot('03-yard-running');

      // The crew leaves: the end moves away. It returns: the end comes back.
      await tabTo(dial);
      await page.keyboard.press('Home');
      await expect(dial).toHaveValue('0');
      const recall = button(panel, say('Call the workers back', 'Rappeler les ouvriers'));
      await wheelTo(recall);
      await press(recall);
      await expect(account).not.toContainText(onSite(yard));
      await expect.poll(end).toBeGreaterThan(manned);
      const alone = await end();
      await wheelTo(dial);
      await tabTo(dial);
      await page.keyboard.press('End');
      const apply = button(panel, say('Change the crew', 'Changer l’équipe'));
      await wheelTo(apply);
      await press(apply);
      await expect(account).toContainText(onSite(yard));
      await expect.poll(end).toBeLessThan(alone);
      await wheelTo(account);
      await shot('04-yard-crew-again');
      await close();

      // The works strip carries the same work, with the same slider.
      const row = page.locator('.planet-active-works__list [data-work-site][data-order="retool"]');
      await expect(row).toHaveCount(1);
      await press(row);
      const card = page.getByTestId('order-detail');
      await expect(card.getByTestId('work-crew')).toHaveValue(String(yard));
      await expect(card.getByTestId('works-account')).toContainText(onSite(yard));
      await expect(card.getByRole('timer')).toHaveCount(1);
      await fits(card.locator('.unlock-body'));
      await shot('05-strip');
      await page.keyboard.press('Escape');
      await expect(card).toHaveCount(0);

      // A second crew, on a line of the farm, beside the one of the shipyard.
      await open(/farm L1|ferme N1/i);
      await lend();
      await refit();
      const farm = await man('06-farm');
      await sign();
      await expect(line.locator('.farm-line__state')).toContainText(say('Retooling', 'Réoutillage'));
      await expect(account).toHaveAttribute('data-state', 'running');
      await expect(dial).toHaveValue(String(farm));
      await expect(account).toContainText(onSite(farm));
      await expect(timer).toHaveCount(1);
      await expect(line.getByRole('timer')).toHaveCount(0);
      await fits(panel);
      await wheelTo(dial);
      await shot('07-farm-running');
      await close();
      await expect(row).toHaveCount(2);
      await shot('08-two-crews');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}
