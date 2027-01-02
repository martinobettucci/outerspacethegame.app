/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O6-22 | docs/OVERHAUL.md §O6.22 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Hovering”; docs/GAME_BOOK.md §7/§13; docs/DESIGN_GUIDE.md §3.5. */
/**
 * E2E — drains de loitering, échouage & sauvetage (GB §7/§13, DG §3.5) :
 * survol possédé payé par la planète (taux visibles), échouage
 * DÉTERMINISTE dans le vide (instrumentation /test/ship-fuel — le drain
 * lazy court en jours RÉELS, TIME_SCALE n'accélère que les événements),
 * refus de départ échoué, sauvetage par transfert vaisseau→vaisseau
 * (≤ 1 pc), retour et plein au monde (bouton Refuel).
 */
import { expect, test } from '@playwright/test';
import {
  boardHelpers,
  galaxyLabel,
  pickEmailByDna,
  registerSovereign,
  selectFleetShip,
  shot,
} from './lib.js';
import { openTab } from '../proof/shipTabs.js';
import { confirmSpend } from '../proof/confirmUnlock';
import { openBlock } from './panelBlocks';

const runId = Date.now().toString(36);

test('drains de survol : la planète paie, le vide échoue, le tanker sauve', async ({
  page,
}) => {
  test.setTimeout(420_000);

  // 1. Inscription — ADN garanti : spaceport + shipyard (le Tender de
  // sauvetage se construit par le vrai flux chantier).
  const email = pickEmailByDna(
    `e2e-hover-${runId}`,
    (av) => av.available.has('spaceport') && av.available.has('shipyard'),
    0,
  );
  const planetId = await registerSovereign(page, email, 'Wayfarer');

  // 2. Trésorerie (instrumentation §15).
  for (const [resource, tons] of [
    ['ore', 400],
    ['steel_l', 200],
    ['silicon', 40],
    ['fuel_cells', 60],
    ['oxygen',5],['food_1',10],['water',10],
  ] as const) {
    const g = await page.request.post('/api/test/grant', {
      data: { planetId, resource, tons },
    });
    expect(g.ok()).toBe(true);
  }

  // 3. Infrastructure : spaceport + shipyard, puis quille du Tender.
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  const { tilePx, panel, unlockCard, placeCard, openPanel } = await boardHelpers(
    page,
    planetId,
  );
  for (const key of ['depot', 'spaceport', 'shipyard']) {
    await unlockCard(key);
  }
  await placeCard('spaceport', tilePx(0));
  await placeCard('shipyard', tilePx(1));
  await openPanel(tilePx(1), /shipyard · L1/);
  const yard = await openBlock(panel, 'hulls');
  await yard.getByLabel('Category').selectOption('cargo');
  await yard.getByLabel('Size').selectOption('s');
  const tenderName = `Tender ${runId}`;
  await yard.getByLabel('Ship name').fill(tenderName);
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
          ships: { name: string; status: string }[];
        };
        return f.ships.find((s) => s.name === tenderName)?.status ?? 'absent';
      },
      { timeout: 40_000 },
    )
    .toBe('docked');

  // 4. Survol de SON monde : la planète paie le loitering.
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1500);
  const fleetIds = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; name: string; fuelType: string }[];
  };
  const haulerShip = fleetIds.ships.find((s) => s.name === 'First hauler')!;
  const haulerId = haulerShip.id;
  // La ressource de RÉSERVOIR (fuel_cold/hot/gas) — PAS fuel_cells, qui
  // est un composant de chantier et matche aussi « fuel_ ».
  const tenderId=fleetIds.ships.find(s=>s.name===tenderName)!.id
  expect(fleetIds.ships.find(s=>s.id===tenderId)!.fuelType).toBe(haulerShip.fuelType)
  const officer=await page.request.post('/api/test/grant-npc',{data:{role:'pilot',rarity:'common'}})
  expect(officer.ok()).toBe(true)
  const personnel=await page.request.get('/api/npcs').then(r=>r.json())
  const pilot=personnel.npcs.find((n:{role:string;boundHostId:string|null})=>n.role==='pilot'&&!n.boundHostId)
  const signed=await page.request.post(`/api/ships/${tenderId}/crew`,{data:{npcId:pilot.id}})
  expect(signed.ok(),await signed.text()).toBe(true)
  const stores=await page.request.post(`/api/ships/${tenderId}/provision`)
  expect(stores.ok(),await stores.text()).toBe(true)
  const tankRes = `fuel_${haulerShip.fuelType}`;
  const me = (await page.request.get('/api/me').then((r) => r.json())) as {
    planets: { id: string; name: string }[];
  };
  const starterName = me.planets[0]!.name;
  // Le nom du starter existe AUSSI dans le rail : on scope à la scène.
  const label = galaxyLabel(page, starterName);
  await expect(label).toBeVisible({ timeout: 10_000 });

  // Sélection ROBUSTE par l'index de contacts (l'éventail pixel dérive
  // dès que le panneau ou la flotte change — leçon chunk AF).
  const haulerPanel = page.getByRole('complementary', { name: 'First hauler' });
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${haulerId}`);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 40_000 });
  await openTab(page, 'Berth');
  await haulerPanel.getByRole('button', { name: 'Undock' }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Airborne');
  // La planète paie (GB §7) : le taux du stock fuel_x passe à −0.2 u/j.
  await expect
    .poll(async () => {
      const d = (await page.request
        .get(`/api/planets/${planetId}`)
        .then((r) => r.json())) as {
        stock: Record<string, { ratePerDay: number }>;
      };
      return d.stock[tankRes]?.ratePerDay ?? 0;
    })
    .toBeCloseTo(-0.2, 5);
  await openTab(haulerPanel, 'Flight');
  await expect(
    haulerPanel.getByText('loitering paid by the planet below'),
  ).toBeVisible();
  await shot(page, 'hov-01-planet-pays');
  // Re-atterrir (le vol vers le vide s'auto-charge À QUAI).
  await openTab(haulerPanel, 'Berth');
  await haulerPanel.getByRole('button', { name: 'Land', exact: true }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Touchdown');

  // Target a fixed point with the keyboard. Review and approve it.
  const launch=async()=>page.getByRole('button',{name:'Launch',exact:true}).click()
  await haulerPanel.getByRole('button',{name:'Send ship'}).click()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog',{name:'Review course'})).toContainText('Deep space')
  await launch()
  const fleetRow=async(id:string)=>(await page.request.get('/api/fleet').then(r=>r.json())).ships.find((s:{id:string})=>s.id===id)
  await expect.poll(async()=>{const h=await fleetRow(haulerId);return h.status==='transit'&&h.mission?.destBodyId===null}).toBe(true)
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { id: string; status: string }[];
        };
        return f.ships.find((s) => s.id === haulerId)!.status;
      },
      { timeout: 60_000 },
    )
    .toBe('idle');

  // Réservoir fixé au ras du vide (instrumentation) : 1e-6 u à 0,2 u/j →
  // le bord ship_fuel_out tombe en ~0,4 s réelle, le tick le matérialise.
  const sf = await page.request.post('/api/test/ship-fuel', {
    data: { shipId: haulerId, units: 0.000001 },
  });
  expect(sf.ok()).toBe(true);
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { id: string; status: string }[];
        };
        return f.ships.find((s) => s.id === haulerId)!.status;
      },
      { timeout: 30_000 },
    )
    .toBe('stranded');

  // 6. La coque échouée : chip danger, aucun départ possible.
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${haulerId}`);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 40_000 });
  await expect(haulerPanel.getByText('Stranded — out of fuel')).toBeVisible();
  await expect(
    haulerPanel.getByRole('button', { name: 'Send ship' }),
  ).toHaveCount(0);
  await shot(page, 'hov-02-stranded');

  // 7. Sauvetage : le Tender vole sur la MÊME coordonnée (distance 0),
  // puis transfert de 20 u via l'UI.
  const tenderPanel = page.getByRole('complementary', { name: tenderName });
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${tenderId}`);
    await expect(tenderPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 20_000 });
  await tenderPanel.getByRole('button', { name: 'Send ship' }).click();
  await page.getByLabel('Choose destination').selectOption(`ship:${haulerId}`)
  await launch()
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Course plotted.', {
    timeout: 10_000,
  });
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { id: string; status: string }[];
        };
        return f.ships.find((s) => s.id === tenderId)!.status;
      },
      { timeout: 60_000 },
    )
    .toBe('idle');

  // Deux coques au même point : l'index accessible identifie Tender sans
  // dépendre de l'ordre de l'éventail graphique.
  await selectFleetShip(page, (ship) => ship.id === tenderId);
  await expect(tenderPanel).toBeVisible();
  await openTab(tenderPanel, 'Berth');
  const transfer = tenderPanel.getByRole('region', { name: 'Transfer fuel' });
  await transfer.getByLabel('To ship').selectOption({ label: 'First hauler' });
  await transfer.getByLabel('Units').fill('20');
  await transfer.getByRole('button', { name: 'Transfer', exact: true }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Fuel transferred.');
  const rescued = (
    (await page.request.get('/api/fleet').then((r) => r.json())) as {
      ships: { id: string; status: string; fuel: Record<string, number>; fuelType: string }[];
    }
  ).ships.find((s) => s.id === haulerId)!;
  expect(rescued.status).toBe('idle');
  expect(rescued.fuel[rescued.fuelType]).toBeGreaterThan(19);
  await shot(page, 'hov-03-rescued');

  // 8. Retour au monde, atterrissage, PLEIN au spaceport (bouton Refuel).
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${haulerId}`);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 40_000 });
  await haulerPanel.getByRole('button', { name: 'Send ship' }).click();
  // Depuis le vide, le starter peut être HORS CHAMP (son étiquette n'existe
  // que projetée) : l'index de contacts, devenu « Choose destination » en
  // mode ciblage, trace la route au clavier — chemin robuste et accessible.
  await page.getByLabel('Choose destination').selectOption(`body:${planetId}`);
  await launch()
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Course plotted.', {
    timeout: 10_000,
  });
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { id: string; status: string }[];
        };
        return f.ships.find((s) => s.id === haulerId)!.status;
      },
      { timeout: 60_000 },
    )
    .toBe('hovering');
  await expect(async () => {
    await selectFleetShip(page, (ship) => ship.id === haulerId);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 20_000 });
  await openTab(page, 'Berth');
  await haulerPanel.getByRole('button', { name: 'Land', exact: true }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Touchdown');
  // Les deux auto-chargements ont vidé le stock (2 × plein) : on regarnit
  // le monde pour que « Refuel » remplisse VRAIMENT le réservoir.
  const g2 = await page.request.post('/api/test/grant', {
    data: { planetId, resource: tankRes, tons: 100 },
  });
  expect(g2.ok()).toBe(true);
  await haulerPanel.getByRole('button', { name: 'Refuel', exact: true }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Tank refueled.');
  await expect
    .poll(async () => {
      const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
        ships: { id: string; fuel: Record<string, number>; fuelType: string; tankU: number }[];
      };
      const h = f.ships.find((s) => s.id === haulerId)!;
      return h.tankU - (h.fuel[h.fuelType] ?? 0);
    })
    .toBeLessThan(0.1);
  await shot(page, 'hov-04-refueled');
});
