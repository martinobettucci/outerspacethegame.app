/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Survival clocks & derelicts”; docs/GAME_BOOK.md §6/§7; docs/DESIGN_GUIDE.md §3.5/§8.8. */
/**
 * E2E — horloges de survie (GB §6, DG §3.5) : le pilote embarque
 * (jauge d'équipage visible, réserves du spawn 2/2), le drain s'arme en
 * survol d'un monde SAUVAGE (instrumentation relocate, §15), la politique
 * auto-flee se désarme/réarme dans le panneau, et l'expiration
 * (provisions quasi nulles via /test/ship-survival) rend la coque
 * DERELICT : équipage mort, épave DISPARUE de la flotte. L'alarme
 * auto-flee elle-même court en JOURS RÉELS — couverte en intégration.
 */
import { expect, test } from '@playwright/test';
import { pickEmailByPilot, registerSovereign, shot } from './lib.js';

const runId = Date.now().toString(36);

test('survie : jauge, politique de fuite, expiration → derelict', async ({
  page,
}) => {
  test.setTimeout(420_000);

  const email = pickEmailByPilot(`e2e-sv-${runId}`, 'human');
  await registerSovereign(page, email, 'Lastbreath');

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

  // Pilote de départ à bord (manifeste) → jauge de survie visible.
  const manifest = haulerPanel.getByRole('button',{name:/Crew manifest/});
  await expect(manifest).toContainText('1/1');
  await manifest.click();
  const crew = page.getByRole('dialog',{name:/Crew manifest for First hauler/});
  await expect(crew).toContainText('All stations staffed');
  await expect(crew).toContainText(/pilot/i);
  await crew.getByRole('button',{name:'Return to ship'}).click();
  const sv = haulerPanel.getByRole('region', { name: 'Crew survival' });
  await expect(sv).toBeVisible();
  await expect(sv).toContainText('1 crew · Human × 1');
  await expect(sv.getByRole('listitem').filter({ hasText: 'Food' })).toContainText('200 kg');
  await expect(sv.getByRole('listitem').filter({ hasText: 'Water' })).toContainText('200 kg');
  await expect(sv.getByText('host feeds the crew')).toBeVisible(); // à quai
  await shot(page, 'sv-01-gauge-docked');

  // Politique : désarmer puis réarmer (état backend vérifié).
  await sv.getByRole('button', { name: 'Disarm auto-flee' }).click();
  await expect(sv.getByText(/DISARMED/)).toBeVisible();
  await expect
    .poll(async () => {
      const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
        ships: { id: string; fleeArmed: boolean }[];
      };
      return f.ships.find((s) => s.id === haulerId)?.fleeArmed;
    })
    .toBe(false);
  await sv.getByRole('button', { name: 'Arm auto-flee' }).click();
  await expect(sv.getByText(/armed \(25% alarm\)/)).toBeVisible();

  // Survol d'un monde SAUVAGE (drain armé — instrumentation §15).
  const galaxy = (await page.request.get('/api/galaxy').then((r) => r.json())) as {
    bodies: { id: string; bodyType: string; ownerId: string | null }[];
  };
  const wild = galaxy.bodies.find(
    (b) => b.bodyType === 'planet' && !b.ownerId,
  )!;
  const sf = await page.request.post('/api/test/ship-fuel', {
    data: { shipId: haulerId, units: 30 },
  });
  expect(sf.ok()).toBe(true);
  const rel = await page.request.post('/api/test/relocate-ship', {
    data: { shipId: haulerId, bodyId: wild.id },
  });
  expect(rel.ok()).toBe(true);
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${haulerId}`);
    await expect(sv.getByText('−2.6 kg/d · draining while the crew lives aboard')).toBeVisible({
      timeout: 1_500,
    });
  }).toPass({ timeout: 30_000 });
  await shot(page, 'sv-02-draining-wild');

  // Expiration : provisions quasi nulles → derelict (équipage mort,
  // épave dépouillée, DISPARUE de la flotte).
  const set = await page.request.post('/api/test/ship-survival', {
    data: { shipId: haulerId, stores: { food_2: 1e-09, water: 1e-09 } },
  });
  expect(set.ok()).toBe(true);
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { id: string }[];
        };
        return f.ships.some((s) => s.id === haulerId);
      },
      { timeout: 30_000 },
    )
    .toBe(false);
  await page.getByRole('button', { name: 'Galaxy' }).click();
  await page.waitForTimeout(4_500); // le poll flotte de l'UI retire l'épave
  await shot(page, 'sv-03-derelict-gone');
});
