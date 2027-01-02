/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 */
/** @verifies docs/BACKLOG.md#O6-22 | docs/OVERHAUL.md §O6.22 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies This test file verifies: docs/MASTER_PLAN.md §W2; docs/BACKLOG.md §P3 “Sondes L3 & multi-carburant”; docs/DESIGN_GUIDE.md §8.1–§8.3. */
/**
 * E2E — W2 moteurs typés à l'usinage (MASTER_PLAN W2, JOURNAL
 * 2026-07-21) : un Souverain SCIENTIFIC (pas de retool instantané) pose
 * un chantier naval, lit son outillage moteur par défaut (étoile
 * natale), le rééquipe vers un AUTRE type (retool standard 24 h-jeu ÷
 * 7200 = 12 s réelles, chantier en pause), puis pose une quille : la
 * coque naît avec le MOTEUR de l'outillage (engineType via l'API flotte).
 */
import { expect, test } from '@playwright/test';
import { boardHelpers, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { confirmSpend } from '../proof/confirmUnlock';
import { openBlock } from './panelBlocks';

const runId = Date.now().toString(36);

test('moteurs typés : outillage natal, retool moteur, quille au nouveau type', async ({
  page,
}) => {
  test.setTimeout(420_000);

  const email = pickEmailByDna(
    `e2e-eng-${runId}`,
    (av) => av.available.has('shipyard'),
    0,
  );
  const planetId = await registerSovereign(page, email, 'Enginewright', 'Scientific');
  for (const [resource, tons] of [
    ['ore', 400],
    ['silicon', 60],
    ['steel_l', 200],
    ['fuel_cells', 60],
  ] as const) {
    const g = await page.request.post('/api/test/grant', {
      data: { planetId, resource, tons },
    });
    expect(g.ok()).toBe(true);
  }

  // Le moteur NATAL est celui du hauler de départ (accordé au spawn, W2).
  const f0 = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { name: string; engineType: string | null }[];
  };
  const natal = f0.ships.find((s) => s.name === 'First hauler')!.engineType!;
  expect(['cold', 'hot', 'gas']).toContain(natal);
  const other = natal === 'gas' ? 'hot' : 'gas';

  // 1. Chantier actif (vraies commandes, chaîne tech depot→spaceport).
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  const board = await boardHelpers(page, planetId);
  for (const key of ['depot', 'spaceport', 'shipyard']) {
    await board.unlockCard(key);
  }
  await board.placeCard('shipyard', board.tilePx(0));
  await expect
    .poll(
      async () => {
        const d = (await page.request
          .get(`/api/planets/${planetId}`)
          .then((r) => r.json())) as {
          buildings: { key: string; status: string }[];
        };
        return d.buildings.find((b) => b.key === 'shipyard')?.status;
      },
      { timeout: 90_000 },
    )
    .toBe('active');

  // 2. Outillage par défaut affiché : étoile natale.
  await board.openPanel(board.tilePx(0), /shipyard · L1/);
  await openBlock(board.panel, 'hulls');
  await expect(board.panel.locator('tr[aria-current=true]')).toContainText('fitted by this yard');
  const refit = await openBlock(board.panel, 'change');
  await shot(page, 'eng-01-natal-tooling');

  // 3. Retool moteur vers un AUTRE type : standard (Scientific), le
  //    chantier passe en retooling puis s'éveille outillé engine_<other>.
  await refit.getByLabel('Engine fitted here').selectOption(other);
  await refit.getByRole('button', { name: 'Retool' }).click();
  await confirmSpend(page);
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Yard retooling');
  await expect
    .poll(async () => {
      const d = (await page.request
        .get(`/api/planets/${planetId}`)
        .then((r) => r.json())) as {
        buildings: { key: string; status: string; recipe: string | null }[];
      };
      const b = d.buildings.find((x) => x.key === 'shipyard');
      return `${b?.status}:${b?.recipe}`;
    })
    .toBe(`retooling:engine_${other}`);
  await shot(page, 'eng-02-retooling');
  await expect
    .poll(
      async () => {
        const d = (await page.request
          .get(`/api/planets/${planetId}`)
          .then((r) => r.json())) as {
          buildings: { key: string; status: string; recipe: string | null }[];
        };
        const b = d.buildings.find((x) => x.key === 'shipyard');
        return `${b?.status}:${b?.recipe}`;
      },
      { timeout: 60_000 },
    )
    .toBe(`active:engine_${other}`);

  // 4. Quille : la coque naît au moteur de l'outillage.
  await board.openPanel(board.tilePx(0), /shipyard · L1/);
  await openBlock(board.panel, 'change');
  await expect(refit.getByLabel('Engine fitted here')).toHaveValue(other);
  const yard = await openBlock(board.panel, 'hulls');
  await yard.getByLabel('Category').selectOption('cargo');
  await yard.getByLabel('Size').selectOption('s');
  const shipName = `Typed ${runId}`;
  await yard.getByLabel('Ship name').fill(shipName);
  await expect(async () => {
    await yard.getByRole('button', { name: 'Lay the keel' }).click();
    await confirmSpend(page);
    await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Keel laid', {
      timeout: 2_000,
    });
  }).toPass({ timeout: 30_000 });
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { name: string; engineType: string | null }[];
        };
        return f.ships.find((s) => s.name === shipName)?.engineType ?? null;
      },
      { timeout: 60_000 },
    )
    .toBe(other);
  await shot(page, 'eng-03-typed-keel');
});

test('an all-Industrialist yard changes its engines at once and says so', async ({ page }) => {
  test.setTimeout(240_000);
  const email = pickEmailByDna(`e2e-forge-yard-${runId}`, (av) => av.available.has('shipyard'), 0);
  const planetId = await registerSovereign(page, email, 'Forgewright', 'Industrialist');
  for (const [resource, tons] of [['ore', 400], ['silicon', 60], ['steel_l', 200], ['fuel_cells', 60]] as const) {
    const grant = await page.request.post('/api/test/grant', { data: { planetId, resource, tons } });
    expect(grant.ok()).toBe(true);
  }
  await page.getByRole('navigation', { name: 'Main' })
    .getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  const board = await boardHelpers(page, planetId);
  for (const key of ['depot', 'spaceport', 'shipyard']) await board.unlockCard(key);
  await board.placeCard('shipyard', board.tilePx(0));
  const site = async () => {
    const world = (await page.request.get(`/api/planets/${planetId}`).then((r) => r.json())) as {
      buildings: { key: string; status: string; recipe: string | null }[];
    };
    return world.buildings.find((b) => b.key === 'shipyard');
  };
  await expect.poll(async () => (await site())?.status, { timeout: 90_000 }).toBe('active');
  await board.openPanel(board.tilePx(0), /shipyard · L1/);
  const refit = await openBlock(board.panel, 'change');
  // The home star gives the yard its first engine. The change takes the two others.
  const natal = await refit.getByLabel('Engine fitted here').inputValue();
  const [first, second] = ['cold', 'hot', 'gas'].filter((engine) => engine !== natal);
  for (const [engine, notice] of [[first!, 'instant retool'], [second!, 'Yard retooling']] as const) {
    await refit.getByLabel('Engine fitted here').selectOption(engine);
    await refit.getByRole('button', { name: 'Retool' }).click();
    await confirmSpend(page);
    await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText(notice);
    expect((await site())?.recipe).toBe(`engine_${engine}`);
  }
});
