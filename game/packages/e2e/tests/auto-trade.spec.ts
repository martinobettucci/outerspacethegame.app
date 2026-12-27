/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/MANUAL_PLAN.md §10.75 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3 | docs/BACKLOG.md §P4 “Hover auto-trade”; docs/GAME_BOOK.md §7; docs/DESIGN_GUIDE.md §3.5. */
/**
 * E2E — auto-trade du survol étranger (GB §7 « if food < 20, buy 200
 * best effort », DG §3.5) : Bob tient l'épicerie (marché fixe food_1
 * contre ore, 1:1, vraie commande UI du slot… via API — le parcours UI
 * du marché est couvert par market.spec) ; Alice configure la RÈGLE dans
 * la section Auto-trade du panneau vaisseau, s'envole vers le monde de
 * Bob avec de l'ore en soute et des provisions basses — le rachat part
 * TOUT SEUL : provisions remontées, ore débité, trade journalisé.
 */
import { expect, test } from '@playwright/test';
import { E2E_PASSWORD, pickEmailByDna, pickEmailByPilot, registerSovereign, shot } from './lib.js';
import { openTab } from '../proof/shipTabs.js';

const runId = Date.now().toString(36);

test('auto-trade : la coque se ravitaille toute seule chez l\'épicier', async ({
  page,
}) => {
  test.setTimeout(420_000);

  // 1. Bob : marché actif qui VEND food_1 contre ore (1:1) + stock.
  const bobEmail = pickEmailByDna(
    `e2e-atb-${runId}`,
    (av) => av.available.has('market'),
    0,
  );
  const bobPlanet = await registerSovereign(page, bobEmail, 'Grocer');
  for (const [resource, tons] of [
    ['ore', 350],
    ['food_1', 300],
    ['steel_l', 100],
  ] as const) {
    const g = await page.request.post('/api/test/grant', {
      data: { planetId: bobPlanet, resource, tons },
    });
    expect(g.ok()).toBe(true);
  }
  const api = page.request;
  for (const node of ['depot', 'market','spaceport']) {
    // « Assurer le savoir » : le depot naît débloqué (GB §19) —
    // already_unlocked est un succès de fixture.
    const unlock = await api.post(`/api/planets/${bobPlanet}/unlock`, {
      data: { node },
    });
    if (!unlock.ok()) {
      expect((await unlock.json()).error, `unlock ${node}`).toBe('already_unlocked');
    }
  }
  const port = await api.post(`/api/planets/${bobPlanet}/build`,{data:{building:'spaceport',tileIndex:1,recipe:null}})
  expect(port.ok(),await port.text()).toBe(true)
  const {buildingId:portId}=await port.json()
  const place = await api.post(`/api/planets/${bobPlanet}/build`, {
    data: { building: 'market', tileIndex: 0, recipe: null },
  });
  expect(place.ok()).toBe(true);
  await expect
    .poll(
      async () => {
        const d = (await api
          .get(`/api/planets/${bobPlanet}`)
          .then((r) => r.json())) as {
          buildings: { key: string; status: string }[];
        };
        return d.buildings.filter(b=>['market','spaceport'].includes(b.key)&&b.status==='active').length===2?'active':'pending'
      },
      { timeout: 60_000 },
    )
    .toBe('active');
  const d1 = (await api.get(`/api/planets/${bobPlanet}`).then((r) => r.json())) as {
    buildings: { id: string; key: string }[];
  };
  // Grant admission through an actual public berth before a foreign purchase.
  const access=await api.patch(`/api/planets/${bobPlanet}/buildings/${portId}`,{data:{landing:'everyone'}})
  expect(access.ok(),await access.text()).toBe(true)
  const marketId = d1.buildings.find((b) => b.key === 'market')!.id;
  const slot = await api.post(
    `/api/planets/${bobPlanet}/buildings/${marketId}/market-slot`,
    {
      data: {
        slotIndex: 0,
        // As in the manual quote, give and get use the visitor's perspective.
        give: 'ore',
        get: 'food_1',
        rate: 1,
        dailyLimitT: 0,
        absoluteLimitT: 0,
        whitelist: [],
      },
    },
  );
  if (!slot.ok()) {
    // eslint-disable-next-line no-console
    console.log('DEBUG slot response', slot.status(), await slot.text());
  }
  expect(slot.ok()).toBe(true);
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByLabel('E-mail')).toBeVisible();

  // 2. Alice : pilote à bord, ore en soute, provisions basses, RÈGLE en UI.
  const aliceEmail = pickEmailByPilot(`e2e-ata-${runId}`, 'human');
  const alicePlanet = await registerSovereign(page, aliceEmail, 'Roamer');
  const g2 = await api.post('/api/test/grant', {
    data: { planetId: alicePlanet, resource: 'ore', tons: 50 },
  });
  expect(g2.ok()).toBe(true);
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1000);
  const fleet = (await api.get('/api/fleet').then((r) => r.json())) as {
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
  // Charger l'ore (à quai) puis configurer la règle DANS l'UI.
  const load = await api.post(`/api/ships/${haulerId}/cargo`, {
    data: { resource: 'ore', tons: 3, direction: 'load' },
  });
  expect(load.ok()).toBe(true);
  await openTab(haulerPanel, 'Trade');
  await haulerPanel.getByRole('button',{name:'Automatic orders',exact:true}).click();
  const orders = page.getByRole('dialog');
  await orders.getByRole('button',{name:'Add order'}).click();
  await orders.getByRole('combobox',{name:'Resource'}).selectOption('food_1');
  await orders.getByRole('spinbutton',{name:'When below (T)'}).fill('0.005');
  await orders.getByRole('spinbutton',{name:'Buy up to (T)'}).fill('0.01');
  await orders.getByRole('button',{name:'Review orders'}).click();
  await expect(orders).toContainText('0.005 T')
  await expect(orders).toContainText('0.01 T')
  await orders.getByRole('button',{name:'Save orders'}).click();
  await expect(page.locator('.galaxy-notice')).toContainText('Automatic orders saved.');
  await shot(page, 'at-01-rule-configured');

  // 3. Provisions basses (§15), plein réservoir, cap sur le monde de Bob.
  const sv = await api.post('/api/test/ship-survival', {
    data: { shipId: haulerId, stores: { food_2: 0.002, water: 0.01 } },
  });
  expect(sv.ok()).toBe(true);
  const sf = await api.post('/api/test/ship-fuel', {
    data: { shipId: haulerId, units: 40 },
  });
  expect(sf.ok()).toBe(true);
  const rel = await api.post('/api/test/relocate-ship', {
    data: { shipId: haulerId, bodyId: bobPlanet },
  });
  expect(rel.ok()).toBe(true);

  // 4. Le rachat part TOUT SEUL (worker) : provisions ↑, ore ↓.
  await expect
    .poll(
      async () => {
        const f = (await api.get('/api/fleet').then((r) => r.json())) as {
          ships: { id: string; survival: { food_1: number; food_2: number } }[];
        };
        const aboard = f.ships.find((s) => s.id === haulerId)?.survival;
        return (aboard?.food_1 ?? 0) + (aboard?.food_2 ?? 0);
      },
      { timeout: 30_000 },
    )
    .toBeGreaterThan(0.01);
  const after = (await api.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; cargo: Record<string, number> }[];
  };
  const h = after.ships.find((s) => s.id === haulerId)!;
  expect(h.cargo.ore).toBeCloseTo(2.99, 3);
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${haulerId}`);
    await openTab(haulerPanel, 'Flight', { timeout: 1_500 });
    const reserves = haulerPanel.getByRole('region', { name: 'Crew survival' }).getByRole('listitem');
    await expect(reserves.filter({ hasText: 'Food' })).toContainText(/1[01](\.\d+)?\s?kg/, { timeout: 1_500 });
    await expect(reserves.filter({ hasText: 'Water' })).toContainText(/(10|[5-9](\.\d+)?)\s?kg/, { timeout: 1_500 });
  }).toPass({ timeout: 20_000 });
  await shot(page, 'at-02-auto-restocked');
});
