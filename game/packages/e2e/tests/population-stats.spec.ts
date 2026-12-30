/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @verifies docs/BACKLOG.md#O6-22 | docs/OVERHAUL.md §O6.22 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2.pop; docs/POP_V2_PLAN.md §BA–§BD; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.2-v2. */
/**
 * E2E visuel — chunk BC (GB §10, DG §3.2-v2 h/i) : vraie carte clinique,
 * vraie chaîne d'unlock/pose, puis le bilan : une ligne par peuple, les
 * naissances et la santé, ce que font les adultes, et les réserves qui vont manquer.
 */
import { expect, test } from '@playwright/test';
import {
  boardHelpers,
  pickEmailByDna,
  registerSovereign,
  shot,
} from './lib.js';
import { shortWater } from './shortWater.js';

const runId = Date.now().toString(36);

test('clinique + bilan : habitants, santé, emploi, flux nets et réserves qui vont manquer', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const email = pickEmailByDna(
    `e2e-popstats-${runId}`,
    (availability) =>
      availability.available.has('waterworks') &&
      availability.available.has('lab') &&
      availability.available.has('clinic'),
    0,
  );
  const planetId = await registerSovereign(
    page,
    email,
    'Triage Keeper',
    'Civic',
  );

  await shortWater(page, planetId);
  // Trésorerie d'instrumentation uniquement : toutes les mutations de
  // gameplay passent ensuite par les vraies commandes unlock/build.
  for (const [resource, tons] of [
    ['ore', 500],
    ['silicon', 250],
    ['lithium', 50],
    ['med_1', 50],
    ['hydrogen', 50],
  ] as const) {
    const grant = await page.request.post('/api/test/grant', {
      data: { planetId, resource, tons },
    });
    expect(grant.ok()).toBe(true);
  }

  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  const board = await boardHelpers(page, planetId);
  await board.unlockCard('waterworks');
  await board.unlockCard('lab');
  await board.unlockCard('clinic');
  await board.placeCard('clinic', board.tilePx(0));

  await expect
    .poll(
      async () => {
        const detail = (await page.request
          .get(`/api/planets/${planetId}`)
          .then((response) => response.json())) as {
          buildings: { key: string; status: string }[];
        };
        return detail.buildings.some(
          (building) =>
            building.key === 'clinic' && building.status === 'active',
        );
      },
      { timeout: 40_000 },
    )
    .toBe(true);

  await page.getByRole('button', { name: 'Planet stats' }).click();
  const stats = page.getByRole('dialog', { name: 'Planet stats' });
  await expect(stats).toBeVisible();
  await expect(stats.getByTestId('net-production')).toContainText('/day');
  await stats.getByRole('tab', { name: 'Population' }).click();
  await expect(stats.getByTestId('residents').locator('.people-flow > li')).toHaveCount(3);
  await expect(stats.getByTestId('residents')).toContainText('Children');
  const health = stats.getByTestId('births-health');
  await expect(health).toContainText('Illness after care');
  await expect(health.locator('dl > div').filter({ hasText: /^Clinic/ })).toContainText(/−\d+%|no reduction/);
  // One line for each supply that will run out: how long is left and who suffers.
  const alarms = stats.getByTestId('survival-alarms').locator('li');
  await expect(alarms).toHaveCount(1);
  await expect(alarms).toHaveAttribute('data-supply', 'water');
  await expect(alarms.first()).toContainText(/ left|None left/);
  await shot(page, 'pop-bc-clinic-stats-alarms');
  await stats.getByRole('tab', { name: 'Work' }).click();
  await expect(stats.getByTestId('adults-bar').locator('[data-part]')).not.toHaveCount(0);
  await stats.getByRole('tab', { name: 'Industry' }).click();
  await expect(stats.locator('[data-site][data-building="clinic"]')).toContainText('L1');
});
