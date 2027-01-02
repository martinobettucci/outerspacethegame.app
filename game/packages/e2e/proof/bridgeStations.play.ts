/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.114 | docs/MANUAL_PLAN.md §§5, 10.95 */
/** @verifies docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM.md §§5–8 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.114 | docs/MANUAL_PLAN.md §§5, 10.95 */
/**
 * A captain mistypes the password, enters, then visits the settings, the market and
 * its hold, the exchange, the signals and the handbook, in both languages.
 * Career: diplomacy. Nothing is ordered, so the three sizes share it.
 */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { wheelTo } from './wheelTo';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];

async function visit(page: Page, info: TestInfo, hand: 'mouse' | 'keyboard' | 'phone') {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name: string) => {
    await page.waitForTimeout(600);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  const focused = (item: Locator) => item.and(page.locator(':focus')).count();
  /** The chosen hand reaches a control: a click, or Tab until it has the focus. */
  const reach = async (item: Locator) => {
    await expect(item).toBeVisible({ timeout: 45_000 });
    if (hand !== 'keyboard') return item.click();
    for (let i = 0; i < 220 && !(await focused(item)); i++) await page.keyboard.press('Tab');
    await expect(item).toBeFocused();
  };
  /** One gesture of the chosen hand: a click, or Tab then Enter. */
  const press = async (item: Locator) => {
    await reach(item);
    if (hand === 'keyboard') await page.keyboard.press('Enter');
  };
  /** Turns every page of a strip: a click on each key, or the right arrow and Enter. */
  const leaf = async (keys: Locator, lit: 'aria-selected' | 'aria-current', name: string) => {
    await expect(keys.first()).toBeVisible({ timeout: 45_000 });
    const count = await keys.count();
    expect(count, name).toBeGreaterThan(1);
    for (let i = 0; i < count; i++) {
      if (hand === 'keyboard' && i && lit === 'aria-selected') {
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Enter');
      } else await press(keys.nth(i));
      await expect(keys.nth(i)).toHaveAttribute(lit, lit === 'aria-selected' ? 'true' : 'page');
      await shot(`${name}-${i}`);
    }
  };

  await page.goto('/');
  const mail = page.getByLabel('E-mail', { exact: true });
  const password = page.getByLabel('Password', { exact: true });
  await expect(mail).toBeVisible({ timeout: 45_000 });
  await shot('00-entrance');
  await reach(mail);
  await page.keyboard.type('embassy-1123@atg.local');
  await reach(password);
  await page.keyboard.type('Orbit-Stage-74');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toBeVisible();
  await shot('00-refused');
  await reach(password);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 45_000 });

  for (const fr of [false, true]) {
    const tag = fr ? 'fr' : 'en';
    await press(page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }));
    const tongue = page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true });
    await expect(tongue).toBeVisible({ timeout: 45_000 });
    if (hand !== 'keyboard') await tongue.click();
    else if (!(await tongue.isChecked())) {
      // The arrows move the choice inside a radio group, from the one already made.
      await reach(page.getByRole('radio', { name: fr ? 'English' : 'Français', exact: true }));
      await page.keyboard.press(fr ? 'ArrowDown' : 'ArrowUp');
    }
    await expect(nav).toHaveAccessibleName(fr ? 'Navigation principale' : 'Main');
    const cabinet = page.getByRole('dialog', { name: fr ? 'Réglages de passerelle' : 'Bridge settings' });
    await leaf(cabinet.getByRole('tab'), 'aria-selected', tag + '-01-settings');
    await page.keyboard.press('Escape');
    await expect(cabinet).toHaveCount(0);

    await press(nav.getByRole('button', { name: fr ? /^Marché/ : /^Market/ }));
    const market = page.locator('.market-tabs').getByRole('button');
    await leaf(market, 'aria-current', tag + '-02-market');
    await press(market.nth(2));
    await press(page.getByRole('button', { name: fr ? 'Transférer' : 'Move cargo', exact: true }));
    const hold = page.locator('.ex-dialog');
    await expect(hold).toBeVisible();
    await shot(tag + '-03-cargo');
    await page.keyboard.press('Escape');
    await expect(hold).toHaveCount(0);

    await press(nav.getByRole('button', { name: fr ? /^Bourse/ : /^Exchange/ }));
    await leaf(page.locator('main').getByRole('tablist').first().getByRole('tab'), 'aria-selected', tag + '-04-exchange');

    await press(nav.getByRole('button', { name: /^Comm/ }));
    await leaf(page.locator('.dip-tabs').getByRole('tab'), 'aria-selected', tag + '-05-comms');

    await press(nav.getByRole('button', { name: 'Codex', exact: true }));
    const book = page.getByRole('dialog', { name: 'Codex', exact: true });
    await press(book.getByRole('button', { name: fr ? 'Cabine d’écoute' : 'Audio', exact: true }));
    const lesson = book.getByText(fr ? /Une touche ambre exécute/ : /An amber key carries out/);
    await expect(lesson).toBeVisible();
    if (hand !== 'keyboard') await wheelTo(lesson);
    await shot(tag + '-06-codex');
    await page.keyboard.press('Escape');
    await expect(book).toHaveCount(0);
  }
  expect(errors).toEqual([]);
}

test('Enter and visit the stations with the mouse', ({ page }, info) => visit(page, info, 'mouse'));
test.describe('compact desk', () => {
  test.use({ viewport: { width: 1152, height: 720 } });
  test('Enter and visit the stations from the keyboard', ({ page }, info) => visit(page, info, 'keyboard'));
});
test.describe('phone', () => {
  test.use(phone);
  test('Enter and visit the stations on a phone held sideways', ({ page }, info) => visit(page, info, 'phone'));
});
