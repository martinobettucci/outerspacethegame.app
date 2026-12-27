/** @spec docs/BACKLOG.md#O6-37 | docs/OVERHAUL.md §O6.37 | docs/DESIGN_SYSTEM_APP.md §§5, 14.24 */
/** @verifies docs/BACKLOG.md#O6-37 | docs/OVERHAUL.md §O6.37 | docs/DESIGN_SYSTEM_APP.md §§5, 14.24 */
import { expect, test, type Locator } from '@playwright/test';
import { openCard } from '../tests/lib.js';

test('Pick another construction spine with the pointer after using the keyboard and building', async ({
  page,
}, info) => {
  test.setTimeout(155_000);
  const small = process.env.ATG_SMALL_VIEW === '1';
  await page.setViewportSize(small ? { width: 1152, height: 720 } : { width: 1440, height: 900 });
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
  const key = (value: string) => page.keyboard.press(value);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const input = async (name: string, text: string) => {
    await page.getByLabel(name, { exact: true }).click();
    await page.keyboard.type(text);
  };
  await page.goto('/');
  await button('No account? Awaken a new Sovereign').click();
  await input('E-mail', 'rack-' + Date.now() + '@atg.local');
  await input('Password', 'Overlook-' + Date.now() + '-Pier');
  await input('Sovereign name', 'Orme');
  await button('Awaken').click();
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  const deck = page.getByRole('region', { name: 'Construction cards' });
  const plans = deck.getByRole('article');
  const depot = deck.getByRole('article', { name: /^depot ·/i });
  const mine = deck.getByRole('article', { name: /^mine ·/i });
  const enter = async (plan: Locator) => {
    await openCard(plan);
    await expect(plan).toBeFocused();
    await expect(plan.getByRole('button', { name: 'Place', exact: true })).toBeEnabled();
  };
  const settle = async (site: string) => {
    const empty = page.getByRole('button', { name: /^Tile \d+ — build /i }).first();
    await expect(empty).toBeAttached();
    const label = (await empty.getAttribute('aria-label'))!.split(' — ')[0]!;
    const place = page.getByRole('button', { name: new RegExp('^' + label + ' — ', 'i') });
    for (let i = 0; i < 190; i++) {
      if (await place.and(page.locator(':focus')).count()) break;
      await key('Tab');
    }
    await expect(place).toBeFocused();
    await key('Enter');
    await page.getByTestId('spend-review').locator('.unlock-confirm').press('Enter');
    await expect(place).toHaveAccessibleName(new RegExp('^' + label + ' — .*' + site, 'i'), {
      timeout: 17000,
    });
  };
  await enter(depot);
  await page.mouse.move(2, 2);
  await key('End');
  await expect(plans.last()).toBeFocused();
  await expect(plans.last()).toBeInViewport();
  await shot('last');
  await key('Home');
  await expect(plans.first()).toBeFocused();
  await key('ArrowRight');
  await expect(plans.nth(1)).toBeFocused();
  await enter(mine);
  await shot('mine');
  await mine.getByRole('button', { name: 'Place', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Extract ore/i })
    .click();
  await settle('mine');
  await enter(depot);
  await key('Enter');
  await settle('depot');
  await expect(page.getByRole('button', { name: /^Tile \d+ — .*mine/i })).toHaveCount(1);
  await enter(mine);
  await shot('return');
  await expect(plans).not.toHaveCount(0);
  expect(failures).toEqual([]);
});
