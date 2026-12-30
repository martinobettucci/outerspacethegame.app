/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | docs/MANUAL_PLAN.md §10.111 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/BACKLOG.md#O1-77 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.129 | docs/MANUAL_PLAN.md §10.111 */
/**
 * The seeded captain reads the alarms of the oxygen and of the food, then the
 * passage of the Codex, from the home page, in both languages and on the three
 * screens. On a new atg_dev_proof_ database: migrate, seed, apply
 * `reserveAlarm.sql`, then play this file with TIME_SCALE=1.
 */
import { expect, test } from '@playwright/test';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const words = {
  en: { planets: 'Planets', stats: 'Planet stats', empty: 'None left', left: / left$/, loss: /Humans, Vess · die at once/, spared: 'Nobody is lost',
    chapter: 'Efficiency & employment', passage: /If deliveries still cover the ration when a store runs dry, no one dies/ },
  fr: { planets: 'Planètes', stats: 'Bilan planétaire', empty: 'Réserve vide', left: /^Reste /, loss: /Humains, Vess · mort immédiate/, spared: 'Personne n’en meurt',
    chapter: 'Salle des opérations', passage: /Si les arrivages couvrent encore les rations quand le stock se vide, personne ne meurt/ },
};

for (const [view, use] of VIEWS) {
  for (const lang of LANGUAGES) {
    test.describe(`${view} ${lang}`, () => {
      test.use(use);
      test('the empty oxygen and the falling food store each have their line', async ({ page }, info) => {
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
        const stats = page.getByRole('dialog', { name: w.stats, exact: true });
        const open = async (world: string) => {
          await nav.getByRole('group', { name: w.planets, exact: true })
            .getByRole('button', { name: world, exact: true }).click();
          await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 90_000 });
          await page.getByRole('button', { name: w.stats, exact: true }).click();
          await expect(stats.getByRole('heading', { name: new RegExp(world) })).toBeVisible();
        };
        await open('Silex');
        const alarm = (supply: string) => stats.getByTestId('survival-alarms').locator(`[data-supply="${supply}"]`);
        // No air in store and none made: the loss is now.
        const oxygen = alarm('oxygen');
        await expect(oxygen).toHaveAttribute('data-tone', 'danger');
        await expect(oxygen).toContainText(w.empty);
        await expect(oxygen).toContainText(w.loss);
        await expect(alarm('food')).toHaveCount(0);
        await shot('1-air');
        await page.keyboard.press('Escape');
        await expect(stats).toHaveCount(0);
        await open('Prairie');
        await expect(alarm('oxygen')).toHaveCount(0);
        // The store falls under the crew above while the farm still feeds the residents.
        const food = alarm('food');
        await expect(food).toHaveAttribute('data-tone', 'warning');
        await expect(food.locator('time')).toHaveText(w.left);
        await expect(food).toContainText(w.spared);
        await wheelTo(food);
        await shot('2-food');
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
        await shot('3-codex');
        expect(errors).toEqual([]);
      });
    });
  }
}
