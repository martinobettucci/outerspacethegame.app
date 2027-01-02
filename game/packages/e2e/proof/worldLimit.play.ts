/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-111 | docs/DESIGN_SYSTEM_APP.md §14.197 | docs/MANUAL_PLAN.md §10.175 */
/** @verifies docs/BACKLOG.md#O1-111 | docs/DESIGN_SYSTEM_APP.md §14.197 | docs/MANUAL_PLAN.md §10.175 */
/**
 * A new Sovereign wakes on a world whose DNA stops the farm at level 1, builds
 * one and reads why it has no level-up key. A migrated base, TIME_SCALE=3600.
 */
import { expect as check, test, type Page } from '@playwright/test';
import { planetTechAvailability } from '@atg/shared';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
import { tabTo } from './tabTo';
import { awaken, LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';
import { openBlock } from '../tests/panelBlocks';

const expect = check.configure({ timeout: 30_000 });
const FARM = 5;

/** The plans come from the address alone. */
function address(tag: string): string {
  for (let i = 0; ; i++) {
    const email = `one-level-${tag}-${Date.now()}-${i}@atg.local`;
    if (planetTechAvailability('atg-dev-universe-0001:starter:' + email).maxLevel.get('farm') === 1) return email;
  }
}

test('A farm stopped by the DNA of its world says so', async ({ page, browser }, info) => {
  test.setTimeout(600_000);
  const email = address('farm'), errors: string[] = [];
  const watch = (p: Page) => p.on('pageerror', e => errors.push(e.message));
  const tile = (p: Page) => p.getByRole('button', { name: new RegExp('^\\S+ ' + FARM + ' —') }).first();
  const enter = async (p: Page) => {
    await p.getByRole('navigation', { name: /^(Main|Navigation principale)$/ })
      .getByRole('group', { name: /^(Planets|Planètes)$/ }).getByRole('button').first().click();
    await expect(p.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
    await p.waitForTimeout(4000);
  };
  const card = page.locator('.ls-card-dock article[data-plan="farm"]');
  const press = async (action: 'Unlock' | 'Place') => {
    await page.mouse.move(2, 2);
    await card.hover({ position: { x: 16, y: 70 } });
    await page.waitForTimeout(300);
    await card.getByRole('button', { name: action, exact: true }).click();
  };

  watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await awaken(page, email, 'en');
  await enter(page);
  await press('Unlock');
  await confirmUnlock(page);
  await press('Place');
  await page.getByRole('dialog').filter({ has: page.locator('.ls-recipe-list') })
    .getByRole('button', { name: /staple/i }).first().click();
  await tile(page).waitFor();
  const at = (await tile(page).boundingBox())!;
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  await confirmSpend(page);
  await expect(tile(page)).toHaveAttribute('data-occupied', 'true');
  await expect(page.getByLabel('Active works')).toHaveCount(0, { timeout: 240_000 });

  for (const [view, use] of VIEWS) for (const lang of LANGUAGES) {
    const context = await browser.newContext({ ...use, baseURL: info.project.use.baseURL });
    const p = await context.newPage();
    watch(p);
    await p.goto('/');
    await p.getByLabel('E-mail', { exact: true }).click();
    await p.keyboard.type(email);
    await p.keyboard.press('Tab');
    await p.keyboard.type('a quiet bridge 58');
    await p.keyboard.press('Enter');
    await expect(p.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 60_000 });
    if (lang === 'fr') {
      await p.getByRole('button', { name: 'Bridge settings' }).click();
      await p.getByRole('radio', { name: 'Français', exact: true }).click();
      await p.keyboard.press('Escape');
    }
    await enter(p);
    await tabTo(tile(p));
    await p.keyboard.press('Enter');
    const panel = p.getByRole('region', { name: /^(Building settings|Réglages du bâtiment)$/ });
    const line = (await openBlock(panel, 'change')).locator('[data-world-limit]');
    await wheelTo(line);
    await expect(line).toHaveText(lang === 'fr'
      ? 'L’ADN de ce monde limite ce bâtiment au niveau 1. Une ferme de niveau supérieur ferait plus de nourritures.'
      : 'The DNA of this world limits this building to level 1. A farm of a higher level would make more foods.');
    await expect(panel.locator('[data-room-desk="level"]')).toHaveCount(0);
    await expect(panel.locator('.farm-line__locked')).toHaveCount(0);
    expect(await line.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
    await p.waitForTimeout(400);
    await p.screenshot({ path: info.outputPath(`${view}-${lang}-limit.jpeg`), type: 'jpeg', quality: 94 });
    await context.close();
  }
  expect(errors).toEqual([]);
});
