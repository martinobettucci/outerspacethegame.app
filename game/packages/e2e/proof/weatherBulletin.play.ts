/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.95, 14.145, 14.151 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/MANUAL_PLAN.md §10.125 */
/** Local weather career, TIME_SCALE=4. Two ordinary worlds at the shortest
 * and longest days. Read in both languages on each of the three screens. */
import { expect, test, type Locator } from '@playwright/test';
import { collectClipping } from '../tests/clipping';
import { shot } from './channelSteps';
import { LANGUAGES, VIEWS } from './views';

const days = [
  { percent: 10, sun: /2\s+h\s+24\s+min/, dawn: '10:48', sunset: '13:12' },
  { percent: 90, sun: /21\s+h\s+36\s+min/, dawn: '01:12', sunset: '22:48' },
] as const;

for (const [view, options] of VIEWS) test.describe(view + ' sky', () => {
  test.use(options);
  const press = (key: Locator) => view === 'phone' ? key.tap() : key.click();
  for (const lang of LANGUAGES) for (const day of days) {
    test(`${lang} reads the bulletin for ${day.percent}% daylight`, async ({ page }, info) => {
      const fr = lang === 'fr', tag = `${view}-${lang}-${day.percent}`;
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('/');
      await press(page.getByLabel('E-mail', { exact: true }));
      await page.keyboard.type(`weather-${day.percent}@atg.local`);
      await page.keyboard.press('Tab');
      await page.keyboard.type('OrbitStage-47');
      await page.keyboard.press('Enter');
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      await expect(nav).toBeVisible({ timeout: 60_000 });
      await press(page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }));
      await press(page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true }));
      await expect(nav).toHaveAccessibleName(fr ? 'Navigation principale' : 'Main');
      await page.keyboard.press('Escape');
      await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
      await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
      const key = page.getByRole('button', { name: fr ? /^Heure locale .*Ouvrir le bulletin météo/ : /^Local hour .*Open the weather bulletin/ });
      await expect(key).toBeVisible({ timeout: 30_000 });
      await expect(key).toHaveAttribute('aria-expanded', 'false');
      expect(await page.locator('.planet-stage').evaluate(collectClipping)).toEqual([]);
      await shot(page, info, tag + '-world');

      await press(key);
      const panel = page.getByRole('dialog', { name: fr ? 'Bulletin météo' : 'Weather bulletin', exact: true });
      const help = panel.getByRole('button', { name: /^Codex/ });
      const quit = panel.getByRole('button', { name: fr ? 'Fermer le bulletin météo' : 'Close the weather bulletin' });
      await expect(panel).toBeVisible();
      await expect(panel).toBeInViewport({ ratio: 0.99 });
      await expect(help).toBeFocused();
      await expect(panel.locator('.sky-sun')).toContainText(day.sun, { timeout: 20_000 });
      for (const label of fr ? ['Aujourd’hui', 'Demain'] : ['Today', 'Tomorrow']) {
        const row = panel.getByRole('row').filter({ hasText: label });
        await expect(row).toContainText(day.dawn);
        await expect(row).toContainText(day.sunset);
      }
      await expect(panel.locator('.sky-crossings')).toContainText(fr ? 'en temps réel' : 'real time');
      const minute = (hour: string) => Number(hour.slice(0, 2)) * 60 + Number(hour.slice(3));
      // The header and the open bulletin may receive a change on successive polls.
      await expect.poll(async () => {
        const local = await key.locator('b').innerText();
        const gap = Math.abs(minute(local) - minute(await panel.locator('.sky-now strong').innerText()));
        const weather = await key.locator('small').innerText();
        return Math.min(gap, 1440 - gap) <= 10 && await panel.locator('.sky-now b').innerText() === weather;
      }, { timeout: 20_000 }).toBe(true);
      await expect(panel.locator('.sky-now span')).toContainText(fr ? /Vent/ : /wind|Gale/i);
      const glass = panel.locator('.hw-window__glass');
      expect(await glass.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
      expect(await panel.evaluate(collectClipping)).toEqual([]);
      await shot(page, info, tag + '-bulletin');

      // Tab from the help key to the latch, then to the one scrollable glass.
      await page.keyboard.press('Tab');
      await expect(quit).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(glass).toBeFocused();
      await page.keyboard.press('End');
      const strip = panel.locator('.sky-strip__light');
      await expect(strip).toBeInViewport({ ratio: 0.95 });
      const share = await strip.evaluate((e) => {
        const widths = [...e.querySelectorAll('[data-day=true]')].map((p) => p.getBoundingClientRect().width);
        return widths.reduce((a, b) => a + b, 0) * 100 / e.getBoundingClientRect().width;
      });
      expect(share).toBeCloseTo(day.percent, 1);
      await expect(panel.locator('.sky-forecast')).toContainText(fr ? '24 prochaines heures de jeu' : '24 game hours');
      await expect(panel.locator('.sky-spells li').last()).toBeInViewport();
      await shot(page, info, tag + '-strip');

      await press(help);
      const passage = page.locator('[data-passage=sky]');
      await expect(passage).toBeInViewport({ timeout: 20_000 });
      await expect(passage).toHaveText(fr ? 'Heure et météo d’un monde' : 'Hour and weather of a world');
      await shot(page, info, tag + '-manual');
      await page.keyboard.press('Escape');
      await expect(help).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(glass).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(help).toBeFocused();
      await press(quit);
      await expect(panel).toHaveCount(0);
      await expect(key).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(panel.locator('.sky-sun')).toContainText(day.sun);
      await page.keyboard.press('Escape');
      await expect(panel).toHaveCount(0);
      await expect(key).toBeFocused();
      expect(errors).toEqual([]);
    });
  }
});
