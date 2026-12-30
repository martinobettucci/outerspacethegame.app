/** @spec docs/BACKLOG.md#O5-47 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.216 | docs/MANUAL_PLAN.md §10.194 */
/** @verifies docs/BACKLOG.md#O5-47 | docs/DESIGN_SYSTEM_APP.md §14.216 | docs/MANUAL_PLAN.md §10.194 */
/**
 * A farm short of sulfur and a smelter without uranium. The forecast stays,
 * follows both sliders, and Apply takes any setting. With the pointer, the keys
 * or the finger. A fresh local proof world for each visit, seeded, with
 * `heldForecast.sql`, at TIME_SCALE=1.
 */
import { resourceName } from '@atg/shared';
import { expect, test, type Locator } from '@playwright/test';
import { forecastCopy } from '../../client/src/components/forecastCopy';
import { blockOf } from '../tests/panelBlocks';
import { collectClipping } from '../tests/clipping';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

for (const [size, options] of VIEWS) {
  test.describe(size, () => {
    test.use(options);
    for (const lang of LANGUAGES) {
      test(`Held forecast · ${size} ${lang}`, async ({ page }, info) => {
        test.setTimeout(480_000);
        page.setDefaultTimeout(45_000);
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        const fr = lang === 'fr', copy = forecastCopy[lang];
        const hand = size === 'wide' ? 'mouse' : size === 'small' ? 'keys' : 'finger';
        const press = async (key: Locator) => {
          await expect(key).toBeAttached();
          if (hand === 'keys') {
            await tabTo(key);
            return page.keyboard.press('Enter');
          }
          await wheelTo(key);
          return hand === 'mouse' ? key.click() : key.tap();
        };
        /** A field takes the focus: Enter would send its form. */
        const focus = async (field: Locator) => {
          if (hand === 'keys') return tabTo(field);
          await press(field);
        };
        const shot = async (name: string) => {
          await page.mouse.move(2, 2);
          await page.waitForTimeout(700);
          await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
        };

        const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
        const panel = page.getByRole('region', { name: fr ? 'Réglages du bâtiment' : 'Building settings', exact: true });
        const forecast = panel.getByRole('group', { name: copy.title, exact: true });
        const head = panel.locator('[data-testid="panel-stop"]');
        const make = blockOf(panel, 'make');
        const rate = make.getByRole('slider', { name: fr ? 'Régime' : 'Run at', exact: true });
        const crew = panel.locator('.production-workforce input');
        const apply = make.locator('button[data-preview]');

        const number = (text: string) => {
          const kept = text.replace(/[^\d.,−-]/g, '').replace('−', '-');
          return Number(fr ? kept.replace(',', '.') : kept.replace(/,/g, ''));
        };
        const columns = async () => (await forecast.locator('thead th').allTextContents()).slice(1);
        /** One cell of the table, by its good and the name of its column. */
        const cell = async (good: string, column: string) => {
          const at = (await forecast.locator('thead th').allTextContents()).indexOf(column);
          const row = forecast.locator('tbody tr').filter({ has: page.locator('th', { hasText: new RegExp('^' + good) }) });
          return number(await row.locator('th, td').nth(at).innerText());
        };
        const sulfur = resourceName(lang, 'sulfur'), uranium = resourceName(lang, 'uranium');
        /** What the line of the farm receives now, in tonnes a day. */
        const received = async () => {
          const text = await panel.getByTestId('farm-lines').locator('.farm-line__good[data-lacks] b').innerText();
          const [, figure, unit] = text.match(/^([\d.,\s\u00a0\u202f]+?)\s*(kg|T)/i)!;
          return number(figure!) / (unit!.toLowerCase() === 'kg' ? 1000 : 1);
        };
        /** The table is read whole on this screen: nothing is cut and nothing slides sideways. */
        const whole = async () => {
          await wheelTo(forecast.locator('table'));
          expect(await forecast.evaluate(collectClipping)).toEqual([]);
          expect(await forecast.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        };

        const open = async (building: RegExp) => {
          const site = page.getByRole('button', { name: building }).first();
          await expect(site).toBeAttached({ timeout: 60_000 });
          await tabTo(site);
          await page.keyboard.press('Enter');
          await expect(panel).toBeVisible();
          await expect(forecast).toBeAttached();
        };
        const close = async () => {
          await page.mouse.move(2, 2);
          await page.waitForTimeout(650);
          await page.keyboard.press('Escape');
          await expect(panel).toHaveCount(0);
        };
        const pace = async (percent: number) => {
          if (hand === 'finger' && (percent === 0 || percent === 100)) {
            await wheelTo(rate);
            const box = (await rate.boundingBox())!;
            await rate.tap({ position: { x: percent ? box.width - 4 : 4, y: box.height / 2 } });
          } else {
            await tabTo(rate);
            await page.keyboard.press('Home');
            for (let i = 0; i < percent / 5; i++) await page.keyboard.press('ArrowRight');
          }
          await expect(rate).toHaveValue(String(percent));
        };
        const hands = async (value: number) => {
          await focus(crew);
          await page.keyboard.press('Control+a');
          await page.keyboard.type(String(value));
          await expect(crew).toHaveValue(String(value));
        };
        const order = async () => {
          await expect(apply).toBeEnabled();
          await press(apply);
          await expect(apply).toHaveAttribute('data-preview', 'false');
        };

        await page.goto('/');
        for (const [label, value] of [['E-mail', 'demo@atg.local'], ['Password', 'demo-password-1']] as const) {
          await focus(page.getByLabel(label, { exact: true }));
          await page.keyboard.type(value);
        }
        await page.keyboard.press('Enter');
        await expect(nav).toBeVisible({ timeout: 60_000 });
        await press(page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }));
        const tongue = page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true });
        if (hand !== 'keys') await press(tongue);
        else if (!await tongue.isChecked()) {
          await tabTo(page.getByRole('radio', { name: fr ? 'English' : 'Français', exact: true }));
          await page.keyboard.press('ArrowRight');
        }
        await expect(tongue).toBeChecked();
        await page.keyboard.press('Escape');
        await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
        await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });

        // 1. The farm is short of sulfur. Before any change, the table gives what
        // the order is worth once supplied, and the line gives what arrives.
        await open(/ — (farm|ferme) [LN]1/i);
        await expect(head).toBeVisible();
        expect(await columns()).toEqual([copy.atSetting]);
        await expect(forecast).not.toContainText(copy.limit);
        const asked = await cell(sulfur, copy.atSetting), arriving = await received();
        // 6.5 T arrive of the 9 T asked, both times the governance of the world.
        expect(arriving / asked).toBeCloseTo(6.5 / 9, 1);
        await whole();
        await shot('01-farm-held');

        // 2. Both sliders move the figures. Apply is open for every setting.
        await pace(100);
        const faster = await cell(sulfur, copy.atSetting);
        expect(faster / asked).toBeCloseTo(100 / 90, 1);
        await expect(apply).toBeEnabled();
        await hands(30);
        const smaller = await cell(sulfur, copy.atSetting);
        expect(smaller).toBeLessThan(faster);
        await expect(apply).toBeEnabled();
        await whole();
        await shot('02-farm-pace-and-crew');
        // Far past the best team the farm asks for less than arrives: nothing holds it.
        await hands(60);
        expect(await columns()).toEqual([copy.after, copy.change]);
        await expect(apply).toBeEnabled();
        await whole();
        await shot('03-farm-not-held');
        await pace(5);
        await expect(apply).toBeEnabled();

        // 3. The order leaves as shown, and the farm then holds itself back.
        await hands(35);
        await pace(100);
        const promised = await cell(sulfur, copy.atSetting);
        await order();
        await expect(rate).toHaveValue('100');
        await expect(crew).toHaveValue('35');
        expect(await cell(sulfur, copy.atSetting)).toBeCloseTo(promised, 1);
        await expect(head).toBeVisible();
        await whole();
        await shot('04-farm-applied');

        // 4. A stop: the loss first, then the standing pause and what a full run is worth.
        await pace(0);
        expect(await columns()).toEqual([copy.after, copy.change]);
        await order();
        await expect(forecast).toContainText(copy.paused);
        expect(await columns()).toEqual([copy.would]);
        expect(await cell(sulfur, copy.would)).toBeCloseTo(promised, 1);
        await whole();
        await shot('05-farm-paused');
        await hands(30);
        expect(await cell(sulfur, copy.would)).toBeLessThan(promised);
        // The mine fills the store while the farm is stopped: the visit leaves it there.
        await close();

        // 5. An industry without lines: what it makes now beside what the order is worth.
        await open(/ — (smelter|fonderie) [LN]1/i);
        await expect(head).toBeVisible();
        expect(await columns()).toEqual([copy.now, copy.atSetting]);
        await expect(forecast).not.toContainText(copy.limit);
        expect(await cell(uranium, copy.now)).toBe(0);
        const full = await cell(uranium, copy.atSetting);
        expect(full).toBeGreaterThan(0);
        await whole();
        await shot('06-smelter-held');
        await pace(50);
        expect(await cell(uranium, copy.atSetting)).toBeCloseTo(full / 2, 1);
        await order();
        expect(await cell(uranium, copy.atSetting)).toBeCloseTo(full / 2, 1);
        await whole();
        await shot('07-smelter-applied');
        await close();

        // 6. The Codex says how to read it.
        await press(nav.getByRole('button', { name: 'Codex', exact: true }));
        const book = page.getByRole('dialog', { name: 'Codex', exact: true });
        await press(book.getByRole('button', { name: fr ? 'Salle des opérations' : 'Efficiency & employment', exact: true }));
        const rule = book.getByText(copy.atSetting, { exact: false }).first();
        await wheelTo(rule);
        await shot('08-codex');
        expect(errors).toEqual([]);
      });
    }
  });
}
