/** @verifies docs/BACKLOG.md#O6-22 | docs/OVERHAUL.md §O6.22 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies This test file verifies: docs/MASTER_PLAN.md §R4 (E2E visuel du spawn); docs/DESIGN_GUIDE.md §2.2/§3.2-v2; docs/GAME_BOOK.md §12. */
/**
 * E2E — R4, le SPAWN vu par le joueur (contrat visuel, §16) : un compte
 * neuf arrive sur un monde natal vivant — population 350 sur la
 * pyramide STATIONNAIRE, grâce de colonie affichée, ADN de départ,
 * tuiles libres, main de cartes des premiers pas, flotte de naissance
 * (vaisseau personnel + First hauler) visible sur la carte. Captures
 * planète + galaxie observées.
 */
import { expect, test } from '@playwright/test';
import { STARTER_POP } from '@atg/shared';
import { pickEmailByDna, registerSovereign, shot } from './lib.js';

const runId = Date.now().toString(36);

test('spawn : monde natal vivant, pyramide 350, grâce, ADN, flotte de naissance', async ({
  page,
}) => {
  test.setTimeout(240_000);

  const email = pickEmailByDna(`e2e-sp-${runId}`, () => true, 0);
  await registerSovereign(page, email, 'Newborn', 'Scientific');

  // --- Galaxie : la flotte de naissance existe et est visible -------------
  const fleet = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { name: string; hullCategory: string; status: string }[];
  };
  expect(fleet.ships.some((s) => s.hullCategory === 'personal')).toBe(true);
  expect(fleet.ships.some((s) => s.name === 'First hauler')).toBe(true);
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await shot(page, 'sp-01-spawn-galaxy');

  // --- Planète : population, grâce, ADN, premiers pas ---------------------
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  // The count is live: births and deaths go on while a slow machine draws the
  // world. The exact start is a server rule (spawn.test.ts). The cap
  // varies with the world and is not asserted.
  const count = page.locator('[data-desk="population"] strong.insp-reading');
  await expect(count).toBeVisible();
  const raw = (await count.innerText()).split('/')[0]!;
  const living = parseInt(raw.replace(/[^0-9]/g, ''), 10);
  expect(Math.abs(living - STARTER_POP)).toBeLessThanOrEqual(STARTER_POP * 0.03);
  // Grâce de colonie affichée avec une échéance.
  await expect(page.getByText(/Colony grace until/)).toBeVisible();
  // ADN de départ (chip Technology DNA avec compteur).
  await expect(page.getByText(/Technology\s*DNA/i)).toBeVisible();
  // Main des premiers pas : les cartes de départ sont là.
  const dock = page.getByRole('region', { name: 'Construction cards' });
  await expect(dock).toBeVisible();
  await expect(dock.locator('.ls-construction-card')).not.toHaveCount(0);
  // Le guide des premiers pas est affiché (mine d'abord).
  await expect(page.getByText(/First steps — place a Mine/)).toBeVisible();
  await shot(page, 'sp-02-spawn-planet');
});
