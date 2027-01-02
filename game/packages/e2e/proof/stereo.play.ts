/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { test, expect } from '@playwright/test';
import { studio } from './studio';
import { confirmSpend } from './confirmUnlock';
test('Hear one surface station across the camera and follow the music into trade', async ({}, info) => {
  await studio(info.outputPath('signal'), async (page, capture) => {
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const press = (k: string) => page.keyboard.press(k);
    const wait = (n: number) => page.waitForTimeout(n);
    const shot = (name: string) =>
      page.screenshot({ path: info.outputPath(name + '.jpeg'), quality: 94, type: 'jpeg' });
    await button('No account? Awaken a new Sovereign').click();
    await page.getByLabel('E-mail', { exact: true }).click();
    await page.keyboard.type('studio' + Date.now() + '@atg.local');
    const sample = await capture();
    await wait(600);
    await sample('title', 2400);
    await press('Tab');
    await page.keyboard.type('Waves-Mounted-49');
    await page.getByLabel('Sovereign name').click();
    await page.keyboard.type('Aurora');
    await button('Awaken').click();
    await page.getByRole('navigation', { name: 'Main' }).waitFor();
    await page.locator('.galaxy-label--owned').first().waitFor();
    await press('p');
    const ground = page.getByTestId('planet-canvas').locator('canvas');
    await ground.waitFor();
    const control = async (bus: string, k: string) => {
      const slider = page.getByTestId('audio-slider-' + bus);
      await slider.click();
      await press(k);
    };
    await button('Audio mixer').click();
    await control('music', 'Home');
    await control('sfx', 'Home');
    await control('ambience', 'End');
    await control('machines', 'End');
    await press('Escape');
    await wait(2100);
    await sample('shore', 3200);
    const card = page
      .getByRole('article')
      .filter({ hasText: /telescope/i })
      .first();
    await card.hover({ position: { x: 12, y: 94 } });
    await card.getByRole('button', { name: 'Place' }).click();
    const marker = page.getByRole('button', { name: /Tile 1 — build telescope/i });
    const rect = await marker.boundingBox();
    if (!rect) throw Error('Missing ground target');
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await confirmSpend(page);
    const dish = page.getByRole('button', { name: /Tile 1 — telescope L1/i });
    await dish.waitFor();
    await button('Audio mixer').click();
    await expect(page.locator('.atg-station')).toContainText('Industry');
    await control('music', 'End');
    await shot('01-industry');
    await sample('construction', 7200);
    await control('music', 'Home');
    await press('Escape');
    const g = (await ground.boundingBox())!;
    const cx = g.x + g.width / 2,
      cy = g.y + g.height / 2 - 20;
    async function drag(x: number, y: number) {
      const p = (await dish.boundingBox())!;
      const dx = x - (p.x + p.width / 2),
        dy = y - (p.y + p.height / 2);
      if (Math.hypot(dx, dy) < 1) return;
      await page.mouse.move(cx - dx / 2, cy - dy / 2);
      await page.mouse.down();
      await page.mouse.move(cx + dx / 2, cy + dy / 2, { steps: 10 });
      await page.mouse.up();
      await wait(350);
    }
    await drag(cx, cy);
    const listen = async (label: string, ms = 3850) => {
      await wait(610);
      const s = (await dish.boundingBox())!;
      console.log('focus', label, Math.round(s.x + s.width / 2 - cx), Math.round(s.y + s.height / 2 - cy));
      await shot(label);
      return sample(label, ms);
    };
    await listen('02-mid');
    for (let i = 0; i < 3; i++) await press('-');
    const wide = await listen('03-wide');
    for (let i = 0; i < 8; i++) await press('=');
    await drag(cx, cy);
    const close = await listen('04-close');
    await drag(cx - g.width * 0.22, cy);
    const left = await listen('05-left');
    for (let i = 0; i < 12; i++) await press('e');
    const right = await listen('06-reversed');
    await drag(cx, cy);
    await button('Audio mixer').click();
    await control('ambience', 'Home');
    await control('machines', 'Home');
    await wait(550);
    const zeros = await sample('zero faders', 800);
    await control('sfx', 'End');
    await press('Escape');
    await wait(700);
    await sample('quiet effects', 850);
    for (let i = 0; i < 3; i++) {
      const p = (await dish.boundingBox())!;
      await sample('device-' + i, 1320, async () =>
        page.mouse.click(p.x + p.width / 2, p.y + p.height / 2 - 18),
      );
      await shot('07-selection');
      await press('Escape');
      await wait(520);
    }
    await button('Audio mixer').click();
    await control('sfx', 'Home');
    await control('music', 'End');
    await press('Escape');
    await sample('watch', 3200);
    await sample('market-entry', 6200, () => press('m'));
    await button('Audio mixer').click();
    await expect(page.locator('.atg-station')).toContainText('Exchange');
    await shot('08-market');
    await sample('market-phrases', 47100);
    await press('Escape');
    await button('Mute audio').click();
    await wait(700);
    const mute = await sample('mute', 1200);
    await button('Unmute audio').click();
    await wait(1400);
    const resumed = await sample('back on', 2400);
    await button('Audio mixer').click();
    await control('ambience', 'End');
    await control('machines', 'End');
    await control('sfx', 'End');
    await press('Escape');
    await sample('burst', 6100, async () => {
      await press('f');
      await page.getByLabel('Fleet telemetry').waitFor();
      for (let i = 0; i < 6; i++)
        await page
          .locator('.fleet-choice')
          .nth(i % 2)
          .click();
    });
    await shot('09-fleet');
    expect(zeros.peak).toBeLessThan(-80);
    expect(mute.peak).toBeLessThan(-80);
    expect(resumed.rms).toBeGreaterThan(-55);
    expect(close.rms - wide.rms).toBeGreaterThan(3);
    expect(left.left - left.right).toBeGreaterThan(1.6);
    expect(right.right - right.left).toBeGreaterThan(1.6);
  });
});
