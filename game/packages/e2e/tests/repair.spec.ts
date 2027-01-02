/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 */
/** @verifies docs/BACKLOG.md#O6-22 | docs/OVERHAUL.md §O6.22 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @verifies This test file verifies: docs/MASTER_PLAN.md §W5; docs/BACKLOG.md §P3 “Hull wear & shields”; docs/GAME_BOOK.md §27; docs/DESIGN_GUIDE.md §8.7/§8.8. */
/**
 * E2E — réparation d'atelier (DG §8.7) : coque endommagée (§15) à quai
 * de SON monde à workshop actif — la jauge affiche 40/80 et la ligne
 * VERTE « +96.0 HP/day · under repair — the workshop bills steel per
 * HP » ; les HP REMONTENT en temps réel (poll API) et l'acier est
 * facturé au stock (taux négatif visible côté backend).
 */
import { expect, test } from '@playwright/test';
import { boardHelpers, pickEmailByDna, registerSovereign, shot } from './lib.js';

const runId = Date.now().toString(36);

test('réparation : l\'atelier rend 5 %/h et facture l\'acier', async ({
  page,
}) => {
  test.setTimeout(420_000);

  const email = pickEmailByDna(
    `e2e-rp-${runId}`,
    (av) => av.available.has('mine') && av.available.has('workshop'),
    0,
  );
  const planetId = await registerSovereign(page, email, 'Millwright');
  for (const [resource, tons] of [
    ['ore', 200],
    ['silicon', 40],
    ['steel_l', 50],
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
  await board.unlockCard('mine');
  await board.unlockCard('workshop');
  await board.placeCard('workshop', board.tilePx(0));
  await expect
    .poll(
      async () => {
        const d = (await page.request
          .get(`/api/planets/${planetId}`)
          .then((r) => r.json())) as {
          buildings: { key: string; status: string; service?: { rate: number } | null }[];
        };
        const workshop = d.buildings.find((b) => b.key === 'workshop');
        return [workshop?.status ?? '?', workshop?.service?.rate];
      },
      { timeout: 60_000 },
    )
    // Full service: a new team works a little slower on its first day (O5.23).
    .toEqual(['active', 1]);

  // Coque endommagée (§15) : la réparation s'arme aussitôt à quai.
  const fleet = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; name: string }[];
  };
  const haulerId = fleet.ships.find((s) => s.name === 'First hauler')!.id;
await rail.getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  const haulerPanel = page.getByRole('complementary', { name: 'First hauler' });
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${haulerId}`);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  // A 40 HP deficit lasts five real seconds at ×7200. Start the
  // measurement after navigation. Read the logical game rate at the
  // same instant, then establish the actual hull and material deltas.
  const metal=async()=>{
    const d=await page.request.get(`/api/planets/${planetId}`).then(r=>r.json())
    return d.stock.steel_l as {ratePerDay:number;amount:number}
  }
  const intact=await metal()
  const dmg=await page.request.post('/api/test/ship-hull',{data:{shipId:haulerId,hp:40}})
  expect(dmg.ok()).toBe(true)
  expect((await metal()).ratePerDay).toBeCloseTo(-9.6,1)
  await page.getByLabel('Galaxy contact index').selectOption(`ship:${haulerId}`)
  const gauge=haulerPanel.getByRole('progressbar',{name:'Hull'})


  // Effets backend : HP qui remontent (temps réel) + acier facturé.
  const before = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; hull: { hp: number; wearPerDay: number } }[];
  };
  const b = before.ships.find((s) => s.id === haulerId)!;
  expect(b.hull.wearPerDay).toBeCloseTo(-96, 2); // négatif = réparation
  expect(b.hull.hp).toBeGreaterThanOrEqual(40)
  expect(b.hull.hp).toBeLessThan(80)
  await expect(haulerPanel.getByText(/\+96\.00 HP\/day · under repair/)).toBeVisible({timeout:4900})
  expect(Number(await gauge.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(40)
  expect(Number(await gauge.getAttribute('aria-valuenow'))).toBeLessThan(80)
  await shot(page, 'rp-01-under-repair')
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { id: string; hull: { hp: number } }[];
        };
        return f.ships.find((s) => s.id === haulerId)!.hull.hp;
      },
      { timeout: 120_000 },
    )
    .toBeGreaterThan(b.hull.hp + 0.03);
  await expect(gauge).toHaveAttribute('aria-valuenow','80',{timeout:14000})
  const after=await metal()
  expect(after.ratePerDay).toBe(0)
  expect(intact.amount-after.amount).toBeCloseTo(4,1)
});
