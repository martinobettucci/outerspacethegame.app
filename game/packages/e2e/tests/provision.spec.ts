/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Survival clocks & derelicts”; docs/GAME_BOOK.md §6/§7; docs/DESIGN_GUIDE.md §3.5/§8.8. */
/**
 * E2E — avitaillement de survie & survol nourri par le monde (GB §6/§7,
 * DG §3.5) : provisions basses (instrumentation §15), le bouton
 * Provision remplit food/water à la CAPACITÉ de coque (Cargo S :
 * 14 crew-days × 0.001 × 1 pilote = 14 kg) depuis le stock planétaire ;
 * puis, en survol de SON monde, l'horloge est exempte — « host feeds the
 * crew » — le stock d'en bas paie (effets backend vérifiés).
 */
import { expect, test } from '@playwright/test';
import { FOOD_VALUE } from '@atg/shared';
import { pickEmailByPilot, registerSovereign, shot } from './lib.js';
import { openTab } from '../proof/shipTabs.js';

const runId = Date.now().toString(36);

test('avitaillement : Provision remplit la coque, le survol possédé nourrit', async ({
  page,
}) => {
  test.setTimeout(420_000);

  const email = pickEmailByPilot(`e2e-pv-${runId}`, 'human');
  const planetId = await registerSovereign(page, email, 'Steward');
  for (const [resource, tons] of [
    ['food_1', 60],
    ['water', 60],
  ] as const) {
    const g = await page.request.post('/api/test/grant', {
      data: { planetId, resource, tons },
    });
    expect(g.ok()).toBe(true);
  }

  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1000);
  const fleet = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; name: string }[];
  };
  const haulerId = fleet.ships.find((s) => s.name === 'First hauler')!.id;
  const haulerPanel = page.getByRole('complementary', { name: 'First hauler' });
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${haulerId}`);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  const manifest = haulerPanel.getByRole('button',{name:/Crew manifest/});
  await expect(manifest).toContainText('1/1');
  await manifest.click();
  const crew = page.getByRole('dialog',{name:/Crew manifest for First hauler/});
  await expect(crew).toContainText('All stations staffed');
  await expect(crew).toContainText(/pilot/i);
  await crew.getByRole('button',{name:'Return to ship'}).click();

  // Provisions quasi vides (§15) puis AVITAILLEMENT réel par l'UI.
  const sv = await page.request.post('/api/test/ship-survival', {
    data: { shipId: haulerId, stores: { food_2: 0.003, water: 0.003 } },
  });
  expect(sv.ok()).toBe(true);
  const gauge = haulerPanel.getByRole('region', { name: 'Crew survival' });
  const reserve = (name: string) => gauge.getByRole('listitem').filter({ hasText: name });
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${haulerId}`);
    await expect(reserve('Food')).toContainText('3 kg', { timeout: 1_500 });
    await expect(reserve('Water')).toContainText('3 kg', { timeout: 1_500 });
  }).toPass({ timeout: 20_000 });
  await openTab(page, 'Berth');
  await haulerPanel.getByRole('button', { name: 'Provision' }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText(
    // 11 kg of real meals are 14.66 kg of staple rations.
    'Loaded · Staple rations 14.66 kg · Water 11 kg',
  );
  await openTab(haulerPanel, 'Flight');
  await expect(reserve('Food')).toContainText('14 d', { timeout: 10_000 });
  await expect(reserve('Water')).toContainText('14 kg');
  await shot(page, 'pv-01-provisioned-to-capacity');
  const afterFill = (await page.request
    .get('/api/fleet')
    .then((r) => r.json())) as {
    ships: { id: string; survival: { food_1: number; food_2: number; water: number } }[];
  };
  const filled = afterFill.ships.find((s) => s.id === haulerId)!;
  // Fourteen days of real meals: the staple rations of the port fill what the preserved food leaves.
  expect(filled.survival.food_2 + filled.survival.food_1 * FOOD_VALUE.food_1.human).toBeCloseTo(0.014, 4);
  expect(filled.survival.water).toBeCloseTo(0.014, 4);

  // Plein : le refus canon remonte en notice (§10 visible).
  await openTab(haulerPanel, 'Berth');
  await haulerPanel.getByRole('button', { name: 'Provision' }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Provisioning refused');

  // Survol de SON monde : le stock d'en bas nourrit — horloge exempte.
  await haulerPanel.getByRole('button', { name: 'Undock' }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Airborne');
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${haulerId}`);
    await expect(haulerPanel.getByText('in orbit', { exact: true })).toBeVisible({
      timeout: 1_500,
    });
  }).toPass({ timeout: 20_000 });
  await openTab(haulerPanel, 'Flight');
  await expect(gauge.getByText('host feeds the crew')).toBeVisible();
  await expect
    .poll(async () => {
      const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
        ships: { id: string; survival: { watch: unknown } }[];
      };
      return f.ships.find((s) => s.id === haulerId)?.survival.watch;
    })
    .toBeNull();
  await shot(page, 'pv-02-hover-own-world-served');
});
