/** @spec docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
/** @verifies docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
import { expect, test, type Page } from '@playwright/test';
import { desktopPhone, gameOf, HELD } from '../proof/desktopMode';
import { E2E_PASSWORD } from './lib';

/** The technical project serves source modules. Add only the test sheets to
 * that response. No test assets, globals or alternate URLs in the client. */
async function programme(page: Page) {
  const sheet = { seconds: 3, cues: [{ from: 0, to: 3, en: 'Light', fr: 'Lumière' }] };
  await page.route('**/src/film/films.ts*', async route => {
    const response = await route.fetch();
    const body = await response.text() + `
films.clear();
for (const name of ['silence', 'industrialist']) films.set(name, ${JSON.stringify(sheet)});
`;
    await route.fulfill({ response, body });
  });
  const sample = await page.evaluate(async () => {
    const frame = document.createElement('canvas');
    frame.width = 96;
    frame.height = 72;
    const brush = frame.getContext('2d')!;
    const stream = frame.captureStream(10);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
    const chunks: Blob[] = [];
    recorder.ondataavailable = event => chunks.push(event.data);
    const stopped = new Promise<void>(resolve => { recorder.onstop = () => resolve(); });
    recorder.start();
    for (let i = 0; i < 30; i++) {
      brush.fillStyle = '#091930';
      brush.fillRect(0, 0, 96, 72);
      brush.fillStyle = '#ffcd7d';
      brush.fillRect(i * 3, 32, 6, 6);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    recorder.stop();
    await stopped;
    stream.getTracks().forEach(track => track.stop());
    return { movie: [...new Uint8Array(await new Blob(chunks).arrayBuffer())],
      poster: frame.toDataURL('image/webp').split(',')[1]! };
  });
  const requests: string[] = [];
  await page.route('**/film/*.{mp4,webp}', async route => {
    const path = new URL(route.request().url()).pathname;
    requests.push(path);
    const poster = path.endsWith('.webp');
    await route.fulfill({ contentType: poster ? 'image/webp' : 'video/webm',
      body: poster ? Buffer.from(sample.poster, 'base64') : Buffer.from(sample.movie) });
  });
  return requests;
}

test('one language on demand, captions, keyboard, title and return from Credits', async ({ page }) => {
  const requested = await programme(page);
  await page.goto('/');
  const key = page.locator('.ls-auth__story .film-key');
  await expect(key).toBeVisible();
  expect(requested).toEqual([]);
  await key.click();
  const layer = page.locator('.film-screen');
  await expect(layer.getByRole('button', { name: 'Subtitles' })).toBeFocused();
  await expect(layer.locator('.film-caption')).toHaveText('Light');
  await page.keyboard.press('Space');
  await expect(layer.locator('video')).toHaveJSProperty('paused', true);
  expect(requested).toContain('/film/silence-en.mp4');
  expect(requested.every(path => path === '/film/silence-en.mp4' || path === '/film/silence.webp')).toBe(true);
  await expect(layer.locator('.film-picture')).toHaveAttribute('data-tube', 'true');
  await page.keyboard.press('Space');
  await layer.getByRole('button', { name: 'Awaken a Sovereign' }).click();
  await expect(page.getByLabel('Sovereign name')).toBeVisible();
  await page.locator('.atg-signal').click();
  await page.locator('.credits-key').click();
  const replay = page.locator('.credits-glass .film-key');
  await expect(replay).toHaveCount(1);
  await replay.click();
  await expect(layer.locator('.film-picture')).toHaveAttribute('data-tube', 'false');
  await page.keyboard.press('Escape');
  await expect(replay).toBeFocused();
});

test('refusal has a play key and an unreadable file has a way out', async ({ page }) => {
  await programme(page);
  await page.goto('/');
  await page.evaluate(() => {
    const original = HTMLVideoElement.prototype.play;
    HTMLVideoElement.prototype.play = function () {
      HTMLVideoElement.prototype.play = original;
      return Promise.reject(new DOMException('Denied', 'NotAllowedError'));
    };
  });
  const open = page.locator('.ls-auth__story .film-key');
  await open.click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.locator('.film-caption')).toHaveText('Light');
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await page.route('**/film/*.mp4', route => route.fulfill({ status: 404 }));
  await open.click();
  await expect(page.getByRole('alert')).toHaveText('Film unavailable.');
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(open).toBeFocused();
});

test.describe('a new captain with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' }, locale: 'fr-FR' });
  test('prepares the world, waits for Play, never repeats on reload or login', async ({ page }) => {
    const requested = await programme(page);
    const email = 'film-' + Date.now() + '@test.local';
    await page.goto('/');
    await page.getByRole('button', { name: 'No account? Awaken a new Sovereign' }).click();
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD);
    await page.getByLabel('Sovereign name').fill('Relay');
    await page.getByRole('button', { name: 'Awaken', exact: true }).click();
    const layer = page.locator('.film-screen');
    const play = layer.getByRole('button', { name: 'Lire' });
    await expect(play).toBeFocused({ timeout: 30_000 });
    await expect(page.getByTestId('planet-canvas')).toBeAttached({ timeout: 45_000 });
    expect(requested.some(path => path.endsWith('.mp4'))).toBe(false);
    await play.click();
    await expect(layer.locator('.film-caption')).toHaveText('Lumière');
    expect(requested).toContain('/film/industrialist-fr.mp4');
    await layer.getByRole('button', { name: 'Passer' }).click();
    await expect(page.getByTestId('planet-canvas')).toBeVisible();
    await page.reload();
    await expect(page.locator('.ls-ribbon')).toBeVisible({ timeout: 30_000 });
    await expect(layer).toHaveCount(0);
    await page.locator('.ls-ribbon__logout').click();
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD);
    await page.getByRole('button', { name: 'Enter the Silence' }).click();
    await expect(page.locator('.ls-ribbon')).toBeVisible({ timeout: 30_000 });
    await expect(layer).toHaveCount(0);
  });
});

test.describe('the phone desktop frame', () => {
  test.use({ ...desktopPhone('sideways'), contextOptions: { screen: HELD.sideways.screen } });
  test('plays inline in full screen and leaves the enclosing screen alone', async ({ page }) => {
    await programme(page);
    await page.goto('/');
    const game = gameOf(page);
    await game.locator('.screen-key').tap();
    await expect(game.locator('.screen-key')).toHaveAttribute('aria-pressed', 'true');
    await game.locator('.ls-auth__story .film-key').tap();
    await expect(game.locator('.film-caption')).toHaveText('Light');
    await expect(game.locator('.film-screen video')).toHaveJSProperty('playsInline', true);
    await game.getByRole('button', { name: 'Skip' }).tap();
    await expect(game.locator('.screen-key')).toHaveAttribute('aria-pressed', 'true');
  });
});
