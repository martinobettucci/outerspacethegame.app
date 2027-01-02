/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128
 * @verifies docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 | docs/MANUAL_PLAN.md §10.110 */
import { devices, expect, test, type Page } from '@playwright/test';
import { speak, tour, type Lang } from './frenchTour';
import { CAPTURES } from './lib.js';

/**
 * The seeded sovereign walks every station from the home page, pointer and keys
 * only. Every text a screen shows or names is read: French writes no point
 * between two digits, English no decimal comma.
 */
const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const views = {
  bridge: { viewport: { width: 1440, height: 900 } },
  laptop: { viewport: { width: 1152, height: 720 } },
  phone,
};
const wrong: Record<Lang, string> = {
  // A version (1.2.3) is not a figure.
  fr: '(?<![\\d.])\\d+\\.\\d+(?![\\d.])',
  // A thousands group has three digits, a decimal part does not.
  en: '(?<![\\d,])\\d+,(\\d{1,2}|\\d{4,})(?![\\d,])',
};

const read = (page: Page, pattern: string) =>
  page.evaluate((source) => {
    const texts = [document.body.innerText];
    for (const node of document.querySelectorAll('option, svg text')) texts.push(node.textContent ?? '');
    for (const name of ['aria-label', 'title', 'aria-valuetext', 'aria-description', 'placeholder', 'alt'])
      for (const node of document.querySelectorAll('[' + name + ']')) texts.push(node.getAttribute(name) ?? '');
    const found: string[] = [];
    for (const text of texts)
      for (const line of text.split('\n')) if (new RegExp(source).test(line)) found.push(line.trim().slice(0, 120));
    return found;
  }, pattern);

for (const [name, use] of Object.entries(views)) {
  test.describe(name, () => {
    test.use(use);
    for (const lang of ['fr', 'en'] as const) {
      test(`every station writes its figures in ${lang === 'fr' ? 'French' : 'English'}`, async ({ page }) => {
        test.setTimeout(900_000);
        const broken: string[] = [];
        page.on('pageerror', (e) => broken.push(e.message));
        await page.goto('/');
        await page.getByLabel('E-mail').fill('demo@atg.local');
        await page.getByLabel('Password', { exact: true }).fill('demo-password-1');
        await page.getByLabel('Password', { exact: true }).press('Enter');
        await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 30_000 });
        await speak(page, lang);
        await page.keyboard.press('Escape');

        const left = new Map<string, string>();
        const taken = new Set<string>();
        let stations = 0;
        await tour(page, lang, async (station) => {
          stations++;
          for (const line of await read(page, wrong[lang])) if (!left.has(line)) left.set(line, station);
          // One picture of each station and of each of its first instruments.
          const kind = station.replace(/ (dossier|instrument)? ?\d+/g, ' $1').trim().replace(/\s+/g, '-');
          if (taken.has(kind)) return;
          taken.add(kind);
          await page.screenshot({ path: `${CAPTURES}O1.74-${name}-${lang}-${kind}.jpg`, type: 'jpeg', quality: 70 });
        });
        console.log(`${name} ${lang}: ${stations} views read, ${taken.size} pictured, ${left.size} wrong figures`);
        expect([...left].map(([line, station]) => station + ' · ' + line)).toEqual([]);
        expect(broken).toEqual([]);
      });
    }
  });
}
