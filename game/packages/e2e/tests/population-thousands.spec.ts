/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/**
 * Population reads in thousands on screen only: the server keeps the plain
 * number, checked by a direct request beside the colony, its statistics and
 * the handbook.
 */
import { expect, test } from '@playwright/test';
import { people } from '@atg/shared';
import { registerSovereign, shot } from './lib.js';

const runId = Date.now().toString(36);
/** A head count in thousands, or a bare zero. */
const HEADS = /^(0|\d{1,3}([,\u202f]\d{3})*([.,]\d{1,3})?k)$/;

test('population is written in thousands and served unchanged', async ({ page }) => {
  test.setTimeout(120_000);
  const planetId = await registerSovereign(page, `e2e-thousands-${runId}@atg.local`, 'Census Keeper');
  const served = async () =>
    (await page.request.get(`/api/planets/${planetId}`).then((response) => response.json())) as {
      population: number;
      popCap: number;
      pyramid: Record<string, number>;
    };

  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  const plaque = page.locator('[data-desk="population"] .insp-reading').first();
  await expect(plaque).toHaveText(/^\d[\d,]*k \/ \d[\d,]*k$/);

  const world = await served();
  for (const value of [world.population, world.popCap, ...Object.values(world.pyramid)]) {
    expect(typeof value).toBe('number');
  }
  await expect(plaque).toContainText(`/ ${people(world.popCap, 'en')}`);
  // Births and deaths go on while the page draws: the number stays close.
  const shown = Number((await plaque.innerText()).split('k')[0]!.replaceAll(',', ''));
  expect(Math.abs(shown - world.population)).toBeLessThan(world.population * 0.03 + 1);
  await shot(page, 'thousands-01-colony');

  await page.getByRole('button', { name: 'Planet stats' }).click();
  const stats = page.getByRole('dialog', { name: 'Planet stats' });
  await stats.getByRole('tab', { name: 'Population' }).click();
  await expect(stats.locator('.residents-total')).toHaveText(/^\d[\d,]*k of \d[\d,]*k$/);
  await expect(stats.locator('.residents-total')).toContainText(`of ${people(world.popCap, 'en')}`);
  const ages = await stats.getByTestId('residents').locator('.people-flow__box b').allInnerTexts();
  expect(ages).toHaveLength(8);
  for (const age of ages) expect(age).toMatch(HEADS);
  await shot(page, 'thousands-02-statistics');
  await stats.getByRole('tab', { name: 'Work' }).click();
  for (const part of await stats.getByTestId('adults-bar').locator('b').allInnerTexts()) expect(part).toMatch(HEADS);
  await page.keyboard.press('Escape');

  await rail.getByRole('button', { name: 'Codex' }).click();
  const codex = page.getByRole('dialog');
  await codex.getByRole('button', { name: 'Population' }).click();
  await expect(codex.getByText(/Population is counted in thousands/)).toBeVisible();
  await codex.getByText('Exact rule & formula').click();
  await expect(codex.getByText(/per 1,000k inhabitants per day/).first()).toBeVisible();
  await shot(page, 'thousands-03-handbook');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Bridge settings' }).click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(plaque).toContainText(`/ ${people(world.popCap, 'fr')}`);
  await page.getByRole('button', { name: 'Bilan planétaire' }).click();
  const bilan = page.getByRole('dialog', { name: 'Bilan planétaire' });
  await bilan.getByRole('tab', { name: 'Population' }).click();
  await expect(bilan.locator('.residents-total')).toHaveText(/^\d[\d\u202f]*k sur \d[\d\u202f]*k$/);
  await shot(page, 'thousands-04-statistics-fr');

  // The reading changed nothing that the server holds.
  expect((await served()).popCap).toBe(world.popCap);
});
