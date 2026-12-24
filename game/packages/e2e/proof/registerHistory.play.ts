/** @verifies docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { expect, test, type Locator } from '@playwright/test';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Follow another desk, confirm, open an earlier page and preserve it on refresh', async ({
  page,
}, info) => {
  test.setTimeout(200000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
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
  const auth = async (id: string, name?: string) => {
    if (name) await button('No account? Awaken a new Sovereign').click();
    await enter('E-mail', id + '@atg.local');
    await key('Tab');
    await key('Control+a');
    await page.keyboard.type('Watch-bridge-47');
    if (name) {
      await enter('Sovereign name', name);
      await page.getByRole('radio', { name: 'Civic', exact: true }).click();
      await button('Awaken').click();
    } else await button('Enter the Silence').click();
    await expect(nav).toBeVisible({ timeout: 25000 });
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  };
  const exit = async () => {
    await button('Log out').click();
    await expect(button('Enter the Silence')).toBeVisible();
  };
  await page.goto('/');
  await auth('registry-01', 'Sylvie');
  await key('r');
  const office = page.getByRole('region', { name: 'Planetary registry' });
  const reserve = button('Reserve this quote', office);
  await expect(reserve).toBeVisible();
  await shot('01-office');
  const check = page.getByRole('switch', { name: 'Arm the purchase' });
  const accept = button('Confirm fictional purchase');

  const observer = await page.context().newPage();
  observer.on('pageerror', (e) => errors.push(e.message));
  await observer.goto('/');
  const remoteNav = observer.getByRole('navigation', { name: 'Main' });
  await expect(remoteNav).toBeVisible();
  const labels = observer.locator('.galaxy-label--owned');
  await expect(labels).toHaveCount(1);
  await office.getByRole('radio', { name: '5 worlds' }).click();
  await reserve.click();
  await check.click();
  await accept.click();
  await key('g');
  await expect(office).toHaveCount(0);
  const remoteTitles = remoteNav.getByRole('group',{name:'Planets'}).getByRole('button');
  await expect(remoteTitles).toHaveCount(6, { timeout: 21000 });
  const index = observer.getByRole('combobox', { name: 'Galaxy contact index' });
  const names = await remoteTitles.locator('.ls-rail-button__label').allInnerTexts();
  for (const name of names) {
    await expect(index.getByRole('option', { name, exact: true })).toHaveCount(1);
    await expect(nav.getByRole('button', { name, exact: true })).toHaveCount(1);
  }
  const world = names[1]!;
  await observer.screenshot({ path: info.outputPath('02-concurrent.jpeg'), type: 'jpeg', quality: 94 });
  await observer.close();
  await key('r');
  for (let n = 0; n < 25; n++) {
    await reserve.click();
    await expect(accept).toBeDisabled();
    await button('Cancel', office).click();
    await expect(office).toContainText('Docket cancelled.');
  }
  await exit();
  await auth('registry-01');
  await key('r');
  await button('Archive', office).click();
  const earlier = button('Load earlier records', office);
  await expect(earlier).toBeEnabled();
  await expect(office.locator('.log-counter-row')).toHaveCount(24);
  await earlier.click();
  await expect(office.locator('.log-counter-row')).toHaveCount(26);
  await office.locator('.log-counter-row').last().click();
  await expect(office.locator('.log-counter-paper')).toContainText(world);
  await shot('03-resumed');
  const refresh = button('Refresh registry', office);
  await refresh.click();
  await expect(refresh).toBeEnabled();
  await expect(refresh).toBeFocused();
  await expect(office.locator('.log-counter-row')).toHaveCount(26);
  await expect(office.locator('.log-counter-paper')).toContainText(world);
  await key('Shift+Tab');
  await expect(button('Survey', office)).toBeFocused();
  await key('Enter');
  await expect(office.locator('.rg-roll')).toContainText(world);
  await wait(1500);
  await shot('04-preserved');
  await key('Escape');
  await expect(office).toHaveCount(0);
  await expect(nav).toContainText(world);
  await exit();
  expect(errors).toEqual([]);
});
