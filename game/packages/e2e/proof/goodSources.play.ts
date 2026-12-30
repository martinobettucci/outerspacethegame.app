/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @verifies docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** A new local seed for each visit at normal speed. onePanel.sql gives the
 * colony a mine and a smelter. goodSources.sql adds the arc furnace study.
 * Follow the sources of two stocks without giving an order. */
import { resourceName } from '@atg/shared';
import { expect as assertion, test, type Locator } from '@playwright/test';
import { term } from '../../client/src/i18n/catalogue';
import { stockUseLabels } from '../../client/src/i18n/stockUseLabels';
import { collectClipping } from '../tests/clipping';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS } from './views';

const frames = [['desk', { viewport: { width: 1280, height: 800 } }], ...VIEWS] as const;
const expect = assertion.configure({ timeout: 20_000 });
type Good = 'ore' | 'steel_l';

for (const [view, use] of frames) {
  test.describe(view, () => {
    test.use(use);
    for (const lang of LANGUAGES) {
      test(`from the stock to its sources, ${view} ${lang}`, async ({ page }, info) => {
        test.setTimeout(420_000);
        page.setDefaultTimeout(45_000);
        const keys = view === 'small', finger = view === 'phone', fr = lang === 'fr';
        const words = stockUseLabels[lang];
        const errors: string[] = [], orders: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        const press = async (control: Locator) => {
          await expect(control).toBeAttached({ timeout: 45_000 });
          if (finger) return control.tap();
          if (!keys) return control.click();
          await tabTo(control);
          await page.keyboard.press('Enter');
        };
        const pictures = new Set<string>();
        const shot = async (name: string) => {
          if (pictures.has(name)) return;
          pictures.add(name);
          await page.waitForTimeout(700);
          await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
        };
        const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
        const stock = page.getByRole('dialog', { name: fr ? 'Inspection des stocks' : 'Stock inspection', exact: true });
        const sources = stock.locator('[data-stock="sources"]'), spend = stock.locator('[data-stock="uses"]');
        const board = page.getByRole('dialog', { name: new RegExp('^' + words.sources + ' · ') });
        const panel = page.getByRole('region', { name: fr ? 'Réglages du bâtiment' : 'Building settings', exact: true });
        const cell = (good: Good) => page.locator('.cmd-resource-deck .cmd-resource-cell[data-resource="' + good + '"]');
        const tile = (id: string) => board.locator('[data-use="' + id + '"]');
        const back = async (cross: Locator) => {
          if (finger) await press(cross);
          else await page.keyboard.press('Escape');
        };

        // Tab reaches the active radio. The arrow switches languages without a pointer.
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
        const tongue = page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true });
        if (!keys) await press(tongue);
        else if (!await tongue.isChecked()) {
          await tabTo(page.getByRole('radio', { name: fr ? 'English' : 'Français', exact: true }));
          await page.keyboard.press('ArrowRight');
        }
        await expect(tongue).toBeChecked();
        await page.keyboard.press('Escape');
        await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
        await expect(cell('ore')).toBeAttached({ timeout: 60_000 });
        page.on('request', (r) => {
          const path = new URL(r.url()).pathname;
          if (r.method() !== 'GET' && path.startsWith('/api/')) orders.push(r.method() + ' ' + path);
        });

        const open = async (good: Good) => {
          await press(cell(good));
          await expect(stock).toBeVisible();
          await expect(stock.locator('.sample-name h3')).toHaveText(resourceName(lang, good));
          await expect(sources).toContainText(words.sources);
          await expect(spend).toContainText(words.block);
          for (const key of [sources, spend]) {
            await expect(key).toBeInViewport({ ratio: 1 });
            await expect(key.locator('b')).toHaveText(/^[1-9]\d*$/);
          }
          if (finger) {
            await expect(stock.locator('.sample-housing')).toBeInViewport({ ratio: 1 });
            expect(await stock.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight + 1)).toBe(true);
          }
          await shot(good + '-stock');
          expect(await stock.evaluate(collectClipping)).toEqual([]);
          const count = Number(await sources.locator('b').textContent());
          await press(sources);
          await expect(board).toHaveAccessibleName(words.sources + ' · ' + resourceName(lang, good));
          await expect(board.locator('.uses-tile')).toHaveCount(count);
          await expect(board.locator('[data-resource-picture]')).toHaveCount(1);
          const titles = await board.locator('.uses-group h3').allTextContents();
          expect(titles).toEqual(Object.values(words.sourceGroups).filter((name) => titles.includes(name)));
          expect(titles[0]).toBe(words.sourceGroups.produce);
          if (good === 'steel_l') expect(titles).toEqual(expect.arrayContaining([
            words.sourceGroups.ship, words.sourceGroups.locked,
          ]));
          await shot(good + '-sources');
          expect(await board.evaluate(collectClipping)).toEqual([]);
        };
        const follow = async (id: string, mark: string) => {
          await press(tile(id));
          await expect(board).toHaveCount(0);
          await expect(stock).toHaveCount(0);
          const target = page.locator('[data-use-target="' + mark + '"]');
          const held = target.and(page.locator(':focus')).or(target.locator('[data-use-key]:focus'));
          await expect(held).toHaveCount(1);
          await expect(held).toBeInViewport();
          if (!mark.startsWith('tech:')) await expect(target.locator('[data-use-key]')).toBeFocused();
          await shot(id.replace(':', '-'));
          expect(orders).toEqual([]);
        };
        const closePanel = async () => {
          await back(panel.locator('.ls-inspector-header > button.ls-icon-button'));
          await expect(panel).toHaveCount(0);
        };

        await open('ore');
        await back(board.locator('.hw-key'));
        await expect(board).toHaveCount(0);
        await expect(sources).toBeFocused();
        await back(stock.locator('.sample-head .sample-key'));
        await expect(stock).toHaveCount(0);
        await expect(cell('ore')).toBeFocused();

        for (const [good, building] of [['ore', 'mine'], ['steel_l', 'smelter']] as const) {
          await open(good);
          const id = 'building:' + building;
          await expect(tile(id).locator('.uses-amount')).toContainText(words.perDay);
          await follow(id, 'pace');
          await expect(panel.locator('.cmd-building-title')).toHaveText(term(lang, building));
          await closePanel();
        }
        await open('steel_l');
        await expect(tile('gear:arc_furnace')).toContainText(words.make);
        await follow('gear:arc_furnace', 'make:arc_furnace');
        await expect(panel.locator('.cmd-building-title')).toHaveText(term(lang, 'smelter'));
        await closePanel();

        await open('steel_l');
        const study = tile('gear:smelting_run');
        await expect(study).toHaveAttribute('data-locked', 'true');
        await expect(study.locator('.uses-lock')).toContainText(words.locked);
        await follow('gear:smelting_run', 'tech:gear_smelting_run');
        await expect(page.locator('.tech-dossier')).toBeVisible();
        expect(orders).toEqual([]);
        expect(errors).toEqual([]);
      });
    }
  });
}
