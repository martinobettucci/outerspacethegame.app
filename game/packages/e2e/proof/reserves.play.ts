/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @verifies docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { expect, test, type Locator } from '@playwright/test';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Inspect Velix, pack three physical identities, reconnect and release each one', async ({
  page,
}, info) => {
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
  const login = async () => {
    await enter('E-mail', 'combat-1288@atg.local');
    await key('Tab');
    await key('Control+a');
    await page.keyboard.type('OrbitStage-47');
    await key('Enter');
    await expect(button(/Velix/, nav)).toBeVisible();
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  };
  await page.goto('/');
  await login();

  const open = async () => {
    await button('Registry', nav).click();
    await button('Custody').click();
    await expect(page.locator('.ccx-case')).toBeVisible();
  };
  await open();
  const tabs = ['Ships', 'Ground units', 'Personnel'] as const;
  const title = page.locator('.ccx-name');
  const status = page.locator('.ccx-sheet .ccx-state');
  const table = page.getByRole('group', { name: 'Reserve categories' });
  const chosen = async (i: number) => {
    const tab = button(tabs[i]!, table);
    if (i === 1) {
      await tab.press('Enter');
    } else {
      await tab.click();
    }
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.ccx-row')).toHaveCount(1);
    await expect(title).toContainText(['First hauler', 'light turret', 'pilot'][i]!);
    if (i === 2) await expect(page.locator('.ppass .atg-portrait')).toBeVisible();
    else await expect(page.locator('.vr-vehicle')).toBeVisible();
    await wait(680);
  };
  const view = async (i: number, step: string) => {
    await shot(step + '-' + ['ship', 'unit', 'person'][i]);
  };
  const records: string[] = [];
  for (let i = 0; i < tabs.length; i++) {
    await chosen(i);
    const image = i === 2 ? page.locator('canvas.cr-pin') : page.locator('.cr-model canvas');
    await expect(image).toBeVisible();
    const before = await image.screenshot({ path: info.outputPath('model-' + i + '-a.png') });
    await wait(870);
    const after = await image.screenshot({ path: info.outputPath('model-' + i + '-b.png') });
    expect(before.equals(after)).toBe(small);
    records.push((await title.innerText()).trim());
    await view(i, '01');
    if ((await status.textContent())?.includes('Available')) {
      await button('Review packing').click();
      await expect(button('Confirm packing')).toBeVisible();
      await key('Escape');
      await expect(button('Confirm packing')).toHaveCount(0);
      await button('Review packing').press('Enter');
      await button('Confirm packing').click();
      await expect(status).toContainText('Packing');
    }
    await expect(page.locator('.seal-clock-root')).toContainText('60 real days');
    await view(i, '02');
  }
  await button('Receipts').click();
  await expect(page.locator('.custody-archive .ca-toggle')).toHaveCount(3);
  await shot('03-book');
  await button('Fleet', nav).click();
  const fleet = page.getByRole('complementary', { name: 'Fleet roster' });
  await button(/First hauler.*Packing|First hauler.*Sealed/i, fleet).click();
  await expect(page.getByRole('region', { name: 'Fleet telemetry' })).toContainText('Velix');
  await expect(button('Command ship')).toHaveCount(0);
  await shot('03-fleet');
  await button(/Inspect seal/).click();
  await expect(title).toHaveText(records[0]!);
  await button('Defense', nav).click();
  await button('Garrison').click();
  const garrison = page.getByRole('region', { name: 'Surface command' });
  await button(/Light turret/i, garrison).click();
  await expect(button(/Inspect seal/)).toBeVisible();
  await expect(button('Load')).toHaveCount(0);
  await expect(button('Deploy')).toHaveCount(0);
  await shot('03-reserve');
  await button(/Inspect seal/).press('Enter');
  await expect(title).toHaveText(records[1]!);
  await shot('03-held');
  await button('Log out').click();
  await login();
  await open();
  for (let i = 0; i < tabs.length; i++) {
    await chosen(i);
    await expect(title).toHaveText(records[i]!);
    await expect(status).toContainText('Sealed', { timeout: 62500 });
    await view(i, '04');
    await button('Review release').click();
    const choices = page.getByRole('radiogroup');
    await expect(choices.getByRole('radio')).toHaveCount(1);
    await expect(button('Confirm release')).toHaveAttribute('aria-disabled', 'true');
    await choices.locator('label').first().click();
    await button('Confirm release').press('Enter');
    await expect(status).toContainText('Available');
    await expect(title).toHaveText(records[i]!);
    await view(i, '05');
  }
  await button('Receipts').click();
  await expect(page.locator('.custody-archive .ca-toggle').filter({ hasText: 'Released' })).toHaveCount(3);
  await shot('06-closed');
  expect(errors).toEqual([]);
});
