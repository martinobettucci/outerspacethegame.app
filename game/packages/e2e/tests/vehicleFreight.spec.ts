/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §9 | docs/DAT.md §14.88 */
/** @verifies docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
import { expect, test } from '@playwright/test';
import { localRun } from '../localRun';
import type { FreightDeck } from '@atg/shared';
import { pickEmailByDna, registerSovereign, selectFleetShip } from './lib';
import { openBlock } from './panelBlocks';

const radar = process.env.ATG_VIEW_OFF === '1';
test.use({
  screenshot: 'only-on-failure', actionTimeout: 90_000, contextOptions: { reducedMotion: 'reduce' },
  launchOptions: {
    executablePath: localRun('technical').executablePath,
    args: [radar ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  },
});

test('a stored hull can travel in a hold and return to the same size balance', async ({ page }, info) => {
  test.setTimeout(360_000);
  const checkPortraits = async () => {
    const portraits = page.locator('.vf-cell img, .vf-portrait img');
    await expect(portraits).toHaveCount(2);
    const line = page.locator('.vf-cell small');
    expect(await line.evaluate(el => {
      const cell = el.closest('button')!.getBoundingClientRect();
      const bounds = el.getBoundingClientRect();
      return el.scrollWidth <= el.clientWidth && bounds.left >= cell.left && bounds.right <= cell.right;
    })).toBe(true);
    for (const art of await portraits.all()) {
      await expect(art).toBeVisible();
      await expect.poll(() => art.evaluate((image: HTMLImageElement) => image.naturalWidth),
        { timeout: 30_000 }).toBeGreaterThan(0);
    }
  };
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const person = pickEmailByDna('e2e-freight-' + Date.now().toString(36),
    av => (['shipyard', 'spaceport', 'warehouse'] as const).every(k => av.available.has(k)), 0);
  const bodyId = await registerSovereign(page, person, 'Longshore');
  const root = '/api/planets/' + bodyId;
  async function post(url: string, data?: object) {
    const response = await page.request.post(url, { data });
    expect(response.ok(), url + ' · ' + response.status()).toBe(true);
  }
  for (const [resource, tons] of Object.entries({ ore: 600, silicon: 100, carbon: 100, steel_l: 260, fuel_cells: 90 }))
    await post('/api/test/grant', { planetId: bodyId, resource, tons });
  for (const node of ['depot', 'warehouse', 'spaceport', 'shipyard']) {
    const result = await page.request.post(root + '/unlock', { data: { node } });
    if (!result.ok()) expect((await result.json()).error).toBe('already_unlocked');
  }
  await post(root + '/build', { building: 'warehouse', tileIndex: 0, recipe: null });
  await post(root + '/build', { building: 'shipyard', tileIndex: 1, recipe: null });
  const planet = async () => (await page.request.get(root)).json();
  await expect.poll(async () => (await planet()).buildings
    .filter((b: { key: string; status: string }) => ['warehouse', 'shipyard'].includes(b.key) && b.status === 'active')
    .length, { timeout: 90_000 }).toBe(2);
  await post(root + '/ships', { category: 'civil', size: 's', name: 'Kestrel' });
  const ships = async () => (await (await page.request.get('/api/fleet')).json()).ships as
    Array<{ id: string; name: string; status: string; vehicleContainers: number }>;
  // Without a port the new hull goes from the yard to a private place.
  await expect.poll(async () => (await ships()).find(s => s.name === 'Kestrel')?.status,
    { timeout: 90_000 }).toBe('warehoused');
  const hull = (await ships()).find(s => s.name === 'Kestrel')!;
  const carrier = (await ships()).find(s => s.name === 'First hauler')!;
  const api = '/api/ships/' + carrier.id;
  const deck = async (): Promise<FreightDeck> => {
    const response = await page.request.get(api + '/vehicles');
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toBe('private, no-store');
    return response.json();
  };
  const order = { bodyId, kind: 'ship', vehicleId: hull.id, direction: 'load' };
  const invalid = await page.request.post(api + '/vehicle-freight', { data: { ...order, size: 's' } });
  expect(invalid.status()).toBe(400);
  expect((await deck()).vehicles[0]?.carrierId).toBeNull();

  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  const tiles = radar ? page.getByRole('region', { name: 'Surface radar' })
    : page.getByRole('group', { name: 'Planet surface tiles' });
  const tile = tiles.getByRole('button', { name: /Tile 1 .*warehouse/i });
  await expect(tile).toBeAttached({ timeout: 60_000 });
  await tile.press('Enter');
  await openBlock(page, 'store', (line) => line.press('Enter'));
  await page.getByRole('button', { name: 'Open warehouse', exact: true }).press('Enter');
  const store = page.getByRole('dialog', { name: 'Warehouse command deck' });
  const candidate = store.getByRole('button', { name: /Stored · Kestrel/ });
  await candidate.press('Enter');
  await expect(store.getByText('Hold · 0 → 1 / 3')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(candidate).toBeFocused();
  await page.keyboard.press('Enter');
  await checkPortraits();
  await page.screenshot({ path: info.outputPath('01-warehouse.png') });
  await store.getByRole('button', { name: 'Load vehicle', exact: true }).press('Enter');
  await expect(store.getByRole('button', { name: /Aboard · Kestrel/ })).toBeVisible();
  await expect.poll(async () => (await planet()).vehicles.stored.s).toBe(0);
  expect((await ships()).find(s => s.id === hull.id)).toBeUndefined();
  expect((await deck()).vehicles[0]).toMatchObject({ id: hull.id, carrierId: carrier.id });
  const repeated = await page.request.post(api + '/vehicle-freight', { data: order });
  expect(repeated.status()).toBe(409);
  expect((await repeated.json()).error).toBe('not_available');
  expect((await deck()).carriers[0]?.used).toBe(1);
  await store.getByRole('button', { name: 'Close warehouse' }).press('Enter');

  await nav.getByRole('button', { name: 'Galaxy' }).press('Enter');
  await expect(page.getByLabel('Galaxy contact index')).toBeAttached({ timeout: 60_000 });
  await selectFleetShip(page, s => s.id === carrier.id);
  await page.getByRole('complementary', { name: 'First hauler' }).getByRole('button', { name: /Open hull/ }).click();
  const hold = page.getByRole('dialog', { name: /Open hull/ });
  const rack = hold.getByRole('region', { name: 'Cargo containers' });
  await expect(rack).toContainText('1/3 containers');
  await rack.getByRole('button', { name: /Aboard · Kestrel/ }).click();
  await expect(hold.getByText('Hold · 1 → 0 / 3')).toBeVisible();
  await checkPortraits();
  await page.screenshot({ path: info.outputPath('02-hold.png') });
  await hold.getByRole('button', { name: 'Unload vehicle', exact: true }).click();
  await expect(hold.getByRole('button', { name: /Stored · Kestrel/ })).toBeVisible();
  await expect(rack).toContainText('0/3 containers');
  await expect.poll(async () => (await planet()).vehicles.stored.s).toBe(1);
  expect((await ships()).find(s => s.id === hull.id)?.status).toBe('warehoused');
  expect((await deck()).vehicles[0]).toMatchObject({ id: hull.id, carrierId: null });

  // The same hull screen, cell and manual page in French.
  await hold.getByRole('button', { name: 'Close hull' }).click();
  await page.getByRole('button', { name: 'Bridge settings' }).click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('complementary', { name: 'Premier cargo' }).getByRole('button', { name: /Examiner la coque/ }).click();
  const coque = page.getByRole('dialog', { name: /Examiner la coque/ });
  const ashore = coque.getByRole('region', { name: 'Véhicules à terre' });
  await ashore.getByRole('button', { name: /En réserve · Kestrel · S · #[0-9a-f]{6} · 1 conteneur$/ }).click();
  await expect(coque.getByText('Soute · 0 → 1 / 3')).toBeVisible();
  await expect(coque.getByRole('button', { name: 'Charger le véhicule', exact: true })).toBeEnabled();
  await expect(coque.locator('.vf-dossier')).not.toContainText(/vehicle|carrier|hold|stored/i);
  await expect(coque.locator('.vf-dossier dl')).toContainText('En réserve', { useInnerText: true });
  await page.screenshot({ path: info.outputPath('03-coque.png') });
  expect(errors).toEqual([]);
});
