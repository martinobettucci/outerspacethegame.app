/** @spec docs/BACKLOG.md#O1-64 | docs/DESIGN_SYSTEM_APP.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-64 | docs/DESIGN_SYSTEM_APP.md §14.96 */
/** The course review covers neither the message of the chart nor a key of its camera. */
import { devices, expect, test, type Locator } from '@playwright/test';
import { registerSovereign, shot } from './lib.js';
import { speak } from './frenchTour.js';

const { defaultBrowserType: _, ...landscape } = devices['Pixel 7 landscape'];
const { defaultBrowserType: __, ...portrait } = devices['Pixel 7'];
type Box = { x: number; y: number; width: number; height: number };

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
  * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
const box = async (locator: Locator) => {
  await expect(locator).toBeVisible();
  return (await locator.boundingBox())!;
};

for (const [size, use] of [
  ['1440', { viewport: { width: 1440, height: 900 } }],
  ['1152', { viewport: { width: 1152, height: 720 } }],
  ['phone portrait', portrait],
  ['phone landscape', landscape],
] as const)
  for (const lang of ['en', 'fr'] as const)
    test.describe(`${size} ${lang}`, () => {
      test.use(use);
      test('the review leaves the message and the camera keys in sight', async ({ page }) => {
        test.setTimeout(240_000);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await registerSovereign(page, `sheet-${size.replace(' ', '-')}-${lang}-${Date.now()}@test.local`, 'Orin');
        if (lang === 'fr') {
          await speak(page, 'fr');
          await page.keyboard.press('Escape');
        }
        const contacts = page.locator('.galaxy-contact-index select');
        await expect(contacts).toBeVisible({ timeout: 45_000 });
        const { ships } = await (await page.request.get('/api/fleet')).json();
        await contacts.selectOption('ship:' + ships.find((s: { hullCategory: string }) => s.hullCategory === 'cargo').id);
        await page.getByRole('button', { name: /^(Send ship|Envoyer le vaisseau)$/ }).click();
        // The first world offered. The message of the order stays a few seconds.
        const world = await contacts.locator('option[value^="body:"]').first().getAttribute('value');
        await contacts.selectOption(world!);
        const sheet = page.locator('.course-slip');
        await expect(sheet).toBeVisible();

        const parts = {
          message: page.locator('.galaxy-notice'),
          zoom: page.locator('.galaxy-scene .galaxy-zoom'),
          camera: page.locator('.galaxy-scene .bearing-controls'),
        };
        const sheetBox = await box(sheet);
        const chart = await box(page.getByTestId('galaxy-canvas'));
        const boxes: [string, Box][] = [];
        for (const [name, part] of Object.entries(parts)) boxes.push([name, await box(part)]);
        await shot(page, `course-sheet-${size.replace(' ', '-')}-${lang}`);
        for (const [i, [name, here]] of boxes.entries()) {
          expect(overlap(here, sheetBox), `${name} under the sheet`).toBe(0);
          expect(here.x, `${name} left of the chart`).toBeGreaterThanOrEqual(chart.x);
          expect(here.y, `${name} above the chart`).toBeGreaterThanOrEqual(chart.y);
          for (const [other, there] of boxes.slice(i + 1))
            expect(overlap(here, there), `${name} on ${other}`).toBe(0);
        }
      });
    });
