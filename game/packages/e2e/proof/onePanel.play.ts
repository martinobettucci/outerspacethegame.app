/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174
 * Normal speed, one new onePanel.sql seed for each visit. A captain opens the
 * panel of seven buildings at work, then places an eighth and opens its site.
 * Each time the same lines stand in the same order, only what the building
 * makes is open, and every other line opens by the mouse, the keyboard or the finger.
 * On the phone held sideways the camera keys stand folded into one bar under
 * each panel, and the finger opens and folds them. */
import { devices, expect as assertion, test, type Locator, type Page } from '@playwright/test';
import { term } from '@atg/shared';
import { PANEL_BLOCKS, panelWords, type PanelBlockId } from '../../client/src/i18n/panelBlocks';
import { collectClipping } from '../tests/clipping';
import { blockOf, lineOf, openBlock } from '../tests/panelBlocks';
import { button, shot } from './channelSteps';
import { confirmSpend } from './confirmUnlock';
import { pickSite, plan } from './phoneReadings';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS, type Lang } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
/** The seven buildings of the preparation, plot by plot, and the lines that each must show. */
const SITES = [
  ['mine', ['make', 'post', 'effects', 'integrity', 'change']],
  ['farm', ['make', 'post', 'effects', 'integrity', 'change']],
  ['smelter', ['make', 'post', 'effects', 'integrity', 'change']],
  ['spaceport', ['shift', 'landing', 'gear', 'post', 'effects', 'integrity', 'change']],
  ['workshop', ['shift', 'forged', 'gear', 'post', 'effects', 'integrity', 'change']],
  ['warehouse', ['shift', 'store', 'gear', 'post', 'garrison', 'effects', 'integrity', 'change']],
  ['telescope', ['shift', 'gear', 'post', 'effects', 'integrity', 'change']],
] as const satisfies readonly (readonly [string, readonly PanelBlockId[]])[];
/** The plot of the new mine, as the surface numbers it. */
const NEW_PLOT = 8;
const SELF_OPEN: readonly string[] = ['works', 'make', 'shift', 'power'];

async function aboard(page: Page, lang: Lang, press: (key: Locator) => Promise<void>) {
  await page.goto('/');
  for (const [field, value] of [['E-mail', 'demo@atg.local'], ['Password', 'demo-password-1']] as const) {
    await press(page.getByLabel(field, { exact: true }));
    await page.keyboard.type(value);
  }
  await page.keyboard.press('Enter');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 60_000 });
  if (lang === 'fr') {
    await press(button(page, 'Bridge settings'));
    await press(page.getByRole('radio', { name: 'Français', exact: true }));
    await expect(nav).toHaveAccessibleName('Navigation principale');
    await page.keyboard.press('Escape');
  }
  await press(nav.getByRole('group', { name: /^(Planets|Planètes)$/ }).getByRole('button').first());
  await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
}

/** The lines from top to bottom, and those that stand open. */
const lines = (panel: Locator) => panel.locator('.panel-block').evaluateAll((blocks) => blocks.map((block) => ({
  id: block.getAttribute('data-block')!, open: (block as HTMLDetailsElement).open,
  height: block.querySelector('summary')!.getBoundingClientRect().height,
})));

// The same small desk with the finger, on a phone held upright.
const { defaultBrowserType: _, ...upright } = devices['Pixel 7'];
for (const [view, use] of [...VIEWS, ['upright', upright]] as const) {
  test.describe(view, () => {
    test.use(use);
    for (const lang of LANGUAGES) {
      test(`One panel for every building · ${view} ${lang}`, async ({ page }, info) => {
        test.setTimeout(900_000);
        const fr = lang === 'fr', names = panelWords[lang].block;
        const finger = view === 'phone' || view === 'upright';
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        const press = async (key: Locator) => { await (finger ? key.tap() : key.click()); };
        /** The small desk plays from the keyboard alone. */
        const unfold = async (line: Locator) => {
          if (view === 'small') {
            await tabTo(line);
            await page.keyboard.press('Enter');
          } else {
            await wheelTo(line, low());
            await press(line);
          }
        };
        /** Upright, the panel lies under the middle of the window: the wheel turns over it. */
        const low = () => view === 'upright' ? page.viewportSize()!.height * 0.85 : undefined;
        const picture = (name: string) => shot(page, info, `${view}-${lang}-${name}`);
        await aboard(page, lang, press);

        const panel = page.getByRole('region', { name: fr ? 'Réglages du bâtiment' : 'Building settings' });
        const tiles = page.getByRole('group', { name: fr ? 'Cases de la planète' : 'Planet surface tiles' });
        const open = async (plot: number) => {
          await tabTo(tiles.getByRole('button', { name: new RegExp('^\\S+ ' + (plot + 1) + ' —') }).first());
          await page.keyboard.press('Enter');
          await expect(panel).toBeVisible();
        };
        const close = async () => {
          await page.mouse.move(2, 2);
          await page.keyboard.press('Escape');
          await expect(panel).toHaveCount(0);
        };

        /** Under a panel, the camera keys of a phone held sideways are one bar.
         * The first panel opens it with the finger, zooms from the keyboard
         * while it is folded, and every later panel finds it folded again. */
        const cameraBar = async (first: boolean) => {
          const optics = page.locator('.surface-console:not(.room-console)');
          const bar = optics.locator('.console-line');
          if (view !== 'phone') {
            await expect(bar).toBeHidden();
            return;
          }
          await expect(bar).toHaveAttribute('aria-expanded', 'false');
          await expect(optics.getByRole('button')).toHaveCount(1);
          if (!first) return;
          const zoom = bar.locator('.console-line__figure'), rest = await zoom.innerText();
          await tabTo(page.getByTestId('planet-canvas').locator('canvas'));
          await page.keyboard.press('+');
          await expect(zoom).not.toHaveText(rest);
          await page.keyboard.press('-');
          const height = async () => (await panel.boundingBox())!.height;
          const room = await height();
          await press(bar);
          await expect(bar).toHaveAttribute('aria-expanded', 'true');
          await expect(optics.locator('.surface-zoom button').first()).toBeVisible();
          expect(await height()).toBeLessThan(room - 100);
          await picture('0-camera-open');
          await press(bar);
          await expect(bar).toHaveAttribute('aria-expanded', 'false');
          expect(await height()).toBeCloseTo(room, 0);
        };

        /** The order, the default and the size of the lines, at the first look. */
        const firstLook = async (wanted: readonly PanelBlockId[]) => {
          const read = await lines(panel), ids = read.map(({ id }) => id as PanelBlockId);
          expect(ids).toEqual(PANEL_BLOCKS.filter((id) => ids.includes(id)));
          expect(ids).toEqual(expect.arrayContaining([...wanted]));
          for (const { id, open: unfolded, height } of read) {
            expect(height, id).toBeGreaterThanOrEqual(43.5);
            if (!SELF_OPEN.includes(id)) expect(unfolded, id).toBe(false);
            await expect(lineOf(blockOf(panel, id as PanelBlockId)).locator('.panel-block__name')).toHaveText(names[id as PanelBlockId]);
          }
          return read;
        };

        for (const [plot, [key, wanted]] of SITES.entries()) {
          await open(plot);
          await expect(panel.locator('.cmd-building-title')).toContainText(term(lang, key), { ignoreCase: true });
          await cameraBar(plot === 0);
          const read = await firstLook(wanted);
          expect(read.filter((line) => line.open).map((line) => line.id)).toEqual([wanted[0]]);
          await picture(`${plot + 1}-${key}`);

          // Every closed line opens, fits the panel, and folds again.
          for (const { id, open: unfolded } of read) {
            if (unfolded) continue;
            const block = await openBlock(panel, id as PanelBlockId, unfold);
            // The key figure is for the closed line only.
            await expect(block.locator('.panel-block__figure:visible')).toHaveCount(0);
            expect(await block.evaluate((el) => el.scrollWidth - el.clientWidth), id).toBeLessThanOrEqual(1);
            expect(await block.evaluate(collectClipping), id).toEqual([]);
            await wheelTo(lineOf(block), low());
            await picture(`${plot + 1}-${key}-${id}`);
            await unfold(lineOf(block));
            await expect(block).not.toHaveAttribute('open', '');
          }

          if (key === 'spaceport') {
            // The fabrication opened by hand stays open under the captain's hand,
            // and the next building starts afresh.
            const gear = await openBlock(panel, 'gear', unfold);
            await expect(gear.locator('.cmd-fabrication-catalog, .design-press').first()).toBeVisible();
            await page.waitForTimeout(9000);
            await expect(gear).toHaveAttribute('open', '');
          }
          await close();
        }
        await open(3);
        await expect(blockOf(panel, 'gear')).not.toHaveAttribute('open', '');
        await close();

        // A new mine: its works lead, and what it will make waits in a closed line.
        await plan(page, finger, 'mine', 'placeable');
        await press(page.getByRole('dialog').getByRole('button', { name: fr ? /carbone/i : /carbon/i }).first());
        await pickSite(page, page.getByRole('button', { name: new RegExp('^\\S+ ' + NEW_PLOT + ' —') }), finger);
        await confirmSpend(page);
        await open(NEW_PLOT - 1);
        const site = await firstLook(['works', 'make', 'effects']);
        expect(site[0]).toMatchObject({ id: 'works', open: true });
        expect(site.filter((line) => line.open)).toHaveLength(1);
        // The works have their own keys: no other block sells a level or a demolition.
        await expect(blockOf(panel, 'change')).toHaveCount(0);
        await expect(blockOf(panel, 'works').getByTestId('works-account')).toBeVisible();
        await picture('8-new-mine');
        await close();
        expect(errors).toEqual([]);
      });
    }
  });
}
