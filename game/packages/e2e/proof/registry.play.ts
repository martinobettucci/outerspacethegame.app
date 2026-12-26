/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { expect, test, type Locator } from '@playwright/test';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Inspect offers and receipts then survey a real local grant', async ({ page }, info) => {
  test.setTimeout(105000);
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
  await reserve.click();
  await expect(check).toBeVisible();
  await expect(accept).toBeDisabled();
  await check.click();
  await expect(accept).toBeEnabled();
  await key('Space');
  await expect(accept).toBeDisabled();
  await shot('02-first');
  await button('Cancel', office).click();
  await expect(office).toContainText('Docket cancelled.');
  await button('Flight range', office).click();
  await expect(office.getByRole('slider')).toBeVisible();
  await office.getByRole('slider').click();
  await key('End');
  await key('ArrowLeft');
  await shot('03-range');
  await button('New charter', office).click();
  const pick = async (label: string) => office.getByRole('radio', { name: label, exact: true }).click();
  await pick('5 worlds');
  await pick('C, B or A');
  await expect(office).toContainText('59.99');
  await shot('04-offer');
  await reserve.click();
  await expect(check).toBeVisible();
  await expect(accept).toBeDisabled();
  await check.click();
  await expect(check).toBeChecked();
  await shot('05-armed');
  await exit();
  await auth('registry-01');
  await button('Registry', nav).click();
  await expect(check).not.toBeChecked();
  await expect(accept).toBeDisabled();
  await expect(office).toContainText('59.99');
  await check.click();
  await key('Tab');
  await expect(accept).toBeFocused();
  await key('Enter');
  await expect(office).toContainText('Title issued');
  await expect(office.locator('.rg-roll button')).toHaveCount(5);
  await wait(2100);
  await shot('06-grant');
  const first = await office.locator('.rg-roll button strong').first().innerText();
  for (let n = 0; n < 5; n++) {
    const row = office.locator('.rg-roll button').nth(n);
    const name = await row.locator('strong').innerText();
    await row.click();
    await expect(office.getByRole('img', { name: 'Orbital survey of ' + name })).toBeVisible();
    await button('Locate on chart').hover();
    await wait(480);
    await shot('07-survey-' + n);
  }
  await button('Archive', office).click();
  await expect(office).toContainText(first);
  await shot('08-log');
  await key('p');
  await expect(page.getByRole('group', { name: 'Planet surface tiles' })).toBeVisible();
  await key('g');
  await button(first, nav).click();
  await expect(office.getByRole('img', { name: 'Orbital survey of ' + first })).toBeVisible();
  await button('Locate on chart').click();
  await expect(
    page.getByRole('button', { name: /Registry/ }).filter({ hasText: /settlement|Orbital/ }),
  ).toBeVisible();
  await shot('09-here');
  await exit();
  await auth('registry-01');
  await key('r');
  await button('Archive').click();
  await expect(office).toContainText(first);
  await expect(nav.getByRole('button', { name: first, exact: true })).toHaveCount(1);
  await shot('10-confirm');
  expect(errors).toEqual([]);
});
