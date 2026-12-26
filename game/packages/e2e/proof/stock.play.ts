/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import { localRun } from '../localRun';
import { test, expect } from '@playwright/test';
import { ALL_RESOURCE_IDS, resourceName } from '@atg/shared';
import { aboard, button, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';

const compact = process.env.ATG_SMALL_VIEW === '1',
  reduced = process.env.ATG_FLOOR_VIEW === '1',
  backup = process.env.ATG_VIEW_OFF === '1';
test.use({
  ...(backup
    ? { launchOptions: { executablePath: localRun('played').executablePath, args: ['--disable-webgl'] } }
    : {}),
  viewport: compact ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: { reducedMotion: reduced ? 'reduce' : 'no-preference' },
});
test('Inspect every container from the planet, read the ledger and return to the original stock key', async ({
  page,
}, proof) => {
  test.setTimeout(360000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (
      (m.type() === 'error' || /THREE\.WebGLProgram/.test(m.text())) &&
      !m.text().includes('401 (Unauthorized)') &&
      !(backup && /THREE.WebGLRenderer:.*WebGL context/i.test(m.text()))
    )
      errors.push(m.text().slice(0, 320));
  });
  const press = (s: string) => key(page, s);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const record = async (id: string) => shot(page, proof, id);
  await aboard(page, 'combat-1288');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await button(nav, /Velix/).click();
  const deck = page.locator('.cmd-resource-deck');
  const cells = deck.locator('.cmd-resource-cell');
  await expect(cells).toHaveCount(ALL_RESOURCE_IDS.length, { timeout: 27000 });
  const first = cells.first();
  const none = cells.and(page.locator('[data-empty=true]')).first();
  const stocked = cells.and(page.locator('[data-empty=false]')).first();
  await expect(none).toBeVisible();
  await expect(stocked).toBeVisible();
  await expect(first.locator('.cmd-resource-icon')).toHaveCSS('width', '32px');
  await first.hover();
  await wait(320);
  await record('en-store');
  await first.click();
  const viewer = page.getByRole('dialog', { name: /^(Stock inspection|Inspection des stocks)$/ });
  await expect(viewer).toBeVisible({ timeout: 26000 });
  const stage = viewer.locator('.stock-turntable');
  const canvas = stage.locator('canvas');
  const see = async (id: (typeof ALL_RESOURCE_IDS)[number], fr = false) => {
    await expect(
      viewer.getByRole('heading', { name: resourceName(fr ? 'fr' : 'en', id), exact: true }),
    ).toBeVisible();
    await expect(stage).toHaveAttribute('data-stock', id);
    await expect(viewer.locator('.sample-readings dd')).toHaveCount(4);
    if (backup) {
      const fallback = stage.locator('img');
      await expect(fallback).toHaveAttribute('src', '/generated/models/resource-' + id + '.webp');
      await expect
        .poll(() => fallback.evaluate((n: HTMLImageElement) => n.naturalWidth))
        .toBeGreaterThan(100);
      await expect(canvas).toHaveCount(0);
    } else {
      await expect(canvas).toBeVisible({ timeout: 25000 });
      await expect(stage).toHaveAttribute('aria-busy', 'false', { timeout: 25000 });
    }
    await wait(450);
    expect(await viewer.evaluate(collectClipping)).toEqual([]);
    expect(errors).toEqual([]);
  };
  await see('oxygen');
  await wait(1350);
  await record('en-oxygen');
  if (!backup) {
    await canvas.click();
    if (reduced) {
      const fixed = await canvas.screenshot();
      await wait(370);
      expect((await canvas.screenshot()).equals(fixed)).toBe(true);
    }
    await press('ArrowUp');
    await press('ArrowRight');
    await press('+');
    await expect(stage).toHaveAttribute('data-stock', 'oxygen');
    await wait(270);
    await record('en-detail');
    await press('0');
    await button(viewer, 'Rotate left').click();
    await button(viewer, 'Reset object view').click();
  }
  await press('Escape');
  await expect(viewer).toHaveCount(0);
  await expect(first).toBeFocused();
  await button(page, 'Planet stats').click();
  const ledger = page.getByTestId('net-production');
  const entries = ledger.locator('.ledger-rows > li, .ledger-still > li');
  await expect(entries).toHaveCount(ALL_RESOURCE_IDS.length);
  await entries.first().hover();
  await wait(300);
  await expect(entries.first().locator('.cmd-resource-icon')).toHaveCSS('width', '24px');
  await record('en-ledger');
  await press('Escape');
  await button(page, 'Bridge settings').click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await press('Escape');
  await first.hover();
  await wait(450);
  await record('fr-store');
  await first.click();
  await see('oxygen', true);
  const advance = button(viewer, 'Échantillon suivant');
  const previous = button(viewer, 'Échantillon précédent');
  const score = ALL_RESOURCE_IDS;
  for (let i = 0; i < score.length; i++) {
    const id = score[i]!;
    if (i > 0) {
      if (i % 2 === 0) await press('ArrowRight');
      else await advance.click();
      await see(id, true);
    }
    await record('fr-' + id);
  }
  await advance.click();
  await see('oxygen', true);
  await previous.click();
  await see('junk', true);
  await press('Escape');
  await expect(first).toBeFocused();
  const emptyProduct = await none.locator('small').innerText();
  await none.click();
  await expect(viewer.getByRole('heading', { name: emptyProduct, exact: true })).toBeVisible();
  await expect(viewer.locator('.sample-readings dd').first()).toHaveAttribute('data-tone', 'idle');
  await button(viewer, 'Fermer l’inspection').click();
  await expect(none).toBeFocused();
  await press('Enter');
  await expect(viewer).toBeVisible();
  await press('Escape');
  await expect(none).toBeFocused();
  expect(errors).toEqual([]);
});
