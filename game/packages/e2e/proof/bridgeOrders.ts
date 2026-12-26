/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { expect, test, type TestInfo, type Page, type Locator } from '@playwright/test';
import { openTab } from './shipTabs';
export function bridgeOrders(page: Page, info: TestInfo) {
  test.setTimeout(280000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const desk = page.getByRole('dialog', { name: 'Flight programmes', exact: true });
  const input = async (field: Locator, text: string) => {
    await field.click();
    await key('Control+a');
    await page.keyboard.type(text);
  };
  const pick = async (field: Locator, text: string) => {
    await field.click();
    await key('Home');
    await page.keyboard.type(text, { delay: 30 });
    await key('Enter');
  };
  const shot = async (name: string) => {
    await wait(600);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
    expect(errors).toEqual([]);
  };
  const select = async (name: RegExp) => {
    await key('f');
    const fleet = page.getByRole('complementary', { name: 'Fleet roster' });
    await button(name, fleet).click();
    await button('Command ship').click();
    await openTab(page, 'Flight');
    await expect(button(/Flight programmes/)).toBeVisible();
  };
  const login = async (email: string, password: string) => {
    await page.goto('/');
    await input(page.getByLabel('E-mail', { exact: true }), email);
    await key('Tab');
    await page.keyboard.type(password);
    await key('Enter');
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await wait(1800);
  };
  const open = async () => {
    await button(/Flight programmes/).click();
    await expect(desk).toBeVisible();
    await expect(desk.getByText('Reading flight book…')).toHaveCount(0);
    await wait(1000);
  };

  const stop = async () => {
    await button('Stop', desk).click();
    await expect(button('Keep programme', desk)).toBeFocused();
    await button('Confirm stop', desk).click();
    await expect(desk.getByText(/Programme stopped/)).toBeVisible();
  };

  return { button, input, pick, key, wait, shot, login, select, open, stop, desk };
}
