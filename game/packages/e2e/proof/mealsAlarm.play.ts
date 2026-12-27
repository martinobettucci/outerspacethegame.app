/** @spec docs/BACKLOG.md#O5-27 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.150 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.150 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | docs/MANUAL_PLAN.md §10.111 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.129 | docs/MANUAL_PLAN.md §10.111 */
/**
 * The seeded captain reads the one alarm of its three foods, then the passage of
 * the Codex, from the home page, in both languages and on the three screens.
 * On a new atg_dev_proof_ database: migrate, seed, apply `mealsAlarm.sql`, then
 * play this file with TIME_SCALE=1.
 */
import { expect, test } from '@playwright/test';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const words = {
  en: { planets: 'Planets', stats: 'Planet stats', alarms: 'Survival alarms', meals: /Food ·/,
    state: 'Projected depletion', dry: 'Stock-out projected', stable: /Stable at current flow/, loss: /Total loss/,
    chapter: 'Efficiency & employment', passage: /An alarm says stable only when its reserve has no stock-out ahead/ },
  fr: { planets: 'Planètes', stats: 'Bilan planétaire', alarms: 'Alertes de survie', meals: /Nourriture ·/,
    state: 'Épuisement prévu', dry: 'Rupture prévue', stable: /Stable au rythme actuel/, loss: /Perte totale/,
    chapter: 'Salle des opérations', passage: /Une alarme ne dit stable que si aucune rupture de sa réserve n’est prévue/ },
};

for (const [view, use] of VIEWS) {
  for (const lang of LANGUAGES) {
    test.describe(`${view} ${lang}`, () => {
      test.use(use);
      test('one alarm counts the three foods and gives the day of the stock-out, and no « stable »', async ({ page }, info) => {
        const w = words[lang];
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        const shot = (name: string) => page.screenshot(
          { path: info.outputPath(`${name}-${view}-${lang}.jpeg`), type: 'jpeg', quality: 90 });

        await page.goto('/');
        await page.getByLabel('E-mail', { exact: true }).click();
        await page.keyboard.type('demo@atg.local');
        await page.getByLabel('Password', { exact: true }).click();
        await page.keyboard.type('demo-password-1');
        await page.keyboard.press('Enter');
        const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
        await expect(nav).toBeVisible({ timeout: 60_000 });
        if (lang === 'fr') {
          await page.getByRole('button', { name: 'Bridge settings' }).click();
          await page.getByRole('radio', { name: 'Français', exact: true }).click();
          await expect(nav).toHaveAccessibleName('Navigation principale');
          await page.keyboard.press('Escape');
        }
        await nav.getByRole('group', { name: w.planets, exact: true }).getByRole('button').first().click();
        await page.getByRole('button', { name: w.stats, exact: true }).click({ timeout: 90_000 });
        const stats = page.getByRole('dialog');
        const meals = stats.getByRole('region', { name: w.alarms }).getByRole('article').filter({ hasText: w.meals });
        await expect(meals).toContainText(w.state);
        await expect(meals).toContainText(w.dry);
        await expect(meals).not.toContainText(w.stable);
        await expect(meals).toContainText(w.loss);
        await expect(stats.getByRole('region', { name: w.alarms }).getByRole('article')).toHaveCount(2);
        await expect(meals).toHaveAttribute('data-tone', 'warning');
        await wheelTo(meals);
        await shot('1-alarm');
        await page.keyboard.press('Escape');

        await nav.getByRole('button', { name: 'Codex' }).click();
        const reader = page.getByRole('dialog', { name: 'Codex' });
        await reader.getByRole('button', { name: w.chapter }).click();
        const passage = reader.getByText(w.passage);
        // The wheel, as a captain reads, until the passage is in the middle.
        await expect(async () => {
          const box = (await passage.boundingBox())!, { width, height } = page.viewportSize()!;
          await page.mouse.move(width * 0.6, height * 0.6);
          if (Math.abs(box.y - height * 0.4) > 80) await page.mouse.wheel(0, Math.max(-400, Math.min(400, box.y - height * 0.4)));
          await expect(passage).toBeInViewport({ ratio: 0.99, timeout: 400 });
        }).toPass({ timeout: 40_000 });
        await shot('2-codex');
        expect(errors).toEqual([]);
      });
    });
  }
}
