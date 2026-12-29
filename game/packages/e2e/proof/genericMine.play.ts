/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @verifies docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §19 */
/** prepareCareer.ts seam at TIME_SCALE=3600. One title per fresh history.
 * Start on the home screen and read the name to type from the review. */
import {
  BASIC_RESOURCES, GENERIC_MINE, STARTER_POP, industryEfficiency, jobsOptimal, levelThreeMineCrew, people, resourceName,
} from '@atg/shared';
import { noTeam } from '../../client/src/i18n/noTeam';
import { mineWords } from '../../client/src/i18n/genericMine';
import { expect as assertion, test, type Locator } from '@playwright/test';
import { aboard } from './channelSteps';
import { VIEWS, LANGUAGES, wheelIn } from './views';
import { wheelTo } from './wheelTo';
import { openBlock } from '../tests/panelBlocks';

const expect = assertion.configure({ timeout: 20_000 });
const words = {
  en: {
    planets: 'Planets', panel: 'Building settings', inspect: 'Inspect site', back: 'Return to building',
    mine: 'Generic mine', permanent: 'permanent', stages: ['Groundworks', 'Structure', 'Semi-finished'],
    machine: 'Machinery', separator: 'Rotary separator', zoomOut: 'Zoom out', run: 'Run at',
    apply: 'Apply', saved: 'Settings applied.', stats: 'Planet stats', retool: /^Retool/, running: 'Running',
  },
  fr: {
    planets: 'Planètes', panel: 'Réglages du bâtiment', inspect: 'Inspecter le site', back: 'Retour au bâtiment',
    mine: 'Mine générique', permanent: 'définitive', stages: ['Terrassement', 'Structure', 'Semi-fini'],
    machine: 'Machines', separator: 'Séparateur rotatif', zoomOut: 'Dézoomer', run: 'Régime',
    apply: 'Appliquer', saved: 'Réglages appliqués.', stats: 'Bilan planétaire', retool: /^Changer d’outillage/, running: 'En service',
  },
};

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`generic mine on a dry seam · ${size} ${lang}`, async ({ browser }, info) => {
    test.setTimeout(480_000);
    const w = words[lang], errors: string[] = [];
    const context = await browser.newContext({ ...options, baseURL: info.project.use.baseURL });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    const press = (key: Locator) => size === 'phone' ? key.tap() : key.click();
    const shot = async (label: string) => {
      await page.waitForTimeout(500);
      await page.screenshot({ path: info.outputPath(size + '-' + lang + '-' + label + '.jpeg'), type: 'jpeg', quality: 94 });
    };
    const fits = async (block: Locator) => {
      const spill = await block.evaluate(node => node.scrollWidth - node.clientWidth);
      expect.soft(spill, await block.getAttribute('class') ?? 'panel').toBeLessThanOrEqual(1);
    };
    const button = (root: Locator, name: string) => root.getByRole('button', { name, exact: true });
    const panel = page.getByRole('region', { name: w.panel, exact: true });
    const inspect = button(panel, w.inspect);
    const monitor = page.locator('.work-monitor');
    const duty = monitor.locator('.work-duty');
    const readMachine = async (on: boolean, label: string) => {
      await wheelTo(inspect);
      await press(inspect);
      await expect(monitor.locator('.work-frame')).toHaveAttribute('data-signal', 'on', { timeout: 30_000 });
      await expect(duty).toHaveAttribute('data-on', String(on));
      await press(button(monitor, w.machine));
      await expect(monitor.locator('canvas')).toHaveAccessibleName(w.separator);
      await shot(label);
    };
    const returnToPanel = async () => {
      await press(button(monitor, w.back));
      await expect(monitor).toHaveCount(0);
    };
    // The store fills while the visit goes on and its brake slows every outlet a
    // little (DESIGN_GUIDE §3.3). The crew fixes the most, the brake what is left.
    const read = async (value: Locator) =>
      Number((await value.textContent())!.replace(/[^\d.,]/g, '').replace(',', '.'));
    const near = async (value: Locator, most: number) => {
      const rate = () => read(value);
      await expect.poll(rate).toBeLessThanOrEqual(most + 0.011);
      await expect.poll(rate).toBeGreaterThanOrEqual(most * 0.75 - 0.011);
    };
    const outputs = async (scope: Locator, most: number) => {
      const section = scope.locator('.mine-yield'), list = section.locator('li');
      await expect(list).toHaveCount(BASIC_RESOURCES.length);
      for (const good of BASIC_RESOURCES) await expect(section).toContainText(resourceName(lang, good));
      // Twelve equal shares, each printed to a hundredth. Their total stands in the forecast.
      const shares = async () => (await section.locator('li b').allTextContents())
        .map(text => Number(text.replace(/[^\d.,]/g, '').replace(',', '.')));
      const even = 0.005 * BASIC_RESOURCES.length + 0.001;
      await expect.poll(async () => {
        const all = await shares(), total = all.reduce((sum, share) => sum + share, 0);
        return Math.max(...all) - Math.min(...all) <= 0.011 && total <= most + even && total >= most * 0.75 - even;
      }).toBe(true);
      await fits(section);
    };

    await aboard(page, 'seam-760');
    const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
    if (lang === 'fr') {
      await press(page.getByRole('button', { name: 'Bridge settings' }));
      await press(page.getByRole('radio', { name: 'Français', exact: true }));
      await expect(nav).toHaveAccessibleName('Navigation principale');
      await page.keyboard.press('Escape');
    }
    await press(nav.getByRole('group', { name: w.planets, exact: true }).getByRole('button').first());
    await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(3500);
    const plot = page.getByRole('button', { name: /^\S+ 5 —/ }).first();
    await expect(plot).toHaveAttribute('data-occupied', 'true');
    // Keep the tap on the visible plot, even on a short screen.
    for (let turn = 0; turn < 6; turn++) {
      const exposed = await plot.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const top = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return el.contains(top) || top?.tagName === 'CANVAS';
      });
      if (exposed) break;
      await press(page.getByRole('button', { name: w.zoomOut, exact: true }));
      await page.waitForTimeout(350);
    }
    const box = (await plot.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await openBlock(panel, 'generic', press);
    const action = panel.getByTestId('generic-mine-review');
    await expect(action).toBeEnabled();
    await wheelTo(action);
    await fits(panel);
    await shot('01-choice');
    const crew = panel.locator('.production-workforce input'), applyShift = button(panel, w.apply);
    const initial = Number(await crew.inputValue());
    expect(initial).toBeGreaterThan(0);
    const staff = async (workers: number) => {
      await wheelTo(crew);
      await press(crew);
      await page.keyboard.press('Control+a');
      await page.keyboard.type(String(workers));
      await expect(crew).toHaveValue(String(workers));
      await expect(applyShift).toHaveAttribute('data-preview', 'true');
      await wheelTo(applyShift);
      await press(applyShift);
      await expect(applyShift).toHaveAttribute('data-preview', 'false');
      await expect(crew).toHaveValue(String(workers));
    };
    const best = people(levelThreeMineCrew(STARTER_POP), lang);
    const review = page.getByTestId('spend-review'), glass = review.locator('.unlock-body');
    // Read the irreversible choice twice. Sending nobody must promise nothing.
    await staff(0);
    await wheelTo(action);
    await press(action);
    const confirm = review.locator('.unlock-confirm'), compare = review.locator('[data-part="mine-change"]');
    await expect(review.locator('.unlock-cancel')).toBeFocused();
    const rule = compare.locator('.mine-crew');
    await expect(rule).toContainText(best);
    await expect(compare).toContainText(noTeam[lang].stop);
    await expect(compare.locator('tbody tr').nth(0).locator('td')).toHaveText(['0 T', '0 T']);
    await outputs(review, 0);
    await wheelIn(glass, rule);
    await shot('01-no-crew');
    await page.keyboard.press('Escape');
    await expect(review).toHaveCount(0);

    // Keep the depot teams. This starter is below the population threshold
    // where the staffing curve changes, so the posted crew fixes the rate.
    // A day lasts 24 seconds here and people age: the limit can fall while the
    // number is typed. A fifth of the free workers stays out of each posting.
    const available = async () => Math.floor(Math.min(initial, Number(await crew.getAttribute('max'))) * 0.8);
    const rate = (workers: number) =>
      GENERIC_MINE.totalPerDay * industryEfficiency(workers / jobsOptimal('mine', GENERIC_MINE.level, STARTER_POP));
    const posted = await available();
    expect(posted).toBeGreaterThan(0);
    await staff(posted);
    let daily = rate(posted);
    await wheelTo(action);
    await press(action);
    await expect(review.getByRole('heading', { level: 2 })).toContainText(w.permanent);
    await expect(rule).toContainText(best);
    const rates = compare.locator('tbody tr').nth(0).locator('td');
    await expect(rates.first()).toHaveText('0 T');
    await near(rates.last(), daily);
    await expect(compare.locator('tbody tr').nth(1).locator('td')).toHaveText([people(posted, lang), people(posted, lang)]);
    await expect(compare.locator('tbody tr').last().locator('td').first()).toHaveText('0 T');
    await outputs(review, daily);
    await fits(glass);
    await wheelIn(glass, rule);
    await shot('02-before-after');
    await wheelIn(glass, compare.locator('tbody tr').nth(1));
    await shot('02-crew-and-yield');
    await page.keyboard.press('Escape');
    await expect(review).toHaveCount(0);
    await press(action);
    const name = (await review.locator('header small').textContent())!.split(' · ').at(-1)!.trim();
    const field = review.locator('.mine-confirmation input');
    await expect(review.locator('.unlock-bill li')).toHaveCount(Object.keys(GENERIC_MINE.cost).length);
    await wheelIn(glass, field);
    await press(field);
    await page.keyboard.type(name + 'x');
    await expect(confirm).toHaveAttribute('aria-disabled', 'true');
    await page.keyboard.press('Backspace');
    await expect(confirm).toHaveAttribute('aria-disabled', 'false');
    await shot('03-permanent');
    await press(confirm);
    await expect(review).toHaveCount(0);
    await expect(panel.getByTestId('works-account')).toHaveAttribute('data-state', 'running');
    await expect(action).toBeDisabled();
    await expect(panel.locator('.mine-refusal')).not.toBeEmpty();
    const stage = panel.locator('.site-stage strong');
    await expect(stage).toContainText(w.stages[0]!);
    await wheelTo(stage);
    await shot('04-grounds');
    await expect(stage).toContainText(w.stages[1]!, { timeout: 45_000 });
    await shot('05-structure');
    await expect(stage).toContainText(w.stages[2]!, { timeout: 45_000 });
    await shot('06-semi');
    // A crew at work lights the site before the mine itself runs (O5.35).
    await readMachine(true, '07-before-delivery');
    await expect(duty).toContainText(w.stages[2]!);
    await expect(duty).toContainText(w.running, { timeout: 65_000 });
    await expect(duty).toHaveAttribute('data-on', 'true');
    await expect(monitor).toContainText(w.mine);
    await shot('08-running');
    await page.waitForTimeout(1300);
    await shot('09-running-again');
    await press(monitor.locator('.work-shutter'));
    await expect(monitor).toHaveAttribute('data-motion', 'hold');
    await shot('10-still');
    await returnToPanel();
    await expect(panel.getByRole('button', { name: w.retool })).toHaveCount(0);
    await expect(action).toHaveCount(0);
    await outputs(panel, daily);
    await wheelTo(panel.locator('.mine-yield strong'));
    await shot('11-all-materials');
    await wheelTo(panel.locator('.mine-yield li').last());
    await shot('11-last-material');

    const alarm = page.locator('.site-alarm[data-state="no-team"]').filter({ hasText: w.mine });
    await staff(0);
    await outputs(panel, 0);
    await expect(panel.getByTestId('panel-stop')).toContainText(noTeam[lang].stop);
    await wheelTo(panel.locator('[data-action="assign-crew"]'));
    await shot('11-no-team');
    await readMachine(false, '11-stopped-drum');
    await returnToPanel();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(alarm).toContainText(noTeam[lang].stop);
    await shot('11-planet-alert');
    await press(alarm);
    await expect(crew).toBeFocused();
    await expect(crew).toBeInViewport();
    await expect(crew).toHaveValue('0');
    await shot('11-crew-from-alert');
    const returned = await available();
    expect(returned).toBeGreaterThan(0);
    await staff(returned);
    daily = rate(returned);
    await expect(alarm).toHaveCount(0);
    await outputs(panel, daily);
    await readMachine(true, '11-restarted');
    await returnToPanel();

    const tune = async (percent: number) => {
      const run = panel.getByRole('slider', { name: w.run, exact: true });
      await wheelTo(run);
      await press(run);
      await page.keyboard.press('Home');
      for (let n = 0; n < percent; n += 5) await page.keyboard.press('ArrowRight');
      await expect(run).toHaveValue(String(percent));
      const forecast = panel.locator('.shift-forecast');
      // The panel lists the materials. The forecast compares their total.
      await expect(forecast.locator('tbody tr')).toHaveCount(1);
      await expect(forecast.locator('tbody th')).toHaveText(mineWords[lang].perDay);
      await fits(forecast);
      if (percent === 50) {
        await near(forecast.locator('tbody tr td:nth-of-type(2)'), daily * percent / 100);
        await wheelTo(forecast.locator('tbody tr'));
        await shot('12-forecast');
      }
      if (percent === 0) {
        await expect(forecast.locator('tbody tr td:nth-of-type(2)')).toHaveText('0');
      }
      const apply = button(panel, w.apply);
      await wheelTo(apply);
      await press(apply);
      await expect(page.locator('.planet-notice')).toHaveText(w.saved);
      await outputs(panel, daily * percent / 100);
    };
    await tune(50);
    await tune(0);
    await readMachine(false, '13-paused');
    await returnToPanel();
    await page.keyboard.press('Escape');
    if (await panel.isVisible()) await press(button(panel, lang === 'fr' ? 'Fermer' : 'Close'));
    await expect(panel).toHaveCount(0);
    await shot('14-dark-planet');
    await press(page.getByRole('button', { name: w.stats, exact: true }));
    const stats = page.getByRole('dialog', { name: w.stats });
    const ledger = stats.getByTestId('net-production');
    await fits(ledger);
    for (const resource of BASIC_RESOURCES) {
      const row = ledger.locator(`.ledger-rows > li[data-resource="${resource}"]`);
      const key = row.locator('.ledger-row');
      await wheelIn(stats.locator('.hw-window__glass'), key);
      await press(key);
      const source = row.locator('[data-source="building"] .ledger-source');
      await expect(source).toContainText(w.mine);
      await expect(source).toContainText(resourceName(lang, resource));
      if (resource === 'ore') await shot('15-ledger');
      await press(key);
    }
    await fits(ledger);
    await page.keyboard.press('Escape');
    await expect(stats).toHaveCount(0);

    // From this world the first chapter now explains the separator.
    await press(button(nav, 'Codex'));
    const book = page.getByRole('dialog', { name: 'Codex', exact: true });
    await press(book.locator('.ls-codex-nav__item:not([aria-describedby])').first());
    const guide = book.locator('[data-part="generic-mine-guide"]');
    await expect(guide.locator('h3')).toHaveText(w.mine);
    await expect(guide).toContainText(String(GENERIC_MINE.totalPerDay));
    await expect(guide).toContainText(GENERIC_MINE.hours + ' h');
    await expect(guide).toContainText(w.permanent);
    await expect(guide).toContainText(best);
    await fits(guide);
    await wheelTo(guide.locator('p').first());
    await shot('16-codex');
    await wheelTo(guide.locator('p').last());
    await shot('16-codex-end');
    expect(errors).toEqual([]);
    await context.close();
  });
}
