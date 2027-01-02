/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §9 | docs/DAT.md §14.88 */
/** @verifies docs/BACKLOG.md#O6-22 | docs/OVERHAUL.md §O6.22 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @verifies This test file verifies: docs/BACKLOG.md §P1 “Deterministic sim core”; docs/GAME_BOOK.md §15; docs/DESIGN_GUIDE.md §1. */
/**
 * E2E — rattrapage hors-ligne (GB §15, DG §1) : le Souverain lance des
 * travaux (mine en chantier, extraction déjà active, quille de chantier
 * naval), SE DÉCONNECTE, et revient plus tard : tout a avancé SANS lui —
 * les ÉVÉNEMENTS (construction, chantier naval) ont été traités par le
 * worker (échelle ×7200), et le stock LAZY a suivi exactement
 * taux × Δt_jeu (horloge commune — zéro dérive, la matérialisation
 * n'introduit aucun saut). L'exactitude mathématique du rattrapage est
 * prouvée en intégration (colony-loop) ; ici, la preuve UTILISATEUR.
 */
import { expect, test } from '@playwright/test';
import { boardHelpers, E2E_PASSWORD, pickEmailByDna, registerSovereign, openCard, shot } from './lib.js';
import { confirmSpend } from '../proof/confirmUnlock';
import { openBlock } from './panelBlocks';

const runId = Date.now().toString(36);

test('hors-ligne : les travaux avancent, le stock lazy suit sans dérive', async ({
  page,
}) => {
  test.setTimeout(480_000);

  const email = pickEmailByDna(
    `e2e-off-${runId}`,
    (av) => av.available.has('shipyard') && av.available.has('spaceport'),
    0,
  );
  const planetId = await registerSovereign(page, email, 'Sleeper');
  for (const [resource, tons] of [
    ['ore', 400],
    ['steel_l', 200],
    ['silicon', 40],
    ['fuel_cells', 60],
  ] as const) {
    const g = await page.request.post('/api/test/grant', {
      data: { planetId, resource, tons },
    });
    expect(g.ok()).toBe(true);
  }

  // 1. Mine qui EXTRAIT déjà (taux réel), + chantiers en cours au moment
  // du logout : un spaceport en construction et une quille de Cargo S.
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  const board = await boardHelpers(page, planetId);
  for (const key of ['depot', 'mine', 'spaceport', 'shipyard']) {
    await board.unlockCard(key);
  }
  // Keep the storage brake inactive during both staggered bills.
  // The mining rate otherwise changes at every installment and cannot
  // be bounded by two point observations.
  for (const [built, tile] of [3, 4, 5].entries()) await board.placeCard('depot', board.tilePx(tile), built + 1);
  // Mine d'abord (recette ore) — elle doit être ACTIVE avant le départ.
  const hand = page.getByRole('region', { name: 'Construction cards' });
  const mineCard = hand.getByRole('article').filter({ hasText: /^mine/ }).first();
  await openCard(mineCard);
  await mineCard.getByRole('button', { name: 'Place' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /Extract ore/ }).click();
  const [t0x, t0y] = board.tilePx(0);
  await expect(async () => {
    await page.mouse.click(t0x, t0y);
    await confirmSpend(page);
    await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Construction started.', {
      timeout: 2_000,
    });
  }).toPass({ timeout: 40_000 });
  await board.placeCard('shipyard', board.tilePx(1));
  await expect
    .poll(
      async () => {
        const d = (await page.request
          .get(`/api/planets/${planetId}`)
          .then((r) => r.json())) as {
          buildings: { key: string; status: string }[];
        };
        // The room counts only depots that are open (+200 T each, §3.3b).
        return ['mine', 'shipyard']
          .map((k) => d.buildings.find((b) => b.key === k)?.status ?? '?')
          .concat(String(d.buildings.filter((b) => b.key === 'depot' && b.status === 'active').length))
          .join(',');
      },
      { timeout: 60_000 },
    )
    .toBe('active,active,3');
  // La mine emploie du monde (sinon taux nul) — réglage réel via l'UI.
  await board.openPanel(board.tilePx(0), /mine · L1/);
  await board.panel.getByLabel(/Workforce/).fill('35');
  await board.panel.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Settings applied');

  // Quille + spaceport lancés MAINTENANT (ils s'achèveront hors-ligne).
  await board.openPanel(board.tilePx(1), /shipyard · L1/);
  const yard = await openBlock(board.panel, 'hulls');
  await yard.getByLabel('Category').selectOption('cargo');
  await yard.getByLabel('Size').selectOption('s');
  const keelName = `Sleepwalker ${runId}`;
  await yard.getByLabel('Ship name').fill(keelName);
  await expect(async () => {
    await yard.getByRole('button', { name: 'Lay the keel' }).click();
    await confirmSpend(page);
    await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Keel laid', {
      timeout: 2_000,
    });
  }).toPass({ timeout: 30_000 });
  await board.placeCard('spaceport', board.tilePx(2));

  // 2. État témoin PUIS déconnexion.
  const {timeScale}=await page.request.get('/api/me').then(r=>r.json())
  expect(timeScale).toBe(7200)
  const beforeSent=Date.now()
  const before = (await page.request
    .get(`/api/planets/${planetId}`)
    .then((r) => r.json())) as {
    storageU:number;
    stock: Record<string, { amount: number; ratePerDay: number }>;
    buildings: { key: string; works: { price: Record<string, number>; taken: Record<string, number>; perDay: Record<string, number> } | null }[];
  };
  expect(before.storageU).toBeLessThan(.67)
  // The spaceport takes its ore while it is built: the mine is read without it.
  const port = before.buildings.find((b) => b.key === 'spaceport')!.works!;
  const stillToTake = port.price.ore! - port.taken.ore!;
  const oreBefore = before.stock.ore!.amount - stillToTake;
  const oreRate = before.stock.ore!.ratePerDay + port.perDay.ore!;
  expect(oreRate).toBeGreaterThan(0); // la mine extrait réellement
  const tLogout = Date.now();
  await shot(page, 'off-01-works-pending');
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByLabel('E-mail')).toBeVisible();

  // Two actual days of simulated production with no browser session.
  // This also covers the longer of the two construction deadlines.
  const offlineMs=Math.ceil(2*86_400_000/timeScale)
  await page.waitForTimeout(offlineMs)

  // 4. Retour : tout a avancé sans nous.
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Enter the Silence' }).click();
  await expect(rail).toBeVisible({ timeout: 10_000 });
  const tReturn = Date.now();

  // Événements rattrapés : spaceport ACTIF, vaisseau livré.
  const after = (await page.request
    .get(`/api/planets/${planetId}`)
    .then((r) => r.json())) as {
    buildings: { key: string; status: string }[];
    storageU:number;
    stock: Record<string, { amount: number; ratePerDay: number }>;
  };
  const afterReceived=Date.now()
  expect(after.buildings.find((b) => b.key === 'spaceport')?.status).toBe(
    'active',
  );
  const fleet = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { name: string; status: string }[];
  };
  // Le port s'ouvre pendant l'absence. La coque prend un quai s'il est déjà
  // libre à sa sortie, sinon une place privée. Elle est livrée dans les deux cas.
  expect(['docked', 'warehoused']).toContain(fleet.ships.find((s) => s.name === keelName)?.status);

  // Bound both server snapshots by their HTTP request intervals.
  // Stocks truncate to 0.01 T. The rate rounds to 0.01 T per game day.
  // The demographic tick moves the optimal workforce during the session.
  // With fixed staff, bound the integrated output by the observed endpoints.
  expect(after.storageU).toBeLessThan(.7)
  const rLow=Math.min(oreRate,after.stock.ore!.ratePerDay)
  const rHigh=Math.max(oreRate,after.stock.ore!.ratePerDay)
  expect(rLow).toBeGreaterThan(0)
  const minimum=(tReturn-tLogout)*timeScale/86_400_000
  const maximum=(afterReceived-beforeSent)*timeScale/86_400_000
  const gain=after.stock.ore!.amount-oreBefore
  expect(minimum).toBeGreaterThanOrEqual(2)
  expect(gain).toBeGreaterThan(0.005)
  expect(gain).toBeGreaterThanOrEqual((rLow-.005)*minimum-.01)
  expect(gain).toBeLessThanOrEqual((rHigh+.005)*maximum+.01)

  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  await page.waitForTimeout(2_000);
  await shot(page, 'off-02-caught-up');
});
