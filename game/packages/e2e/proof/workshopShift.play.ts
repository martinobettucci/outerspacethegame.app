/** @spec docs/BACKLOG.md#O1-44 | docs/OVERHAUL.md §O1.44 | docs/ASSET_PIPELINE.md §10.11 | docs/DESIGN_SYSTEM_APP.md §14.66 | docs/DAT.md §14.45 | docs/MANUAL_PLAN.md §10.45 */
/** @verifies docs/BACKLOG.md#O1-44 | docs/OVERHAUL.md §O1.44 | docs/ASSET_PIPELINE.md §10.11 | docs/DESIGN_SYSTEM_APP.md §14.66 | docs/DAT.md §14.45 | docs/MANUAL_PLAN.md §10.45 */
import { test, expect } from '@playwright/test';
import { button, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';

test.use({ viewport: { width: 1152, height: 720 } });
test('Keep the camera through a change in the operating state and a still image', async ({
  page,
}, proof) => {
  test.setTimeout(155000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/studies/yard/?lang=en');
  const site = button(page, /^spaceport.*Freight apron/i);
  const monitor = page.getByRole('dialog');
  const screen = monitor.locator('.work-frame');
  const optic = monitor.locator('canvas');
  const key = (name: string) => page.keyboard.press(name);
  await site.click();
  await expect(screen).toHaveAttribute('data-signal', 'on', { timeout: 24000 });
  await button(monitor, 'Still frame').click();
  await page.mouse.move(1, 1);
  await page.waitForTimeout(330);
  const before = await optic.screenshot();
  await page.waitForTimeout(1450);
  expect.soft((await optic.screenshot()).equals(before), 'A still image has no late changes').toBe(true);
  await button(monitor, 'Resume').click();
  await monitor.getByRole('heading').click();
  await key('Shift+Tab');
  await expect.soft(button(monitor, 'Still frame')).toBeFocused({ timeout: 1700 });
  await button(monitor, 'Machinery').click();
  for (let i = 0; i < 4; i++) {
    const stop = i % 2 === 0;
    await button(monitor, stop ? 'Stop sample' : 'Start sample').click();
    await expect(monitor.locator('.work-duty')).toHaveAttribute('data-on', String(!stop));
    await expect(screen).toHaveAttribute('data-signal', 'on', { timeout: 23500 });
    await expect(button(monitor, 'Machinery')).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(475);
    await expect(screen).toHaveAttribute('data-signal', 'on');
    if (i < 2) await shot(page, proof, stop ? 'stopped' : 'running');
    expect(await monitor.evaluate(collectClipping)).toEqual([]);
  }
  await key('Escape');
  await expect(site).toBeFocused();
  for (let n = 0; n < 3; n++) {
    await site.click();
    await expect(monitor).toBeVisible();
    await button(monitor, 'Return to building').click();
    await expect(monitor).toHaveCount(0);
  }
  await site.click();
  await expect(screen).toHaveAttribute('data-signal', 'on', { timeout: 22000 });
  await key('Escape');
  await expect(site).toBeFocused();
  expect(errors).toEqual([]);
});
