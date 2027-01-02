/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { expect, test, type Locator } from '@playwright/test';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Read the eligibility date before a first deposit', async ({ page }, info) => {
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
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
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
    await button(/^(Log out|Déconnexion)$/).click();
    await expect(button('Enter the Silence')).toBeVisible();
  };
  await page.goto('/');
  await auth('custody-01', 'Sylvie');
  await key('r');
  await button('Custody').click();
  const dates = page.locator('.magazine-warning');
  await expect(dates).toContainText('Packing opens on');
  await expect(button('Review packing')).toHaveCount(0);
  await shot('01-too-early');
  await button('Receipts').click();
  await expect(page.locator('.custody-archive')).toBeVisible();
  await shot('02-empty');
  await key('Escape');
  await key('h');
  await button('Passer en français').click();
  await expect(button('Switch to English')).toBeVisible();
  await key('Escape');
  await button('Registre', nav).click();
  await button('Scellés').click();
  await expect(dates).toContainText('temps réel');
  await expect(page.locator('.ccx-case')).toContainText('Comptoir des scellés');
  await shot('03-date');
  await button('Reçus').click();
  await expect(page.locator('.custody-archive')).toBeVisible();
  await shot('04-journal');
  await key('Escape');
  await button('Retour au registre').click();
  await exit();
  expect(errors).toEqual([]);
});
