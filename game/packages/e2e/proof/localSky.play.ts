/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import { localRun } from '../localRun';
import { test, expect } from '@playwright/test';
import { aboard, button, key, shot } from './channelSteps';
const compact = process.env.ATG_SMALL_VIEW === '1',
  reduced = process.env.ATG_FLOOR_VIEW === '1';
test.use({
  ...(process.env.ATG_VIEW_OFF === '1'
    ? { launchOptions: { executablePath: localRun('played').executablePath, args: ['--disable-webgl'] } }
    : {}),
  viewport: compact ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: { reducedMotion: reduced ? 'reduce' : 'no-preference' },
});
test('Read the local instrument of an owned world on the chart and leave it cleanly', async ({
  page,
}, proof) => {
  test.setTimeout(174000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      !m.text().includes('401 (Unauthorized)') &&
      !(process.env.ATG_VIEW_OFF === '1' && /THREE.WebGLRenderer:.*WebGL context/i.test(m.text()))
    )
      errors.push(m.text().slice(0, 200));
  });
  const press = (s: string) => key(page, s);
  const observe = async (id: string, wait = 740) => {
    await page.waitForTimeout(wait);
    await shot(page, proof, id);
  };
  await aboard(page, 'combat-1288');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible();
  const globe = page.getByTestId('galaxy-canvas');
  if (!(await globe.isVisible())) await button(nav, 'Galaxy').click();
  const canvas = globe.locator('canvas').first();
  await expect(canvas).toBeVisible({ timeout: 26000 });
  const index = page.getByLabel(/^(Galaxy contact index|Contacts galactiques)$/);
  const dossier = page.getByRole('complementary', { name: 'Velix', exact: true });
  async function pick(fr: boolean) {
    await expect(index).toContainText('Velix', { timeout: 26000 });
    const names = await index.getByRole('option').allTextContents();
    const steps = names
      .map((s) => s.trim())
      .reverse()
      .indexOf('Velix');
    expect(steps).toBeGreaterThanOrEqual(0);
    await index.click();
    await press('End');
    for (let i = 0; i < steps; i++) await press('ArrowUp');
    await press('Enter');
    await expect(dossier).toBeVisible();
    const pair = dossier.getByText(fr ? 'Télescope local' : 'Local telescope', { exact: true });
    await expect(pair).toBeVisible({ timeout: 16000 });
    await expect(dossier).toContainText(fr ? 'Planète · M · tempéré · D' : 'Planet · M · temperate · D');
    await expect(
      dossier
        .locator('dt')
        .filter({ hasText: fr ? 'Télescope local' : 'Local telescope' })
        .locator('+ dd'),
    ).toHaveText('460 pc');
  }
  await pick(false);
  await observe('en-local');
  const centre = button(dossier, 'Frame range');
  await centre.click();
  await observe('en-frame', 1220);
  const dial = page.getByRole('group', { name: 'Galaxy zoom' }).getByRole('slider');
  await dial.click();
  await press('Home');
  await expect(dial).toHaveValue('0.04');
  await observe('en-sky', 1470);
  await button(dossier, 'Close contact').click();
  await expect(dossier).toHaveCount(0);
  await observe('en-clear');
  await button(page, 'Bridge settings').click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await press('Escape');
  await pick(true);
  await button(dossier, 'Cadrer la portée').click();
  await observe('fr-sky', 1380);
  await observe('fr-sweep', 1340);
  const turn = button(page, 'Zoomer').first();
  await turn.click();
  await turn.click();
  await observe('fr-focus');
  await button(dossier, 'Fermer le contact').click();
  await expect(dossier).toHaveCount(0);
  expect(errors).toEqual([]);
});
