/** @spec docs/BACKLOG.md#O2-50 | docs/DESIGN_SYSTEM_APP.md §14.136 */
/** @verifies docs/BACKLOG.md#O2-50 | docs/DAT.md §14.139 | docs/MANUAL_PLAN.md §10.119 */
import { expect, test } from '@playwright/test';
import { openTab } from '../proof/shipTabs.js';
import { pickEmailByDna, registerSovereign, shot } from './lib.js';

test('load, unload and launch a carried probe through the ordinary chart', async ({ page }) => {
  test.setTimeout(240_000);
  const email = pickEmailByDna(`cradle-${Date.now()}`, () => true, 0);
  const home = await registerSovereign(page, email, 'Mira');
  const setup = async (path: string, data: object) => {
    const reply = await page.request.post('/api' + path, { data });
    expect(reply.ok(), await reply.text()).toBe(true);
    return reply.json();
  };
  const { crusaderId: shipId } = await setup('/test/spawn-crusader', { planetId: home, name: 'Sparrow' });
  await setup('/test/relocate-ship', { shipId, bodyId: home });
  await setup('/test/grant', { planetId: home, resource: 'steel_l', tons: 20 });
  const itemKey = 'probe_cradle';
  await setup('/test/grant-item', { planetId: home, itemKey });
  await setup(`/ships/${shipId}/install`, { itemKey });
  type Hull = { id: string; accessories: string[]; x: number; y: number };
  const ark = async (): Promise<Hull> => {
    const { ships } = await (await page.request.get('/api/fleet')).json();
    return ships.find((ship: Hull) => ship.id === shipId);
  };
  await expect.poll(async () => (await ark()).accessories, { timeout: 120_000 }).toContain(itemKey);
  const { probeId } = await setup(`/ships/${shipId}/probes`, { level: 1 });
  const { x, y } = await ark();
  const { bodies } = await (await page.request.get('/api/galaxy')).json();
  const target = bodies.find((b: { x: number; y: number }) => {
    const distance = Math.hypot(x - b.x, y - b.y);
    return distance > 2 && distance < 300;
  });
  expect(target).toBeTruthy();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Galaxy' }).click();
  const panel = page.getByRole('complementary', { name: 'Sparrow' });
  await page.getByLabel('Galaxy contact index').selectOption('ship:' + shipId);
  await openTab(panel, 'Systems');
  const cradle = panel.getByRole('region', { name: 'Probe cradle' });
  const load = cradle.getByRole('button', { name: 'Load probe', exact: true });
  await load.focus();
  await page.keyboard.press('Space');
  await cradle.getByRole('button', { name: 'Unload probe' }).click();
  await load.click();
  await expect(cradle).toContainText('1/1');
  await cradle.scrollIntoViewIfNeeded();
  await shot(page, 'probe-cradle-loaded');
  await cradle.getByRole('button', { name: 'Send probe' }).click();
  await page.getByLabel('Choose destination', { exact: true }).selectOption('body:' + target.id);
  const review = page.getByRole('dialog', { name: 'Review course' });
  const response = page.waitForResponse(r => r.url().endsWith(`/ships/${shipId}/cradle`) && r.request().method() === 'POST');
  await review.getByRole('button', { name: 'Launch', exact: true }).click();
  expect(await (await response).json()).toMatchObject({ probeId, arrivesAt: expect.any(String) });
  await expect(cradle).toContainText('0/1');
});
