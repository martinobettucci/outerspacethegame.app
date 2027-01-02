/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/** @verifies docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import { test, expect } from '@playwright/test';
import { aboard, button, enter, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';

const compact = process.env.ATG_SMALL_VIEW === '1',
  reduced = process.env.ATG_FLOOR_VIEW === '1';
test.use({
  viewport: compact ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: { reducedMotion: reduced ? 'reduce' : 'no-preference' },
});
test('Inspect an occupied spaceport without losing an unsaved crew setting', async ({ page }, proof) => {
  test.setTimeout(258000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const press = (s: string) => key(page, s);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const inspect = page.locator('.ls-building-panel');
  const desk = page.locator('.work-monitor');
  const record = async (id: string) => {
    await wait(645);
    await shot(page, proof, id);
    expect(await desk.evaluate(collectClipping)).toEqual([]);
  };
  await aboard(page, 'combat-1288');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await button(nav, /Velix/).click();
  const map = page.getByTestId('planet-canvas');
  await expect(map).toHaveAttribute('data-surface', 'geology', { timeout: 35000 });
  const chart = map.locator('canvas');
  const port = button(page, /^Tile [0-9]+ .*spaceport L/i).first();
  await expect(port).toHaveCount(1);
  await chart.click({ button: 'right' });
  for (let n = 0; n < 72 && !(await port.and(page.locator(':focus')).count()); n++) await press('Tab');
  await expect(port).toBeFocused();
  await press('Enter');
  await expect(inspect.getByRole('heading', { name: /spaceport/i })).toBeVisible();
  const field = inspect.locator('input.ls-input[type=number]').first();
  const pending = (await field.inputValue()) === '0' ? '1' : '0';
  await enter(field, pending);
  await expect(field).toHaveValue(pending);
  const loupe = button(inspect, 'Inspect site');
  await shot(page, proof, 'panel');
  await loupe.click();
  await expect(desk).toBeVisible();
  const receiver = desk.locator('.work-frame');
  const optic = desk.locator('canvas');
  await expect(receiver).toHaveAttribute('data-signal', 'on', { timeout: 37000 });
  await expect(button(desk, 'Return to building')).toBeFocused();
  await press('Tab');
  await expect(optic).toBeFocused();
  await wait(2800);
  await record('site');
  await press('ArrowRight');
  await press('ArrowUp');
  await press('+');
  await record('close');
  await press('Home');
  await button(desk, 'Machinery').click();
  await expect(desk.locator('.work-index')).toHaveText('Freight apron');
  await record('machine');
  if (!reduced) await button(desk, 'Still frame').click();
  else {
    // Held by the device: the console says why, and its key is there to start the picture.
    await expect(desk.locator('.motion-hold p')).toHaveText('Your device asks for less motion.');
    await expect(button(desk, 'Play')).toBeEnabled();
  }
  await expect(desk).toHaveAttribute('data-motion', 'hold');
  await page.mouse.move(4, 4);
  await wait(1350);
  const freeze = await optic.screenshot();
  await wait(840);
  expect((await optic.screenshot()).equals(freeze)).toBe(true);
  const box = (await optic.boundingBox())!;
  const x = box.x + box.width * 0.5,
    y = box.y + box.height * 0.52;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 127, y + 55, { steps: 8 });
  await page.mouse.up();
  await page.mouse.wheel(0, -120);
  await record('hold');
  expect((await optic.screenshot()).equals(freeze)).toBe(false);
  for (const move of [
    'Turn left',
    'Turn right',
    'Raise camera',
    'Lower camera',
    'Zoom out',
    'Zoom in',
    'Reset camera',
  ])
    await button(desk, move).click();
  await button(desk, 'Whole site').click();
  if (!reduced) await button(desk, 'Resume').click();
  await press('Escape');
  await expect(desk).toHaveCount(0);
  await expect(loupe).toBeFocused();
  await expect(field).toHaveValue(pending);
  await shot(page, proof, 'preserved');
  await press('Enter');
  await expect(receiver).toHaveAttribute('data-signal', 'on', { timeout: 26000 });
  await button(desk, 'Return to building').click();
  await expect(loupe).toBeFocused();
  await button(page, 'Bridge settings').click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await press('Escape');
  await button(inspect, 'Inspecter le site').click();
  await expect(receiver).toHaveAttribute('data-signal', 'on', { timeout: 26000 });
  await button(desk, 'Machines').click();
  await expect(desk.locator('.work-index')).toHaveText('Aire de manutention');
  await wait(1450);
  await record('fr-machine');
  await button(desk, 'Retour au bâtiment').click();
  await expect(field).toHaveValue(pending);
  expect(errors).toEqual([]);
});
