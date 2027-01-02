/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§7, 9, 14, 17, 21 | docs/DAT.md §§14.77, 14.230 | docs/DESIGN_SYSTEM_APP.md §§14.92, 14.241 | docs/MANUAL_PLAN.md §§5, 10.74, 10.217 */
/** @verifies docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§7, 9, 14, 17, 21 | docs/DAT.md §§14.77, 14.230 | docs/DESIGN_SYSTEM_APP.md §§14.92, 14.241 | docs/MANUAL_PLAN.md §§5, 10.74, 10.217 */
/** Prepared `flight` career, from the home page. A wide desk, a small desk by
 * keyboard, and a phone held sideways, in both languages. The last visit puts
 * the hauler in the warehouse: that releases its pilot, so prepare a new
 * database before another run. */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { openTab } from './shipTabs';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const words = {
  en: {
    mark: /^(\d+) of your craft landed on /,
    dock: 'At the dock', ground: 'On the ground', store: 'In the warehouse', orbit: 'In orbit',
    hauler: 'First hauler', anchor: 'Sovereign anchor', command: 'Command ',
    off: 'Undock', land: 'Land', keep: 'Warehouse', back: 'Retrieve',
    port: /^Spaceport \d+: \d+ of \d+ berths taken/, bay: /^Warehouse: 1 /,
    planets: 'Planets', galaxy: 'Galaxy',
    fleet: /^Fleet/, filter: 'Filter fleet', atDock: 'at the dock', onGround: 'on the ground',
  },
  fr: {
    mark: /^(\d+) de vos appareils posés? sur /,
    dock: 'À quai', ground: 'Au sol', store: 'En entrepôt', orbit: 'En orbite',
    hauler: 'Premier cargo', anchor: 'Ancre souveraine', command: 'Commander ',
    off: 'Décoller', land: 'Atterrir', keep: 'Remiser', back: 'Récupérer',
    port: /^Spatioport \d+ : \d+ quais? occupés? sur \d+/, bay: /^Entrepôt : 1 /,
    planets: 'Planètes', galaxy: 'Galaxie',
    fleet: /^Flotte/, filter: 'Filtrer la flotte', atDock: 'à quai', onGround: 'au sol',
  },
};
/** The control is on the screen and nothing covers its middle. */
const reachable = (control: Locator) =>
  control.evaluate((n) => {
    const r = n.getBoundingClientRect();
    return r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
      n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });

async function aboard(page: Page, fr: boolean) {
  await page.goto('/');
  await page.getByLabel('E-mail').click();
  await page.keyboard.type('flight-2628@atg.local');
  await page.getByLabel('Password', { exact: true }).click();
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 45_000 });
  if (fr) {
    await page.getByRole('button', { name: 'Bridge settings' }).click();
    await page.getByRole('radio', { name: 'Français', exact: true }).click();
    await expect(nav).toHaveAccessibleName('Navigation principale');
    await page.keyboard.press('Escape');
  }
  return nav;
}

/** One whole visit: chart, list, orbit, berth, colony, and storage when asked. */
async function visit(page: Page, lang: 'en' | 'fr', keyboard: boolean, folder: (name: string) => string, store = false) {
  const w = words[lang];
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name: string) => {
    await page.waitForTimeout(1200);
    await page.screenshot({ path: folder(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  const press = async (control: Locator) => {
    if (!keyboard) return control.click();
    await control.waitFor();
    const here = control.and(page.locator(':focus'));
    for (let i = 0; i < 160 && !(await here.count()); i++) await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
    await page.keyboard.press('Enter');
  };
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
  const list = (place: string) => page.getByRole('group', { name: place, exact: true });
  const mark = page.getByRole('button', { name: w.mark });
  const count = (n: number) => expect(mark).toHaveText(String(n), { timeout: 20_000 });

  const nav = await aboard(page, lang === 'fr');

  // The fleet list and its search write the word of the place.
  await press(nav.getByRole('button', { name: w.fleet }));
  const row = (name: string) => page.locator('.fleet-choice').filter({ hasText: name });
  await expect(row(w.hauler).locator('em')).toContainText(w.atDock);
  await expect(row(w.anchor).locator('em')).toContainText(w.onGround);
  await shot('0-fleet');
  const search = page.getByRole('searchbox', { name: w.filter });
  if (keyboard) {
    const here = search.and(page.locator(':focus'));
    for (let i = 0; i < 160 && !(await here.count()); i++) await page.keyboard.press('Tab');
    await expect(search).toBeFocused();
  } else await search.click();
  await page.keyboard.type('"' + w.onGround + '"');
  await expect(row(w.anchor)).toBeVisible();
  await expect(row(w.hauler)).toHaveCount(0);
  await shot('0-fleet-ground');
  // Escape empties the field, which keeps the keyboard.
  await page.keyboard.press('Escape');
  await page.keyboard.type('"' + w.atDock + '"');
  await expect(row(w.hauler)).toBeVisible();
  await expect(row(w.anchor)).toHaveCount(0);
  await shot('0-fleet-dock');
  await page.keyboard.press('Escape');

  await press(nav.getByRole('button', { name: w.galaxy }));
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(3000);
  await count(2);
  await shot('1-chart');

  // The mark opens the world's own list.
  await press(mark);
  await expect(list(w.ground)).toContainText(w.anchor);
  await expect(list(w.dock)).toContainText(w.hauler);
  expect(await reachable(list(w.ground).getByRole('button').first())).toBe(true);
  await shot('2-world-list');
  await press(button(w.command + w.hauler + ' · ' + w.dock));
  const desk = page.getByRole('complementary', { name: w.hauler });
  await expect(desk).toBeVisible();
  await expect(desk.locator('.helm-signal strong')).toHaveText(w.atDock);
  await shot('2b-panel-dock');

  // Off the berth, the hull comes back on the chart and circles the world.
  await openTab(desk, 'Berth');
  await press(desk.getByRole('button', { name: w.off, exact: true }));
  await count(1);
  await shot('3-orbit');
  await press(mark);
  await press(button(w.command + w.hauler + ' · ' + w.orbit));
  await press(desk.getByRole('button', { name: w.land, exact: true }));
  await count(2);

  // The colony shows the same hull on the port, then the warehouse holds it.
  const world = nav.getByRole('group', { name: w.planets, exact: true }).getByRole('button').first();
  await press(world);
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(5000);
  const port = page.getByRole('button', { name: w.port });
  expect(await reachable(port)).toBe(true);
  await expect(port).toHaveText(/^1\/\d+$/);
  await expect(button(w.command + w.anchor + ' · ' + w.ground)).toBeVisible();
  await shot('4-colony');
  await press(port);
  await expect(list(w.dock)).toContainText(w.hauler);
  // The view has brought the port beside its list.
  expect(await reachable(port)).toBe(true);
  expect(await reachable(list(w.dock).getByRole('button').first())).toBe(true);
  await shot('5-port-list');
  await page.keyboard.press('Escape');
  await expect(list(w.dock)).toHaveCount(0);
  if (store) {
    await press(port);
    await press(button(w.command + w.hauler + ' · ' + w.dock));
    await expect(desk).toBeVisible();
    await openTab(desk, 'Berth');
    await press(desk.getByRole('button', { name: w.keep, exact: true }));
    await expect(desk.getByRole('button', { name: w.back, exact: true })).toBeVisible();
    await count(2);
    await press(world);
    const bay = page.getByRole('button', { name: w.bay });
    await expect(bay).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(4000);
    await expect(port).toHaveText(/^0\/\d+$/);
    await press(bay);
    await expect(list(w.store)).toContainText(w.hauler);
    await shot('6-warehouse-list');
    await press(button(w.command + w.hauler + ' · ' + w.store));
    await openTab(desk, 'Berth');
    await expect(desk.getByRole('button', { name: w.back, exact: true })).toBeVisible();
  }

  // The Sovereign's own craft answers from the ground of the colony.
  await press(world);
  await page.waitForTimeout(4000);
  await press(button(w.command + w.anchor + ' · ' + w.ground));
  const sovereign = page.getByRole('complementary', { name: w.anchor });
  await expect(sovereign).toBeVisible();
  await expect(sovereign.locator('.helm-signal strong')).toHaveText(w.onGround);
  await shot('7-anchor');
  expect(errors).toEqual([]);
}

test.describe('small desk', () => {
  test.use({ viewport: { width: 1152, height: 720 }, contextOptions: { reducedMotion: 'reduce' } });
  test('Find every craft with the keyboard alone, in French', async ({ page }, info) => {
    test.setTimeout(500_000);
    await visit(page, 'fr', true, (n) => info.outputPath(n));
  });
});
test.describe('phone', () => {
  test.use(phone);
  for (const lang of ['en', 'fr'] as const)
    test('Find every craft on a phone held sideways, ' + lang, async ({ page }, info) => {
      await visit(page, lang, false, (n) => info.outputPath(n));
    });
});
test('Find every craft from a wide desk', async ({ page }, info) => {
  await visit(page, 'en', false, (n) => info.outputPath(n), true);
});
