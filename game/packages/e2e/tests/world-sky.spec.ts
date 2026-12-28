/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 | docs/DAT.md §14.146 */
/** The header and the picture of a colony at chosen instants: noon, midnight and the worst storm of the night.
 * The instant is chosen with `window.atgSkyInstant`, which only a development build reads. */
import { devices, expect, test, type Page } from '@playwright/test';
import { observedSky, worldSky, type SkySource, type WorldSky } from '@atg/shared';
import { skyTracks } from '../proof/earGauge';
import { skyHour } from '../../client/src/i18n/skyLabels';
import { localRun } from '../localRun';
import { collectClipping } from './clipping';
import { pickEmailByDna, registerSovereign } from './lib.js';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
test.use({ launchOptions: { executablePath: localRun('technical').executablePath, args: ['--enable-unsafe-swiftshader'] } });

const reading = (page: Page) => page.locator('button.sky-reading');
async function open(page: Page, name: string) {
  await page.addInitScript(() => {
    const w = window as unknown as { chosen?: number; atgSkyInstant: () => number };
    w.atgSkyInstant = () => w.chosen ?? Date.now();
  });
  const id = await registerSovereign(page, pickEmailByDna(`e2e-sky-${name}-${Date.now().toString(36)}`, () => true, 0), 'Skywatcher');
  const { climate } = await (await page.request.get('/api/planets/' + id)).json();
  const { timeScale } = await (await page.request.get('/api/me')).json();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  await expect(page.locator('[data-surface=geology]')).toBeVisible({ timeout: 60_000 });
  const world: SkySource = { id, climate, artificial: false, seed: 'technical-weather' };
  return {
    /** Shows the first instant that suits, and gives its reading. */
    async show(wanted: (sky: WorldSky) => boolean) {
      const step = 600_000 / timeScale;
      for (let i = 0, at = Date.UTC(2027, 0, 14); i < 200_000; i++, at += step) {
        const sky = worldSky(world, at, timeScale);
        if (!wanted(sky)) continue;
        // A synthetic frame only. The API never accepts an instant or a seed from the reader.
        await page.evaluate(({ at, picture }) => {
          Object.assign(window, { chosen: at, atgSkyPicture: picture });
        }, { at, picture: { id, sky: observedSky(sky) } });
        await expect(reading(page)).toHaveAttribute('data-weather', sky.weather, { timeout: 20_000 });
        await expect(reading(page).locator('b')).toHaveText(skyHour(sky.hour), { timeout: 20_000 });
        await page.waitForTimeout(2600);
        return sky;
      }
      throw new Error('This world never has that sky.');
    },
  };
}
const calm = ({ weather, parts }: WorldSky) => weather === 'clear' && parts.length === 1;
/** Mean light of the middle of the picture, 0 to 255. */
async function light(page: Page) {
  const box = (await page.locator('.planet-canvas canvas').boundingBox())!;
  const clip = { x: box.x + box.width * 0.3, y: box.y + box.height * 0.3, width: box.width * 0.4, height: box.height * 0.4 };
  const data = (await page.screenshot({ clip, scale: 'css' })).toString('base64');
  return page.evaluate(async (png) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob());
    const c = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    c.drawImage(image, 0, 0);
    const { data: px } = c.getImageData(0, 0, image.width, image.height);
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += 0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!;
    return (sum * 4) / px.length;
  }, data);
}

test('the picture and the header of a colony follow the hour and the weather', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const sky = await open(page, 'day');
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });

  await sky.show((s) => s.hour > 12 && s.hour < 12.3 && calm(s));
  await expect(reading(page)).toHaveAccessibleName(/^Local hour 12:[01]0, Clear sky\./);
  const noon = await light(page), ink = await reading(page).evaluate((e) => getComputedStyle(e).color);
  await shot('noon');

  await sky.show((s) => s.hour < 0.3 && calm(s));
  await expect(reading(page)).toHaveAccessibleName(/^Local hour 00:[01]0, Clear sky\./);
  const night = await light(page);
  await shot('night');
  expect(noon, 'noon is much brighter than midnight').toBeGreaterThan(1.35 * night);
  // The interface never darkens.
  expect(await reading(page).evaluate((e) => getComputedStyle(e).color)).toBe(ink);

  const storm = await sky.show((s) => s.hour < 1.5 && /storm|blizzard|dry_thunder/.test(s.weather) && s.strength > 0.8);
  await expect(reading(page)).toHaveAttribute('data-weather', storm.weather);
  await shot('storm');
  // Even there the picture is not black, and every building keeps its name and its key.
  expect(await light(page)).toBeGreaterThan(8);

  await reading(page).click();
  const bulletin = page.getByRole('dialog', { name: 'Weather bulletin' });
  await bulletin.getByRole('button', { name: /^Codex/ }).click();
  const codex = page.getByRole('dialog').filter({ hasText: 'Hour and weather of a world' });
  await expect(codex).toBeVisible();
  await shot('codex');
  await page.keyboard.press('Escape');
  await expect(codex).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(bulletin).toHaveCount(0);
  await expect(reading(page)).toBeFocused();
  expect(errors).toEqual([]);
});

test('the same colony crosses sunset, enters a storm and silences only the sky', async ({ page }) => {
  test.setTimeout(180_000);
  const sky = await open(page, 'listen');
  const loops = () => skyTracks(page).then(tracks => tracks.filter(f => !f.startsWith('sky/thunder-')));
  const day = 'sky/temperate-day', night = 'sky/temperate-night';
  await sky.show(s => s.sun.height > 0.3 && calm(s));
  await expect.poll(loops).toEqual([day]);
  await sky.show(s => s.sun.x < 0 && Math.abs(s.sun.height) < 0.06 && calm(s));
  await expect.poll(loops).toEqual([day, night]);
  await sky.show(s => s.sun.height < -0.3 && s.weather === 'thunderstorm' && s.parts.length === 1);
  await expect.poll(loops).toEqual(['sky/rain', night]);
  await page.getByRole('button', { name: 'Audio mixer' }).click();
  await page.getByTestId('audio-slider-ambience').press('Home');
  await expect.poll(() => skyTracks(page)).toEqual([]);
  await page.getByTestId('audio-slider-ambience').press('End');
  await expect.poll(loops).toEqual(['sky/rain', night]);
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('a storm stays in the picture and in the header, and nothing moves', async ({ page }, info) => {
    test.setTimeout(240_000);
    const sky = await open(page, 'still');
    const storm = await sky.show((s) => s.hour < 1.5 && /storm|blizzard|dry_thunder/.test(s.weather) && s.strength > 0.8);
    await expect(reading(page)).toHaveAttribute('data-weather', storm.weather);
    const box = (await page.locator('.planet-canvas canvas').boundingBox())!;
    const still = () => page.screenshot({ clip: { x: box.x + box.width * 0.3, y: box.y + box.height * 0.35, width: 300, height: 200 } });
    await page.waitForTimeout(2500);
    const first = await still();
    await page.waitForTimeout(4600);
    expect((await still()).equals(first)).toBe(true);
    await page.screenshot({ path: info.outputPath('still-storm.jpeg'), type: 'jpeg', quality: 92 });
  });
});

for (const [name, view] of [['desk', { viewport: { width: 1152, height: 720 } }], ['phone', phone]] as const)
  test.describe(name, () => {
    test.use(view);
    test('the longest reading fits in the header in both languages, on a ' + name, async ({ page }, info) => {
      test.setTimeout(240_000);
      const sky = await open(page, name);
      for (const lang of ['en', 'fr'] as const) {
        if (lang === 'fr') {
          await page.getByRole('button', { name: 'Bridge settings' }).click();
          await page.getByRole('radio', { name: 'Français', exact: true }).click();
          await page.keyboard.press('Escape');
        }
        await sky.show((s) => s.hour > 20 && /storm|blizzard|dry_thunder/.test(s.weather));
        await expect(reading(page)).toHaveAccessibleName(lang === 'fr' ? /^Heure locale 2\d:\d0, \S/ : /^Local hour 2\d:\d0, \S/);
        expect(await page.locator('.planet-stage').evaluate(collectClipping)).toEqual([]);
        const box = (await reading(page).boundingBox())!;
        // The far plots begin right under the header: the reading must not make it taller.
        expect((await page.locator('.planet-plaque').boundingBox())!.height).toBeLessThan(49);
        const covered = await page.evaluate(({ x, y, width, height }) =>
          !document.elementFromPoint(x + width / 2, y + height / 2)?.closest('.sky-reading'), box);
        expect(covered).toBe(false);
        await page.screenshot({ path: info.outputPath(`${name}-${lang}.jpeg`), type: 'jpeg', quality: 92 });
      }
    });
  });
