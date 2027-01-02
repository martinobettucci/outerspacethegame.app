/** @verifies docs/BACKLOG.md#O1-44 | docs/OVERHAUL.md §O1.44 | docs/ASSET_PIPELINE.md §10.11 | docs/DESIGN_SYSTEM_APP.md §14.66 | docs/DAT.md §14.45 | docs/MANUAL_PLAN.md §10.45 */
/** @spec docs/BACKLOG.md#O1-44 | docs/OVERHAUL.md §O1.44 | docs/ASSET_PIPELINE.md §10.11 | docs/DESIGN_SYSTEM_APP.md §14.66 | docs/DAT.md §14.45 | docs/MANUAL_PLAN.md §10.45 */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import { test, expect } from '@playwright/test';
import { localRun } from '../localRun';
import { aboard, button, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';
test.use({
  launchOptions: { executablePath: localRun('played').executablePath, args: ['--disable-webgl'] },
  viewport: { width: 1152, height: 720 },
});
test('Without WebGL keep the selected site and recover its control after a retry', async ({
  page,
}, proof) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      !m.text().includes('401 (Unauthorized)') &&
      !/THREE.WebGLRenderer:.*WebGL context/i.test(m.text())
    )
      failures.push(m.text());
  });
  await aboard(page, 'combat-1288');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await button(nav, /Velix/).click();
  const port = button(page, /^Tile [0-9]+ .*spaceport$/i).first();
  await expect(port).toBeVisible({ timeout: 26000 });
  await port.click();
  const inspect = page.locator('.ls-building-panel');
  const open = button(inspect, 'Inspect site');
  await open.click();
  const desk = page.locator('.work-monitor');
  const waiting = desk.getByRole('status');
  await expect(waiting).toContainText('Site photograph');
  await expect(waiting.getByRole('img')).toBeVisible();
  await expect(button(desk, 'Machinery')).toBeDisabled();
  await expect(button(desk, 'Return to building')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(desk, 'Reconnect')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(waiting).toContainText('Site photograph');
  await desk.getByRole('heading').click();
  await page.keyboard.press('Shift+Tab');
  await expect(button(desk, 'Reconnect')).toBeFocused();
  await shot(page, proof, 'photograph');
  expect(await desk.evaluate(collectClipping)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(desk).toHaveCount(0);
  await expect(open).toBeFocused();
  await expect(inspect.getByRole('heading', { name: /spaceport/i })).toBeVisible();
  expect(failures).toEqual([]);
});
