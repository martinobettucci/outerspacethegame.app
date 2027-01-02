/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/**
 * A telescope and a port lose their crew, then get it back. The panel reads
 * the service, the quay makes a hull wait, and the server refuses its freight
 * until it opens. With nobody at work the port still opens.
 */
import { expect, test } from '@playwright/test';
import { quayWaitHours, SERVICE_FLOOR, telescopeRangePc } from '@atg/shared';
import { boardHelpers, pickEmailByDna, registerSovereign, selectFleetShip, shot } from './lib.js';
import { helpMark, visit } from './helpMark.js';
import { openTab } from '../proof/shipTabs.js';
import { blockOf } from './panelBlocks';

interface World {
  buildings: { key: string; status: string; workforce: number; workforceOptimal: number; service: { rate: number; present: number; needed: number } | null }[];
}
interface Fleet { ships: { id: string; name: string; status: string; quayOpensAt?: string }[] }

test('a service without its crew slows down, never stops, and comes back', async ({ page }) => {
  test.setTimeout(300_000);
  const email = pickEmailByDna(`e2e-crew-${Date.now().toString(36)}`, (dna) => dna.available.has('spaceport'), 0);
  const planetId = await registerSovereign(page, email, 'Quartermaster');
  const url = '/api/planets/' + planetId;
  const world = async () => (await page.request.get(url).then((r) => r.json())) as World;
  const building = async (key: string) => (await world()).buildings.find((b) => b.key === key)!;
  const hull = async () => ((await page.request.get('/api/fleet').then((r) => r.json())) as Fleet).ships.find((s) => s.name === 'First hauler')!;
  const post = (path: string, data?: object) => page.request.post(path, { data });

  // Finance the sites, then build with the ordinary orders.
  for (const [resource, tons] of Object.entries({ ore: 400, steel_l: 200, silicon: 60, fuel_cells: 60 }))
    expect((await post('/api/test/grant', { planetId, resource, tons })).ok()).toBe(true);
  for (const [tileIndex, key] of ['telescope', 'spaceport'].entries()) {
    if (key === 'spaceport') await post(url + '/unlock', { node: key });
    const order = await post(url + '/build', { building: key, tileIndex, recipe: null });
    expect(order.ok(), await order.text()).toBe(true);
  }
  await expect.poll(async () => (await world()).buildings.map((b) => b.status), { timeout: 60_000 }).toEqual(['active', 'active']);

  await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });
  const board = await boardHelpers(page, planetId);
  const reading = board.panel.getByRole('region', { name: 'Service of this building' });
  const staff = async (people: number | 'target') => {
    const shift = blockOf(board.panel, 'shift');
    if (people === 'target') await shift.getByRole('button', { name: /^(Best crew|Take everyone)/ }).click();
    else await shift.getByRole('spinbutton').fill(String(people));
    await shift.getByRole('button', { name: 'Apply' }).click();
  };
  const floor = Math.floor(SERVICE_FLOOR * 100) + ' %';
  const percent = (value: string) => new RegExp('^' + value.replace(' ', '\\s*') + '$');

  // The recommended crew gives the full service, once the first day of the team is over.
  await expect.poll(async () => (await building('telescope')).service!.rate, { timeout: 60_000 }).toBe(1);
  await board.openPanel(board.tilePx(0), /telescope · L1/);
  await expect(reading.getByText(percent('100 %'))).toBeVisible();
  await expect(reading).toContainText(`${telescopeRangePc(1)}`);
  await staff(0);
  await expect(reading.getByText(percent(floor))).toBeVisible();
  await expect(reading).toContainText(String(Math.floor(telescopeRangePc(1, SERVICE_FLOOR))));
  await expect(reading).toHaveAttribute('data-short', 'true');
  await reading.scrollIntoViewIfNeeded();
  await shot(page, 'service-01-telescope');
  // The one mark of the block: a telescope opens the part about its sight.
  await visit(page, helpMark(blockOf(board.panel, 'shift'), 'What a telescope sees'), 'What a telescope sees');
  await staff('target');
  // Everyone is back. A team that has just changed keeps a few thousandths to win for a day.
  await expect(reading).toHaveAttribute('data-short', 'false');
  await expect(reading.getByText(/^(99|100)\s*%$/)).toBeVisible();
  expect((await building('telescope')).service!.rate).toBeGreaterThan(0.99);
  await page.keyboard.press('Escape');

  // The port: a hull that lands without a crew waits, then its quay opens.
  await board.openPanel(board.tilePx(1), /spaceport · L1/);
  await staff(0);
  await expect(reading.getByText(percent(floor))).toBeVisible();
  await expect(reading.getByText('Wait, hull S')).toBeVisible();
  await reading.scrollIntoViewIfNeeded();
  await shot(page, 'service-02-port');
  await page.keyboard.press('Escape');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await selectFleetShip(page, (s) => s.name === 'First hauler');
  const helm = page.getByRole('complementary', { name: 'First hauler' });
  await openTab(helm, 'Berth');
  await helm.getByRole('button', { name: 'Undock' }).click();
  await expect.poll(async () => (await hull()).status).toBe('hovering');
  const { id } = await hull();
  const load = () => post(`/api/ships/${id}/cargo`, { resource: 'ore', tons: 1, direction: 'load' });
  const landedAt = Date.now();
  await helm.getByRole('button', { name: 'Land', exact: true }).click();
  await expect.poll(async () => (await hull()).status, { intervals: [100] }).toBe('docked');
  const early = await load();
  expect(early.status()).toBe(409);
  expect(await early.text()).toContain('quay');
  const { quayOpensAt } = await hull();
  expect(Date.parse(quayOpensAt!) - landedAt).toBeLessThan((quayWaitHours('s', SERVICE_FLOOR) * 3_600_000) / 7200 + 3_000);
  await expect.poll(async () => (await load()).status(), { timeout: 20_000 }).toBe(200);
  expect((await hull()).quayOpensAt).toBeUndefined();
  expect((await building('spaceport')).workforce).toBe(0);
});
