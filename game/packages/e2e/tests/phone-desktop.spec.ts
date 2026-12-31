/** @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §§7, 14.239 */
/** @verifies docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §§7, 14.239 */
/** Real fingers on a phone in desktop mode: one slides the chart, the colony and
 * the inside of a warehouse, two bring them closer, one turns a model. The
 * pictures draw no more pixels than their part of the ordinary phone view. */
import { devices, expect, test, type Browser, type CDPSession, type FrameLocator, type Locator, type Page } from '@playwright/test';
import { desktopPhone, gameOf, HELD, type Held } from '../proof/desktopMode';
import { boardHelpers, E2E_PASSWORD, pickEmailByDna, registerSovereign } from './lib.js';

type Point = { x: number; y: number };
const runId = Date.now().toString(36);

/** A colony with a warehouse, built in a window of a computer. */
async function settle(browser: Browser, email: string) {
  const context = await browser.newContext(), page = await context.newPage();
  const planetId = await registerSovereign(page, email, 'Oren');
  for (const [resource, tons] of [['ore', 900], ['steel_l', 700]] as const)
    expect((await page.request.post('/api/test/grant', { data: { planetId, resource, tons } })).ok()).toBe(true);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  // The first colony of a run is compiled on the way in.
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });
  const board = await boardHelpers(page, planetId);
  for (const key of ['depot', 'warehouse']) await board.unlockCard(key);
  await board.placeCard('warehouse', board.tilePx(0));
  await expect.poll(async () => {
    const answer = await (await page.request.get('/api/planets/' + planetId)).json() as { buildings: { key: string; status: string }[] };
    return answer.buildings.find((b) => b.key === 'warehouse')?.status;
  }, { timeout: 60_000 }).toBe('active');
  await context.close();
}

async function aboard(page: Page, game: Page | FrameLocator, email: string) {
  await page.goto('/');
  await game.getByLabel('E-mail').tap();
  await page.keyboard.type(email);
  await game.getByLabel('Password', { exact: true }).tap();
  await page.keyboard.type(E2E_PASSWORD);
  await page.keyboard.press('Enter');
  await expect(game.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1500);
}
const toColony = async (page: Page, game: Page | FrameLocator) => {
  await game.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().tap();
  await expect(game.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3000);
};

/** Fingers on the glass, at points of a picture given as shares of its size. */
function hand(session: CDPSession, page: Page) {
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ ...p, id })) });
  const move = async (from: Point[], to: Point[]) => {
    await send('touchStart', from.slice(0, 1));
    if (from.length > 1) await send('touchStart', from);
    for (let step = 1; step <= 10; step++)
      await send('touchMove', from.map((p, i) => ({ x: p.x + ((to[i]!.x - p.x) * step) / 10, y: p.y + ((to[i]!.y - p.y) * step) / 10 })));
    await send('touchEnd', []);
    await page.waitForTimeout(500);
  };
  const at = async (picture: Locator, share: readonly [number, number]) => {
    const box = (await picture.boundingBox())!;
    return { x: box.x + box.width * share[0], y: box.y + box.height * share[1] };
  };
  return {
    async slide(picture: Locator, share: readonly [number, number], dx: number, dy: number) {
      const from = await at(picture, share);
      await move([from], [{ x: from.x + dx, y: from.y + dy }]);
    },
    async spread(picture: Locator, share: readonly [number, number], near = 25, far = 75) {
      const c = await at(picture, share), pair = (d: number) => [{ x: c.x - d, y: c.y }, { x: c.x + d, y: c.y }];
      await move(pair(near), pair(far));
    },
  };
}
const zoom = async (reading: Locator) => parseFloat((await reading.first().textContent())!.replace(',', '.'));
const centre = async (target: Locator) => {
  const box = (await target.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const pixels = (picture: Locator) => picture.evaluate((n) => (n as HTMLCanvasElement).width * (n as HTMLCanvasElement).height);

test('phone in desktop mode: one finger, two fingers and the weight of the pictures', async ({ browser }) => {
  test.setTimeout(420_000);
  const email = pickEmailByDna('e2e-phone-desktop-' + runId, (av) => av.available.has('warehouse'), 0);
  await settle(browser, email);
  const errors: string[] = [], drawn: Partial<Record<Held, Record<'ordinary' | 'desktop', { chart: number; colony: number }>>> = {};

  const chartOf = (game: Page | FrameLocator) => game.locator('.galaxy-canvas canvas').first();
  const groundOf = (game: Page | FrameLocator) => game.getByTestId('planet-canvas').locator('canvas').first();
  for (const way of ['sideways', 'upright'] as const satisfies readonly Held[]) {
    // What the ordinary view draws on the same glass.
    const { screen } = HELD[way];
    const plain = await browser.newContext({ ...devices['Pixel 7'], viewport: screen, screen }), usual = await plain.newPage();
    await aboard(usual, usual, email);
    const chart = await pixels(chartOf(usual));
    await toColony(usual, usual);
    const ordinary = { chart, colony: await pixels(groundOf(usual)) };
    await plain.close();

    const context = await browser.newContext(desktopPhone(way)), page = await context.newPage(), game = gameOf(page);
    page.on('pageerror', (e) => errors.push(way + ': ' + e.message));
    await aboard(page, game, email);
    const fingers = hand(await context.newCDPSession(page), page);

    const map = chartOf(game), world = game.locator('.galaxy-label--owned').first(), sky = game.locator('.galaxy-console .hw-zoom-value');
    const from = await centre(world);
    await fingers.slide(map, [0.2, 0.29], 60, 24);
    const to = await centre(world);
    expect(Math.abs(to.x - from.x - 60)).toBeLessThan(4);
    expect(Math.abs(to.y - from.y - 24)).toBeLessThan(4);
    const wide = await zoom(sky);
    await fingers.spread(map, [0.3, 0.3]);
    expect(await zoom(sky)).toBeGreaterThan(wide * 1.5);
    const big = await pixels(map);

    await toColony(page, game);
    const ground = groundOf(game), height = game.locator('.surface-bearing strong');
    const low = await zoom(height);
    await fingers.spread(ground, [0.5, 0.5]);
    expect(await zoom(height)).toBeGreaterThan(low * 1.2);
    const desktop = { chart: big, colony: await pixels(ground) };
    drawn[way] = { ordinary, desktop };
    // One finger turns a model: the picture is another one once held still.
    await game.locator('.cmd-resource-cell').and(game.locator('[data-empty=false]')).first().tap();
    const model = game.locator('.stock-turntable canvas');
    await expect(game.locator('.stock-turntable')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
    await model.tap();
    await page.waitForTimeout(1500);
    const before = await model.screenshot();
    await fingers.slide(model, [0.4, 0.5], 70, 0);
    expect((await model.screenshot()).equals(before)).toBe(false);
    await page.keyboard.press('Escape');

    // The tap finds the warehouse on the ground. Its inside slides and comes closer.
    await ground.focus();
    await page.keyboard.press('Home');
    await page.waitForTimeout(500);
    const site = await centre(game.locator('.planet-tile-keyboard-target').and(game.getByRole('button', { name: /^Tile \d+ — warehouse/i })));
    await page.touchscreen.tap(site.x, site.y);
    await game.getByRole('button', { name: 'Go inside', exact: true }).tap();
    const inside = game.getByTestId('interior-canvas').locator('canvas'), camera = game.locator('.room-console .surface-bearing');
    await expect(game.locator('.room-sign').first()).toBeAttached({ timeout: 60_000 });
    await page.waitForTimeout(1500);
    const place = await camera.textContent(), close = await zoom(camera.locator('strong'));
    await fingers.slide(inside, [0.6, 0.9], -90, 0);
    await expect(camera).not.toHaveText(place!);
    await fingers.spread(inside, [0.5, 0.5]);
    expect(await zoom(camera.locator('strong'))).toBeGreaterThan(close * 1.2);
    await context.close();
  }
  console.log('phone pictures', JSON.stringify(drawn));
  // The menu and the ribbon take a smaller part of a larger page: the pictures take the rest.
  for (const { ordinary, desktop } of Object.values(drawn))
    for (const name of ['chart', 'colony'] as const) expect(desktop[name]).toBeLessThan(ordinary[name] * 1.35);
  expect(errors).toEqual([]);
});
