/** @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
/** @verifies docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
import { expect, test } from '@playwright/test';
import { desktopPhone, gameOf, HELD, sizeOf, type Held } from '../proof/desktopMode';

test('the public manifest and each of its icons reach the browser', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest');
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('application/manifest+json');
  const app = await response.json() as { icons: { src: string }[] };
  for (const path of [...app.icons.map((icon) => icon.src), '/apple-touch-icon.png']) {
    const png = await request.get(path);
    expect(png.ok()).toBe(true);
    expect(png.headers()['content-type']).toContain('image/png');
  }
});

test('keyboard entry, a refused exit and a browser exit keep the key in sync', async ({ page }, info) => {
  await page.goto('/');
  const key = page.locator('.screen-key');
  await expect(key).toBeVisible();
  for (let step = 0; step < 15 && !await key.evaluate((el) => el === document.activeElement); step++)
    await page.keyboard.press('Tab');
  await expect(key).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(key).toHaveAccessibleName('Leave full screen');
  // Simulate one browser refusal, then exercise the real browser event outside the key.
  await page.evaluate(() => {
    document.exitFullscreen = async () => { throw new Error('Refused'); };
  });
  await key.click();
  await expect(page.locator('.screen-notice')).toBeInViewport({ ratio: 0.99 });
  await expect(key).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('refused.png'), scale: 'css' });
  await page.evaluate(() => Document.prototype.exitFullscreen.call(document));
  await expect(key).toHaveAccessibleName('Full screen');
  await expect(key).toHaveAttribute('aria-pressed', 'false');
});

test.describe('a phone asking for a computer page', () => {
  test.use({ ...desktopPhone('sideways'), contextOptions: { screen: HELD.sideways.screen } });
  test('a turn in full screen keeps the frame, its scale and the login in progress', async ({ page }) => {
    await page.goto('/');
    const game = gameOf(page), address = game.getByLabel('E-mail');
    const key = game.locator('.screen-key');
    const fits = async (way: Held, full: boolean) => {
      await expect.poll(() => page.evaluate(() => document.fullscreenElement?.tagName ?? null)).toBe(full ? 'HTML' : null);
      await expect(key).toHaveAttribute('aria-pressed', String(full));
      await expect.poll(() => sizeOf(game)).toEqual([...HELD[way].game]);
      expect(await game.locator('html').evaluate((root) => !!root.ownerDocument.fullscreenElement)).toBe(false);
      const box = (await page.locator('#desktop-page').boundingBox())!;
      expect(Math.abs(box.width - HELD[way].page.width)).toBeLessThan(1);
      expect(Math.abs(box.height - HELD[way].page.height)).toBeLessThan(1);
      await expect(address).toHaveValue('captain');
    };
    // The browser refuses to size a window in full screen: the emulated glass turns instead.
    const glass = await page.context().newCDPSession(page);
    const turn = (way: Held) => glass.send('Emulation.setDeviceMetricsOverride', {
      ...HELD[way].page, deviceScaleFactor: 2.625, mobile: false,
      screenWidth: HELD[way].screen.width, screenHeight: HELD[way].screen.height,
    });
    await address.tap();
    await page.keyboard.type('captain');
    await fits('sideways', false);
    await key.tap();
    await fits('sideways', true);
    await turn('upright');
    await fits('upright', true);
    await key.tap();
    await fits('upright', false);
    await turn('sideways');
    await fits('sideways', false);
  });

  test('one browser offer reaches the login and credits keys in the frame', async ({ page }) => {
    await page.goto('/');
    const game = gameOf(page);
    await expect(game.getByLabel('E-mail')).toBeVisible();
    await page.evaluate(() => {
      const offer = new Event('beforeinstallprompt', { cancelable: true });
      window.dispatchEvent(Object.assign(offer, { prompt: async () => {} }));
    });
    const install = game.locator('.install-game');
    await expect(install).toHaveCount(1);
    await game.getByRole('button', { name: 'Credits', exact: true }).tap();
    await expect(game.getByRole('dialog').getByRole('button', { name: 'Install the game' })).toBeVisible();
    await page.evaluate(() => { window.dispatchEvent(new Event('appinstalled')); });
    await expect(install).toHaveCount(0);
  });
});

test.describe('iPhone tab', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test('the two steps are keyboard reachable and dismissible', async ({ page }, info) => {
    await page.goto('/');
    const key = page.getByRole('button', { name: 'Full screen' });
    await key.tap();
    const sheet = page.getByRole('dialog', { name: 'Full screen' });
    await expect(sheet.getByRole('listitem')).toHaveText(['Share', 'Add to Home Screen']);
    await page.keyboard.press('Tab');
    await expect(sheet.getByRole('button', { name: 'Close' })).toBeFocused();
    await page.screenshot({ path: info.outputPath('iphone-share.png'), scale: 'css' });
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await expect(key).toBeFocused();
  });
});
