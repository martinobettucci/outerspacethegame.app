/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 */
/** @spec docs/BACKLOG.md#O1-57 | docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §14 */
/** @verifies docs/BACKLOG.md#O1-72 | docs/DESIGN_SYSTEM_APP.md §14.99 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§7, 9, 14, 17, 21 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §§5, 10.74 */
/** Every state of a craft against the server's own reading: bare ground, orbit,
 * a full port, a hull without a berth, and the same port under a finger. */
import { devices, expect, test, type Page } from '@playwright/test';
import { boardHelpers, E2E_PASSWORD, openCard, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { openTab } from '../proof/shipTabs.js';
import { confirmSpend } from '../proof/confirmUnlock';
import { openBlock } from './panelBlocks';

const runId = Date.now().toString(36);
type Fleet = { ships: { id: string; name: string; status: string }[] };
const fleetOf = async (page: Page) => (await (await page.request.get('/api/fleet')).json()) as Fleet;

test('whereabouts: ground, orbit, berths, overflow, and a finger on the port', async ({ page, browser }) => {
  test.setTimeout(480_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const email = pickEmailByDna(
    `e2e-where-${runId}`,
    (av) => av.available.has('spaceport') && av.available.has('shipyard'),
    0,
  );
  const planetId = await registerSovereign(page, email, 'Harbourmaster');
  const rail = page.getByRole('navigation', { name: 'Main' });
  const galaxy = async () => {
    await rail.getByRole('button', { name: 'Galaxy' }).click();
    await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  };
  const colony = () =>
    rail.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  const mark = page.getByRole('button', { name: /of your craft landed on/ });
  const place = (name: string) => page.getByRole('group', { name, exact: true });

  // Without a port, both starting craft stand on the bare ground.
  await galaxy();
  await expect(mark).toHaveText('2', { timeout: 20_000 });
  await mark.click();
  await expect(place('On the ground').getByRole('button')).toHaveCount(2);
  await expect(place('At the dock')).toHaveCount(0);

  // A departure leaves the mark for the orbit list, and the server agrees.
  await place('On the ground').getByRole('button', { name: /First hauler/ }).click();
  const hauler = page.getByRole('complementary', { name: 'First hauler' });
  // The list is gone: the focus waits on the contact index, not on the page.
  await expect(page.getByRole('combobox', { name: 'Contact index' })).toBeFocused();
  // A craft on the ground has no marker, but the tracking key still finds it.
  const position = page.locator('.galaxy-scene__readout span').nth(1);
  const home = await position.innerText();
  await page.getByTestId('galaxy-canvas').locator('canvas').first().focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
  await expect(position).not.toHaveText(home);
  await hauler.getByRole('button', { name: /^(Follow|Following) ship$/ }).click();
  await expect(position).toHaveText(home);
  await openTab(hauler, 'Berth');
  await hauler.getByRole('button', { name: 'Undock' }).click();
  await expect(mark).toHaveText('1', { timeout: 20_000 });
  expect((await fleetOf(page)).ships.find((s) => s.name === 'First hauler')?.status).toBe('hovering');
  await mark.click();
  await expect(place('In orbit').getByRole('button')).toHaveCount(1);
  await place('In orbit').getByRole('button').click();
  await hauler.getByRole('button', { name: 'Land', exact: true }).click();
  await expect(mark).toHaveText('2', { timeout: 20_000 });

  for (const [resource, tons] of [['ore', 900], ['steel_l', 700], ['silicon', 90], ['fuel_cells', 550]] as const)
    expect((await page.request.post('/api/test/grant', { data: { planetId, resource, tons } })).ok()).toBe(true);
  await colony();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  await expect(page.locator('.planet-craft')).toHaveCount(2, { timeout: 20_000 });
  const { tilePx, hand: deck, panel, unlockCard, placeCard, openPanel } = await boardHelpers(page, planetId);
  for (const key of ['depot', 'spaceport', 'shipyard']) await unlockCard(key);
  await placeCard('spaceport', tilePx(0));
  // The new site has no berth yet: the hauler keeps its ground.
  await placeCard('shipyard', tilePx(1));

  // Once the port opens, the hauler takes a berth. The Sovereign's craft never does.
  const port = page.locator('.craft-mark[data-sign=port]');
  await expect(port).toHaveText('1/2', { timeout: 60_000 });
  await expect(page.locator('.planet-craft')).toHaveCount(1);
  const pad = (await page.locator('.planet-craft').boundingBox())!;
  expect(Math.min(pad.width, pad.height)).toBeGreaterThanOrEqual(40);
  await shot(page, 'where-01-berth');

  await expect(async () => {
    await openPanel(tilePx(1), /shipyard · L1/);
  }).toPass({ timeout: 60_000 });
  const yard = await openBlock(panel, 'hulls');
  // The yard refuses a third small hull at a full port. Only a new civil M may
  // leave it without a berth, for its first departure.
  for (const [name, category, hull] of [[`Berth A ${runId}`, 'cargo', 's'], [`Berth B ${runId}`, 'civil', 'm']] as const) {
    await yard.getByLabel('Category').selectOption(category);
    await yard.getByLabel('Size').selectOption(hull);
    await yard.getByLabel('Ship name').fill(name);
    await yard.getByRole('button', { name: 'Lay the keel' }).click();
    await confirmSpend(page);
    await expect
      .poll(async () => (await fleetOf(page)).ships.find((s) => s.name === name)?.status ?? 'absent', { timeout: 60_000 })
      .toBe('docked');
  }
  // Two berths, three hulls: the third one is counted, named and still listed.
  await page.keyboard.press('Escape');
  await expect(port).toHaveText(/^2\/2\s*\+1$/, { timeout: 30_000 });
  await expect(port).toHaveAccessibleName(/2 of 2 berths taken, 1 without a berth/);
  await port.focus();
  await page.keyboard.press('Enter');
  const card = page.getByRole('complementary', { name: /^Spaceport/ });
  await expect(card).toBeFocused();
  await expect(card).toContainText('1 hull has no berth');
  await expect(place('At the dock').getByRole('button')).toHaveCount(3);
  await shot(page, 'where-02-overflow');
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await expect(port).toBeFocused();
  // Escape also works from the sign itself.
  await page.keyboard.press('Enter');
  await expect(card).toBeFocused();
  await port.focus();
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);

  // A list closed by a building order stays closed afterwards.
  await port.click();
  await expect(card).toBeVisible();
  const depot = deck.getByRole('article').filter({ hasText: /^depot/ }).first();
  await openCard(depot);
  await depot.getByRole('button', { name: 'Place' }).click();
  await expect(card).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(port).toBeVisible();
  await expect(card).toHaveCount(0);

  // Out of the picture, the sign keeps its place in the Tab order and the
  // view comes back to its port. An open list survives the move.
  await port.click();
  await page.getByTestId('planet-canvas').locator('canvas').focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('=');
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown');
  await expect(card).toBeVisible();
  const inView = () =>
    port.evaluate((n) => {
      const r = n.getBoundingClientRect(), f = document.querySelector('.planet-canvas')!.getBoundingClientRect();
      return r.x >= f.x && r.right <= f.right && r.y >= f.y && r.bottom <= f.bottom;
    });
  expect(await inView()).toBe(false);
  await port.focus();
  await expect.poll(inView).toBe(true);
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);

  // The same port on a phone, with a finger.
  const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
  const context = await browser.newContext({ ...phone, baseURL: new URL(page.url()).origin });
  const hand = await context.newPage();
  hand.on('pageerror', (e) => errors.push(e.message));
  await hand.goto('/');
  await hand.getByLabel('E-mail').fill(email);
  await hand.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD);
  await hand.keyboard.press('Enter');
  await hand.getByRole('button', { name: 'Galaxy' }).tap();
  const thumb = hand.getByRole('button', { name: /of your craft landed on/ });
  await expect(thumb).toHaveText('4', { timeout: 30_000 });
  const size = (await thumb.boundingBox())!;
  expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(36);
  await thumb.tap();
  await expect(hand.getByRole('group', { name: 'At the dock', exact: true }).getByRole('button')).toHaveCount(3);
  await hand.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().tap();
  const sign = hand.locator('.craft-mark[data-sign=port]');
  await expect(sign).toBeVisible({ timeout: 40_000 });
  await hand.waitForTimeout(3000);
  const tile = hand.getByRole('button', { name: /^Tile 1 — spaceport/i });
  // On a phone held sideways the far parcels rest at the top edge, the picture
  // being raised to show the whole dome (§14.99). Their sign is held inside the
  // picture, below the planet header, and a finger taps it at once (§14.92).
  const header = (await hand.locator('.planet-plaque').boundingBox())!;
  const picture = (await hand.getByTestId('planet-canvas').boundingBox())!;
  const rest = (await sign.boundingBox())!;
  expect(rest.y).toBeGreaterThanOrEqual(header.y + header.height);
  expect(rest.y + rest.height).toBeLessThanOrEqual(picture.y + picture.height);
  expect(rest.x).toBeGreaterThanOrEqual(picture.x);
  expect(rest.x + rest.width).toBeLessThanOrEqual(picture.x + picture.width);
  const opening = (await tile.boundingBox())!;
  await sign.tap();
  // The berths come into the picture, below the header, beside their list.
  await expect
    .poll(async () => {
      const at = (await tile.boundingBox())!, view = (await hand.getByTestId('planet-canvas').boundingBox())!;
      const list = (await hand.getByRole('complementary', { name: /^Spaceport/ }).boundingBox())!;
      const x = at.x + at.width / 2, y = at.y + at.height / 2;
      return y > view.y + 90 && y < view.y + view.height - 40 && x > view.x + 60 && x < list.x - 40;
    })
    .toBe(true);
  await shot(hand, 'where-03-phone-port');
  // Closing the list gives back the view the player had.
  await hand.getByRole('button', { name: 'Close the list' }).tap();
  await expect.poll(async () => Math.round((await tile.boundingBox())!.y - opening.y)).toBe(0);
  await sign.tap();
  await hand.getByRole('button', { name: /^Command First hauler/ }).tap();
  await expect(hand.getByRole('complementary', { name: 'First hauler' })).toBeVisible();
  await context.close();
  expect(errors).toEqual([]);
});

// A played journey cannot drag with a finger: the drag is sent to the browser.
test('whereabouts: a finger that drags the chart stops the following, and the chart says it', async ({ browser }) => {
  test.setTimeout(240_000);
  const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
  const context = await browser.newContext(phone);
  const page = await context.newPage();
  await registerSovereign(page, `where-f-${runId}@test.local`, 'Thumb');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Galaxy' }).tap();
  const mark = page.getByRole('button', { name: /of your craft landed on/ });
  await expect(mark).toHaveText('2', { timeout: 30_000 });
  await mark.tap();
  await page.getByRole('button', { name: /^Command Sovereign anchor/ }).tap();
  const helm = page.getByRole('complementary', { name: 'Sovereign anchor' });
  const key = helm.getByRole('button', { name: /^(Follow|Following) ship$/ });
  await expect(key).toHaveText('Following');
  const frame = (await page.getByTestId('galaxy-canvas').boundingBox())!, panel = (await helm.boundingBox())!;
  const x = (panel.x + panel.width + frame.x + frame.width) / 2, y = frame.y + frame.height * 0.7;
  const touch = await context.newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let step = 1; step <= 6; step++)
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + step * 15, y: y - step * 5 }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(key).toHaveText('Follow');
  await expect(page.locator('.chart-follow-note').getByRole('status')).toHaveText('The chart stays here');
  await context.close();
});

test('whereabouts: another Sovereign gets no count and no list of craft', async ({ browser }) => {
  test.setTimeout(240_000);
  const [one, two] = [await browser.newContext(), await browser.newContext()];
  const mine = await one.newPage(), theirs = await two.newPage();
  const planetId = await registerSovereign(mine, `where-a-${runId}@test.local`, 'Quiet');
  await registerSovereign(theirs, `where-b-${runId}@test.local`, 'Curious');
  const own = (await fleetOf(mine)).ships.map((s) => s.id);
  // Asked directly, the server never names the other fleet.
  expect((await fleetOf(theirs)).ships.some((s) => own.includes(s.id))).toBe(false);
  expect((await theirs.request.get(`/api/planets/${planetId}`)).ok()).toBe(false);
  await theirs.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Galaxy' }).click();
  await expect(theirs.getByRole('button', { name: /of your craft landed on/ })).toHaveCount(1, { timeout: 30_000 });
  await one.close();
  await two.close();
});

test('whereabouts: without a 3D picture, both views still list and track every craft', async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => {
    const open = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return /webgl/.test(kind) ? null : Reflect.apply(open, this, [kind, ...rest]);
    } as typeof open;
  });
  await registerSovereign(page, `where-c-${runId}@test.local`, 'Dim');
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  const mark = page.getByRole('button', { name: /of your craft landed on/ });
  await expect(mark).toHaveText('2', { timeout: 30_000 });
  await mark.click();
  await page.getByRole('button', { name: /^Command Sovereign anchor/ }).click();
  const position = page.locator('.galaxy-scene__readout span').nth(1);
  const home = await position.innerText();
  await page.getByTestId('galaxy-canvas').locator('canvas:visible').first().focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
  await expect(position).not.toHaveText(home);
  await page.getByRole('button', { name: /^(Follow|Following) ship$/ }).click();
  await expect(position).toHaveText(home);
  await rail.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  const list = page.locator('.surface-craft');
  await expect(list.getByRole('button')).toHaveCount(2, { timeout: 30_000 });
  await list.getByRole('button', { name: /^Command First hauler/ }).click();
  await expect(page.getByRole('complementary', { name: 'First hauler' })).toBeVisible();
});
