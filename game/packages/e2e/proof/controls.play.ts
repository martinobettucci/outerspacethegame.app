/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openTab, shipTab } from './shipTabs';

test.use({ viewport: { width: 1280, height: 800 } });

test('Operate ship controls and the physical mixer, then recover the stored setting', async ({
  page,
}, info) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)'))
      failures.push(message.text());
  });
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  const enter = async (label: string, value: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(value);
  };

  await page.goto('/');
  await button('No account? Awaken a new Sovereign').click();
  await enter('E-mail', 'watch-' + Date.now() + '@atg.local');
  await key('Tab');
  await page.keyboard.type('Watch-bridge-47');
  await enter('Sovereign name', 'Oren');
  await button('Awaken').click();
  await page.getByRole('navigation', { name: 'Main' }).waitFor();
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  await key('f');
  await button('Command ship').click();
  const vessel = page.getByRole('complementary', { name: /First hauler/i });
  const index = vessel.getByRole('tablist', { name: 'Ship instruments' });
  await expect(index).toBeVisible();
  await wait(1900);
  await shot('first');
  const sv = vessel.getByRole('region', { name: 'Crew survival' });
  await button('Disarm auto-flee', sv).click();
  await expect(sv).toContainText('DISARMED');
  await wait(850);
  await shot('disarmed');
  await button('Arm auto-flee', sv).click();
  await expect(sv).toContainText('armed');
  await openTab(vessel, 'Berth');
  await button('Refuel', vessel).click();
  await expect(vessel).toContainText('60.0/60');
  await openTab(vessel, 'Flight');
  await wait(1200);
  await shot('ready');
  for (const station of ['Berth', 'Hold', 'Trade', 'Systems', 'Flight'] as const) {
    const target = shipTab(vessel, station);
    if (await target.isVisible()) {
      await target.click();
      await wait(400);
      await shot('key-' + station);
      await expect(target).toHaveAttribute('aria-selected', 'true');
    }
  }
  await openTab(vessel, 'Hold');
  await key('Tab');
  await wait(4800);
  await shot('hold-focus');
  await button('Send ship', vessel).click();
  await wait(500);
  await key('Escape');
  await expect(button('Send ship', vessel)).toBeFocused();
  await shot('back');
  await key('Escape');
  await expect(vessel).toHaveCount(0);
  await key('f');
  await page.getByLabel('Fleet telemetry').waitFor();
  await button('Reset ship view').click();
  await wait(1600);
  await shot('overview');
  await button('Audio mixer').click();
  await wait(700);
  const music = page.getByTestId('audio-slider-music');
  await expect(music).toHaveValue('35');
  const box = await music.boundingBox();
  if (!box) throw new Error('The music fader must be visible');
  await page.mouse.move(box.x + box.width / 2, box.y + 106);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 70, { steps: 10 });
  await page.mouse.up();
  await shot('gain');
  await key('Home');
  await expect(music).toHaveValue('0');
  await key('End');
  await expect(music).toHaveValue('100');
  await key('ArrowDown');
  await expect(music).toHaveValue('99');
  await key('Home');
  await key('PageUp');
  await key('PageUp');
  await key('PageUp');
  await key('ArrowUp');
  await expect(music).toHaveValue('31');
  await key('Escape');
  await expect(button('Audio mixer')).toBeFocused();
  await key('m');
  await wait(2600);
  await button('Audio mixer').click();
  const reply = page.getByRole('checkbox', { name: 'Order reply' }),
    lights = page.getByRole('checkbox', { name: 'Action lights' });
  await expect(
    page.getByText('Exchange', { exact: true }).filter({ visible: true }).first(),
  ).toBeVisible();
  await expect(page.locator('.atg-station')).toContainText('Exchange');
  await expect(reply).toBeChecked();
  await expect(lights).toBeChecked();
  await shot('exchange');
  await page.getByText('Action lights', { exact: true }).click();
  await expect(lights).not.toBeChecked();
  await wait(1750);
  await shot('lighting-off');
  await key('Shift+Tab');
  await expect(reply).toBeFocused();
  await key('Space');
  await expect(reply).not.toBeChecked();
  await key('Escape');
  await key('f');
  await page.getByLabel('Fleet telemetry').waitFor();
  await button('Mute audio').click();
  await button('Unmute audio').click();
  await button('CRT picture').click();
  await wait(650);
  await shot('direct');
  await key('Enter');
  await wait(400);
  await key('g');
  await wait(1800);
  const dial = page.getByRole('slider', { name: 'Zoom level' });
  await dial.click();
  await key('ArrowRight');
  await shot('rotary');
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await button('Audio mixer').click();
  await expect(music).toHaveValue('31');
  await expect(lights).not.toBeChecked();
  await expect(reply).not.toBeChecked();
  await page.getByText('Order reply', { exact: true }).click();
  await key('Tab');
  await key('Space');
  await expect(reply).toBeChecked();
  await expect(lights).toBeChecked();
  await key('Escape');
  await expect(failures).toEqual([]);
});
