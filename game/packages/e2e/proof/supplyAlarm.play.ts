/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** A new world at ×1 per visit. The captain can read both dates while
 * the pump is still running, then inspect the air and its local source. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { resourceName } from '@atg/shared';
import { stockUseLabels } from '../../client/src/i18n/stockUseLabels';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS } from './views';

const expect = assertion.configure({ timeout: 20_000 });
for (const [view, use] of VIEWS) {
  test.describe(view, () => {
    test.use({ ...use, contextOptions: { reducedMotion: 'reduce' } });
    for (const lang of LANGUAGES) {
      test(`Supply alarm ${view} ${lang} from login to oxygen sources`, async ({ page }, info) => {
        test.setTimeout(300_000);
        const keys = view === 'small', finger = view === 'phone', fr = lang === 'fr';
        const words = stockUseLabels[lang], oxygen = resourceName(lang, 'oxygen');
        const errors: string[] = [], orders: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        const press = async (control: Locator) => {
          await expect(control).toBeVisible();
          if (finger) return control.tap();
          if (!keys) return control.click();
          await tabTo(control);
          await page.keyboard.press('Enter');
        };
        const shot = async (step: string) => {
          await page.waitForTimeout(700);
          await page.screenshot({ path: info.outputPath(`${view}-${lang}-${step}.png`) });
        };
        const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
        await page.goto('/');
        const mail = page.getByLabel('E-mail', { exact: true });
        if (keys) await tabTo(mail);
        else await press(mail);
        await page.keyboard.type('demo@atg.local');
        await page.keyboard.press('Tab');
        await page.keyboard.type('demo-password-1');
        await page.keyboard.press('Enter');
        await expect(nav).toBeVisible({ timeout: 60_000 });
        await press(page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }));
        const radio = (name: string) => page.getByRole('radio', { name, exact: true });
        const language = radio(fr ? 'Français' : 'English');
        if (!keys) await press(language);
        else if (!await language.isChecked()) {
          await tabTo(radio(fr ? 'English' : 'Français'));
          await page.keyboard.press(fr ? 'ArrowDown' : 'ArrowUp');
        }
        await expect(language).toBeChecked();
        await page.keyboard.press('Escape');
        await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true })
          .getByRole('button', { name: 'Lume', exact: true }));
        await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
        await shot('1-world');
        page.on('request', r => {
          const path = new URL(r.url()).pathname;
          if (r.method() !== 'GET' && path.startsWith('/api/')) orders.push(r.method() + ' ' + path);
        });
        const title = fr ? 'Bilan planétaire' : 'Planet stats';
        await press(page.getByRole('button', { name: title, exact: true }));
        const stats = page.getByRole('dialog', { name: title, exact: true });
        const list = stats.getByTestId('survival-alarms'), water = list.locator('[data-supply="water"]');
        await expect(list.locator('li')).toHaveCount(1);
        await expect(water.locator('strong')).toHaveText(fr ? 'Eau' : 'Water');
        await expect(water.locator('time')).toContainText(fr ? /Reste 12 j/ : /12 d.*left/);
        const cause = water.getByRole('button', { name: new RegExp(oxygen) });
        await expect(cause).toContainText(fr ? /Oxygène · premier manque dans 9 j/ : /Oxygen runs out first in 9 d/);
        await expect(cause.locator('img')).toHaveAttribute('src', /resource-oxygen/);
        await expect(water).toBeInViewport({ ratio: .99 });
        await expect(cause).toBeInViewport({ ratio: .99 });
        const box = (await cause.boundingBox())!;
        expect(Math.round(Math.min(box.width, box.height))).toBeGreaterThanOrEqual(44);
        expect(await water.evaluate(row => row.scrollWidth <= row.clientWidth + 1)).toBe(true);
        await shot('2-water');
        await press(cause);
        const stock = page.getByRole('dialog', { name: fr ? 'Inspection des stocks' : 'Stock inspection', exact: true });
        await expect(stock.locator('.sample-name h3')).toHaveText(oxygen);
        const sources = stock.locator('[data-stock="sources"]');
        await expect(sources).toContainText(words.sources);
        await shot('3-oxygen');
        await press(sources);
        const board = page.getByRole('dialog', { name: words.sources + ' · ' + oxygen, exact: true });
        await expect(board).toBeVisible();
        await expect(board.locator('.uses-group h3').first()).toHaveText(words.sourceGroups.produce);
        const mine = board.locator('[data-use="building:mine"]');
        await expect(mine).toBeVisible();
        await expect(mine).toContainText(words.retool);
        await shot('4-sources');
        if (finger) await press(board.locator('.hw-key').first());
        else await page.keyboard.press('Escape');
        await expect(board).toHaveCount(0);
        await expect(sources).toBeFocused();
        if (finger) await press(stock.locator('.sample-head .sample-key'));
        else await page.keyboard.press('Escape');
        await expect(stock).toHaveCount(0);
        await expect(cause).toBeFocused();
        await expect(stats).toBeVisible();
        expect(orders).toEqual([]);
        expect(errors).toEqual([]);
      });
    }
  });
}
