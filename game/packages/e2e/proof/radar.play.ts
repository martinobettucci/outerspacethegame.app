/** @verifies docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @spec docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @spec docs/BACKLOG.md#O6-35 | docs/COMBAT.md §§15–17 | docs/FLIGHT.md §§23–25 | docs/DAT.md §14.40 */
/** @verifies docs/BACKLOG.md#O6-35 | docs/COMBAT.md §§15–17 | docs/FLIGHT.md §§23–25 | docs/DAT.md §14.40 */
import { test, expect } from '@playwright/test';
import { aboard, key, button, enter, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';

const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({ viewport: compact ? { width: 1152, height: 720 } : { width: 1440, height: 900 } });
test('Lose an active radar chase, search from the last fix and order vengeance again', async ({
  page,
}, proof) => {
  test.setTimeout(520000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const desk = page.getByRole('region', { name: 'Fleets and expeditions' });
  const signals = desk.locator('.wing-journal');
  const aim = button(desk, /Vengeance · Polar Guard/);
  const scope = desk.getByRole('region', { name: 'Radar coverage' });
  const ship = desk.locator('.wing-focus');
  const press = (s: string | RegExp) => button(page, s).click();
  const check = async (frame: string) => {
    await shot(page, proof, frame);
    expect(await desk.evaluate(collectClipping)).toEqual([]);
    await expect(page.locator('.fleet-optics-off')).toHaveCount(0);
  };
  await aboard(page, 'combat-1288');
  await press('Defense');
  await expect(page.locator('.wing-hostile')).toContainText('First hauler');
  await button(page, /Comet Watch/).click();
  await press('Vengeance');
  await expect(ship).toContainText('Comet Watch');
  await expect(desk.locator('.wing-alarm')).toContainText('Polar Guard');
  await expect(scope).toContainText('Ship radar');
  await expect(scope).toContainText('Comet Watch');
  await check('echo');
  const pair = (s: string, delim: string) =>
    s
      .replace(/[\s,]|pc/g, '')
      .split(delim)
      .map(Number);
  const [x, y] = pair((await desk.locator('.wing-source').innerText()).split('·').pop()!, '/') as [
    number,
    number,
  ];
  await press('Review departure');
  const dispatch = button(desk, 'Dispatch fleet');
  await expect(dispatch).toBeEnabled();
  const [tx, ty] = pair(await desk.locator('.wing-check > span').first().innerText(), '·') as [
    number,
    number,
  ];
  const length = Math.hypot(tx - x, ty - y);
  expect(length).toBeGreaterThan(1);
  await check('review');
  await dispatch.click();
  await expect(signals).toContainText('Under way');
  await expect(aim).toBeEnabled();
  await check('following');
  await expect(signals).toContainText('Radar contact lost', { timeout: 176000 });
  await expect(signals).toContainText('Archive only');
  await expect(aim).toHaveCount(0);
  await expect(button(desk, 'Stop after this leg')).toHaveCount(0);
  await expect(scope).toHaveCount(0);
  await expect(desk.locator('.wing-feedback')).toHaveText('Radar contact lost');
  await expect(signals).toContainText('Paid leg due');
  await check('lost');
  await press('Back to orders');
  await expect(button(desk, 'Review departure')).toBeDisabled();
  await expect(desk.locator('.wing-alarm')).toHaveCount(0);
  await check('unavailable');
  // Only the two positions printed above are used to choose a search point.
  // Send an ordinary flight forward along our original line of sight.
  await expect(ship).toContainText('idle', { timeout: 168000 });
  await press('Point');
  const go = compact ? 14 : 7;
  await enter(desk.getByLabel('X · pc'), (tx + (go * (tx - x)) / length).toFixed(4));
  await enter(desk.getByLabel('Y · pc'), (ty + (go * (ty - y)) / length).toFixed(4));
  await press('Review departure');
  await expect(dispatch).toBeEnabled();
  await check('search');
  await dispatch.click();
  await expect(signals).toContainText('Transit');
  await expect(aim).toBeEnabled({ timeout: 158000 });
  await expect(signals).toContainText('Radar contact lost');
  await expect(signals).not.toContainText('Target engaged');
  await expect(signals).toContainText('First hauler');
  await check('again');
  await expect(signals).toContainText('Arrived', { timeout: 140000 });
  await expect(ship).toContainText('idle');
  await aim.click();
  await expect(desk.locator('.wing-alarm')).toContainText('Polar Guard');
  await press('Review departure');
  const resume = button(desk, /^(Dispatch fleet|Engage now)$/);
  await expect(resume).toBeEnabled();
  await expect(scope).toBeVisible();
  await check('second');
  await resume.click();
  await expect(signals).toContainText('Target engaged', { timeout: 152000 });
  await expect(signals).toContainText('Radar contact lost');
  await check('engaged');
  await expect(signals.getByText('First hauler', { exact: false })).toBeVisible();
  expect(errors).toEqual([]);
});
