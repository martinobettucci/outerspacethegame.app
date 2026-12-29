/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.95 */
/** @verifies docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @verifies docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.95 */
/** The windows that open over a station share the bridge hardware, in both languages and at three sizes. */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { E2E_PASSWORD, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { openTab } from '../proof/shipTabs.js';

const run = Date.now().toString(36);
const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];

/** What the eye would refuse: a painted frame missing, a cut text, a second scrollbar. */
const faults = (dialog: Locator) =>
  dialog.evaluate((root) => {
    const found: string[] = [];
    const box = root.querySelector('.hw-window') ?? (root.matches('.hw-window, dialog, .def-confirm') ? root : null);
    if (!box) return ['no frame'];
    const r = box.getBoundingClientRect();
    if (r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight) found.push('outside the screen');
    if (!getComputedStyle(box).backgroundImage.includes('bridge-enamel')) found.push('no painted bezel');
    const scrolls = (n: Element) => {
      const s = getComputedStyle(n);
      return {
        x: /auto|scroll/.test(s.overflowX) && n.scrollWidth > n.clientWidth + 1,
        y: /auto|scroll/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 1,
      };
    };
    for (const n of [box, ...box.querySelectorAll('*')]) {
      const { x, y } = scrolls(n);
      if (x) found.push('sideways scroll: ' + n.className);
      if (y) {
        for (let up = n.parentElement; up && box.contains(up); up = up.parentElement) {
          if (scrolls(up).y) found.push('nested scroll: ' + n.className);
        }
      }
      const own = [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim());
      // Sentences for a screen reader are clipped on purpose.
      if (!own || n.closest('[class*=sr-only], [class*=visually]') || (n as HTMLElement).offsetWidth < 2) continue;
      const style = getComputedStyle(n);
      if (parseFloat(style.fontSize) < 11) found.push('small text: ' + n.textContent!.slice(0, 40));
      if (style.display !== 'inline' && n.scrollWidth > n.clientWidth + 1) found.push('cut text: ' + n.textContent!.slice(0, 40));
    }
    for (const key of box.querySelectorAll('button')) {
      const k = key.getBoundingClientRect();
      const out = [...key.querySelectorAll('*')].some((n) => {
        const c = n.getBoundingClientRect();
        return c.height > 0 && (c.top < k.top - 1 || c.bottom > k.bottom + 1 || c.right > k.right + 1);
      });
      if (out) found.push('outside its key: ' + key.textContent!.slice(0, 40));
    }
    for (const key of box.querySelectorAll('.hw-key')) {
      // The keys of a closed tab have no box. They are measured with their tab open.
      if (!key.checkVisibility()) continue;
      const k = key.getBoundingClientRect();
      if (Math.min(k.width, k.height) < 43.9) found.push('small key');
    }
    return found;
  });

const speak = async (page: Page, fr: boolean) => {
  await page.getByRole('button', { name: /^(Bridge settings|Réglages.*)$/ }).click();
  await page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true }).click();
  await page.keyboard.press('Escape');
};
const land = async (page: Page) => {
  await page
    .getByRole('navigation', { name: /^(Main|Navigation principale)$/ })
    .getByRole('group', { name: /^(Planets|Planètes)$/ })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 45_000 });
};

async function tour(page: Page, size: string) {
  test.setTimeout(420_000);
  const email = pickEmailByDna(`e2e-windows-${size}-${run}`, (dna) => dna.available.has('workshop'), 0);
  await registerSovereign(page, email, 'Ansa');
  await land(page);
  for (const fr of [false, true]) {
    const tag = `station-windows-${size}-${fr ? 'fr' : 'en'}-`;
    if (fr) await speak(page, true);
    const look = async (dialog: Locator, name: string) => {
      await expect(dialog).toBeVisible();
      await page.waitForTimeout(500);
      await shot(page, tag + name);
      expect.soft(await faults(dialog), tag + name).toEqual([]);
    };

    const stats = page.getByRole('dialog', { name: fr ? 'Bilan planétaire' : 'Planet stats' });
    await page.getByRole('button', { name: fr ? 'Bilan planétaire' : 'Planet stats' }).click();
    await look(stats, '1-stats');
    const glass = stats.locator('.hw-window__glass');
    await stats.getByTestId('storage-curve').focus();
    await page.keyboard.press('End');
    await expect(stats.getByTestId('storage-curve')).toBeInViewport();
    // The tabs stay in sight at the end of a long page.
    await expect(stats.getByRole('tab').first()).toBeInViewport({ ratio: 0.99 });
    await expect.poll(() => glass.evaluate((n) => n.scrollHeight - n.clientHeight - n.scrollTop)).toBeLessThan(2);
    await look(stats, '2-stats-end');
    for (const name of fr ? ['Population', 'Travail', 'Industrie'] : ['Population', 'Work', 'Industry']) {
      await stats.getByRole('tab', { name }).click();
      await look(stats, `2-stats-${name.toLowerCase()}`);
    }
    await page.keyboard.press('Escape');
    await expect(stats).toHaveCount(0);

    await page.getByRole('button', { name: fr ? /ADN technologique/ : /Technology DNA/ }).click();
    const tree = page.getByRole('dialog', { name: fr ? 'Constellation technologique' : 'Technology Constellation' });
    // The chart names its keys in the bridge language (DAT §14.93).
    await tree.getByRole('button', { name: fr ? /^Atelier,/ : /^Workshop,/ }).click();
    await look(tree, '3-technology');
    // The six tiers stay in sight together, and no two keys share a place.
    expect
      .soft(
        await tree.locator('.tech-tree-node').evaluateAll((nodes) => {
          const boxes = nodes.map((n) => n.getBoundingClientRect());
          const map = document.querySelector('.tech-tree-map')!.getBoundingClientRect();
          return boxes.filter(
            (a, i) =>
              a.left < map.left || a.right > map.right ||
              boxes.some((b, j) => i < j && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom),
          ).length;
        }),
      )
      .toBe(0);
    await expect.soft(tree.locator('.tech-dossier__unlock')).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(tree).toHaveCount(0);

    await page.getByRole('button', { name: fr ? 'Durées' : 'Durations', exact: true }).click();
    await look(page.getByRole('dialog', { name: fr ? 'Durées' : 'Durations' }), '4-durations');
    await page.keyboard.press('Escape');

    const hand = page.getByRole('region', { name: fr ? 'Cartes de construction' : 'Construction cards' });
    const card = hand.locator('article[data-plan=mine]');
    await card.click({ position: { x: 16, y: 60 } });
    const place = card.getByRole('button', { name: fr ? 'Placer' : 'Place', exact: true });
    if (!(await page.locator('.ls-recipe-list').count())) await place.click();
    const route = page.getByRole('dialog').filter({ has: page.locator('.ls-recipe-list') });
    await look(route, '5-production');
    await page.keyboard.press('Escape');
    await expect(route).toHaveCount(0);
    await page.keyboard.press('Escape');
  }
}

test('stats, technology, durations and production routing on a wide desk', ({ page }) => tour(page, '1440'));
test.describe('compact desk', () => {
  test.use({ viewport: { width: 1152, height: 720 } });
  test('the same windows at 1152 × 720', ({ page }) => tour(page, '1152'));
});
test.describe('phone', () => {
  test.use(phone);
  test('the same windows on a phone held sideways', ({ page }) => tour(page, 'phone'));
});

test('the buildings of a busy world fits every size', async ({ page }) => {
  test.setTimeout(240_000);
  const id = await registerSovereign(page, `e2e-windows-staff-${run}@test.local`, 'Ansa');
  const world = await (await page.request.get('/api/planets/' + id)).json();
  const r = await page.request.post(`/api/planets/${id}/build`, { data: { building: 'mine', tileIndex: 0, recipe: 'extract:' + world.deposits[0].resource } });
  expect(r.ok(), await r.text()).toBe(true);
  // The real mine, repeated with the longest names and reasons a grown world shows.
  await page.route('**/api/planets/' + id, async (route) => {
    const answer = await route.fetch();
    const body = await answer.json();
    const mine = body.buildings.find((b: { key: string }) => b.key === 'mine');
    const rows = [
      ['fuelcell_plant', 'heavy_water_electrolysis', 'input:deuterium', 'active'],
      ['crystal_extractor', 'extract:crystal_temperate', 'storage_brake', 'constructing'],
      ['artificial_planet_yard', null, 'understaffed', 'demolishing'],
    ] as const;
    if (mine)
      body.buildings = [mine, ...rows.map(([key, recipe, limiting, status], i) => ({
        ...mine, id: `${mine.id.slice(0, -1)}${i}`, key, recipe, limiting, status, tileIndex: i + 1,
        workforce: 1250, workforceOptimal: 2500, workforceU: 0.5, effBatchesPerDay: 1234.5,
        // A building under its next level still stands: a first construction has no row.
        ...(status === 'constructing' && { upgradeTo: 2 }),
      }))];
    await route.fulfill({ response: answer, json: body });
  });
  await land(page);
  for (const fr of [false, true]) {
    if (fr) await speak(page, true);
    await page.getByRole('button', { name: fr ? 'Bilan planétaire' : 'Planet stats' }).click();
    const stats = page.getByRole('dialog', { name: fr ? 'Bilan planétaire' : 'Planet stats' });
    await stats.getByRole('tab', { name: fr ? 'Industrie' : 'Industry' }).click();
    await expect(stats.getByTestId('industry').locator('[data-site]')).toHaveCount(4);
    for (const [size, width, height] of [['1440', 1440, 900], ['1152', 1152, 720], ['phone', 1280, 577]] as const) {
      await page.setViewportSize({ width, height });
      // From its tab, Page Down reads to the end.
      await stats.getByRole('tab', { selected: true }).focus();
      for (let i = 0; i < 6; i++) { await page.keyboard.press('PageDown'); await page.waitForTimeout(150); }
      await expect(stats.getByTestId('industry').locator('[data-site]').last()).toBeInViewport();
      await page.waitForTimeout(500);
      await shot(page, `station-windows-${size}-${fr ? 'fr' : 'en'}-6-industry`);
      expect.soft(await faults(stats), size).toEqual([]);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.keyboard.press('Escape');
  }
  await page.unrouteAll({ behavior: 'wait' });
});

test('confirmations and automatic orders wear the same frame', async ({ page }) => {
  test.setTimeout(420_000);
  const { width, height } = { width: 1152, height: 720 };
  await page.setViewportSize({ width, height });
  const login = async (email: string) => {
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD);
    await page.getByRole('button', { name: 'Enter the Silence' }).click();
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 30_000 });
  };
  const leave = async () => {
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByLabel('E-mail')).toBeVisible();
  };
  const host = `e2e-windows-host-${run}@test.local`;
  const hostPlanet = await registerSovereign(page, host, 'Bobward');
  await leave();
  const guest = `e2e-windows-guest-${run}@test.local`;
  await registerSovereign(page, guest, 'Ansa', 'Militarist');
  const fleet = (await (await page.request.get('/api/fleet')).json()) as { ships: { id: string; name: string; hullCategory: string }[] };
  const hauler = fleet.ships.find((s) => /hauler/i.test(s.name))!;

  // The ship's own window lives outside the shell.
  await page.getByLabel('Galaxy contact index').selectOption('ship:' + hauler.id);
  await openTab(page.getByRole('complementary', { name: hauler.name }), 'Trade');
  await page.getByRole('button', { name: /^Automatic orders/ }).click();
  const orders = page.getByRole('dialog', { name: 'Automatic orders' });
  await expect(orders).toBeVisible();
  await orders.getByRole('button', { name: 'Add order' }).click();
  await page.waitForTimeout(400);
  await shot(page, 'station-windows-orders');
  expect.soft(await faults(orders)).toEqual([]);
  await page.keyboard.press('Escape');

  const site = async (path: string, data: object) => {
    const r = await page.request.post(path, { data });
    expect(r.ok(), await r.text()).toBe(true);
  };
  // Free fire asks first. A new career has no warship: the reading alone calls
  // the hauler one, and the window under test is the real one.
  await page.route('**/api/combat*', async (route) => {
    const answer = await route.fetch();
    const board = (await answer.json()) as { ships: { category: string; posture: string }[] };
    for (const ship of board.ships) Object.assign(ship, { category: 'combat', posture: 'hold' });
    await route.fulfill({ response: answer, json: board });
  });
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: /^Defense/ }).click();
  await page.getByRole('button', { name: 'Orders', exact: true }).click();
  await page.getByRole('button', { name: 'Everyone', exact: true }).click();
  await page.getByRole('button', { name: 'Apply orders' }).click();
  const order = page.getByRole('dialog', { name: 'Automatic fire' });
  await expect(order).toBeVisible();
  await shot(page, 'station-windows-combat-order');
  expect.soft(await faults(order)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(order).toHaveCount(0);
  await page.unrouteAll({ behavior: 'wait' });

  // A decision of the diplomatic desk, on a real hail.
  await site('/api/test/relocate-ship', { shipId: hauler.id, bodyId: hostPlanet });
  await site('/api/pings', { bodyId: hostPlanet });
  await leave();
  await login(host);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: /^Comms/ }).click();
  await page.getByRole('button', { name: 'Dismiss hail from Ansa' }).click();
  const decision = page.getByRole('dialog');
  await expect(decision).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, 'station-windows-decision');
  expect.soft(await faults(decision)).toEqual([]);
  await decision.getByRole('button', { name: 'Cancel' }).click();
  await expect(decision).toHaveCount(0);
});
