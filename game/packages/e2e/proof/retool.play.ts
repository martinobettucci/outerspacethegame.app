/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** @verifies docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** prepareCareer.ts retool, ×900. One fresh world per language and view.
 * The first change leaves 96 real seconds for the second order. */
import { expect as check, test, type Locator } from '@playwright/test';
import { aboard, button } from './channelSteps';
import { VIEWS, LANGUAGES, wheelIn } from './views';
import { wheelTo } from './wheelTo';
import { blockOf, openBlock } from '../tests/panelBlocks';

const expect = check.configure({ timeout: 25_000 });
for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  if (size === 'small') continue;
  test(`two mines share one instant change · ${size} ${lang}`, async ({ browser }, info) => {
    test.setTimeout(300_000);
    const context = await browser.newContext({ ...options, baseURL: info.project.use.baseURL });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    const say = (en: string, fr: string) => lang === 'fr' ? fr : en;
    const press = (key: Locator) => size === 'phone' ? key.tap() : key.click();
    const shot = (name: string) => page.screenshot({
      path: info.outputPath(`${size}-${lang}-${name}.jpeg`), type: 'jpeg', quality: 94,
    });
    const panel = page.getByRole('region', { name: say('Building settings', 'Réglages du bâtiment'), exact: true });
    const retool = button(panel, say('Retool', 'Changer d’outillage'));
    const review = page.getByTestId('spend-review');
    const notice = page.locator('.planet-notice');
    const timer = blockOf(panel, 'works').getByRole('timer');
    const route = panel.locator('.panel-product');
    const open = async (tile: number) => {
      const plot = page.locator('.planet-tile-keyboard-target').and(button(page, new RegExp('^\\S+ ' + tile + ' —')));
      await expect(plot).toHaveAttribute('data-occupied', 'true');
      for (let i = 0; i < 120 && !(await plot.and(page.locator(':focus')).count()); i++)
        await page.keyboard.press('Tab');
      await expect(plot).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(panel).toBeVisible();
    };
    const choose = async (good: RegExp) => {
      await openBlock(panel, 'change', press);
      await wheelTo(retool);
      await press(retool);
      const list = page.locator('.ls-recipe-list');
      const recipe = button(list, good);
      await expect(recipe).toHaveCount(1);
      await wheelIn(list, recipe);
      await press(recipe);
      await expect(review).toBeVisible();
      expect(await review.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    };
    const sign = async () => {
      await press(review.locator('.unlock-confirm'));
      await expect(review).toHaveCount(0);
    };
    const inspect = async (running: boolean) => {
      const key = button(panel, say('Inspect site', 'Inspecter le site'));
      await wheelTo(key);
      await press(key);
      const monitor = page.locator('.work-monitor');
      await expect(monitor.locator('.work-frame')).toHaveAttribute('data-signal', 'on');
      await expect(monitor.locator('.work-duty')).toHaveAttribute('data-on', String(running));
      await press(button(monitor, say('Machinery', 'Machines')));
      await shot(running ? '07-running' : '05-still');
      await press(button(monitor, say('Return to building', 'Retour au bâtiment')));
      await expect(monitor).toHaveCount(0);
    };

    try {
      await aboard(page, 'forge-crew');
      if (lang === 'fr') {
        await press(button(page, 'Bridge settings'));
        await press(page.getByRole('radio', { name: 'Français', exact: true }));
        await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
        await page.keyboard.press('Escape');
      }
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      await press(nav.getByRole('group', { name: say('Planets', 'Planètes'), exact: true }).getByRole('button').first());
      await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
      await open(4);
      await choose(/silicon|silicium/i);
      const stop = say('this building does not work', 'le bâtiment ne fonctionne pas');
      await expect(review).toContainText(say('At once', 'Immédiatement'));
      await expect(review).toContainText(say('personal ship on the ground', 'vaisseau personnel au sol'));
      await expect(review).toContainText(say('24 game hours', '24 heures de jeu'));
      await expect(review).not.toContainText(stop);
      await shot('01-free');
      await sign();
      await expect(notice).toContainText(say('instant retool', 'Changement d’outillage immédiat'));
      await expect(route).toContainText(/silicon|silicium/i);
      await expect(timer).toHaveCount(0);
      await wheelTo(route);
      await shot('02-changed');
      await page.keyboard.press('Escape');
      if (await panel.isVisible()) await press(button(panel, say('Close', 'Fermer')));
      await expect(panel).toHaveCount(0);
      await open(5);
      await choose(/lithium/i);
      await expect(review).toContainText(stop);
      await expect(review).toContainText(say('18 h in game · 1 min 12 s real time', '18 h en jeu · 1 min 12 s en temps réel'));
      const next = review.getByText(/Next instant change|Prochain changement immédiat/);
      await expect(next).toContainText(say('real time', 'en temps réel'));
      await wheelIn(review.locator('.unlock-body'), next);
      await shot('03-timed');
      await sign();
      await expect(notice).toContainText(say('production paused', 'Production interrompue'));
      await expect(timer).toHaveAttribute('data-state', 'active');
      await expect(timer).toContainText(/lithium/i);
      await expect(timer).toContainText(say('in game', 'en jeu'));
      // What it made waits, closed, until the timer ends.
      await expect(blockOf(panel, 'make')).not.toHaveAttribute('open', '');
      await expect(panel.locator('.shift-forecast')).toHaveCount(0);
      await expect(route).toHaveCount(0);
      await expect(retool).toHaveCount(0);
      await wheelTo(timer);
      await shot('04-stopped');
      await inspect(false);
      await expect(timer).toHaveCount(0, { timeout: 105_000 });
      await expect(route).toContainText(/lithium/i);
      await expect(retool).toBeEnabled();
      await wheelTo(route);
      await shot('06-delivered');
      await inspect(true);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}
