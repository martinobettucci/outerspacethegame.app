/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 */
/** @verifies docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §5 */
/** @verifies This test file verifies: docs/MASTER_PLAN.md §W9b; JOURNAL 2026-07-22. */
/**
 * E2E — W9b actifs de conversion (taxonomie définitive) : électrolyseur
 * CONTINU granté (§15) et installé par les vraies commandes, 1 T d'eau
 * en soute, throttle 50 % dans l'UI — l'eau se convertit au fil de
 * l'eau, O2+H apparaissent, la starvation ramène à 0 %.
 */
import { expect, test } from '@playwright/test';
import { installRigViaPipeline, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { helpMark, visit } from './helpMark.js';
import { openTab } from '../proof/shipTabs.js';
import { confirmSpend } from '../proof/confirmUnlock';

const runId = Date.now().toString(36);

test('électrolyse : batch réglé dans l\'UI, sorties au bord', async ({ page }) => {
  test.setTimeout(420_000);

  const email = pickEmailByDna(`e2e-cv-${runId}`, () => true, 0);
  const planetId = await registerSovereign(page, email, 'Alchemist', 'Scientific');
  for (const [resource, tons] of [
    ['water', 40],
    ['fuel_cold', 60],
    ['fuel_hot', 60],
    ['fuel_gas', 60],
  ] as const) {
    const g = await page.request.post('/api/test/grant', {
      data: { planetId, resource, tons },
    });
    expect(g.ok()).toBe(true);
  }
  const fleet0 = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; name: string }[];
  };
  const haulerId = fleet0.ships.find((s) => s.name === 'First hauler')!.id;

  // 1. Électrolyseur granté + installé (vraies commandes d'entrepôt).
  await installRigViaPipeline(page, planetId, haulerId, 'electrolyzer');

  // 2. Ravitaillement + 2 T d'eau en soute (cargo_s : 3 conteneurs —
  //    2 eau → 2 O2 + 2 H = 4 conteneurs ? Non : l'eau consommée libère.
  //    Pire cas final = 4 conteneurs > 3 → on charge 1 T (sorties 2 T).
  const rf = await page.request.post(`/api/ships/${haulerId}/refuel`, { data: {} });
  expect(rf.ok()).toBe(true);
  const load = await page.request.post(`/api/ships/${haulerId}/cargo`, {
    data: { resource: 'water', tons: 1, direction: 'load' },
  });
  expect(load.ok()).toBe(true);

  // 3. Réglage UI : throttle 50 % (CONTINU — l'eau de soute se
  //    convertit au fil de l'eau, taxonomie 2026-07-22).
  const haulerPanel = page.getByRole('complementary', { name: 'First hauler' });
  await expect(async () => {
    await page.getByLabel('Galaxy contact index').selectOption(`ship:${haulerId}`);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  const section = haulerPanel.getByRole('region', {
    name: /Active gear — electrolyzer/,
  });
  await openTab(page, 'Systems');
  await expect(section).toBeVisible();
  await visit(page, helpMark(section, 'Use active gear'), 'Use active gear');
  await shot(page, 'cv-01-active-gear');
  await section.getByLabel(/Throttle/).selectOption('50');
  // O2.31. One tonne of water makes two boxes, within the three aboard.
  await expect(section.locator('.cmd-output-forecast')).toHaveAttribute('data-forecast', 'fits');
  await expect(section.locator('.cmd-output-forecast dd')).toHaveText(['+1 T', '+1 T']);
  await section.getByRole('button', { name: 'Engage' }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Active gear engaged');

  // 4. Au bord : 1 O2 + 1 H en soute, batch clos.
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: {
            id: string;
            cargo: Record<string, number>;
            conversions: Record<string, unknown>;
          }[];
        };
        const s = f.ships.find((x) => x.id === haulerId)!;
        const st = s.conversions.electrolyzer as { runPct: number } | undefined;
        return (s.cargo.oxygen ?? 0) > 0.9 &&
          (s.cargo.hydrogen ?? 0) > 0.9 &&
          (!st || st.runPct === 0)
          ? 'done'
          : 'flowing';
      },
      { timeout: 60_000 },
    )
    .toBe('done');
  await expect(async () => {
    await page.getByLabel('Galaxy contact index').selectOption(`ship:${haulerId}`);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  await shot(page, 'cv-02-outputs-in-hold');
});

test('W9e batch UI : hull_patch_kit — débit progressif et arrêt au terme', async ({
  page,
}) => {
  test.setTimeout(420_000);

  const email = pickEmailByDna(`e2e-cw-${runId}`, () => true, 0);
  const planetId = await registerSovereign(page, email, 'Patcher', 'Scientific');
  for (const [resource, tons] of [
    ['steel_l', 40],
    ['fuel_cold', 60],
    ['fuel_hot', 60],
    ['fuel_gas', 60],
  ] as const) {
    const g = await page.request.post('/api/test/grant', {
      data: { planetId, resource, tons },
    });
    expect(g.ok()).toBe(true);
  }
  const fleet0 = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; name: string }[];
  };
  const haulerId = fleet0.ships.find((s) => s.name === 'First hauler')!.id;

  await installRigViaPipeline(page, planetId, haulerId, 'hull_patch_kit');
  const rf = await page.request.post(`/api/ships/${haulerId}/refuel`, { data: {} });
  expect(rf.ok()).toBe(true);
  const load = await page.request.post(`/api/ships/${haulerId}/cargo`, {
    data: { resource: 'steel_l', tons: 1, direction: 'load' },
  });
  expect(load.ok()).toBe(true);

  const haulerPanel = page.getByRole('complementary', { name: 'First hauler' });
  await expect(async () => {
    await page.getByLabel('Galaxy contact index').selectOption(`ship:${haulerId}`);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  const section = haulerPanel.getByRole('region', {
    name: /Active gear — hull patch kit/,
  });
  await openTab(page, 'Systems');
  await expect(section).toBeVisible();
  await section
    .getByRole('button', { name: 'Start process and hold the ship' })
    .click();
  await confirmSpend(page);
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Active gear engaged');
  const batch = section.locator('.order-account[data-order="batch"]');
  await expect(batch).toBeVisible();
  await expect(batch.getByRole('button', { name: /Suspend/ })).toBeVisible();
  await expect(batch.getByRole('button', { name: /Abandon/ })).toBeVisible();
  await shot(page, 'cv-03-batch-running');
  // Au terme (12 h-jeu @ ×7200 ≈ 6 s réels) : procédé clos.
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { id: string; conversions: Record<string, unknown> }[];
        };
        return f.ships.find((x) => x.id === haulerId)!.conversions.hull_patch_kit
          ? 'running'
          : 'done';
      },
      { timeout: 90_000 },
    )
    .toBe('done');
  await expect(async () => {
    await page.getByLabel('Galaxy contact index').selectOption(`ship:${haulerId}`);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  await expect(batch).toHaveCount(0);
  await shot(page, 'cv-04-batch-done');
});

test('W9e jump_primer UI : durée de charge choisie, boost armé au terme', async ({
  page,
}) => {
  test.setTimeout(420_000);

  const email = pickEmailByDna(`e2e-cx-${runId}`, () => true, 0);
  const planetId = await registerSovereign(page, email, 'Jumper', 'Scientific');
  for (const [resource, tons] of [
    ['fuel_cold', 60],
    ['fuel_hot', 60],
    ['fuel_gas', 60],
  ] as const) {
    const g = await page.request.post('/api/test/grant', {
      data: { planetId, resource, tons },
    });
    expect(g.ok()).toBe(true);
  }
  const fleet0 = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; name: string }[];
  };
  const haulerId = fleet0.ships.find((s) => s.name === 'First hauler')!.id;
  await installRigViaPipeline(page, planetId, haulerId, 'jump_primer');
  const rf = await page.request.post(`/api/ships/${haulerId}/refuel`, { data: {} });
  expect(rf.ok()).toBe(true);

  const haulerPanel = page.getByRole('complementary', { name: 'First hauler' });
  await expect(async () => {
    await page.getByLabel('Galaxy contact index').selectOption(`ship:${haulerId}`);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  const section = haulerPanel.getByRole('region', {
    name: /Active gear — jump primer/,
  });
  await openTab(page, 'Systems');
  await expect(section).toBeVisible();
  // Durée de charge : 24 h-jeu (12 s réels @ ×7200).
  await section.getByLabel(/Duration \(game-hours\)/).fill('24');
  await shot(page, 'cv-05-primer-charge');
  await section
    .getByRole('button', { name: 'Start process and hold the ship' })
    .click();
  await confirmSpend(page);
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Active gear engaged');
  // Au terme de la charge : le BOOST est armé (72 h-jeu).
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: {
            id: string;
            conversions: Record<string, { boostUntilMs?: number }>;
          }[];
        };
        const st = f.ships.find((x) => x.id === haulerId)!.conversions.jump_primer;
        return st?.boostUntilMs && st.boostUntilMs > Date.now() ? 'boosted' : 'waiting';
      },
      { timeout: 120_000 },
    )
    .toBe('boosted');
  await expect(async () => {
    await page.getByLabel('Galaxy contact index').selectOption(`ship:${haulerId}`);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  await expect(section.getByText(/Jump boost left/)).toBeVisible();
  await shot(page, 'cv-06-primer-boosted');
});
