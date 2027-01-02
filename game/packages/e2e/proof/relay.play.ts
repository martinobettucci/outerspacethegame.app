/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14 */
/** @verifies docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
/** @spec docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §§10/11 | docs/AUDIO_TAKES.md | docs/BROADCAST.md §7 */
/** @verifies docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §§10/11 | docs/AUDIO_TAKES.md | docs/BROADCAST.md §7 */
import { test, expect } from '@playwright/test';
import { studio } from './studio';
import { openTab } from './shipTabs';
test('Receive only confirmed coverage and operate an isolated television', async ({}, info) => {
  test.setTimeout(155_000);
  await studio(info.outputPath('signal'), async (page, capture) => {
    const key = (value: string) => page.keyboard.press(value);
    const button = (name: string | RegExp) =>
      page.getByRole('button', { name, exact: typeof name === 'string' });
    const nav = page.getByRole('navigation', { name: 'Main' });
    const tv = page.getByRole('region', { name: 'Relay news receiver' });
    const pause = (ms: number) => page.waitForTimeout(ms);
    const shot = (name: string) =>
      page.screenshot({ path: info.outputPath(name + '.jpeg'), quality: 94, type: 'jpeg' });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
    });
    await page.getByLabel('E-mail', { exact: true }).click();
    await page.keyboard.type('jump-17936@atg.local');
    await key('Tab');
    await page.keyboard.type('OrbitStage-47');
    await key('Enter');
    await expect(nav.getByRole('button', { name: /Draliv/ })).toBeVisible();
    await expect(tv).toHaveCount(0);
    await pause(1200);
    await button('Audio mixer').click();
    for (const bus of ['music', 'ambience', 'machines']) {
      await page.getByTestId('audio-slider-' + bus).click();
      await key('Home');
    }
    await button('Audio mixer').click();
    await pause(850);
    const sample = await capture();
    await pause(700);
    const quiet = await sample('standby', 650);
    const power = await sample('elias', 3500, () => key('n'));
    await expect(tv).toBeVisible();
    await expect(button(/Channel 1/)).toBeFocused();
    await shot('01-ident');
    await expect(tv).toContainText('Colony established');
    await expect(tv).toContainText('Draliv');
    await expect(tv).toContainText('Elias Venn');
    await pause(1650);
    await shot('02-venn');
    const frame = tv.locator('.relay-optics');
    const poses = new Set();
    for (let i = 0; i < 18; i++) {
      poses.add(await frame.getAttribute('data-frame'));
      await pause(95);
    }
    expect(poses.size).toBeGreaterThan(1);
    await button('Pause bulletin').click();
    const lines = tv.locator('.relay-transcript');
    const held = await lines.innerText();
    const facing = await frame.getAttribute('data-frame');
    await pause(1220);
    expect(await lines.innerText()).toBe(held);
    expect(await frame.getAttribute('data-frame')).toBe(facing);
    await button('Replay bulletin').click();
    await button('Full report').click();
    await expect(lines).toContainText('Draliv');
    await button('Move receiver').click();
    await shot('03-transcript');
    await button('Resume bulletin').click();
    await pause(800);
    const tune = await sample('sable', 3500, () => key('2'));
    await expect(tv).toContainText('Sable Nine');
    await pause(1650);
    await shot('04-forged');
    await button('TV sound').click();
    await pause(700);
    const silent = await sample('local mute', 2100, () => button(/Channel 3/).click());
    await expect(tv).toContainText('Iri Vaal');
    await shot('05-vess');
    await key('Escape');
    await expect(tv).toHaveCount(0);
    await expect(button('News TV')).toBeFocused();
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
    ]);
    await expect(nav).toBeVisible();
    await expect(tv).toHaveCount(0);
    await button('News TV').click();
    await expect(button('TV sound')).toHaveAttribute('aria-pressed', 'false');
    await expect(button(/Channel 3/)).toHaveAttribute('aria-pressed', 'true');
    await expect(tv).toContainText('Iri Vaal');
    await button('TV sound').click();
    await pause(2500);
    await key('2');
    await pause(3500);
    await sample('iri', 3500, () => key('3'));
    await expect(tv).toContainText('Iri Vaal');
    await button('CRT picture').click();
    await expect(tv.locator('.relay-tube')).toHaveAttribute('data-picture', 'direct');
    await pause(1400);
    await shot('06-direct');
    await button(/Channel 1/).click();
    await expect(tv).toContainText('Elias Venn');
    await button('Close TV').click();
    await pause(1500);
    await key('f');
    const fleet = page.getByRole('complementary', { name: 'Fleet roster' });
    const ship = (name: RegExp) => fleet.getByRole('button', { name });
    await expect(ship(/Sovereign/)).toBeVisible();
    await pause(1600);
    await sample('personal-select', 3000, () => ship(/Sovereign/).click());
    await button('Audio mixer').click();
    const replies = page.getByLabel('Order reply');
    await expect(replies).toBeChecked();
    await replies.click();
    await expect(replies).not.toBeChecked();
    await shot('07-radio-off');
    await button('Audio mixer').click();
    await pause(1500);
    const metal = await sample('mechanical', 3000, () => ship(/First hauler/).click());
    expect(metal.peak).toBeGreaterThan(-60);
    await button('Audio mixer').click();
    await replies.click();
    await expect(replies).toBeChecked();
    await button('Audio mixer').click();
    await pause(1500);
    await sample('cargo_s-select', 3000, () => ship(/First hauler/).click());
    await shot('08-hauler');
    await button('Command ship').click();
    const hold = page
      .getByRole('complementary', { name: /First hauler/ })
      .getByRole('region', { name: 'Cargo hold' });
    await openTab(page, 'Hold');
    const resource = hold.getByRole('combobox', { name: 'Resource' });
    await resource.click();
    await page.keyboard.type('water');
    await key('Enter');
    await expect(resource).toHaveValue('water');
    await pause(2600);
    await sample('cargo_s-accept', 3100, () =>
      hold.getByRole('button', { name: 'Load', exact: true }).click(),
    );
    await expect(hold).toContainText('water · 1.0 T');
    await shot('09-order-received');
    await hold.getByRole('button', { name: 'Unload', exact: true }).click();
    await expect(hold).not.toContainText('water · 1.0 T');

    await button('CRT picture').click();
    await button('Audio mixer').click();
    for (const [bus, value] of [
      ['music', 35],
      ['ambience', 50],
      ['machines', 50],
    ] as const) {
      await page.getByTestId('audio-slider-' + bus).click();
      await key('Home');
      for (let i = 0; i < value; i++) await key('ArrowRight');
    }
    await button('Audio mixer').click();
    console.log('Relay poses', [...poses]);
    expect(errors).toEqual([]);
    expect(quiet.peak).toBeLessThan(-80);
    expect(power.peak).toBeGreaterThan(-53);
    expect(tune.peak).toBeGreaterThan(-56);
    expect(silent.peak).toBeLessThan(-80);
  });
});
