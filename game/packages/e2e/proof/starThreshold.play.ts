/** @spec docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §2.1 | docs/DESIGN_SYSTEM_APP.md | docs/MANUAL_PLAN.md §10.96 */
/** @verifies docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §2.1 | docs/DESIGN_SYSTEM_APP.md | docs/MANUAL_PLAN.md §10.96 */
/** Played from the home page: read that the sun is unstable, without any figure
 * of its own, then read the rule in the Codex.
 * Prepare the database once with `prepareCareer.ts flare`, at the same TIME_SCALE. */
import { devices, expect, test } from '@playwright/test';
import { STAR_FLARE_MAX_FRACTION, STAR_FLARE_MIN_FRACTION } from '@atg/shared';
import { wheelTo } from './wheelTo';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const low = STAR_FLARE_MIN_FRACTION * 100, high = STAR_FLARE_MAX_FRACTION * 100;
const words = {
  en: {
    unstable: 'UNSTABLE — the star is flaring. Evacuate.', close: 'Close contact', codex: 'Codex',
    flight: /Flight & settlement/, rule: /reports it as unstable/, range: `between ${low}% and ${high}%`,
  },
  fr: {
    unstable: 'INSTABLE — l’étoile est en éruption. Évacuez.', close: 'Fermer le contact', codex: 'Codex',
    flight: /Tour de contrôle/, rule: /la signale instable/, range: `entre ${low}\u00a0% et ${high}\u00a0%`,
  },
};
const views = [
  ['desktop', { viewport: { width: 1440, height: 900 } }],
  ['small', { viewport: { width: 1152, height: 720 } }],
  ['phone', phone],
] as const;

for (const [view, use] of views)
  for (const lang of ['en', 'fr'] as const)
    test.describe(`${view}-${lang}`, () => {
      test.use(use);
      test('a flaring sun is called unstable and gives no figure away', async ({ page }, info) => {
        const w = words[lang], fr = lang === 'fr';
        const errors: string[] = [], replies: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => {
          if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
        });
        // Read only: what the server said to this captain while playing.
        page.on('response', async (r) => {
          if (r.url().includes('/api/')) replies.push(await r.text().catch(() => ''));
        });
        const key = (value: string) => page.keyboard.press(value);
        const button = (name: string | RegExp) =>
          page.getByRole('button', { name, exact: typeof name === 'string' });
        const shot = (name: string) => page.screenshot({
          path: info.outputPath(`${name}-${view}-${lang}.jpeg`), quality: 90, type: 'jpeg',
        });

        await page.goto('/');
        await page.getByLabel('E-mail', { exact: true }).click();
        await page.keyboard.type('exchange-176@atg.local');
        await key('Tab');
        await page.keyboard.type('OrbitStage-47');
        await key('Enter');
        await page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ }).waitFor();
        if (fr) {
          await button('Bridge settings').click();
          await page.getByRole('radio', { name: 'Français', exact: true }).click();
          await key('Escape');
        }

        const sun = page.locator('.galaxy-label[data-body=star]').filter({ hasText: 'Ryne Alpha' }).first();
        await sun.click();
        const warning = page.getByText(w.unstable, { exact: true });
        await expect(warning).toBeVisible();
        // A scaled phone layout measures a whole element as 0.9999996.
        await expect(warning).toBeInViewport({ ratio: 0.99 });
        expect(await warning.innerText()).not.toMatch(/\d/);
        await page.waitForTimeout(1000);
        await shot('01-unstable');

        await button(w.close).click();
        await button(w.codex).click();
        await button(w.flight).click();
        const rule = page.getByText(w.rule);
        // The chapter is long and the phone panel short: turn the wheel until the
        // whole rule sits in the middle, closer than wheelTo's own margin.
        // The phone view lays the page out wider than the screen and scales it, so
        // the height the reading must be centred in is the page's own.
        const height = await page.evaluate(() => window.innerHeight);
        for (let turn = 0; turn < 80; turn++) {
          const box = (await rule.boundingBox())!;
          const away = box.y + box.height / 2 - height / 2;
          if (Math.abs(away) < 12) break;
          await page.mouse.move(box.x + box.width / 2, height / 2);
          await page.mouse.wheel(0, Math.max(-900, Math.min(900, away)));
          await page.waitForTimeout(200);
        }
        // wheelTo aims at the middle of the screen, which on the scaled phone view
        // sits under the manual's header: there the turns above are enough.
        if (view !== 'phone') await wheelTo(rule);
        await expect(rule).toBeInViewport({ ratio: 0.99 });
        await expect(rule).toContainText(w.range);
        await shot('02-codex');

        const said = replies.join('\n');
        expect(said).toContain('"flaring":true');
        expect(said).not.toMatch(/star_?(flare|fuel_?(stock|initial))|flareFraction|fuelStock|threshold/i);
        expect(errors).toEqual([]);
      });
    });
