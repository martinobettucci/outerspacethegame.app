/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/**
 * The Discovery and Governance chapters, their `?` marks, and the permanence
 * the Governance page promises, asked of the server directly.
 */
import { BASE_SKY_PC, GOVERNORS_REQUIRED, telescopeRangePc } from '@atg/shared';
import { expect, test } from '@playwright/test';
import { codex, helpMark, visit } from './helpMark.js';
import { pickEmailByStarterSize, registerSovereign, shot } from './lib.js';

test('Discovery and Governance explain the controls they stand beside', async ({ page }) => {
  const faults: string[] = [];
  page.on('pageerror', (error) => faults.push(error.message));
  const planet = await registerSovereign(
    page,
    pickEmailByStarterSize('chapters-' + Date.now(), 'm'),
    'Chronicler',
    'Scientific',
  );
  const rail = page.getByRole('navigation', { name: 'Main' });

  await rail.getByRole('button', { name: 'Codex' }).click();
  await codex(page).getByRole('button', { name: 'Discovery & telescopes' }).click();
  const article = codex(page).getByRole('article');
  await expect(article).toContainText(`A colony sees ${BASE_SKY_PC} pc around it on its own.`);
  await article.locator('summary').click();
  for (const level of [1, 2, 3]) await expect(article).toContainText(String(telescopeRangePc(level)));
  await shot(page, 'codex-chapters-discovery');
  await codex(page).getByRole('button', { name: 'Governance' }).click();
  await expect(article).toContainText(`A medium world needs ${GOVERNORS_REQUIRED.m}`);
  await shot(page, 'codex-chapters-governance');
  await page.keyboard.press('Escape');

  // The council of the home world.
  await page.keyboard.press('p');
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 30_000 });
  const council = helpMark(page, 'Appoint a governor');
  await council.scrollIntoViewIfNeeded();
  await visit(page, council, 'Appoint a governor');

  // The personal ship: its two keys stay on one row beside the new mark.
  await rail.getByRole('button', { name: 'Fleet' }).click();
  await page.getByRole('complementary', { name: 'Fleet roster' })
    .getByRole('button', { name: /Sovereign anchor/ }).click();
  await page.getByRole('button', { name: 'Command ship' }).click();
  await visit(page, helpMark(page, 'Your personal ship'), 'Your personal ship');
  const [follow, close] = await Promise.all([
    page.locator('.helm-plate .helm-follow').boundingBox(),
    page.locator('.helm-plate .chart-close:not(.helm-follow)').boundingBox(),
  ]);
  expect(Math.abs(follow!.y - close!.y)).toBeLessThan(2);
  await shot(page, 'codex-chapters-sovereign');

  // "An appointment is for good", asked of the authority itself.
  const grant = async () => {
    const answer = await page.request.post('/api/test/grant-npc', { data: { role: 'scientist', rarity: 'rare' } });
    expect(answer.ok()).toBe(true);
    return (await answer.json()).npcId as string;
  };
  const governors = `/api/planets/${planet}/governors`;
  const first = await grant();
  expect((await page.request.post(governors, { data: { npcId: first } })).ok()).toBe(true);
  expect((await page.request.delete(governors)).status()).toBe(404);
  expect((await page.request.delete(`${governors}/${first}`)).status()).toBe(404);
  const second = await grant();
  const full = await page.request.post(governors, { data: { npcId: second } });
  expect(full.ok()).toBe(false);
  expect(full.status()).toBeLessThan(500);
  expect(faults).toEqual([]);
});
