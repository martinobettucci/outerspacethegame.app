/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @verifies docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
import { expect, test, type Locator } from '@playwright/test';
import { storageBrake, STORAGE_EDGE_FRACTIONS, type StorageReading } from '@atg/shared';
import { pickEmailByDna, registerSovereign, shot } from './lib.js';
import { confirmSpend } from '../proof/confirmUnlock.js';
import { openBlock } from './panelBlocks';

interface World extends StorageReading {
  tech: { unlocked: string[] };
  buildings: { id: string; key: string; status: string; level: number }[];
}

test('the depot, market and ledger follow the same live storage brake', async ({ page }) => {
  await page.setViewportSize({ width: 1152, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const email = pickEmailByDna(
    'e2e-storage-' + Date.now().toString(36),
    (dna) => dna.available.has('market') && (dna.maxLevel.get('market') ?? 0) >= 2,
    0,
  );
  const planetId = await registerSovereign(page, email, 'Storekeeper', 'Mercantile');
  const url = '/api/planets/' + planetId;
  async function detail(): Promise<World> {
    const response = await page.request.get(url);
    expect(response.ok()).toBe(true);
    return response.json();
  }
  async function post(path: string, data?: object) {
    const response = await page.request.post(path, { data });
    expect(response.ok(), path + ' · ' + await response.text()).toBe(true);
  }
  const grant = (resource: string, tons: number) =>
    post('/api/test/grant', { planetId, resource, tons });

  // Finance the setup only. Use actual construction, the tick worker and a working mine.
  for (const [resource, tons] of Object.entries({ ore: 300, carbon: 60, fuel_cells: 35, water: 60 })) {
    await grant(resource, tons);
  }
  const { tech } = await detail();
  for (const [tileIndex, building] of ['depot', 'market', 'mine'].entries()) {
    if (!tech.unlocked.includes(building)) await post(url + '/unlock', { node: building });
    await post(url + '/build', {
      building, tileIndex, recipe: building === 'mine' ? 'extract:ore' : null,
    });
  }
  const active = async () => (await detail()).buildings.filter((b) => b.status === 'active');
  await expect.poll(async () => (await active()).map((b) => b.key), { timeout: 40_000 })
    .toEqual(expect.arrayContaining(['depot', 'market', 'mine']));
  const market = (await active()).find((b) => b.key === 'market')!;
  await post(url + '/buildings/' + market.id + '/levelup');
  await expect.poll(async () => (await active()).find((b) => b.id === market.id)?.level,
    { timeout: 40_000 }).toBe(2);

  const world = await detail();
  const [start, check] = STORAGE_EDGE_FRACTIONS;
  const target = world.storageCapT * (start + check) / 2;
  if (world.storageUsedT < target) await grant('carbon', target - world.storageUsedT);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button').first().click();
  const curve = (scope: Locator) =>
    scope.getByRole('figure', { name: 'Colony storage' });
  await expect(curve(page.locator('.planet-inspector'))).toHaveAttribute('data-state', 'braking');

  const panel = page.getByRole('region', { name: 'Building settings' });
  await page.getByRole('button', { name: /^Tile 2 — market L2/i }).press('Enter');
  await openBlock(panel, 'storage');
  await expect(curve(panel)).toContainText(/Market pools 0\s*T/);
  const amm = await openBlock(panel, 'pool');
  await amm.getByLabel('First good').selectOption('ore');
  await amm.getByLabel('Second good').selectOption('water');
  await amm.getByLabel('First deposit (T)').fill('60');
  await amm.getByLabel('Second deposit (T)').fill('30');
  await amm.getByRole('button', { name: 'Seed pool' }).click();
  await confirmSpend(page);
  await expect(curve(panel)).toContainText(/Market pools 90\s*T/);
  expect((await detail()).storagePooledT).toBe(90);
  await curve(panel).scrollIntoViewIfNeeded();
  await shot(page, 'storage-market');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Tile 1 — depot L1/i }).press('Enter');
  await openBlock(panel, 'storage');
  await expect(curve(panel)).toHaveAccessibleDescription(/Market pools 90\s*tonnes, included in the total/);
  await expect(curve(panel)).toHaveAttribute('data-state', 'braking');
  await shot(page, 'storage-depot');
  await page.keyboard.press('Escape');

  const opener = page.getByRole('button', { name: 'Planet stats' });
  await opener.press('Enter');
  const ledger = curve(page.getByRole('dialog', { name: 'Planet stats' }));
  await expect(ledger).toBeVisible();
  // Past the tabs and the resources, the Tab key reaches the curve.
  await expect(async () => {
    await page.keyboard.press('Tab');
    await expect(ledger).toBeFocused({ timeout: 50 });
  }).toPass({ intervals: [0], timeout: 20_000 });
  await expect(ledger).toHaveAccessibleDescription(/Full output through 70%.*85%.*stops at 100%/);
  // Compare to an actual background refresh, not a second, slightly later snapshot.
  const response = await page.waitForResponse((r) => new URL(r.url()).pathname === url && r.ok());
  const live: World = await response.json();
  expect(live.storageNext?.u).toBe(check);
  expect(live.storageNext?.atMs).toBeGreaterThan(0);
  await expect(ledger.locator('time')).toHaveAttribute('datetime', new Date(live.storageNext!.atMs!).toISOString());
  const marker = ledger.locator('circle');
  expect(parseFloat((await marker.getAttribute('cx'))!)).toBeCloseTo(live.storageU * 100);
  expect(parseFloat((await marker.getAttribute('cy'))!)).toBeCloseTo((1 - storageBrake(live.storageU)) * 100);
  await expect(ledger).toBeFocused();
  await expect(ledger).toContainText('Next 85%');
  expect(await ledger.evaluate((el) => el.scrollWidth <= el.clientWidth && !el.getAnimations({ subtree: true }).length))
    .toBe(true);
  await shot(page, 'storage-ledger');
  await grant('carbon', live.storageCapT);
  await expect(ledger).toHaveAttribute('data-state', 'over', { timeout: 12_000 });
  await expect(ledger).toContainText('Over capacity · halted');
  await expect(ledger.locator('time')).toHaveCount(0);
  await expect(ledger).toBeFocused();
  await shot(page, 'storage-overfill');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
});
