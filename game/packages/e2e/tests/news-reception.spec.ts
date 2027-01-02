/** @verifies docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
/** Technical fault injection only. Keyboard/mouse journeys with genuine
 * broadcasts are separate in proof/{gate,relay,silence}.play.ts. */
import { expect, test } from '@playwright/test';
import { registerSovereign } from './lib.js';

test('Relay drops paused captions when the network fails and stops polling after shutdown', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await registerSovereign(page, 'relay-' + Date.now() + '@test.local', 'Marek');
  let reads = 0;
  let mode: 'lead' | 'outage' | 'clear' = 'lead';
  await page.route('**/api/news', async (route) => {
    reads++;
    if (mode === 'outage') return route.abort('internetdisconnected');
    if (mode === 'clear') return route.continue();
    return route.fulfill({
      status: 200,
      json: {
        asOf: Date.now(),
        timeScale: 1,
        items: [
          {
            kind: 'settled',
            id: 'local-technical',
            world: 'Mare Crisium',
            founder: 'Keri',
            at: Date.now() - 4000,
          },
        ],
      },
    });
  });
  const tv = page.getByRole('region', { name: 'Relay news receiver' });
  await page.keyboard.press('n');
  await expect(tv).toContainText('Colony established');
  // The server sends an epoch: the stamp is a UTC hour, never a dash (O1.50).
  await expect(tv.locator('.relay-lines time')).toHaveText(/\d{2}:\d{2}\sUTC$/);
  await tv.getByRole('button', { name: 'Full report' }).click();
  await expect(tv).toContainText('Mare Crisium');
  mode = 'outage';
  await expect(tv).toContainText('Reception lost', { timeout: 8500 });
  await expect(tv).not.toContainText('Mare Crisium');
  await expect(tv.locator('.relay-tube')).toHaveAttribute('data-reception', 'card');
  await page.screenshot({ path: info.outputPath('signal-lost.jpeg'), type: 'jpeg' });
  mode = 'clear';
  await expect(tv).toContainText('No confirmed reports in range', { timeout: 10000 });
  await expect(tv.locator('.relay-tube')).toHaveAttribute('data-reception', 'studio');
  await expect(tv).not.toContainText('Mare Crisium');
  await tv.getByRole('button', { name: 'Close TV' }).click();
  await expect(tv).toHaveCount(0);
  const ended = reads;
  await page.waitForTimeout(4250);
  expect(reads).toBe(ended);
  expect(errors).toEqual([]);
});
