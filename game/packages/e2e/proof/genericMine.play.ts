/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §19 */
/** prepareCareer.ts seam at TIME_SCALE=3600. One title per fresh history.
 * Compare a dry seam with the separator. Keep the construction time at its base value. */
import { BASIC_RESOURCES, GENERIC_MINE, resourceName } from '@atg/shared';
import { ledgerLabels } from '../../client/src/i18n/ledgerLabels';
import { powerLabels } from '../../client/src/i18n/powerLabels';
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
    mine: mineWords.en.name, permanent: 'permanent', stages: ['Groundworks', 'Structure', 'Semi-finished'],
    machine: 'Machinery', separator: 'Rotary separator', zoomOut: 'Zoom out', run: 'Run at',
    apply: 'Apply', saved: 'Settings applied.', stats: 'Planet stats', retool: /^Retool/, running: 'Running',
  },
  fr: {
    planets: 'Planètes', panel: 'Réglages du bâtiment', inspect: 'Inspecter le site', back: 'Retour au bâtiment',
    mine: mineWords.fr.name, permanent: 'définitive', stages: ['Terrassement', 'Structure', 'Semi-fini'],
    machine: 'Machines', separator: 'Séparateur rotatif', zoomOut: 'Dézoomer', run: 'Régime',
    apply: 'Appliquer', saved: 'Réglages appliqués.', stats: 'Bilan planétaire', retool: /^Changer d’outillage/, running: 'En service',
  },
};

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Autonomous Generic Mine on a dry seam · ${size} ${lang}`, async ({ browser }, info) => {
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
    // The funded world has room in store. A partial return cannot pass for full production.
    const daily = GENERIC_MINE.totalPerDay;
    const valueOf = (text: string) => Number(text.replace(/[^\d.,]/g, '').replace(',', '.'));
    const exactRate = (value: Locator, expected: number) =>
      expect.poll(async () => valueOf(await value.innerText())).toBe(expected);
    const noPosts = async () => {
      await expect(panel.locator('.production-workforce, .crew-slider, [data-action="assign-crew"]')).toHaveCount(0);
      await expect(panel.locator('[data-block=effects] .about-levels, [data-block=effects] .about-limit')).toHaveCount(0);
      await expect(panel).not.toContainText(noTeam[lang].stop);
      await expect(page.locator('.site-alarm[data-state="no-team"]').filter({ hasText: w.mine })).toHaveCount(0);
    };
    const outputs = async (scope: Locator, total: number) => {
      const section = scope.locator('.mine-yield'), list = section.locator('li');
      await expect(list).toHaveCount(BASIC_RESOURCES.length);
      for (const good of BASIC_RESOURCES) await expect(section).toContainText(resourceName(lang, good));
      await expect.poll(async () => (await section.locator('li b').allTextContents()).map(valueOf))
        .toEqual(BASIC_RESOURCES.map(() => total / BASIC_RESOURCES.length));
      if (scope === panel) await exactRate(section.locator('p b'), total);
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
    const canvas = page.getByTestId('planet-canvas').locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 60_000 });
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
    const area = (await canvas.boundingBox())!;
    const position = { x: box.x + box.width / 2 - area.x, y: box.y + box.height / 2 - area.y };
    if (size === 'phone') await canvas.tap({ position });
    else await canvas.click({ position });
    await openBlock(panel, 'generic', press);
    const action = panel.getByTestId('generic-mine-review');
    await expect(action).toBeEnabled();
    await wheelTo(action);
    await fits(panel);
    await shot('01-choice');
    const review = page.getByTestId('spend-review'), glass = review.locator('.unlock-body');
    await press(action);
    const confirm = review.locator('.unlock-confirm'), compare = review.locator('[data-part="mine-change"]');
    await expect(review.locator('.unlock-cancel')).toBeFocused();
    await expect(review.getByRole('heading', { level: 2 })).toHaveText(mineWords[lang].title);
    await expect(compare.locator('.mine-crew')).toHaveCount(0);
    await expect(compare).not.toContainText(noTeam[lang].stop);
    const rows = compare.locator('tbody tr');
    await expect(rows).toHaveCount(3);
    await expect(rows.first().locator('td').first()).toHaveText('0 T');
    await exactRate(rows.first().locator('td').last(), daily);
    await expect(rows.nth(1).locator('td').first()).toHaveText(/[1-9]/);
    await expect(rows.nth(1).locator('td').last()).toHaveText(mineWords[lang].released);
    await expect(rows.last().locator('td').first()).toHaveText('0 T');
    await outputs(review, daily);
    await fits(glass);
    await wheelIn(glass, rows.nth(1));
    await shot('02-before-after');
    await wheelIn(glass, compare.locator('.mine-yield li').last());
    await shot('02-materials');
    await page.keyboard.press('Escape');
    await expect(review).toHaveCount(0);
    await press(action);
    const field = review.getByRole('checkbox', { name: lang === 'fr' ? 'Je confirme ce choix' : 'I confirm this choice' });
    await expect(review.locator('.unlock-bill li')).toHaveCount(Object.keys(GENERIC_MINE.cost).length);
    await wheelIn(glass, field);
    await expect(confirm).toHaveAttribute('aria-disabled', 'true');
    await press(field);
    await expect(confirm).toHaveAttribute('aria-disabled', 'false');
    await shot('03-permanent');
    await press(confirm);
    await expect(review).toHaveCount(0);
    await expect(panel.getByTestId('works-account')).toHaveAttribute('data-state', 'running');
    await expect(action).toHaveCount(0);
    await expect(panel).toContainText(w.mine);
    await expect(panel.locator('.production-workforce')).toHaveCount(0);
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

    await noPosts();
    await expect(panel.locator('.shift-forecast')).toHaveCount(0);

    // From the production panel the guide opens directly at its own heading.
    const book = page.getByRole('dialog', { name: 'Codex', exact: true });
    const guide = book.locator('[data-part="generic-mine-guide"]');
    const help = panel.locator('[data-help="separator"]');
    await expect(panel.locator('[data-help="shift"]')).toHaveCount(0);
    await wheelTo(help);
    await press(help);
    await expect(guide.locator('h3')).toHaveText(w.mine);
    await expect(guide.locator('h3')).toBeFocused();
    await shot('11-production-help');
    await press(button(book, lang === 'fr' ? 'Fermer le Codex' : 'Close the Codex'));
    await expect(book).toHaveCount(0);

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
        await exactRate(forecast.locator('tbody tr td').first(), daily * percent / 100);
        await wheelTo(forecast.locator('tbody tr'));
        await shot('12-forecast');
      }
      if (percent === 0) {
        await exactRate(forecast.locator('tbody tr td').first(), 0);
      }
      const apply = button(panel, w.apply);
      await wheelTo(apply);
      await press(apply);
      await expect(page.locator('.planet-notice')).toHaveText(w.saved);
      await outputs(panel, daily * percent / 100);
      await noPosts();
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
    const tab = async (label: string) => {
      const key = stats.getByRole('tab', { name: label, exact: true });
      await wheelIn(stats.locator('.hw-window__glass'), key);
      await press(key);
      await expect(key).toHaveAttribute('aria-selected', 'true');
    };
    await tab(ledgerLabels[lang].tab.industry);
    const row = stats.locator('.industry-row').filter({ hasText: w.mine });
    await expect(row.locator('.industry-crew')).toContainText(powerLabels[lang].alone);
    await expect(row).not.toContainText(noTeam[lang].stop);
    await wheelIn(stats.locator('.hw-window__glass'), row);
    await fits(row);
    await shot('15-industry');
    await tab(ledgerLabels[lang].tab.work);
    await expect(stats.getByRole('tabpanel')).not.toContainText(w.mine);
    await shot('15-work');
    await page.keyboard.press('Escape');
    await expect(stats).toHaveCount(0);

    // From this world the first chapter now explains the separator.
    await press(button(nav, 'Codex'));
    await press(book.locator('.ls-codex-nav__item:not([aria-describedby])').first());
    await expect(guide.locator('h3')).toHaveText(w.mine);
    await expect(guide).toContainText(String(GENERIC_MINE.totalPerDay));
    await expect(guide).toContainText(GENERIC_MINE.hours + ' h');
    await expect(guide).toContainText(w.permanent);
    await expect(guide).toContainText(lang === 'fr' ? 'l’équipe se libère' : 'crew becomes free');
    await expect(guide).toContainText(lang === 'fr' ? 'fonctionne seule' : 'runs on its own');
    await fits(guide);
    await wheelTo(guide.locator('p').first());
    await shot('16-codex');
    await wheelTo(guide.locator('p').last());
    await shot('16-codex-end');
    expect(errors).toEqual([]);
    await context.close();
  });
}
