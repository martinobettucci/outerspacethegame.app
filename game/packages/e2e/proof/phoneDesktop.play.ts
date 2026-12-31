/** @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §§7, 14.239 */
/** @verifies docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §§7, 14.239 */
/** Prepared `commerce` career on a phone in desktop mode, from the home page to
 * the inside of the warehouse, held sideways then upright, in both languages.
 * The phone is turned while an address is typed, and again inside the
 * warehouse. The finger taps. The mouse stands for a finger that drags;
 * two real fingers are in `tests/phone-desktop.spec.ts`.
 * Nothing is changed, so the same database serves every visit. */
import { devices, expect as check, test, type Locator } from '@playwright/test';
import { bridgeNav, instrument } from '../../client/src/access/instrument';
import { desktopPhone, gameOf, HELD, sizeOf, turn, type Held } from './desktopMode';

const expect = check.configure({ timeout: 30_000 });
const captain = 'exchange-176@atg.local', password = 'OrbitStage-47';
const words = {
  en: {
    stats: 'Planet stats', stock: 'Stock inspection', store: /^Tile \d+ — warehouse/i, enter: 'Go inside', inStore: 'Inside the warehouse',
    leave: 'Back to the colony', item: /^Hull patch kit × 1$/i, reserve: 'Warehouse command deck', close: 'Close warehouse', fold: 'Fold the panel',
  },
  fr: {
    stats: 'Bilan planétaire', stock: 'Inspection des stocks', store: /^Case \d+ — entrepôt/i, enter: 'Entrer', inStore: 'Dans l’entrepôt',
    leave: 'Retour à la colonie', item: /× 1$/, reserve: /entrepôt/i, close: /Fermer l’entrepôt/, fold: 'Replier le panneau',
  },
};
const centre = async (target: Locator) => {
  const box = (await target.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

for (const way of ['sideways', 'upright'] as const satisfies readonly Held[])
  test.describe(way, () => {
    // The runner reads the size of the screen from `contextOptions` only.
    test.use({ ...desktopPhone(way), contextOptions: { screen: HELD[way].screen } });
    for (const lang of ['en', 'fr'] as const)
      test('The desktop version on a phone, ' + way + ' ' + lang, async ({ page }, info) => {
        test.setTimeout(600_000);
        const w = words[lang], names = bridgeNav[lang], other: Held = way === 'sideways' ? 'upright' : 'sideways';
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        let pages = 0;
        page.on('framenavigated', () => pages++);
        let shots = 0;
        const shot = async (name: string) => {
          await page.waitForTimeout(1200);
          await page.screenshot({ path: info.outputPath(String(++shots).padStart(2, '0') + '-' + name + '.jpeg'), type: 'jpeg', quality: 92, scale: 'css' });
        };

        await page.goto('/');
        const game = gameOf(page), root = game.locator('html');
        const button = (name: string | RegExp) => game.getByRole('button', { name, exact: true });
        /** One page of a computer that fills the glass, never a second one inside. */
        const whole = async (now: Held) => {
          await expect.poll(() => sizeOf(game)).toEqual([...HELD[now].game]);
          const [width, height] = await sizeOf(game);
          expect(width).toBeGreaterThanOrEqual(1440);
          expect(height).toBeGreaterThanOrEqual(800);
          expect(await root.evaluate(() => matchMedia('(max-width: 1439px), (max-height: 799px)').matches)).toBe(false);
          await expect(game.locator('iframe')).toHaveCount(0);
          const box = (await page.locator('#desktop-page').boundingBox())!, glass = HELD[now].page;
          for (const [found, wanted] of [[box.x, 0], [box.y, 0], [box.width, glass.width], [box.height, glass.height]] as const)
            expect(Math.abs(found - wanted)).toBeLessThan(1.5);
          // Nothing sticks out of either page.
          for (const sheet of [root, page.locator('html')])
            expect(await sheet.evaluate((n) => Math.max(n.scrollWidth - n.clientWidth, n.scrollHeight - n.clientHeight))).toBeLessThanOrEqual(1);
        };
        /** Starts at a point of the picture that holds neither a name nor a sign. */
        const drag = async (surface: Locator, dx: number, dy: number, share: readonly [number, number]) => {
          const box = (await surface.boundingBox())!, from = { x: box.x + box.width * share[0], y: box.y + box.height * share[1] };
          await page.mouse.move(from.x, from.y);
          await page.mouse.down();
          await page.mouse.move(from.x + dx, from.y + dy, { steps: 10 });
          await page.mouse.up();
          await page.waitForTimeout(400);
        };
        /** A finger at a point of the glass, over a picture. What lies there answers, not the test. */
        const touch = async (picture: Locator, at: { x: number; y: number }) => {
          const box = (await picture.boundingBox())!;
          await picture.tap({ position: { x: at.x - box.x, y: at.y - box.y }, force: true });
        };

        // The home page: an address half typed stays when the phone turns.
        await expect(game.getByLabel('E-mail')).toBeVisible();
        await whole(way);
        await shot('login');
        await game.getByLabel('E-mail').tap();
        await page.keyboard.type(captain.slice(0, 9));
        await turn(page, other);
        await whole(other);
        await expect(game.getByLabel('E-mail')).toHaveValue(captain.slice(0, 9));
        await expect(game.getByLabel('E-mail')).toBeFocused();
        await shot('login-turned');
        await turn(page, way);
        await whole(way);
        await page.keyboard.type(captain.slice(9));
        await expect(game.getByLabel('E-mail')).toHaveValue(captain);
        await game.getByLabel('Password', { exact: true }).tap();
        await page.keyboard.type(password);
        await page.keyboard.press('Enter');
        const nav = game.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
        await expect(nav).toBeVisible({ timeout: 45_000 });
        const loaded = pages;
        if (lang === 'fr') {
          await button('Bridge settings').tap();
          await game.getByRole('radio', { name: 'Français', exact: true }).tap();
          await expect(nav).toHaveAccessibleName('Navigation principale');
          await page.keyboard.press('Escape');
        }

        // The chart: the world follows the finger, its name and its globe open the same panel.
        const key = (name: string) => nav.getByRole('button', { name, exact: true });
        await key(names.galaxy).tap();
        const chart = game.locator('.galaxy-canvas canvas'), world = game.locator('.galaxy-label--owned').first();
        await expect(world).toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(1500);
        await shot('chart');
        const before = await centre(world);
        await drag(chart, 60, 24, [0.2, 0.29]);
        const after = await centre(world);
        expect(Math.abs(after.x - before.x - 60)).toBeLessThan(3);
        expect(Math.abs(after.y - before.y - 24)).toBeLessThan(3);
        const name = (await world.locator('span').innerText()).trim();
        const panel = game.getByRole('complementary', { name, exact: true });
        await expect(panel).toHaveCount(0);
        await world.tap();
        await expect(panel).toBeVisible();
        await shot('chart-world');
        await panel.locator('.chart-close').tap();
        await expect(panel).toHaveCount(0);
        const label = await centre(world), scale = HELD[way].page.width / HELD[way].game[0];
        for (const away of [22, 32, 42, 54, 68].flatMap((n) => [n, -n])) {
          await touch(chart, { x: label.x, y: label.y + away * scale });
          await page.waitForTimeout(300);
          if (await panel.isVisible()) break;
        }
        await expect(panel).toBeVisible();
        await panel.locator('.chart-close').tap();

        // Every station, with the names of the menu beside their icons.
        for (const station of [names.fleet, names.defense, names.market, names.bourse, names.comms, names.factions]) {
          await expect(key(station).locator('.ls-rail-button__label')).toBeInViewport({ ratio: 0.99 });
          expect((await key(station).locator('.ls-rail-button__label').boundingBox())!.width).toBeGreaterThan(8);
          await key(station).tap();
          await expect(key(station)).toHaveClass(/is-active/);
          await whole(way);
          await shot(station.toLowerCase());
        }
        const training = key(instrument(lang, 'watch'));
        await training.tap();
        await shot('training');
        await training.tap();
        await key('Codex').tap();
        await expect(key('Codex')).toHaveClass(/is-active/);
        await whole(way);
        await shot('codex');
        await page.keyboard.press('Escape');
        await expect(key('Codex')).not.toHaveClass(/is-active/);

        // The colony and its two windows.
        await nav.getByRole('group', { name: names.planets, exact: true }).getByRole('button').first().tap();
        const ground = game.getByTestId('planet-canvas').locator('canvas');
        await expect(ground).toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(4000);
        await shot('colony');
        await button(w.stats).tap();
        const stats = game.getByRole('dialog', { name: w.stats });
        await expect(stats).toBeInViewport({ ratio: 0.99 });
        await shot('stats');
        await page.keyboard.press('Escape');
        await expect(stats).toHaveCount(0);

        // A model turns under the finger. Held still first: only the finger moves it.
        await game.locator('.cmd-resource-cell').and(game.locator('[data-empty=false]')).first().tap();
        const stock = game.getByRole('dialog', { name: w.stock }), model = stock.locator('.stock-turntable canvas');
        await expect(stock).toBeInViewport({ ratio: 0.99 });
        await expect(model).toBeVisible();
        await expect(stock.locator('.stock-turntable')).toHaveAttribute('aria-busy', 'false');
        await model.tap();
        await page.waitForTimeout(1200);
        await shot('model');
        await drag(model, 70, 0, [0.4, 0.5]);
        await shot('model-turned');
        await page.keyboard.press('Escape');
        await expect(stock).toHaveCount(0);

        // The warehouse, touched on the ground, then its inside.
        await touch(ground, await centre(game.locator('.planet-tile-keyboard-target').and(game.getByRole('button', { name: w.store }))));
        await button(w.enter).tap();
        const room = game.getByRole('region', { name: w.inStore, exact: true });
        await expect(room.locator('.room-sign').first()).toBeAttached();
        await page.waitForTimeout(2500);
        await shot('warehouse');
        const inside = game.getByTestId('interior-canvas').locator('canvas'), place = game.locator('.room-console .surface-bearing');
        const start = await place.textContent();
        await drag(inside, -90, 0, [0.6, 0.9]);
        await expect(place).not.toHaveText(start!);
        await page.keyboard.press('Home');
        await expect(place).toHaveText(start!);

        // The same room after a turn of the phone, and back.
        await turn(page, other);
        await whole(other);
        await expect(room).toBeVisible();
        await shot('warehouse-turned');
        await turn(page, way);
        await whole(way);
        await expect(room).toBeVisible();
        await expect(inside).toBeVisible();
        const article = room.getByRole('button', { name: w.item }).first(), title = (await article.getAttribute('aria-label'))!;
        await touch(inside, await centre(article));
        const reserve = game.getByRole('dialog', { name: w.reserve });
        await expect(reserve.getByRole('heading', { name: title })).toBeVisible();
        await shot('article');
        await button(w.close).tap();
        await expect(reserve).toHaveCount(0);
        await room.getByRole('button', { name: w.leave }).tap();
        await expect(ground).toBeVisible();

        expect(pages, 'no page is loaded again').toBe(loaded);
        expect(errors).toEqual([]);
      });
  });

test('The same bridge as in a window of a computer', async ({ browser }, info) => {
  test.setTimeout(300_000);
  const [width, height] = HELD.sideways.game;
  const regions: number[][][] = [];
  for (const [name, use] of [['computer', { viewport: { width, height }, hasTouch: true }], ['phone', desktopPhone('sideways')]] as const) {
    const context = await browser.newContext({ ...use, baseURL: info.project.use.baseURL }), page = await context.newPage();
    await page.goto('/');
    const root = name === 'phone' ? gameOf(page) : page;
    await root.getByLabel('E-mail').click();
    await page.keyboard.type(captain);
    await root.getByLabel('Password', { exact: true }).click();
    await page.keyboard.type(password);
    await page.keyboard.press('Enter');
    await expect(root.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92, scale: 'css' });
    regions.push(await root.locator('.ls-ribbon, .ls-command-rail, .ls-game-stage, .ls-rail-button').evaluateAll((all) =>
      all.map((n) => { const r = n.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); })));
    await context.close();
  }
  expect(regions[0]!.length).toBeGreaterThan(8);
  expect(regions[1]).toEqual(regions[0]);
});

for (const [name, use] of [
  ['phone sideways', devices['Pixel 7 landscape']], ['phone upright', devices['Pixel 7']],
  ['tablet', devices['Galaxy Tab S4']], ['tablet sideways', devices['iPad Pro 11 landscape']],
  ['small window', { viewport: { width: 1152, height: 720 } }],
] as const)
  test('The ordinary page stays on a ' + name, async ({ browser }, info) => {
    const context = await browser.newContext({ ...use, baseURL: info.project.use.baseURL }), page = await context.newPage();
    await page.goto('/');
    await expect(page.getByLabel('E-mail')).toBeVisible();
    await expect(page.locator('iframe')).toHaveCount(0);
    await page.screenshot({ path: info.outputPath('login.jpeg'), type: 'jpeg', quality: 92, scale: 'css' });
    await context.close();
  });
