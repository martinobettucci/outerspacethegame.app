/** @verifies docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
import {localRun} from '../localRun';
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/** @verifies docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { expect, test, type Locator } from '@playwright/test';

const small = process.env.ATG_SMALL_VIEW === '1';
const backup = process.env.ATG_VIEW_OFF === '1';
test.use({
  ...(backup ? { launchOptions: { executablePath:localRun('played').executablePath, args: ['--disable-webgl'] } } : {}),
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Check the home interlock, turn the globe and operate planetary hibernation', async ({
  page,
}, info) => {
  test.setTimeout(210000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      !m.text().includes('401 (Unauthorized)') &&
      !(
        backup &&
        /THREE.WebGLRenderer: (Error creating WebGL context|A WebGL context could not be created)/i.test(
          m.text(),
        )
      )
    )
      errors.push(m.text());
  });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (n: number) => page.waitForTimeout(n);
  const shot = async (name: string) => {
    await wait(340);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
  };
  const button = (name: string | RegExp, parent?: Locator) =>
    (parent ?? page).getByRole('button', { name, exact: typeof name === 'string' });
  const nav = page.getByRole('navigation', { name: 'Main' });
  const enter = async (label: string, text: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(text);
  };
  const login = async () => {
    await enter(
      'E-mail',
      process.env.ATG_WINTER_HOME === '1' ? 'combat-1288@atg.local' : 'jump-17936@atg.local',
    );
    await key('Tab');
    await key('Control+a');
    await page.keyboard.type('OrbitStage-47');
    await key('Enter');
    await expect(button(/Velix|Ormir/, nav)).toBeVisible();
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  };
  await page.goto('/');
  await login();

  const open = async () => {
    await button('Registry', nav).click();
    await button('Custody').click();
    const table = page.getByRole('group', { name: 'Reserve categories' });
    await button('Planet', table).press('Enter');
    await expect(desk).toBeVisible();
  };
  const desk = page.getByRole('region', { name: 'Planetary hibernation' });
  const cap = button('Lift cover', desk);
  const globe = desk.locator('canvas');
  const world = page.getByRole('combobox', { name: 'Storage world' });
  await open();
  await expect(desk).toContainText('home world must stay active');
  await expect(cap).toHaveAttribute('aria-disabled', 'true');
  await cap.press('Enter');
  await expect(button('Hibernate', desk)).toHaveAttribute('aria-disabled', 'true');
  if (backup) {
    await expect(desk.getByText('Surface register', { exact: true })).toBeVisible();
    await expect(globe).toHaveCount(0);
    await shot('01-backup');
  } else {
    await expect(globe).toHaveAttribute('data-rendered', 'true');
    await wait(1200);
    const first = await globe.screenshot({ path: info.outputPath('orbit-a.png') });
    await wait(1450);
    const second = await globe.screenshot({ path: info.outputPath('orbit-b.png') });
    expect(first.equals(second)).toBe(small);
    await shot('01-home');
    const rect = (await globe.boundingBox())!;
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await page.mouse.down();
    await page.mouse.move(rect.x + rect.width * 0.92, rect.y + rect.height * 0.69, { steps: 10 });
    await page.mouse.up();
    await globe.press('ArrowUp');
    await shot('02-tilt');
    await globe.press('Home');
  }
  if (process.env.ATG_WINTER_HOME === '1') {
    expect(errors).toEqual([]);
    return;
  }

  const selectColony = async () => {
    await expect(world.getByRole('option')).toHaveCount(2);
    await world.press('d');
    await expect(desk.locator('h2')).toHaveText('Draliv');
  };
  await selectColony();
  if (process.env.ATG_WINTER_RESUME !== '1') {
    await expect(cap).toHaveAttribute('aria-disabled', 'false');
    await cap.click();
    await expect(cap).toHaveAttribute('aria-expanded', 'true');
    await wait(600);
    await shot('03-cover');
    await button('Cancel', desk).press('Enter');
    await expect(cap).toHaveAttribute('aria-expanded', 'false');
    await cap.press('Enter');
    await wait(600);
    // Changing the governed world clears the armed action, even on a round trip.
    await world.press('Home');
    await expect(desk.locator('h2')).toHaveText('Ormir');
    await expect(cap).toHaveAttribute('aria-disabled', 'true');
    await selectColony();
    await expect(cap).toHaveAttribute('aria-expanded', 'false');
    await cap.press('Enter');
    await wait(600);
    await button('Hibernate', desk).press('Enter');
    await expect(desk).toHaveAttribute('data-mode', 'packing');
    await shot('04-preparation');
    await button('Visit surface', desk).click();
    await expect(page.locator('.winter-preparation')).toContainText('Draliv');
    await shot('05-surface');
    await button('Inspect deed').click();
    await expect(desk).toHaveAttribute('data-mode', 'packing');
    await button('Log out').click();
    await login();
    await open();
    await selectColony();
  }
  await expect(desk).toHaveAttribute('data-mode', 'sealed', { timeout: 175000 });
  await expect(desk).toContainText('Work on hold');
  await expect(desk).toContainText('Time in hibernation');
  await expect(desk).not.toContainText('Other recipients');
  const still = desk.locator('.winter-folio span').first();
  const count = await still.innerText();
  await expect(desk.getByRole('definition').filter({ hasText: 'Paused' })).toHaveCount(2);
  await expect(desk.getByRole('definition').filter({ hasText: 'Live' })).toHaveCount(1);
  await shot('06-sleep');
  await button('Visit surface', desk).press('Enter');
  const watch = page.locator('.winter-lab');
  await expect(watch).toContainText('Draliv');
  await expect(watch).toContainText('Time on hold');
  await expect(watch).toContainText('Stores under seal');
  const readings = await watch.locator('section').last().innerText();
  await shot('07-colony');
  await wait(2600);
  await expect(watch.locator('section').last()).toHaveText(readings, { useInnerText: true });
  await key('r');
  await expect(desk).toHaveAttribute('data-mode', 'sealed');
  await expect(still).toHaveText(count, { useInnerText: true });
  await button('Receipts').click();
  await expect(page.getByText('Only the controller can restart a world.', { exact: true })).toBeVisible();
  await shot('08-receipt');
  await key('Escape');
  await expect(desk).toHaveAttribute('data-mode', 'sealed');
  await cap.click();
  await wait(620);
  await button('Restart', desk).click();
  await expect(desk).toHaveAttribute('data-mode', 'open');
  await expect(still).toHaveText(count, { useInnerText: true });
  await shot('09-operating');
  await button('Visit surface', desk).click();
  await expect(page.locator('.planet-plaque')).toContainText('Draliv');
  await expect(page.locator('.winter-clock')).toHaveCount(0);
  await shot('10-return');
  await button('Log out').click();
  await login();
  await open();
  await selectColony();
  await expect(desk).toHaveAttribute('data-mode', 'open');
  expect(errors).toEqual([]);
});
