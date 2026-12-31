/** @spec docs/BACKLOG.md#O2-23 | docs/FLIGHT.md §19.2 | docs/DESIGN_GUIDE.md §8.6 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.45 | docs/MANUAL_PLAN.md §10.23 */
/** @verifies docs/BACKLOG.md#O2-23 | docs/FLIGHT.md §19.2 | docs/DESIGN_GUIDE.md §8.6 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.45 | docs/MANUAL_PLAN.md §10.23 */
/** @verifies docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
import { expect, test, type Locator } from '@playwright/test';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Track guest escales before and after the full redeployment interval', async ({ page }, info) => {
  test.setTimeout(210000);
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

  await page.goto('/');
  const guest = async () => {
    await enter('E-mail', 'combat-watch@atg.local');
    await key('Tab');
    await key('Control+a');
    await page.keyboard.type('OrbitStage-47');
    await key('Enter');
    await expect(nav).toBeVisible();
  };
  await guest();
  const during = process.env.ATG_AWAITING_DOCK === '1';
  const monitor = async () => {
    await button('Fleet', nav).click();
    const roster = page.getByRole('complementary', { name: 'Fleet roster' });
    const telemetry = page.getByRole('region', { name: 'Fleet telemetry' });
    await expect(button(/First hauler/i, roster)).toHaveCount(2);
    await expect(button(/First hauler.*at the dock/i, roster)).toHaveCount(during ? 1 : 2, { timeout: 20000 });
    const haulers = button(/First hauler/i, roster);
    const codes: string[] = [];
    const assigned = process.env.ATG_RECEIVED_SHIP;
    let pilots = 0;
    let landed = 0;
    for (let i = 0; i < 2; i++) {
      const current = haulers.nth(i);
      if (i === 1) await current.press('Enter');
      else await current.click();
      await expect(current).toHaveAttribute('aria-pressed', 'true');
      const code = (await current.locator('small').innerText()).split('·').at(-1)!.trim();
      await expect(telemetry.locator('header')).toContainText(code);
      codes.push(code);
      await expect(telemetry).toContainText('Velix');
      await expect(button(/Crew manifest/, telemetry)).toBeVisible();
      await expect(telemetry).toContainText(/1 \/ 1 aboard/);
      const stay = telemetry.locator('.port-watch');
      const stored = (await current.innerText()).toLowerCase().includes('in the warehouse');
      await shot('01-berth-' + i);
      if (stored) {
        expect(during).toBe(true);
        await expect(stay).toHaveCount(0);
        if (assigned) expect(code).toBe(assigned);
      } else {
        await expect(stay).toContainText(/Port check.*[0-9]{2}:[0-9]{2}/);
        const eta = await stay.locator('time').getAttribute('datetime');
        expect(Date.parse(eta!)).toBeGreaterThan(Date.now());
        landed++;
      }
      if ((!assigned && (!during || stored)) || code === assigned) {
        await button(/Crew manifest/, telemetry).click();
        const pass = page.getByRole('dialog', { name: /Crew manifest/ });
        const posted = pass.locator('div.crew-ticket');
        await expect(posted).toHaveCount(1);
        if (/pilot.*vess|vess.*pilot/is.test(await posted.innerText())) pilots++;
        await shot('02-pilot');
        await button('Return to ship', pass).press('Enter');
      }
    }
    expect(pilots).toBeGreaterThan(0);
    expect(new Set(codes).size).toBe(2);
    expect(landed).toBe(during ? 1 : 2);
    return codes;
  };
  const codes = await monitor();
  await button('Log out').click();
  await guest();
  const resumed = await monitor();
  expect(resumed).toEqual(codes);
  expect(errors).toEqual([]);
});
