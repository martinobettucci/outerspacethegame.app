/** @spec docs/BACKLOG.md#O1-56 | docs/FLIGHT.md §27.1 | docs/GAME_BOOK.md §21 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §10.49 */
/** @verifies docs/BACKLOG.md#O1-56 | docs/FLIGHT.md §27.1 | docs/GAME_BOOK.md §21 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §10.49 */
/** The owner's view: a phone held sideways, a first colony and no ally yet. */
import { devices, expect, test, type Locator } from '@playwright/test';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
test.use(phone);

/** The control is on the screen and nothing covers it, from one edge to the other. */
const reachable = (control: Locator) =>
  control.evaluate((n) => {
    const r = n.getBoundingClientRect();
    return (
      r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
      [0.06, 0.5, 0.94].every((k) => n.contains(document.elementFromPoint(r.x + r.width * k, r.y + r.height / 2)))
    );
  });
/** The message lets clicks through, so its place is measured. */
const apart = async (a: Locator, b: Locator) => {
  const [p, q] = [(await a.boundingBox())!, (await b.boundingBox())!];
  return p.x + p.width <= q.x || q.x + q.width <= p.x || p.y + p.height <= q.y || q.y + q.height <= p.y;
};

/** A native list opened on a phone keeps its keys: move in it as a player would. */
async function pick(list: Locator, wanted: string | number) {
  const names = await list.locator('option').allInnerTexts();
  const goal = typeof wanted === 'number' ? wanted : names.indexOf(wanted);
  expect(goal).toBeGreaterThan(0);
  await list.press('Home');
  for (let i = 0; i < goal; i++) await list.press('ArrowDown');
}

test('Leave a course at every step with one finger', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name: string) => {
    await page.waitForTimeout(900);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  await page.goto('/');
  await page.getByRole('button', { name: 'No account? Awaken a new Sovereign' }).tap();
  await page.getByLabel('E-mail').tap();
  await page.keyboard.type('wayout-' + Date.now() + '@atg.local');
  await page.getByLabel('Password', { exact: true }).tap();
  await page.keyboard.type('a pocket bridge 77');
  await page.getByLabel('Sovereign name').tap();
  await page.keyboard.type('Ansa');
  await page.getByRole('button', { name: 'Awaken', exact: true }).tap();
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 45_000 });

  for (const fr of [false, true]) {
    const tag = fr ? 'fr' : 'en';
    if (fr) {
      await page.getByRole('button', { name: 'Bridge settings' }).tap();
      await page.getByRole('radio', { name: 'Français', exact: true }).tap();
      await expect(nav).toHaveAccessibleName('Navigation principale');
      await page.keyboard.press('Escape');
    }
    const index = page.getByLabel(fr ? 'Contacts galactiques' : 'Galaxy contact index');
    const send = page.getByRole('button', { name: fr ? 'Envoyer le vaisseau' : 'Send ship' });

    // The personal craft has nowhere to go: the bridge says so before the course starts.
    await pick(index, fr ? 'Ancre souveraine' : 'Sovereign anchor');
    await expect(send).toBeDisabled();
    await expect(send).toHaveAccessibleDescription(fr ? /pas encore d’autre à rejoindre/ : /no other one to visit yet/);
    await shot(tag + '-1-grounded');

    // The cargo may aim. The television is on the air; the cancel button stays clear of it.
    await pick(index, fr ? 'Premier cargo' : 'First hauler');
    const toggle = page.locator('.relay-toggle');
    await toggle.tap();
    await expect(page.locator('#relay-receiver')).toBeVisible();
    await send.tap();
    const goals = page.getByLabel(fr ? 'Choisir la destination' : 'Choose destination');
    const quit = page.getByRole('button', { name: fr ? /^Annuler la route · / : /^Cancel course · / });
    await expect(goals).toBeVisible();
    await shot(tag + '-2-aiming');
    expect(await reachable(quit)).toBe(true);
    const message = page.locator('.galaxy-notice');
    expect(await apart(message, quit)).toBe(true);
    expect(await apart(message, page.locator('#relay-receiver'))).toBe(true);
    await quit.tap();
    await expect(goals).toHaveCount(0);

    // From the review sheet, both the reason and the way out are in view at once.
    await pick(index, fr ? 'Premier cargo' : 'First hauler');
    await send.tap();
    await pick(goals, 2);
    const sheet = page.getByRole('dialog', { name: fr ? 'Vérifier la route' : 'Review course' });
    await expect(sheet).toBeVisible();
    const leave = sheet.getByRole('button', { name: fr ? 'Annuler la route' : 'Cancel course' });
    await shot(tag + '-3-review');
    expect(await reachable(leave)).toBe(true);
    if (await sheet.locator('#course-blocked').count()) expect(await reachable(sheet.locator('#course-blocked'))).toBe(true);
    await leave.tap();
    await expect(sheet).toHaveCount(0);
    await expect(goals).toHaveCount(0);
    await toggle.tap();
    await expect(page.locator('#relay-receiver')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
