/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @verifies docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openTab } from './shipTabs';
import { readTabs } from './statsTabs';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { wheelTo } from './wheelTo';

for (const [view, options] of VIEWS) {
  if (view === 'small') continue;
  test.describe(view, () => {
    test.use({ ...options, contextOptions: { reducedMotion: 'reduce' } });
    for (const lang of LANGUAGES) test(`Forged posts ${view} ${lang}`, async ({ page }, info) => {
      test.setTimeout(300_000);
      const fr = lang === 'fr', touch = view === 'phone';
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => {
        if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
      });
      const press = (key: Locator) => touch ? key.tap() : key.click();
      const button = (name: string | RegExp, root: Locator | Page = page) =>
        root.getByRole('button', { name, exact: typeof name === 'string' });
      const shot = async (name: string) => {
        await page.screenshot({ path: info.outputPath(`${view}-${lang}-${name}.jpeg`), type: 'jpeg', quality: 92 });
      };
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      const title = fr ? 'Bilan planétaire' : 'Planet stats';
      const stats = page.getByRole('dialog', { name: title, exact: true });
      const panel = page.getByRole('region', { name: fr ? 'Réglages du bâtiment' : 'Building settings' });
      const coolant = fr ? 'Eau de refroidissement' : 'Coolant water';
      const mark = fr ? /En veille/ : /On standby/;
      const visit = async () => {
        await press(button('Nacre', nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true })));
        await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
      };
      const industry = async () => {
        await press(button(title));
        await press(stats.getByRole('tab').nth(2));
        await expect(stats.getByTestId('industry')).toBeVisible();
      };
      const mine = stats.locator('[data-building="mine"]').first();
      const port = stats.locator('[data-building="spaceport"]');
      const open = async (row: Locator) => {
        await wheelIn(stats.locator('.hw-window__glass'), row);
        await press(row.getByRole('button'));
        await expect(panel).toBeVisible();
      };
      const close = async () => {
        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
      };
      const field = panel.locator('.production-workforce input');

      await page.goto('/');
      for (const [label, value] of [['E-mail', 'demo@atg.local'], ['Password', 'demo-password-1']] as const) {
        await press(page.getByLabel(label, { exact: true }));
        await page.keyboard.type(value);
      }
      await page.keyboard.press('Enter');
      await expect(nav).toBeVisible({ timeout: 60_000 });
      if (fr) {
        await press(button('Bridge settings'));
        await press(page.getByRole('radio', { name: 'Français', exact: true }));
        await expect(nav).toHaveAccessibleName('Navigation principale');
        await page.keyboard.press('Escape');
      }

      await visit();
      await industry();
      await expect(mine.locator('.industry-crew b')).toHaveText(/^1\s*k\s*\//);
      await expect(mine.locator('.industry-level')).toContainText(coolant);
      await expect(port.locator('.industry-level')).toContainText(fr ? 'Équipe' : 'Crew');
      await open(port);
      await expect(field).toHaveValue('0');
      await expect(field).toHaveAttribute('max', '2');
      await press(field);
      await page.keyboard.press('Control+a');
      await page.keyboard.type('1');
      const apply = button(fr ? 'Appliquer' : 'Apply', panel.locator('[data-block="shift"]'));
      await wheelTo(apply);
      await press(apply);
      await expect(panel.getByTestId('panel-stop')).toContainText(coolant);
      await close();

      for (const phase of ['dry', 'wet']) {
        const dry = phase === 'dry';
        await press(button(title));
        await readTabs(stats, press, name => shot(phase + '-' + name));
        await press(stats.getByRole('tab').nth(1));
        const jobs = stats.getByTestId('employers');
        await expect(jobs.locator('li')).toHaveCount(3);
        await expect(jobs.getByRole('img', { name: mark })).toHaveCount(dry ? 3 : 0);
        await expect(stats.locator('[data-part="standby"]')).toHaveCount(dry ? 1 : 0);
        await press(stats.getByRole('tab').nth(2));
        await expect(stats.locator('.industry-crew [data-standby]')).toHaveCount(dry ? 5 : 0);
        if (!dry) await expect(mine.locator('.industry-level b')).not.toHaveText(/^0\s*%$/);
        for (const [name, row] of [['mine', mine], ['port', port]] as const) {
          if (name === 'port') await industry();
          await expect(row.locator('.industry-crew b')).toHaveText(/^1\s*k\s*\//);
          await open(row);
          await expect(field).toHaveValue('1');
          if (dry) await expect(panel.getByTestId('panel-stop')).toContainText(coolant);
          else await expect(panel).not.toContainText(coolant);
          await expect(panel.locator('[data-standby]')).toHaveCount(dry ? 1 : 0);
          await shot(phase + '-' + name);
          await wheelTo(field);
          await shot(phase + '-' + name + '-crew');
          await close();
        }
        if (!dry) break;

        await press(button(fr ? 'Flotte' : 'Fleet', nav));
        const fleet = page.getByRole('complementary', { name: fr ? 'Liste des vaisseaux' : 'Fleet roster' });
        await press(button(/First hauler|Premier cargo/, fleet));
        await press(button(fr ? 'Commander le vaisseau' : 'Command ship'));
        const helm = page.getByRole('complementary', { name: /^(First hauler|Premier cargo)$/ });
        await openTab(helm, 'Flight', { press: touch ? 'tap' : 'click' });
        const hullKey = button(fr ? /^Examiner la coque/ : /^Open hull/, helm);
        await wheelTo(hullKey);
        await press(hullKey);
        const hull = page.getByRole('dialog', { name: fr ? /^Examiner la coque/ : /^Open hull/ });
        await press(button(fr ? /\beau\b/i : /\bwater\b/i, hull).first());
        const meter = hull.getByRole('region', { name: fr ? 'Transfert à quai' : 'Quayside transfer' });
        const all = button(fr ? /^Tout / : /^All /, meter);
        await wheelTo(all);
        await press(all);
        await press(button(fr ? /^Décharger 3 T/ : /^Unload 3 T/, meter));
        await expect(meter.getByRole('status')).toContainText(fr ? 'Déchargé' : 'Unloaded', { timeout: 25_000 });
        await shot('delivery');
        await press(button(fr ? 'Fermer la coque' : 'Close hull', hull));
        await expect(hull).toBeHidden();
        await visit();
      }
      expect(errors).toEqual([]);
    });
  });
}
