/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @verifies docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 | docs/MANUAL_PLAN.md §10.177 */
/** @verifies docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 | docs/MANUAL_PLAN.md §10.177 */
/**
 * From a full store to the place where it is spent, with the pointer, the
 * finger or the keys. One press for each group the trading world offers, on the
 * prepared « commerce » career; then the same press from inside a depot, on the
 * « conquest posts » career. Nothing is ordered on the way.
 */
import { resourceName } from '@atg/shared';
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { collectClipping } from '../tests/clipping';
import { tabTo } from './tabTo';

const { defaultBrowserType: _, ...pixel } = devices['Pixel 7 landscape'];

type Hand = 'mouse' | 'keys' | 'finger';
const views = [
  ['wide', 'mouse', { viewport: { width: 1440, height: 900 } }],
  ['small', 'keys', { viewport: { width: 1152, height: 720 } }],
  ['pixel', 'finger', pixel],
  ['portrait', 'finger', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: pixel.userAgent }],
] as const;

const words = {
  en: { language: 'English', nav: 'Main', planets: 'Planets', stock: 'Stock inspection', block: 'Can be spent',
    surface: 'Planet surface tiles', enter: 'Go inside', build: 'Build', sell: 'Trade' },
  fr: { language: 'Français', nav: 'Navigation principale', planets: 'Planètes', stock: 'Inspection des stocks',
    block: 'Peut être dépensé', surface: 'Cases de la planète', enter: 'Entrer', build: 'Construire', sell: 'Échanger' },
} as const;

function captain(page: Page, info: TestInfo, hand: Hand, lang: keyof typeof words) {
  const w = words[lang];
  const press = async (key: Locator) => {
    await expect(key).toBeAttached({ timeout: 45_000 });
    if (hand === 'mouse') return key.click();
    if (hand === 'finger') return key.tap();
    await tabTo(key);
    await page.keyboard.press('Enter');
  };
  const shot = async (name: string) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  const nav = page.getByRole('navigation', { name: w.nav, exact: true });
  const stock = page.getByRole('dialog', { name: w.stock, exact: true });
  const board = page.getByRole('dialog', { name: new RegExp('^' + w.block + ' · ') });
  const spend = stock.locator('[data-stock="uses"]');
  const ore = page.locator('.cmd-resource-deck .cmd-resource-cell').filter({
    has: page.locator('small', { hasText: new RegExp('^' + resourceName(lang, 'ore') + '$') }),
  });

  const openUses = async () => {
    await press(ore);
    await expect(stock).toBeVisible({ timeout: 30_000 });
    await expect(spend).toBeVisible({ timeout: 20_000 });
    await press(spend);
    await expect(board).toBeVisible();
  };

  return {
    w, press, shot, nav, stock, board, spend, ore, openBoard: openUses,
    async boardTheShip(account: string) {
      await page.goto('/');
      const mail = page.getByLabel('E-mail', { exact: true });
      await press(mail);
      await page.keyboard.type(account + '@atg.local');
      await page.keyboard.press('Tab');
      await page.keyboard.type('OrbitStage-47');
      await page.keyboard.press('Enter');
      await press(page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }));
      const tongue = page.getByRole('radio', { name: w.language, exact: true });
      if (hand !== 'keys') await press(tongue);
      else if (!await tongue.isChecked()) {
        // Tab stops on the chosen language only; the arrows change it.
        await tabTo(page.getByRole('radio', { name: lang === 'fr' ? 'English' : 'Français', exact: true }));
        await page.keyboard.press('ArrowRight');
      }
      await expect(tongue).toBeChecked();
      await page.keyboard.press('Escape');
      await expect(nav).toBeVisible();
    },
    /** Back to the ground of the world, whatever the last press opened. */
    async home() {
      await page.keyboard.press('Escape');
      await press(nav.getByRole('group', { name: w.planets, exact: true }).getByRole('button').first());
      await expect(ore).toBeAttached({ timeout: 45_000 });
    },
    /** Both windows are gone and the place holds the keyboard. */
    async arrived() {
      await expect(board).toHaveCount(0);
      await expect(stock).toHaveCount(0);
      const held = page.locator('[data-use-target]:focus, [data-use-target] :focus');
      await expect(held).toHaveCount(1, { timeout: 20_000 });
      await expect(held).toBeInViewport();
    },
  };
}

for (const [view, hand, use] of views) {
  test.describe(view, () => {
    test.use(use);
    for (const lang of ['en', 'fr'] as const) {
      test(`spend a stock of ore from its window, ${view} ${lang}`, async ({ page }, info) => {
        test.setTimeout(420_000);
        page.setDefaultTimeout(45_000);
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        const c = captain(page, info, hand, lang);
        await c.boardTheShip('exchange-176');
        await c.home();

        // Whatever is written to the server from here would be an order.
        const orders: string[] = [];
        page.on('request', (request) => {
          if (request.method() !== 'GET' && new URL(request.url()).pathname.startsWith('/api/')) {
            orders.push(request.method() + ' ' + new URL(request.url()).pathname);
          }
        });

        await c.press(c.ore);
        await expect(c.stock).toBeVisible({ timeout: 30_000 });
        await expect(c.spend).toContainText(c.w.block);
        await c.shot('01-stock');
        expect(await c.stock.evaluate(collectClipping)).toEqual([]);
        await c.press(c.spend);
        await expect(c.board).toBeVisible();
        await c.shot('02-board');
        expect(await c.board.evaluate(collectClipping)).toEqual([]);
        const groups = c.board.locator('.uses-group');
        const titles = await groups.locator('h3').allTextContents();
        expect(titles).toEqual(expect.arrayContaining([c.w.build, c.w.sell]));
        expect(titles.length).toBeGreaterThanOrEqual(3);

        // Escape comes back one window at a time, each time to the key it left.
        await page.keyboard.press('Escape');
        await expect(c.board).toHaveCount(0);
        await expect(c.spend).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(c.stock).toHaveCount(0);
        await expect(c.ore).toBeFocused();

        for (let i = 0; i < titles.length; i++) {
          await c.openBoard();
          const tile = groups.nth(i).locator('.uses-tile').first();
          const place = (await tile.getAttribute('data-use'))!.replace(/[^a-z0-9_-]+/gi, '-');
          await c.press(tile);
          await c.arrived();
          await c.shot(`1${i}-${place}`);
          await c.home();
        }
        expect(orders).toEqual([]);
        expect(errors).toEqual([]);
      });
    }
  });
}

test('from inside a building, the press leaves the visit and arrives', async ({ page }, info) => {
  test.setTimeout(420_000);
  page.setDefaultTimeout(45_000);
  const c = captain(page, info, 'mouse', 'en');
  await c.boardTheShip('atlas-30476766');
  await c.press(c.nav.getByRole('button', { name: /Rysh/ }));
  const tiles = page.getByRole('group', { name: c.w.surface, exact: true });
  const depot = tiles.getByRole('button', { name: /depot/i }).first();
  await expect(depot).toBeAttached({ timeout: 60_000 });
  // The tiles of the ground are keyboard keys: Tab, then Enter.
  await tabTo(depot);
  await page.keyboard.press('Enter');
  await c.press(page.locator('.ls-building-panel').getByRole('button', { name: c.w.enter, exact: true }));
  const room = page.locator('.room-view');
  await expect(room).toBeVisible({ timeout: 45_000 });
  const heap = room.getByRole('button', { name: new RegExp('^' + resourceName('en', 'ore') + ' ·') });
  await expect(heap).toBeAttached({ timeout: 60_000 });
  // The signs of a room are projections of its contents: Tab reaches each one.
  await tabTo(heap);
  await page.keyboard.press('Enter');
  await expect(c.stock).toBeVisible({ timeout: 30_000 });
  await c.press(c.spend);
  await c.shot('20-board-inside');
  await c.press(c.board.locator('.uses-tile').first());
  await expect(room).toHaveCount(0);
  await c.arrived();
  await c.shot('21-arrived');
});
