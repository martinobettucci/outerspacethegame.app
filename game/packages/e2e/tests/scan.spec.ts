/** @spec docs/BACKLOG.md#O2-42 | docs/GEAR_CATALOG.md §3 | docs/DAT.md §14.85 */
/** @verifies docs/BACKLOG.md#O2-42 | docs/GEAR_CATALOG.md §3 | docs/DAT.md §14.85 | docs/DESIGN_SYSTEM_APP.md §14.102 */
/**
 * Technical proof with fixture endpoints: a real pulse ends on the server, the
 * chart sheet dates what it kept, and the direct request still answers with
 * the dated picture once the sounding ship has left.
 */
import { expect, test } from '@playwright/test';
import { pickEmailByDna, registerSovereign, shot } from './lib.js';

const runId = Date.now().toString(36);

test('a deep scan is a dated picture, on the chart and by direct request', async ({ page, browser, baseURL }) => {
  test.setTimeout(180_000);
  const email = pickEmailByDna(`e2e-ds-${runId}`, () => true, 0);
  const home = await registerSovereign(page, email, 'Observer', 'Industrialist');
  const other = await browser.newContext({ baseURL });
  const theirs = await registerSovereign(
    await other.newPage(), pickEmailByDna(`e2e-ds2-${runId}`, () => true, 0), 'Keeper',
  );
  await other.close();

  const post = async (url: string, data: object) => {
    const res = await page.request.post(`/api${url}`, { data });
    expect(res.ok(), `${url}: ${await res.text()}`).toBe(true);
  };
  // Only the larger war hulls carry an observation slot: a fixture carrier.
  const spawn = await page.request.post('/api/test/spawn-crusader', { data: { planetId: home, name: 'Sounder' } });
  const sounder = ((await spawn.json()) as { crusaderId: string }).crusaderId;
  await post('/test/relocate-ship', { shipId: sounder, bodyId: home });
  for (const resource of ['steel_l', 'silicon', 'gold']) {
    await post('/test/grant', { planetId: home, resource, tons: 40 });
  }
  await post('/test/grant-item', { planetId: home, itemKey: 'deep_scan_pulse' });
  await post(`/ships/${sounder}/install`, { itemKey: 'deep_scan_pulse' });
  // Refitting takes game time before the sounder answers.
  await expect.poll(async () => {
    const { ships } = (await page.request.get('/api/fleet').then((r) => r.json())) as {
      ships: { id: string; accessories: string[] }[];
    };
    return ships.find((s) => s.id === sounder)?.accessories ?? [];
  }, { timeout: 60_000 }).toContain('deep_scan_pulse');
  await post('/test/relocate-ship', { shipId: sounder, bodyId: theirs });
  await post(`/ships/${sounder}/conversion`, { itemKey: 'deep_scan_pulse', runPct: 100 });

  const read = async () => {
    const res = await page.request.get(`/api/bodies/${theirs}/intel`);
    expect(res.status(), await res.text()).toBe(200);
    return (await res.json()) as {
      intel: { tier: number; name: string; scan?: { takenAt: string; from: number }; quality?: string };
    };
  };
  // Twelve game hours at this campaign's rate, then the worker's next tick.
  await expect.poll(async () => (await read()).intel.scan?.from, { timeout: 60_000 }).toBe(2);
  const { intel } = await read();
  expect(intel.tier).toBe(3);
  expect(intel.quality).toBeUndefined();

  await page.reload();
  await page.getByRole('button', { name: 'Galaxy', exact: true }).click();
  const panel = page.getByRole('complementary', { name: intel.name });
  await expect(async () => {
    await page.getByLabel('Galaxy contact index').selectOption(`body:${theirs}`);
    await expect(panel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  const note = panel.getByRole('note');
  await expect(note).toContainText('Deep scan of');
  await expect(note).toContainText('From here on: as it was then');
  await note.scrollIntoViewIfNeeded();
  await shot(page, 'scan-01-dated');

  // The sounder goes home: the same request still answers, all of it dated.
  await post('/test/relocate-ship', { shipId: sounder, bodyId: home });
  const away = (await read()).intel;
  expect(away).toMatchObject({ tier: 3, scan: { takenAt: intel.scan!.takenAt } });
  const anonymous = await browser.newContext({ baseURL });
  expect((await anonymous.request.get(`/api/bodies/${theirs}/intel`)).status()).toBe(401);
  await anonymous.close();
});
