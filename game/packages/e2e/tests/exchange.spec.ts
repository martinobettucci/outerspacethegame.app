/** @verifies docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
import { expect, test } from '@playwright/test';
import { registerSovereign } from './lib.js';

test('An old channel 4 opens channel 1, and the Exchange lives in the rail', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await registerSovereign(page, 'exchange-' + Date.now() + '@test.local', 'Ansa');
  // Written by the bridge that still had four channels.
  await page.evaluate(async () => {
    const me = await (await fetch('/api/me')).json();
    localStorage.setItem('atg.relay.' + me.player.id, JSON.stringify({ channel: 4, quiet: true }));
  });
  await page.reload();
  const rail = page.getByRole('navigation', { name: 'Main', exact: true });
  await expect(rail).toBeVisible();

  await page.keyboard.press('n');
  const tv = page.getByRole('region', { name: 'Relay news receiver' });
  const presets = tv.getByRole('group', { name: 'Channel presets' }).getByRole('button');
  await expect(presets).toHaveCount(3);
  await expect(presets.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(presets.nth(0)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(presets.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(presets.nth(2)).toBeFocused();
  await page.keyboard.press('4');
  await expect(presets.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(tv.getByRole('button', { name: /tune station/i })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(tv).toHaveCount(0);

  const desk = page.getByRole('region', { name: 'Galactic Exchange', exact: true });
  const entry = rail.getByRole('button', { name: /^Exchange/ });
  await expect(desk).toHaveCount(0);
  await entry.click();
  await expect(desk).toBeVisible();
  await expect(entry).toHaveAttribute('aria-current', 'page');
  await expect(desk.getByRole('group', { name: 'Places', exact: true }).getByRole('button')).toHaveCount(1);

  // Leaving the station ends its reads.
  await page.keyboard.press('g');
  await expect(desk).toHaveCount(0);
  let reads = 0;
  page.on('request', (r) => {
    if (r.url().includes('/api/bourse')) reads++;
  });
  await page.waitForTimeout(5000);
  expect(reads).toBe(0);
  await page.keyboard.press('x');
  await expect(desk).toBeVisible();
  expect(errors).toEqual([]);
});
