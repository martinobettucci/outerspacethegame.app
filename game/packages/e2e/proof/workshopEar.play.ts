/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14 */
/** @spec docs/BACKLOG.md#O1-45 | docs/AUDIO_PLAN.md §11.2 | docs/DAT.md §14.46 | docs/DESIGN_SYSTEM_APP.md §14.67 | docs/MANUAL_PLAN.md §10.46 */
/** @verifies docs/BACKLOG.md#O1-45 | docs/AUDIO_PLAN.md §11.2 | docs/DAT.md §14.46 | docs/DESIGN_SYSTEM_APP.md §14.67 | docs/MANUAL_PLAN.md §10.46 */
import { test, expect } from '@playwright/test';
import { studio } from './studio';
import { aboard, button, shot } from './channelSteps';

test('Listen across the service yard, turn, approach and leave the monitor', async ({}, proof) => {
  test.setTimeout(215000);
  await studio(proof.outputPath('signal'), async (page, capture) => {
    const press = (s: string) => page.keyboard.press(s);
    const pause = (n: number) => page.waitForTimeout(n);
    await aboard(page, 'combat-1288');
    await button(page.getByRole('navigation', { name: 'Main' }), /Velix/).click();
    const map = page.getByTestId('planet-canvas');
    await expect(map).toHaveAttribute('data-surface', 'geology', { timeout: 35000 });
    await button(page, 'Audio mixer').click();
    for (const bus of ['music', 'sfx', 'ambience', 'machines']) {
      await page.getByTestId('audio-slider-' + bus).click();
      await press(bus === 'ambience' || bus === 'machines' ? 'End' : 'Home');
    }
    await press('Escape');
    await pause(1800);
    const sample = await capture();
    await sample('colony', 2300);
    const chart = map.locator('canvas');
    const port = button(page, /^Tile [0-9]+ .*spaceport L/i).first();
    await chart.click({ button: 'right' });
    for (let n = 0; n < 75 && !(await port.and(page.locator(':focus')).count()); n++) await press('Tab');
    await expect(port).toBeFocused();
    await press('Enter');
    await button(page, 'Inspect site').click();
    const desk = page.locator('.work-monitor');
    const screen = desk.locator('canvas');
    await expect(desk.locator('.work-frame')).toHaveAttribute('data-signal', 'on', { timeout: 21000 });
    await expect(button(desk, 'Return to building')).toBeFocused();
    await press('Tab');
    await expect(screen).toBeFocused();
    await pause(2100);
    const right = await sample('apron-right', 3600);
    await shot(page, proof, 'near-right');
    for (let i = 0; i < 12; i++) await press('ArrowRight');
    await pause(1500);
    const left = await sample('apron-left', 3600);
    await shot(page, proof, 'near-left');
    await button(desk, 'Machinery').click();
    await pause(1500);
    const centre = await sample('handler', 3900);
    await button(desk, 'Still frame').click();
    await pause(950);
    const still = await sample('machine-still', 2500);
    await shot(page, proof, 'listen');
    await press('Escape');
    await expect(desk).toHaveCount(0);
    await pause(1300);
    const home = await sample('back-home', 3200);
    expect(right.right - right.left).toBeGreaterThan(1.25);
    expect(left.left - left.right).toBeGreaterThan(1.25);
    expect(Math.abs(centre.left - centre.right)).toBeLessThan(1.25);
    expect(centre.rms - Math.max(left.rms, right.rms)).toBeGreaterThan(1.5);
    for (const reading of [still, home]) expect(reading.peak).toBeGreaterThan(-55);
  });
});
