/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** Technical camera check on the development deck. A stopped motor is
 * allowed to change the light on a held view, never to move its bearings.
 * The crew order and the actual sound belong to waterMoves.play.ts. */
import { expect, test } from '@playwright/test';
import { localRun } from '../localRun';
import { waterPlant } from '../../client/src/i18n/waterPlant';

test.use({ launchOptions: { executablePath: localRun('technical').executablePath, args: ['--enable-unsafe-swiftshader'] } });

test('Waterworks keep the fitted parts and the held frame through the six camera positions', async ({ page }, info) => {
  test.setTimeout(360_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/studies/yard/?lang=en');
  const deck = page.locator('.yard-room'), desk = page.locator('.work-monitor');
  const key = (name: string) => desk.getByRole('button', { name, exact: true });
  const canvas = desk.locator('.work-frame canvas');
  const wait = (ms: number) => page.waitForTimeout(ms);
  const lens = async (direction: string, count: number) => {
    for (let i = 0; i < count; i++) await page.keyboard.press(direction);
    await wait(550);
  };
  const still = async (name: string) => {
    await page.mouse.move(2, 2);
    await wait(1200);
    const before = await canvas.screenshot({ path: info.outputPath(name + '.png') });
    await wait(900);
    expect(before.equals(await canvas.screenshot()), name + ' stays put').toBe(true);
    return before;
  };
  for (const level of [1, 2, 3]) {
    const field = deck.getByRole('combobox', { name: 'Level' });
    await field.click();
    await page.keyboard.press('Home');
    for (let n = 1; n < level; n++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(field).toHaveValue(String(level));
    await deck.getByRole('button', { name: /waterworks/i }).click();
    await expect(desk.locator('.work-frame')).toHaveAttribute('data-signal', 'on', { timeout: 35_000 });
    await expect(desk.getByRole('heading')).toContainText('L' + level);
    await wait(1300);
    await key('Still frame').click();
    await still('plot-' + level);
    await key('Machinery').click();
    await expect(canvas).toHaveAccessibleName(waterPlant.en.machine);
    await key(waterPlant.en.key).click();
    await expect(key(waterPlant.en.feed[0])).toHaveCount(1);
    await expect(key(waterPlant.en.filter[0])).toHaveCount(1);
    await expect(key(waterPlant.en.second[0])).toHaveCount(level >= 2 ? 1 : 0);
    await expect(key(waterPlant.en.meter[0])).toHaveCount(level >= 3 ? 1 : 0);
    await expect(key(waterPlant.en.bend[0])).toHaveCount(0);
    await key(waterPlant.en.key).click();
    await page.keyboard.press('Shift+Tab');
    await expect(canvas).toBeFocused();
    await lens('ArrowLeft', 1);
    const poses = new Set<string>();
    const frame = async (side: string) => {
      const image = await canvas.screenshot({ path: info.outputPath('L' + level + '-' + side + '.png') });
      poses.add(image.toString('base64'));
    };
    for (const side of ['front', 'right', 'back', 'left']) {
      await frame(side);
      await lens('ArrowRight', 6);
    }
    await lens('ArrowUp', 10);
    await frame('high');
    await lens('ArrowDown', 11);
    await frame('low');
    expect(poses.size).toBe(6);
    await key('Reset camera').click();
    await key('Resume').click();
    await wait(1300);
    const moving = await canvas.screenshot();
    await expect.poll(async () => moving.equals(await canvas.screenshot())).toBe(false);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(desk).toHaveAttribute('data-motion', 'hold');
    const lit = await still('reduce-lit-' + level);
    await key('Stop sample').click();
    await expect(desk.locator('.work-duty')).toHaveAttribute('data-on', 'false');
    await wait(1200);
    const dark = await still('reduce-dark-' + level);
    expect(dark.equals(lit), 'the working lights went out').toBe(false);
    await key('Start sample').click();
    await wait(1000);
    await expect(desk.locator('.work-duty')).toHaveAttribute('data-on', 'true');
    const litAgain = await still('reduce-restart-' + level);
    expect(litAgain.equals(lit), 'same drive pose when pressure returns').toBe(true);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(desk).toHaveAttribute('data-motion', 'live');
    await key('Return to building').click();
    await expect(desk).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
