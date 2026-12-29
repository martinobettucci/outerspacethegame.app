/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O6-22 | docs/OVERHAUL.md §O6.22 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Telescope intel”; docs/GAME_BOOK.md §4/§20; docs/DESIGN_GUIDE.md §4.1. */
/**
 * E2E — intel par paliers (GB §20, DG §4.1) : un Souverain SCIENTIFIQUE
 * observe un monde sauvage de sa propre poche (déterministe — la
 * garantie voisin 150–240 pc ancre sur N'IMPORTE quel actif, pas sur
 * l'observateur : on ne s'y fie pas). Échelle : ciel de base → L1 ;
 * télescope L1+scientifique → L2 ; L2 → L3 ; L3 → deep sight (L4).
 * Vérifs backend directes : 404 hors scope, 403 /planets d'un monde non
 * possédé, quality absente de /galaxy pour tout monde étranger.
 */
import { expect, test } from '@playwright/test';
import { boardHelpers, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { confirmSpend } from '../proof/confirmUnlock';
import { openBlock } from './panelBlocks';

const runId = Date.now().toString(36);

test('intel : la lunette monte, le monde sauvage se révèle palier par palier', async ({
  page,
}) => {
  test.setTimeout(300_000);

  // 1. ADN garanti : télescope disponible jusqu'au niveau 3.
  const email = pickEmailByDna(
    `e2e-intel-${runId}`,
    (av) => av.available.has('telescope') && (av.maxLevel.get('telescope') ?? 0) >= 3,
    0,
  );
  const planetId = await registerSovereign(page, email, 'Stargazer', 'Scientific');

  // Cible : un monde sauvage de la poche (n'importe quel climat).
  const galaxy = (await page.request.get('/api/galaxy').then((r) => r.json())) as {
    bodies: {
      id: string;
      name: string;
      bodyType: string;
      ownerId: string | null;
      quality: string | null;
      owned: boolean;
    }[];
  };
  const wild = galaxy.bodies.find((b) => b.bodyType === 'planet' && !b.ownerId)!;
  expect(wild).toBeTruthy();
  // Fuite fermée : la qualité d'un monde non possédé ne sort JAMAIS de /galaxy.
  for (const b of galaxy.bodies.filter((x) => !x.owned)) {
    expect(b.quality).toBeNull();
  }

  // 2. Palier 1 (ciel de base) : silhouette + rangées verrouillées.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1500);
  const wildPanel = page.getByRole('complementary', { name: wild.name });
  const selectWild = async () => {
    await page.getByLabel('Galaxy contact index').selectOption('body:'+wild.id)
    await expect(wildPanel).toBeVisible()
  };
  await selectWild();
  await expect(wildPanel.getByText('Intel L1', { exact: true })).toBeVisible({
    timeout: 10_000,
  });
  await expect(wildPanel.getByText('Level 2 telescope required')).toBeVisible();
  await shot(page, 'int-01-silhouette');

  // 3. Trésorerie + télescope L1 UNIQUE sur tuile.
  for (const [resource, tons] of [
    ['ore', 500],
    ['silicon', 200],
  ] as const) {
    const g = await page.request.post('/api/test/grant', {
      data: { planetId, resource, tons },
    });
    expect(g.ok()).toBe(true);
  }
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  const board = await boardHelpers(page, planetId);
  await board.unlockCard('telescope');
  const telescopeTile = board.tilePx(0);
  await board.placeCard('telescope', telescopeTile);
  const telescopeLevel = async () => {
    const d = (await page.request
      .get(`/api/planets/${planetId}`)
      .then((r) => r.json())) as {
      buildings: { key: string; level: number; status: string }[];
    };
    const t = d.buildings.find(
      (b) => b.key === 'telescope' && b.status === 'active',
    );
    return t?.level ?? 0;
  };
  await expect.poll(telescopeLevel, { timeout: 40_000 }).toBe(1);

  // Palier 2 : télescope L1 + oeil scientifique (personnel à quai).
  await board.openPanel(telescopeTile, /telescope · L1/i);
  await expect(
    page.getByRole('region', { name: 'Infrastructure' }).getByText(/telescope L1/),
  ).toHaveCount(0);
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1000);
  await selectWild();
  await expect(wildPanel.getByText('Intel L2', { exact: true })).toBeVisible({
    timeout: 10_000,
  });
  await expect(wildPanel.getByText('Development', { exact: true })).toBeVisible();
  await expect(wildPanel.getByText(/Tiles used : 0\//)).toBeVisible();
  await shot(page, 'int-02-development');

  // 4. Level up L2 → palier 3 (stratégique).
  // UN SEUL clic sur un état PRÉ-STABLE (niveau cible−1 actif) : un clic
  // Playwright « en attente de visibilité » re-tirerait à l'apparition du
  // bouton suivant et sauterait un palier (observé : 1→3).
  const levelTo = async (target: number) => {
    await rail
      .getByRole('group', { name: 'Planets', exact: true })
      .getByRole('button')
      .first()
      .click();
    await expect(page.getByTestId('planet-canvas')).toBeVisible();
    await expect.poll(telescopeLevel, { timeout: 60_000 }).toBe(target - 1);
    const surface = await boardHelpers(page, planetId);
    const detail = (await page.request
      .get(`/api/planets/${planetId}`)
      .then((response) => response.json())) as {
      buildings: { key: string; tileIndex: number | null }[];
    };
    const tileIndex = detail.buildings.find(
      (building) => building.key === 'telescope',
    )!.tileIndex!;
    await surface.openPanel(surface.tilePx(tileIndex), new RegExp('telescope · L'+(target-1),'i'));
    await openBlock(surface.panel, 'change');
    await surface.panel
      .getByRole('button', { name: new RegExp(`Level up → L${target}`) })
      .click();
      await confirmSpend(page);
    await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText(
      'Level-up construction started.',
    );
    await expect.poll(telescopeLevel, { timeout: 60_000 }).toBe(target);
  };
  await levelTo(2);
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1000);
  await selectWild();
  await expect(wildPanel.getByText('Intel L3', { exact: true })).toBeVisible({
    timeout: 10_000,
  });
  await expect(wildPanel.getByText('Strategic', { exact: true })).toBeVisible();
  await expect(wildPanel.getByText(/Deposits present :/)).toBeVisible();
  await expect(wildPanel.getByText(/Deaths C\/A\/S : 0\/0\/0/)).toBeVisible();
  await expect(wildPanel.getByText(/Departures C\/A\/S : 0\/0\/0/)).toBeVisible();
  await shot(page, 'int-03-strategic');

  // 5. Level up L3 → deep sight (L4) : qualité + gisements + ADN tech.
  await levelTo(3);
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1000);
  await selectWild();
  await expect(wildPanel.getByText('Deep sight', { exact: true }).first()).toBeVisible({
    timeout: 10_000,
  });
  await expect(wildPanel.getByText(/Quality :/)).toBeVisible();
  await expect(wildPanel.getByText(/Tech DNA :/)).toBeVisible();
  await shot(page, 'int-04-deep-sight');

  // 6. Refus directs (§10) : id inconnu → 404 ; /planets d'un monde non
  // possédé → 403.
  const bogus = await page.request.get(
    '/api/bodies/00000000-0000-4000-8000-000000000000/intel',
  );
  expect(bogus.status()).toBe(404);
  const foreign = await page.request.get(`/api/planets/${wild.id}`);
  expect(foreign.status()).toBe(403);
});
