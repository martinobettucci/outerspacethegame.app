/** @spec docs/BACKLOG.md#O4-18 | docs/DIPLOMACY.md §5 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O4-18 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 | docs/DIPLOMACY.md §5 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §6 */
import { expect, test, type Page } from '@playwright/test';
import { discountedUnlockCost, planetTechAvailability, SeededStream, TECH_NODES, type CostBundle } from '@atg/shared';
import { registerSovereign, shot } from './lib.js';
import { confirmUnlock } from '../proof/confirmUnlock';

interface World {
  name: string; tiles: number;
  stock: Record<string, { amount: number }>;
  buildings: { key: string; status: string; level: number; tileIndex: number | null }[];
  tech: { researchCostFactor: number; unlocked: string[] };
}
const node = 'unit_turret_light';
const raw = TECH_NODES[node].unlockCost;

async function speak(page: Page, lang: 'en' | 'fr') {
  await page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }).click();
  await page.getByRole('radio', { name: lang === 'fr' ? 'Français' : 'English', exact: true }).click();
  await expect(page.getByRole('navigation', { name: lang === 'fr' ? 'Navigation principale' : 'Main' })).toBeVisible();
  await page.keyboard.press('Escape');
}
const figures = (cost: CostBundle) => Object.values(cost).map(String);

test('Defense quotes, compares and debits the research price of a unit card', async ({ page }) => {
  test.setTimeout(240_000);
  // A governor needs a seat, which a small world does not have.
  const run = Date.now().toString(36);
  const email = Array.from({ length: 800 }, (_, i) => `e2e-card-${run}-${i}@test.local`).find((address) => {
    const seed = `atg-dev-universe-0001:starter:${address}`;
    const { available, maxLevel } = planetTechAvailability(seed);
    return new SeededStream(seed, 'starter-roll').float() >= 0.5 && maxLevel.get('research_center')! >= 2 &&
      (['lab', 'research_center', 'waterworks', 'workshop', node] as const).every((key) => available.has(key));
  })!;
  const home = await registerSovereign(page, email, 'Quartermaster', 'Scientific');
  const world = async () => (await (await page.request.get(`/api/planets/${home}`)).json()) as World;
  const send = async (path: string, data: object = {}) => {
    const reply = await page.request.post(`/api${path}`, { data });
    expect(reply.ok(), `${path} ${await reply.text()}`).toBe(true);
    return reply.json();
  };
  const grant = (resource: string, tons: number) => send('/test/grant', { planetId: home, resource, tons });
  for (const [resource, tons] of [
    ['ore', 1500], ['carbon', 300], ['silicon', 900], ['lithium', 60], ['hydrogen', 60], ['gold', 40], ['fuel_cells', 400],
  ] as const) await grant(resource, tons);

  // The centre is studied and built by the ordinary commands of its Sovereign.
  const known = (await world()).tech.unlocked;
  for (const key of ['mine', 'depot', 'waterworks', 'lab', 'research_center', 'workshop']) {
    if (!known.includes(key)) await send(`/planets/${home}/unlock`, { node: key });
  }
  const { tiles, buildings } = await world();
  const tileIndex = Array.from({ length: tiles }, (_, i) => i).find((i) => !buildings.some((b) => b.tileIndex === i));
  const { buildingId } = await send(`/planets/${home}/build`, { building: 'research_center', tileIndex });
  const centre = async () => (await world()).buildings.find((b) => b.key === 'research_center');
  await expect.poll(async () => (await centre())?.status, { timeout: 60_000 }).toBe('active');
  await send(`/planets/${home}/buildings/${buildingId}/levelup`);
  await expect.poll(async () => { const c = await centre(); return c?.status === 'active' && c.level; }, { timeout: 60_000 }).toBe(2);

  const { name, tech } = await world();
  const price = discountedUnlockCost(raw, tech.researchCostFactor);
  expect(price).not.toEqual(raw);

  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail.getByRole('button', { name: new RegExp(name) }).click();
  await page.getByRole('button', { name: /Technology DNA/i }).click();
  const tree = page.getByRole('dialog');
  // The chart reads the shared name table, in sentence case (DAT §14.93).
  await tree.getByRole('button', { name: /^Light turret/ }).click();
  const dossier = tree.getByRole('complementary');
  for (const figure of figures(price)) await expect(dossier.getByText(new RegExp(`/ ${figure}$`))).toBeVisible();
  await shot(page, 'combat-rules-01-research-price');
  await page.keyboard.press('Escape');

  const production = async () => {
    await page.getByRole('button', { name: 'Defense', exact: true }).click();
    await page.getByRole('button', { name: 'Garrison', exact: true }).click();
    await page.getByRole('button', { name: 'Production', exact: true }).click();
    await page.getByRole('region', { name: 'Surface command' }).getByRole('button', { name: /Light turret/i }).click();
    return page.getByRole('region', { name: 'Assembly' });
  };
  const assembly = await production();
  const bill = assembly.getByLabel('Resource cost').first();
  await expect(bill.locator('strong')).toHaveText(figures(price));
  await expect(assembly.getByText('Military production requires exclusively militarist government here.')).toBeVisible();
  await expect(assembly.getByRole('button', { name: 'Unlock card' })).toBeDisabled();

  // The scientist leaves. A resident soldier now governs, the centre remains.
  const anchor = ((await (await page.request.get('/api/fleet')).json()) as { ships: { id: string; name: string }[] })
    .ships.find((s) => s.name === 'Sovereign anchor')!;
  await send(`/ships/${anchor.id}/undock`);
  const { npcId } = await send('/test/grant-npc', { role: 'soldier', rarity: 'rare' }) as { npcId: string };
  await send(`/planets/${home}/governors`, { npcId });

  // Leave less light steel than the catalogue figure and enough for the bill.
  const settled = await world();
  expect(settled.tech.researchCostFactor).toBeCloseTo(tech.researchCostFactor);
  const target = (price.steel_l! + raw.steel_l!) / 2;
  await grant('steel_l', target - (settled.stock.steel_l?.amount ?? 0));
  expect((await world()).stock.steel_l!.amount).toBeCloseTo(target, 3);

  await page.getByRole('button', { name: 'Refresh defense', exact: true }).click();
  const unlock = assembly.getByRole('button', { name: 'Unlock card' });
  await expect(unlock).toBeEnabled();
  await expect(assembly.getByText('Shortfall')).toHaveCount(0);
  await expect(bill.locator('strong')).toHaveText(figures(price));
  await shot(page, 'combat-rules-02-payable');
  await speak(page, 'fr');
  const montage = page.getByRole('region', { name: 'Assemblage' });
  if (!await montage.isVisible()) {
    await page.getByRole('button', { name: 'Garnison', exact: true }).click();
    await page.getByRole('button', { name: 'Production', exact: true }).click();
    await page.getByRole('button', { name: /Tourelle légère/i }).first().click();
  }
  await expect(montage.locator('.cmd-cost').first().locator('strong')).toHaveText(figures(price));
  await expect(montage.getByRole('button', { name: 'Débloquer la carte' })).toBeEnabled();
  await shot(page, 'combat-rules-03-payable-fr');
  await montage.getByRole('button', { name: 'Débloquer la carte' }).click();
  await confirmUnlock(page);
  await expect(page.getByText('Carte d’unité débloquée.')).toBeVisible();
  const after = await world();
  expect(after.tech.unlocked).toContain(node);
  expect(after.stock.steel_l!.amount).toBeCloseTo(target - price.steel_l!, 3);
});
