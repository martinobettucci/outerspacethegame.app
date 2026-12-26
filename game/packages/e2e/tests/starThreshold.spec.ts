/** @verifies docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §2.1 | docs/MANUAL_PLAN.md §10.96 */
/** A sun says "unstable" once it is below its own secret threshold, gives no
 * figure, and nothing the browser receives carries the threshold or a stock. */
import { expect, test } from '@playwright/test';
import { STAR_FLARE_MAX_FRACTION, STAR_FLARE_MIN_FRACTION } from '@atg/shared';
import { pickEmailByDna, registerSovereign, shot } from './lib.js';

const runId = Date.now().toString(36);

test('unstable star: a label without a figure, and a reply without a secret', async ({ page }) => {
  const email = pickEmailByDna(`e2e-st-${runId}`, () => true, 0);
  await registerSovereign(page, email, 'Sunreader');
  type Contact = Record<string, unknown> & { id: string; bodyType: string; flaring?: boolean };
  const chart = async () => (await page.request.get('/api/galaxy').then((r) => r.json()) as {
    bodies: Contact[];
  }).bodies;
  const star = (await chart()).find((b) => b.bodyType === 'star')!;
  const warning = page.getByText('UNSTABLE — the star is flaring. Evacuate.', { exact: true });
  const reserve = async (stockU: number) => {
    expect((await page.request.post('/api/test/star-stock', {
      data: { starId: star.id, stockU },
    })).ok()).toBe(true);
    await page.reload();
    await expect(page.getByTestId('galaxy-canvas')).toBeVisible({ timeout: 30_000 });
    await expect(async () => {
      await page.getByLabel('Galaxy contact index').selectOption(`body:${star.id}`);
      await expect(page.getByRole('button', { name: 'Close contact' })).toBeVisible({ timeout: 1_500 });
    }).toPass({ timeout: 30_000 });
  };
  const secretFree = async () => {
    const seen = (await chart()).find((b) => b.id === star.id)!;
    expect(Object.keys(seen).filter((k) => /stock|initial|fraction|threshold|flareAt|seed/i.test(k))).toEqual([]);
    return seen;
  };

  // Above every possible threshold of any star: quiet.
  await reserve(1e9);
  expect((await secretFree()).flaring).toBe(false);
  await expect(warning).toHaveCount(0);
  await shot(page, 'st-01-quiet');

  // A nearly dry sun is below every possible threshold.
  await reserve(100);
  expect((await secretFree()).flaring).toBe(true);
  await expect(warning).toBeVisible();
  await expect(warning).toBeInViewport({ ratio: 1 });
  await shot(page, 'st-02-unstable');

  await page.getByRole('button', { name: 'Close contact' }).click();
  await page.getByRole('button', { name: 'Codex', exact: true }).click();
  await page.getByRole('button', { name: /Flight & settlement/ }).click();
  const rule = page.getByText(/reports it as unstable/);
  await rule.scrollIntoViewIfNeeded();
  await expect(rule).toContainText(
    `between ${STAR_FLARE_MIN_FRACTION * 100}% and ${STAR_FLARE_MAX_FRACTION * 100}%`);
  await shot(page, 'st-03-codex');
});
