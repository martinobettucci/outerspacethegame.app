/** @spec docs/BACKLOG.md#O1-113 | @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @verifies docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1/§11.4 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 */
/** @verifies docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
import { localRun } from '../localRun';
/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @verifies This test file verifies: docs/BACKLOG.md §P4 “Recruitment pods”; docs/GAME_BOOK.md §12/§13/§19; docs/DESIGN_GUIDE.md §11.4. */
/**
 * E2E — pods de recrutement (GB §12/§13, DG §11.4) : tableau des prix tirés du
 * census dans l'onglet Recruitment, refus « compte trop jeune » (45 j,
 * règle canon — VISIBLE), vieillissement par instrumentation §15, pod
 * ouvert (carte de révélation : rôle/rareté/peuple/stat), roster mis à
 * jour avec la liaison de compte 60 j, refus anonymes directs.
 */
import { expect, test } from '@playwright/test';
import { registerSovereign, shot } from './lib.js';
import { payWith } from '../proof/podBoard';

const runId = Date.now().toString(36);

test('pods : le puits de ressources produit un personnage', async ({ page }) => {
  test.setTimeout(120_000);

  const planetId = await registerSovereign(
    page,
    `e2e-pods-${runId}@test.local`,
    'Recruteur',
  );
  const g = await page.request.post('/api/test/grant', {
    data: { planetId, resource: 'ore', tons: 500 },
  });
  expect(g.ok()).toBe(true);

  // 1. Market → Recruitment : le barème (dérivé du census) apparaît dès
  // que le worker a produit un snapshot (≤ ~4 s à l'échelle E2E).
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail.getByRole('button', { name: 'Market', exact: true }).click();
  await page.getByRole('button', { name: 'Recruitment', exact: true }).click();
  await expect(async () => {
    if (await page.getByRole('radiogroup', { name: 'Pay with' }).isVisible().catch(() => false)) return;
    await page.getByRole('button', { name: 'Census', exact: true }).click();
    await page.getByRole('button', { name: 'Recruitment', exact: true }).click();
    await expect(page.getByRole('radiogroup', { name: 'Pay with' })).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });

  // 2. Compte neuf : le verrou est EXPLIQUÉ avant toute interaction.
  await payWith(page, 'ore');
  const ageLock = page.getByTestId('recruit-age-lock');
  // O6.54: the wait is in game days, beside its real time at the running clock.
  // The server's own refusal, below, says "game days". The key says it all.
  await expect(ageLock).toContainText('New account');
  await expect(ageLock).toContainText(/Pods open in .* in game · .* real time/);
  await expect(ageLock).toBeDisabled();
  await shot(page, 'pod-01-too-young');

  // Refus direct (§10) : désactiver le bouton ne remplace jamais la règle
  // serveur autoritative.
  const refused = await page.request.post('/api/pods/open', {
    data: { planetId, resource: 'ore' },
  });
  expect(refused.status()).toBe(403);
  expect((await refused.json()).message).toContain('at least 45 game days old');

  // 3. Instrumentation §15 : vieillir LE compte courant, puis ouvrir.
  const aged = await page.request.post('/api/test/age-account', {
    data: { days: 46 },
  });
  expect(aged.ok()).toBe(true);
  await page.getByRole('button', { name: 'Census', exact: true }).click();
  await page.getByRole('button', { name: 'Recruitment', exact: true }).click();
  await expect(ageLock).toHaveCount(0);
  await payWith(page, 'ore');
  await expect(page.getByRole('button', { name: /Open a pod/ })).toBeEnabled();
  await page.getByRole('button', { name: /Open a pod/ }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText(
    'Pod opened — a recruit steps out.',
    { timeout: 10_000 },
  );
  // Carte de révélation : rareté + stat visibles ; roster à 2 personnages
  // (le pilote du spawn + la recrue), la recrue liée au compte 60 j.
  await expect(page.getByText(/cannot be sold before/).first()).toBeVisible();
  const npcs = (await page.request.get('/api/npcs').then((r) => r.json())) as {
    npcs: { accountBoundUntil: string | null }[];
  };
  expect(npcs.npcs.length).toBe(2);
  expect(npcs.npcs.filter((n) => n.accountBoundUntil !== null).length).toBe(1);
  await shot(page, 'pod-02-opened');

  // 4. Refus directs (§10) : le barème et l'ouverture exigent la session.
  const anonCtx = await page.context().browser()!.newContext();
  const anonPrices = await anonCtx.request.get(
    localRun('technical').baseURL + '/api/pods/prices',
  );
  expect(anonPrices.status()).toBe(401);
  const anonOpen = await anonCtx.request.post(
    localRun('technical').baseURL + '/api/pods/open',
    { data: { planetId, resource: 'ore' } },
  );
  expect(anonOpen.status()).toBe(401);
  await anonCtx.close();
});
