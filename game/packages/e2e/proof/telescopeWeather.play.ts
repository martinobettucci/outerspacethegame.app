/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @verifies docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
import { expect, test, type Locator } from '@playwright/test';
import { SKY_DAY, WEATHER_TELESCOPE_LEVEL } from '@atg/shared';
import { collectClipping } from '../tests/clipping';
import { shot } from './channelSteps';
import { LANGUAGES, VIEWS } from './views';

for (const [view, options] of VIEWS) test.describe(view + ' telescope weather', () => {
  test.use(options);
  for (const lang of LANGUAGES) for (const observer of [true, false]) {
    const target = observer ? 'Meridian' : 'Daybreak';
    test(`${lang} reads the chart of ${target}`, async ({ page }, info) => {
      test.setTimeout(150_000);
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      const fr = lang === 'fr', tag = `${view}-${lang}-${target}`;
      const press = (key: Locator) => view === 'phone' ? key.tap() : key.click();
      await page.goto('/');
      await press(page.getByLabel('E-mail', { exact: true }));
      await page.keyboard.type(observer ? 'demo@atg.local' : 'neighbor@atg.local');
      await page.keyboard.press('Tab');
      await page.keyboard.type(observer ? 'demo-password-1' : 'demo-password-2');
      await page.keyboard.press('Enter');
      await expect(page.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60_000 });
      await press(page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }));
      await press(page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true }));
      await page.keyboard.press('Escape');

      const index = page.getByRole('combobox', { name: fr ? 'Contacts galactiques' : 'Galaxy contact index', exact: true });
      await expect(index.getByRole('option', { name: target, exact: true })).toHaveCount(1);
      const steps = (await index.getByRole('option').allTextContents()).findIndex(label => label.trim() === target);
      expect(steps).toBeGreaterThan(0);
      await index.click();
      await page.keyboard.press('Home');
      for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      const card = page.getByRole('complementary', { name: target, exact: true });
      const name = fr ? 'Bulletin météo' : 'Weather bulletin';
      const key = card.getByRole('button', { name, exact: true });
      await expect(card).toBeVisible();
      if (!observer) {
        const hint = card.getByText(fr ? `Un télescope de niveau ${WEATHER_TELESCOPE_LEVEL} donne ici les prévisions météo.`
          : `A level ${WEATHER_TELESCOPE_LEVEL} telescope shows the weather forecast here.`, { exact: true });
        await expect(hint).toBeInViewport();
        await expect(key).toHaveCount(0);
        await shot(page, info, tag + '-hint');
      } else {
        await expect(key).toBeInViewport();
        await shot(page, info, tag + '-card');
        await press(key);
        const panel = page.getByRole('dialog', { name, exact: true });
        await expect(panel).toBeInViewport({ ratio: 0.99 });
        await expect(panel).toContainText(target);
        await expect(panel.locator('.sky-now strong')).toHaveText(/\d\d:\d\d/);
        await expect(panel.locator('.sky-crossings')).toContainText(fr ? 'Demain' : 'Tomorrow');
        await expect(panel.locator('.sky-sun')).toContainText(fr ? 'Durée du jour' : 'Hours of sun');
        await expect(panel.locator('.sky-spell-rate')).toHaveCount(0);
        expect(await panel.evaluate(collectClipping)).toEqual([]);
        await shot(page, info, tag + '-bulletin');
        await expect(panel.getByRole('button', { name: /^Codex/ })).toBeFocused();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await expect(panel.locator('.hw-window__glass')).toBeFocused();
        await page.keyboard.press('End');
        await expect(panel.locator('.sky-spells li').last()).toBeInViewport();
        await expect(panel.locator('.sky-forecast')).toContainText(fr
          ? `${SKY_DAY.hours} prochaines heures de jeu` : `${SKY_DAY.hours} game hours`);
        await shot(page, info, tag + '-forecast');
        await page.keyboard.press('Escape');
        await expect(key).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(panel.locator('.sky-now')).toBeVisible();
        await press(panel.getByRole('button', { name: fr ? 'Fermer le bulletin météo' : 'Close the weather bulletin' }));
        await expect(panel).toHaveCount(0);
        await expect(key).toBeFocused();
      }
      expect(errors).toEqual([]);
    });
  }
});
