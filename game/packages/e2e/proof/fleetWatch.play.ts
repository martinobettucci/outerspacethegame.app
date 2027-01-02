/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { test, expect } from '@playwright/test';
import { openTab } from './shipTabs';
const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});
test('Distinguish two haulers by berth, enter a short code and check rations', async ({ page }, info) => {
  test.setTimeout(93000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)'))
      errors.push(m.text() + ' ' + m.location().url.split('?')[0]);
  });
  const key = (value: string) => page.keyboard.press(value);
  const shot = async (name: string) => {
    await page.waitForTimeout(740);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), quality: 95, type: 'jpeg' });
  };
  const button = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' });
  const write = async (value: string) => {
    await key('Control+a');
    await page.keyboard.type(value);
  };
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).click();
  await write('combat-watch@atg.local');
  await key('Tab');
  await write('OrbitStage-47');
  await key('Enter');
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await key('f');
  const list = page.getByRole('complementary', { name: 'Fleet roster' });
  const search = list.getByRole('searchbox', { name: 'Filter fleet' });
  const twins = list.getByRole('button', { name: /First hauler/i });
  const screen = page.getByRole('region', { name: 'Fleet telemetry' });
  await expect(twins).toHaveCount(2);
  await twins.first().click();
  await expect(screen).toContainText('No onboard draw');
  await expect(screen).toContainText('Port check');
  await shot('01-watch');
  const code = async (i: number) =>
    (await twins.nth(i).locator('small').innerText()).split('·').at(-1)!.trim();
  const a = await code(0),
    b = await code(1);
  expect(a).not.toEqual(b);
  await search.click();
  await write('quai:velix nom:"first hauler"');
  await expect(twins).toHaveCount(2);
  await key('ArrowDown');
  await expect(screen.locator('header').first()).toContainText(b);
  await key('Enter');
  await expect(twins.nth(1)).toBeFocused();
  await shot('02-berth');
  await key('Home');
  await expect(screen.locator('header').first()).toContainText(a);
  await key('End');
  await expect(screen.locator('header').first()).toContainText(b);
  await key('Escape');
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await write('code:' + b);
  await expect(twins).toHaveCount(1);
  await expect(screen.locator('header').first()).toContainText(b);
  const infoButton = button('Supply calculation details');
  await infoButton.click();
  await expect(infoButton).toHaveAttribute('aria-expanded', 'true');
  await expect(screen).toContainText('Rations per person per day');
  await shot('03-calculation');
  await key('Escape');
  await expect(infoButton).toHaveAttribute('aria-expanded', 'false');
  await search.click();
  await write('port:NeverHere');
  await expect(twins).toHaveCount(0);
  await expect(screen).toHaveCount(0);
  await shot('04-empty');
  await button('Show whole fleet').click();
  await expect(twins).toHaveCount(2);
  await expect(search).toHaveValue('');
  const mode = list.getByRole('radio', { name: /^All\b/ });
  await mode.click();
  await key('End');
  await expect(list.getByRole('radio', { name: /^Stored/ })).toHaveAttribute('aria-checked', 'true');
  await expect(twins).toHaveCount(0);
  await key('Home');
  await expect(twins).toHaveCount(2);
  await search.click();
  await write('status:docked -code:' + b);
  await expect(twins).toHaveCount(1);
  await expect(twins.first()).toContainText(a);
  await button('Clear filters').click();
  await expect(twins).toHaveCount(2);
  await twins.nth(1).click();
  await expect(screen.locator('header').first()).toContainText(b);
  await shot('05-return');
  await button('Command ship').click();
  const dispatch = page.getByRole('complementary', { name: 'First hauler' });
  await expect(dispatch).toBeVisible();
  await expect(dispatch).toContainText('Velix');
  await expect(dispatch.getByRole('region', { name: 'Public warehouse', includeHidden: true })).toHaveCount(0);
  if (process.env.ATG_WATCH_REFIT === '1') {
    await openTab(dispatch, 'Systems');
    const control = dispatch.getByRole('button', { name: 'Morph hull → heat' });
    if (await control.count()) await control.click();
    await expect(dispatch).toContainText(/Hull morphing/);
    await shot('06-order');
    await key('f');
    await expect(screen).toBeVisible();
    await search.click();
    await write('id:' + b);
    await expect(screen.locator('header').first()).toContainText(b);
    const panel = screen.locator('.action-inset');
    await expect(panel).toHaveAttribute('data-category', 'shield');
    await expect(panel).toHaveAttribute('data-state', 'running');
    await page.mouse.move(7, 7);
    await page.waitForTimeout(1400);
    await shot('07-tools');
    const stage = screen.locator('.atg-vessel-stage canvas').first();
    const before = await stage.screenshot({ path: info.outputPath('drones-a.png') });
    await page.waitForTimeout(1550);
    const after = await stage.screenshot({ path: info.outputPath('drones-b.png') });
    expect(before.equals(after)).toBe(small);
    await twins.first().click();
    await shot('08-inspection');
  }
  expect(errors).toEqual([]);
});
