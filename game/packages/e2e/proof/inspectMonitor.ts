/** @spec docs/BACKLOG.md#O4-16 | docs/COMBAT.md §27 | docs/DESIGN_SYSTEM_APP.md §14.76 | docs/MANUAL_PLAN.md §10.55 | docs/DAT.md §14.56 */
/** @verifies docs/BACKLOG.md#O4-16 | docs/COMBAT.md §27 | docs/DESIGN_SYSTEM_APP.md §14.76 | docs/MANUAL_PLAN.md §10.55 | docs/DAT.md §14.56 */
import { expect, type Page, type TestInfo } from '@playwright/test';
import { button, key, shot } from './channelSteps';

export async function inspectMonitor(page: Page, proof: TestInfo, fr: boolean, tag = 'monitor') {
  const opener = button(page, fr ? 'Agrandir le moniteur' : 'Enlarge monitor');
  const glass = page.locator('.fw-glass');
  const canvas = glass.locator('canvas');
  const panel = await glass.boundingBox();
  const original = await canvas.elementHandle();
  if (!original || !panel) throw Error('Missing live monitor');
  await opener.click();
  const full = page.getByRole('dialog', { name: fr ? /Moniteur de combat/ : /Battle monitor/ });
  await expect(full).toBeVisible();
  await expect(full.locator('.fw-dial time')).toBeVisible();
  const top = full.locator('.fw-dial'),
    clock = top.locator('.ls-operation-timer').first();
  await expect(top).not.toContainText(fr ? 'Tour 0' : 'Turn 0');
  expect(
    await clock.locator('.ls-operation-timer__value').evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  const d = await top.boundingBox(),
    c = await clock.boundingBox();
  expect(c!.y).toBeGreaterThanOrEqual(d!.y);
  expect(c!.y + c!.height).toBeLessThanOrEqual(d!.y + d!.height + 1);
  await expect(canvas).toBeFocused();
  const frame = await full.boundingBox();
  expect(frame!.height).toBeGreaterThan(panel.height);
  expect(frame!.width).toBeGreaterThan(panel.width);
  await key(page, 'Shift+Tab');
  await expect(button(full, fr ? /Retour aux commandes/ : /Return to commands/)).toBeFocused();
  await key(page, 'Tab');
  await expect(canvas).toBeFocused();
  await key(page, 'e');
  await key(page, 'PageUp');
  await page.waitForTimeout(360);
  await shot(page, proof, tag + '-large');
  await key(page, 'Escape');
  await expect(opener).toBeFocused();
  await expect(full).toBeHidden();
  expect(await original.isVisible()).toBe(true);
  await key(page, 'Enter');
  await expect(full).toBeVisible();
  await button(full, fr ? 'Réduire le moniteur' : 'Reduce monitor').click();
  await expect(opener).toBeFocused();
  await button(glass, fr ? 'Recentrer' : 'Center').click();
}
