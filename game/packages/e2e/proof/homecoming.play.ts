/** @verifies docs/BACKLOG.md#O6-72 | docs/GAME_BOOK.md §19 */
/** @verifies docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §7.2 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O6-38 | docs/OVERHAUL.md §§O6.32, O6.38 */
/** @verifies docs/BACKLOG.md#O6-38 | docs/OVERHAUL.md §§O6.32, O6.38 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @verifies docs/BACKLOG.md#O1-33 | docs/BACKLOG.md#O3-2 | docs/BOURSE.md §§1/9 | docs/BROADCAST.md §7 | docs/BACKLOG.md §P1 “Auth + account lifecycle” | docs/GAME_BOOK.md §19 | docs/DESIGN_SYSTEM_APP.md §8/14.21/14.47 | docs/MANUAL_PLAN.md §10.25 */
import { expect, test, type Locator } from '@playwright/test';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  actionTimeout: 45000,
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Awaken by keyboard, recover from both refusals and return to the same bridge', async ({
  page,
}, info) => {
  test.setTimeout(600000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let duplicate = false;
  let conflicts = 0;
  page.on('console', (m) => {
    if (duplicate && m.type() === 'error' && m.text().includes('409 (Conflict)')) {
      conflicts++;
      return;
    }
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (n: number) => page.waitForTimeout(n);
  const shot = async (name: string) => {
    await wait(340);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
    expect(errors).toEqual([]);
  };
  const button = (name: string | RegExp, parent?: Locator) =>
    (parent ?? page).getByRole('button', { name, exact: typeof name === 'string' });
  const nav = page.getByRole('navigation', { name: 'Main', exact: true });
  const reach = async (target: Locator) => {
    await expect(target).toBeAttached({ timeout: 45000 });
    for (let i = 0; i < 120; i++) {
      if (await target.and(page.locator(':focus')).count()) return;
      await key('Tab');
    }
    await expect(target).toBeFocused();
  };
  const press = async (target: Locator) => {
    await reach(target);
    await key('Enter');
  };
  const picture = button('CRT picture');
  const email = page.getByLabel('E-mail', { exact: true });
  const secret = page.getByLabel('Password', { exact: true });
  const name = page.getByLabel('Sovereign name', { exact: true });
  const register = button('No account? Awaken a new Sovereign');
  const alert = page.getByRole('alert');
  const pilot = page.locator('.ls-ribbon__pilot');
  const worlds = nav.getByRole('group', { name: 'Planets' }).getByRole('button');
  const address = 'arrival-' + Date.now() + '@atg.local';
  const phrase = 'Arrival-' + Date.now();
  const enter = async (field: Locator, text: string) => {
    await reach(field);
    await key('Control+a');
    await page.keyboard.type(text);
  };
  const bridge = async () => {
    await expect(nav).toBeVisible({ timeout: 60000 });
    await expect(pilot).toContainText('Lyra');
    await expect(pilot).toContainText('Scientific');
    await expect(picture).toHaveAttribute('aria-pressed', 'false');
    await expect(worlds.first()).toBeVisible();
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60000 });
  };

  await page.goto('/');
  await expect(button('Enter the Silence')).toBeVisible();
  await press(picture);
  await expect(picture).toHaveText('Direct');
  await press(button('Show password'));
  await expect(secret).toHaveAttribute('type', 'text');
  await press(button('Hide password'));
  await expect(secret).toHaveAttribute('type', 'password');
  await press(button('Show password'));
  await press(register);
  await expect(secret).toHaveAttribute('type', 'password');
  await expect(page.getByRole('group', { name: /Politics .*permanent/ })).toBeVisible();

  await enter(email, address);
  await enter(secret, 'short');
  await enter(name, 'L');
  await key('Enter');
  await expect(secret.and(page.locator(':invalid'))).toBeFocused();
  await expect(email).toHaveValue(address);
  await enter(secret, phrase);
  await key('Enter');
  await expect(name.and(page.locator(':invalid'))).toBeFocused();
  await page.keyboard.type('yra');

  const role = (label: string) => page.getByRole('radio', { name: label, exact: true });
  await key('Tab');
  await expect(role('Industrialist')).toBeFocused();
  await key('ArrowLeft');
  const detail = page.locator('.ls-archetype-detail');
  for (const [label, motto] of [
    ['Militarist', 'Rule by force.'],
    ['Industrialist', 'The forge never cools.'],
    ['Mercantile', 'Everything has a price.'],
    ['Scientific', 'Knowledge is reach.'],
    ['Civic', 'A haven for your people.'],
    ['Diplomatic', 'Neutral ground.'],
  ] as const) {
    await expect(role(label)).toBeFocused();
    await expect(role(label)).toBeChecked();
    await expect(detail).toContainText(motto);
    if (label !== 'Diplomatic') await key('ArrowRight');
  }
  await key('ArrowLeft');
  await key('ArrowLeft');
  await expect(role('Scientific')).toBeChecked();
  await key('Tab');
  await expect(button('Awaken')).toBeFocused();
  await expect(detail).toContainText('Knowledge is reach.');
  await shot('01-choice');
  await key('Enter');
  await bridge();
  const home = await worlds.first().getAttribute('aria-label');
  expect(home).toBeTruthy();
  await shot('02-bridge');

  // Permanent Scientific politics do not grant the Merchant's authority.
  const tv = button('News TV');
  const rail = nav.getByRole('button', { name: /^Exchange/ });
  const exchange = page.getByRole('region', { name: 'Galactic Exchange', exact: true });
  const news = page.getByRole('region', { name: 'Relay news receiver' });
  const place = async () => {
    await expect(exchange).toBeVisible({ timeout: 45000 });
    await expect(rail).toHaveAttribute('aria-current', 'page');
    const places = exchange.getByRole('group', { name: 'Places', exact: true });
    await expect(places).toContainText(home!, { timeout: 45000 });
    // A few captains are born with two or three worlds: one place for each.
    // As many as the rail shows.
    const planets = await worlds.count();
    expect(planets).toBeGreaterThan(0);
    await expect(places.getByRole('button')).toHaveCount(planets);
    await expect(places).toContainText('Yours');
    await expect(exchange).toContainText('A Merchant must govern here to open the book.');
    await expect(button('Open place', exchange)).toBeDisabled();
  };
  const leave = async () => {
    await key('g');
    await expect(exchange).toHaveCount(0);
  };
  await expect(tv).toHaveAttribute('aria-expanded', 'false');
  await key('n');
  await expect(news).toBeVisible({ timeout: 45000 });
  await expect(news.getByRole('group', { name: 'Channel presets' }).getByRole('button')).toHaveCount(3);
  await key('n');
  await expect(news).toHaveCount(0);
  await key('x');
  await place();
  await shot('02-merchant-required');
  await leave();

  await press(button('Log out'));
  await press(register);
  await enter(email, address);
  await enter(secret, phrase + 'x');
  await enter(name, 'Nova');
  duplicate = true;
  await key('Enter');
  await expect(alert).toHaveText('This e-mail already has a Sovereign.');
  await expect.poll(() => conflicts).toBe(1);
  duplicate = false;
  await expect(nav).toHaveCount(0);
  await shot('03-already-awake');

  await press(button('Already awake? Log in'));
  await expect(alert).toHaveCount(0);
  await expect(email).toHaveValue(address);
  await enter(secret, phrase + 'x');
  await key('Enter');
  await expect(alert).toHaveText('Unknown e-mail or wrong password.');
  await expect(nav).toHaveCount(0);
  await shot('04-refused');
  await enter(secret, phrase);
  await key('Enter');
  await bridge();
  await expect(worlds.first()).toHaveAttribute('aria-label', home!);

  const reconnect = page.getByRole('link', { name: 'Reconnect to bridge' });
  await reach(reconnect);
  await Promise.all([page.waitForEvent('load'), key('Enter')]);
  await bridge();
  await expect(worlds.first()).toHaveAttribute('aria-label', home!);
  const skip = page.getByRole('link', { name: 'Skip to game view' });
  await reach(skip);
  await expect(skip).toBeInViewport();
  await key('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await shot('05-return');
  await expect(tv).toHaveAttribute('aria-expanded', 'false');
  await key('x');
  await place();
  await expect(news).toHaveCount(0);
  await shot('06-same-place');
  await leave();
  expect(errors).toEqual([]);
});
