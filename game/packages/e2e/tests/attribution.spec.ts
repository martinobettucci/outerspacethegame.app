/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { HARVEST_D_MAX_PC, INTEL_TIER_STRATEGIC } from '@atg/shared';
import { installRigViaPipeline, pickEmailByDna, registerSovereign } from './lib.js';

const shot = (page: Page, info: TestInfo, name: string) =>
  page.screenshot({ type: 'jpeg', quality: 96, path: info.outputPath(name + '.jpeg') });

async function post(page: Page, path: string, data?: object) {
  const reply = await page.request.post('/api' + path, { data });
  if (!reply.ok()) throw Error(path + ' ' + await reply.text());
  return reply.json();
}

async function openGalaxy(page: Page) {
  const button = page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Galaxy' });
  if (await button.getAttribute('aria-current') !== 'page') await button.click();
  await expect(page.getByTestId('galaxy-canvas').locator('canvas')).toBeVisible({ timeout: 30_000 });
}

test('Star and Defense report a working rig, then remove its name as soon as it stops', async ({ page }, info) => {
  test.setTimeout(360_000);
  const email = pickEmailByDna('rig-' + Date.now(), av =>
    ['mine', 'workshop', 'telescope'].every(k => av.available.has(k as 'mine' | 'workshop' | 'telescope')) &&
    (av.maxLevel.get('telescope') ?? 0) >= INTEL_TIER_STRATEGIC, 0);
  const captain = 'Sunward ' + String(Date.now()).slice(-6);
  const planet = await registerSovereign(page, email, captain);
  const path = '/planets/' + planet;
  const get = async (endpoint: string) => {
    const reply = await page.request.get('/api' + endpoint);
    expect(reply.ok()).toBe(true);
    return reply.json();
  };
  const home = await get('/galaxy');
  const star = home.bodies.find((b: { bodyType: string }) => b.bodyType === 'star');
  expect(star).toBeDefined();
  expect(star).not.toHaveProperty('harvesters');
  const ship = (await get('/fleet')).ships.find((s: { name: string }) => s.name === 'First hauler');
  for (const [resource, tons] of Object.entries({ ore: 500, silicon: 200, steel_l: 60, crystal_temperate: 10, gold: 10 })) {
    await post(page, '/test/grant', { planetId: planet, resource, tons });
  }
  for (const node of ['mine', 'workshop', 'telescope']) {
    if (!(await get(path)).tech.unlocked.includes(node)) await post(page, path + '/unlock', { node });
  }
  const building = async (key: string) => {
    const d = await get(path);
    return d.buildings.find((b: { key: string; status: string }) => b.key === key && b.status === 'active');
  };
  const { buildingId } = await post(page, path + '/build', { building: 'telescope', tileIndex: 0 });
  await post(page, path + '/build', { building: 'workshop', tileIndex: 1 });
  for (let grade = 1; grade <= INTEL_TIER_STRATEGIC; ++grade) {
    if (grade > 1) await post(page, path + '/buildings/' + buildingId + '/levelup');
    await expect.poll(async () => (await building('telescope'))?.level, { timeout: 65_000 }).toBe(grade);
  }
  await expect.poll(() => building('workshop'), { timeout: 60_000 }).toBeDefined();
  await installRigViaPipeline(page, planet, ship.id, 'harvest_rig');
  await post(page, '/test/ship-fuel', { shipId: ship.id, units: 30 });
  const craft = '/ships/' + ship.id;
  // Approach near the outside of the working band so intake leaves time to inspect both screens.
  await post(page, craft + '/move', { x: star.x + HARVEST_D_MAX_PC - 1, y: star.y });
  await expect.poll(async () => (await get('/fleet')).ships.find((h: { id: string }) => h.id === ship.id)?.status,
    { timeout: 90_000 }).toBe('idle');
  await post(page, craft + '/harvest', { starId: star.id });
  const visit = async () => {
    await openGalaxy(page);
    await page.getByLabel('Galaxy contact index').selectOption('body:' + star.id);
    return page.getByRole('complementary', { name: star.name, exact: true });
  };
  const card = await visit();
  await expect(card).toContainText('First hauler · ' + captain, { timeout: 15_000 });
  await expect(card).not.toContainText(/stock|remaining|reserve|%/i);
  await shot(page, info, 'harvest-star');
  const reading = (await get('/galaxy')).bodies.find((b: { id: string }) => b.id === star.id);
  expect(reading.harvesters).toEqual([{ shipName: ship.name, ownerName: captain, issuedName: 'hauler' }]);
  expect(Object.keys(reading).join(' ')).not.toMatch(/stock|initial|remaining|reserve/i);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Defense' }).click();
  const report = page.locator('details').filter({ hasText: 'Harvest attribution' });
  await report.locator('summary').click();
  await expect(report).toContainText('First hauler · ' + captain);
  await expect(report).toContainText(star.name);
  await expect(report.getByRole('button')).toHaveCount(0);
  const readings = report.locator('.def-readout');
  await expect(readings.first()).toBeInViewport({ ratio: 0.99 });
  const active = readings.filter({ hasText: captain });
  await active.scrollIntoViewIfNeeded();
  await expect(active).toBeInViewport({ ratio: 0.99 });
  await shot(page, info, 'harvest-defense');
  // The same two readings on a compact French bridge.
  await page.getByRole('button', { name: 'Bridge settings' }).click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  const reportFr = page.locator('details').filter({ hasText: 'Collectes stellaires' });
  await expect(reportFr).toContainText('Premier cargo · ' + captain, { timeout: 15_000 });
  if (!(await reportFr.getAttribute('open').then(v => v !== null))) await reportFr.locator('summary').click();
  await reportFr.locator('.def-readout').filter({ hasText: captain }).scrollIntoViewIfNeeded();
  await shot(page, info, 'harvest-defense-fr-390');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('navigation').getByRole('button', { name: 'Galaxie' }).click();
  const localCard = page.getByRole('complementary', { name: star.name, exact: true });
  await page.locator('select').filter({ has: page.locator(`option[value="body:${star.id}"]`) }).first()
    .selectOption('body:' + star.id);
  await expect(localCard).toContainText('Premier cargo · ' + captain, { timeout: 15_000 });
  await expect(localCard).toContainText('Collecteurs');
  await shot(page, info, 'harvest-star-fr');
  await page.getByRole('button', { name: 'Réglages de passerelle' }).click();
  await page.getByRole('radio', { name: 'English', exact: true }).click();
  await page.keyboard.press('Escape');
  await post(page, craft + '/harvest/stop');
  await visit();
  await expect(card).toContainText('No active harvesters', { timeout: 15_000 });
  await expect(card).not.toContainText('First hauler');
  await shot(page, info, 'harvest-stopped');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Defense' }).click();
  await expect(page.locator('.def-lane.def-right')).toBeVisible({ timeout: 20_000 });
  await expect(report.filter({ hasText: captain })).toHaveCount(0);
});
