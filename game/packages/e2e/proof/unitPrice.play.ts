/** @spec docs/BACKLOG.md#O4-18 | docs/DIPLOMACY.md §5 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §6 | docs/OVERHAUL.md §O6.1 */
/** @verifies docs/BACKLOG.md#O4-18 | docs/DIPLOMACY.md §5 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §6 | docs/OVERHAUL.md §O6.1 */
import { expect, test, type Locator } from '@playwright/test';
import { TECH_NODES } from '@atg/shared';
import { aboard, button, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';
import { confirmUnlock } from './confirmUnlock';

const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({ viewport: compact ? { width: 1280, height: 800 } : { width: 1440, height: 900 } });

/** A scientific Sovereign who paid for a first-level research centre reads
 * the price of a unit card in the research tree, then in Defense, and
 * studies the spaceport: the reserve falls a little below that price. */
test('Archivist reads one price for a unit card in research and in Defense', async ({ page }, proof) => {
  test.setTimeout(240_000);
  const faults: string[] = [];
  page.on('pageerror', (e) => faults.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) faults.push(m.text());
  });
  const raw = TECH_NODES.unit_turret_light.unlockCost;
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  const clean = async () => expect(await page.locator('body').evaluate(collectClipping)).toEqual([]);

  /** Turn the wheel over a panel until the item can be read on screen. */
  const bring = async (panel: Locator, item: Locator) => {
    const view = (await panel.boundingBox())!;
    await page.mouse.move(view.x + view.width * .62, view.y + view.height / 2);
    for (let turn = 0, still = 0; turn < 80 && still < 5; turn++) {
      const box = (await item.boundingBox())!;
      const away = box.y + box.height / 2 - view.y - view.height / 2;
      if (Math.abs(away) < 90) break;
      await page.mouse.wheel(0, Math.min(290, Math.max(-290, away)));
      await page.waitForTimeout(170);
      // A loaded machine can paint later than the wheel: only a panel that stays still has reached its end.
      still = (await item.boundingBox())!.y === box.y ? still + 1 : 0;
    }
    await expect(item).toBeInViewport({ ratio: .8 });
  };

  await aboard(page, 'studies-545');
  await nav.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  await button(page, /Technology DNA/).click();
  const tree = page.getByRole('dialog');
  await button(tree, /^Light turret/).click();
  const dossier = tree.getByRole('complementary');
  // The saving follows the service of the research crew: the captain reads it on the screen.
  const costs = dossier.locator('.tech-dossier__costs strong');
  await expect(costs).toHaveCount(Object.keys(raw).length);
  const figures = (await costs.allInnerTexts()).map((text) => text.split(' / ')[1]!.trim());
  for (const [i, full] of Object.values(raw).entries()) expect(Number(figures[i])).toBeLessThan(full);
  const steelPrice = Number(figures[Object.keys(raw).indexOf('steel_l')]);
  const saving = steelPrice / raw.steel_l!;
  await shot(page, proof, '01-research-price');
  await key(page, 'Escape');
  await expect(tree).toHaveCount(0);

  const assembly = page.getByRole('region', { name: /^(Assembly|Assemblage)$/ });
  const bill = assembly.locator('.cmd-cost').first().locator('strong');
  const consult = async () => {
    await button(nav, 'Defense').click();
    await button(page, 'Garrison').click();
    await button(page, 'Production').click();
    await button(page.getByRole('region', { name: 'Surface command' }), /Light turret/i).click();
    await expect(bill).toHaveText(figures);
  };
  await consult();
  await expect(assembly.getByText('Military production requires exclusively militarist government here.')).toBeVisible();
  await expect(button(assembly, 'Unlock card')).toBeDisabled();
  await shot(page, proof, '02-defense-price');

  const reserve = async () => {
    const cost = await dossier.locator('.tech-dossier__costs').innerText();
    return Number(/([\d.,]+) \/ [\d.]+\s*$/.exec(cost)![1]!.replace(',', ''));
  };
  await bring(assembly, button(assembly, 'Unlock card'));
  await expect(assembly.getByText('Shortfall')).toHaveCount(0);
  await shot(page, proof, '03-enough-steel');

  // An ordinary study spends most of the light steel in the depot.
  await nav.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  await button(page, /Technology DNA/).click();
  await button(tree, /^Light turret/).click();
  const before = await reserve();
  await button(tree, /^Spaceport/).click();
  await dossier.locator('.tech-dossier__commit').getByRole('button').first().click();
  await confirmUnlock(page);
  await expect(button(tree, /^Spaceport.*Unlocked/i)).toBeVisible();
  await button(tree, /^Light turret/).click();
  await expect.poll(reserve).toBeCloseTo(before - TECH_NODES.spaceport.unlockCost.steel_l! * saving, 1);
  const held = await reserve();
  // Between nothing and one ton short: the payable price and the catalogue give two different answers.
  expect(held).toBeLessThan(steelPrice);
  expect(held).toBeGreaterThan(steelPrice - 1);
  await key(page, 'Escape');
  await expect(tree).toHaveCount(0);
  await consult();
  const lack = assembly.locator('.cmd-resource-inline');
  const missing = async (mark: string) => {
    await bring(assembly, assembly.getByText(mark));
    await expect(lack).toHaveCount(1);
    const tons = Number(/([\d.,]+) T$/.exec((await lack.innerText()).trim())![1]!.replace(',', '.'));
    expect(Math.abs(tons - (steelPrice - held))).toBeLessThanOrEqual(.11);
  };
  await missing('Shortfall');
  await expect(lack).toHaveText(/Light Steel/i);
  await shot(page, proof, '04-short-of-steel');

  await button(page, 'Bridge settings').click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await key(page, 'Escape');
  await expect(assembly).toBeVisible();
  await expect(bill).toHaveText(figures.map((figure) => figure.replace('.', ',')));
  await missing('Manque');
  await expect(lack).toHaveText(/Acier Léger/i);
  await shot(page, proof, '05-defense-fr');
  await clean();
  await button(page, 'Codex').click();
  const codex = page.getByRole('dialog', { name: 'Codex' });
  const passage = codex.getByText(/Le prix comprend déjà les économies de recherche de ce monde/).first();
  for (const fold of await codex.locator('details:not([open]) > summary').all()) {
    if (await passage.isVisible()) break;
    await fold.click();
  }
  await expect(passage).toBeVisible();
  await bring(codex, passage);
  await shot(page, proof, '06-codex-fr');
  expect(faults).toEqual([]);
});
