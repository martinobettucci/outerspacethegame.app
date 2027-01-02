/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM.md §§5–8 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.110–14.113 */
/** @verifies docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM.md §§5–8 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.110–14.113 | docs/MANUAL_PLAN.md §§5, 10.95 */
/** Nothing of the former interface is left in the panels of a world, of the chart and in what waits or fails. */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { readThrough } from './bridgeLook.js';
import { rail, speak } from './frenchTour.js';
import { pickEmailByDna, registerSovereign } from './lib.js';

const run = Date.now().toString(36);
const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const plans = ['workshop', 'warehouse', 'spaceport'] as const;

/** A colony with one building of each kind that carries its own station, and a probe pad. */
async function furnish(page: Page, planet: string) {
  const post = async (path: string, data: object) => {
    const r = await page.request.post('/api' + path, { data });
    expect(r.ok(), path + ' ' + (await r.text())).toBe(true);
  };
  const world = async () => (await page.request.get('/api/planets/' + planet)).json();
  for (const resource of ['ore', 'silicon', 'carbon', 'steel_l']) await post('/test/grant', { planetId: planet, resource, tons: 300 });
  const { tech } = await world();
  for (const [tileIndex, building] of plans.entries()) {
    if (!tech.unlocked.includes(building)) await post(`/planets/${planet}/unlock`, { node: building });
    await post(`/planets/${planet}/build`, { building, tileIndex, recipe: null });
  }
  if (tech.available.includes('probe_pad') || tech.unlocked.includes('probe_pad')) {
    if (!tech.unlocked.includes('probe_pad')) await post(`/planets/${planet}/unlock`, { node: 'probe_pad' });
    await post(`/planets/${planet}/build`, { building: 'probe_pad', tileIndex: null, recipe: null });
  }
  await expect
    .poll(async () => (await world()).buildings.filter((b: { status: string }) => b.status === 'constructing').length, { timeout: 90_000 })
    .toBe(0);
}

async function tour(page: Page, size: string) {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const email = pickEmailByDna(`e2e-bridge-${size}-${run}`, (dna) => [...plans, 'probe_pad'].every((p) => dna.available.has(p as never)), 0);
  const planet = await registerSovereign(page, email, 'Ansa');
  await furnish(page, planet);
  const { bodies } = (await (await page.request.get('/api/galaxy')).json()) as { bodies: { id: string; bodyType: string; ownerId: string | null }[] };
  const { ships } = (await (await page.request.get('/api/fleet')).json()) as { ships: { id: string; name: string }[] };

  for (const lang of ['en', 'fr'] as const) {
    const fr = lang === 'fr';
    await speak(page, lang);
    await page.keyboard.press('Escape');
    const look = (panel: Locator, name: string) => readThrough(page, panel, `bridge-windows-${size}-${lang}-${name}`);
    const station = (en: string, french: string) => rail(page).getByRole('button', { name: new RegExp('^' + (fr ? french : en)) }).click();
    const world = () => rail(page).locator('.world-ports').getByRole('button').first().click();

    // The world: its plaque, its inspector, then the station of each building.
    await world();
    await expect(page.locator('.ls-card-dock article').first()).toBeVisible({ timeout: 45_000 });
    await look(page.locator('.planet-plaque'), '1-plaque');
    await look(page.locator('.planet-inspector'), '2-inspector');
    const tiles = page.getByRole('group', { name: fr ? 'Cases de la planète' : 'Planet surface tiles' });
    for (const [i, plan] of plans.entries()) {
      await tiles.getByRole('button', { name: new RegExp(`^(Tile|Case) ${i + 1} .* [LN]\\d`) }).press('Enter');
      await look(page.locator('.ls-building-panel').first(), '3-' + plan);
      if (plan === 'warehouse') {
        await page.locator('.ls-building-panel .ls-button[aria-haspopup=dialog]').last().click();
        await look(page.getByRole('dialog'), '4-deck');
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toHaveCount(0);
      }
      await page.keyboard.press('Escape');
    }

    // The chart: the three kinds of body a new captain meets, then each ship under its tabs.
    await station('Galaxy', 'Galaxie');
    const index = page.locator('.galaxy-contact-index select').first();
    const kinds = {
      own: bodies.find((b) => b.id === planet),
      free: bodies.find((b) => b.bodyType === 'planet' && !b.ownerId),
      star: bodies.find((b) => b.bodyType === 'star'),
    };
    for (const [kind, body] of Object.entries(kinds)) {
      expect(body, kind).toBeTruthy();
      await index.selectOption('body:' + body!.id);
      await look(page.locator('.galaxy-panel--body'), '5-' + kind);
    }
    for (const [i, ship] of ships.entries()) {
      await index.selectOption('ship:' + ship.id);
      const helm = page.locator('.galaxy-panel--ship');
      await expect(helm).toBeVisible();
      const tabs = helm.getByRole('tab');
      for (let t = 0; t < (await tabs.count()); t++) {
        await tabs.nth(t).click();
        await look(helm, `6-ship-${i}-${t}`);
      }
    }

    // One receiver says that an answer is late or missing, and always offers a way on.
    const calls = [
      ['chart', /^\/api\/galaxy$/, () => station('Galaxy', 'Galaxie')],
      ['world', new RegExp(`^/api/planets/${planet}$`), world],
      ['fleet', /^\/api\/fleet$/, () => station('Fleet', 'Flotte')],
      ['market', /census/, () => station('Market', 'Marché')],
      ['comms', /^\/api\/(channels|diplomacy|comms|contacts)/, () => station('Comm', 'Comm')],
    ] as const;
    for (const [name, path, open] of calls) {
      let answer = false;
      let mute = true;
      await page.route((url) => path.test(url.pathname), async (route) => {
        if (answer) return route.fallback();
        while (mute) await new Promise((go) => setTimeout(go, 50));
        await route.fulfill({ status: 500, json: { error: 'internal' } }).catch(() => {});
      });
      await page.goto('/');
      await expect(rail(page)).toBeVisible({ timeout: 45_000 });
      await open();
      const receiver = page.locator('.signal-state');
      await expect(receiver).toHaveAttribute('data-kind', 'wait');
      await look(receiver, `7-${name}-wait`);
      mute = false;
      await expect(receiver).toHaveAttribute('data-kind', 'failed', { timeout: 20_000 });
      await expect(receiver.getByRole('alert')).toBeVisible();
      await look(receiver, `7-${name}-silent`);
      answer = true;
      await receiver.getByRole('button').first().click();
      await expect(receiver).toHaveCount(0, { timeout: 30_000 });
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    }
  }
  expect(errors).toEqual([]);
}

test('panels, waits and failures on a wide desk', ({ page }) => tour(page, '1440'));
test.describe('compact desk', () => {
  test.use({ viewport: { width: 1152, height: 720 } });
  test('the same panels at 1152 × 720', ({ page }) => tour(page, '1152'));
});
test.describe('phone', () => {
  test.use(phone);
  test('the same panels on a phone held sideways', ({ page }) => tour(page, 'phone'));
});
