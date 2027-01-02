/** @spec docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
/** @verifies docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
/** Fresh migrated universe, real media and real time. Each visit creates its
 * own Industrialist. Missing releases stay absent from both entry points. */
import { existsSync } from 'node:fs';
import { expect as check, test, type Locator } from '@playwright/test';
import { filmLabels } from '../../client/src/i18n/filmLabels';
import { bridgeNav } from '../../client/src/access/instrument';

const expect = check.configure({ timeout: 30_000 });
// The published sheets determine which steps must be possible.
const released = existsSync(new URL('../../client/src/film/silence.json', import.meta.url));
const own = existsSync(new URL('../../client/src/film/industrialist.json', import.meta.url));
const views = {
  wide: { width: 1440, height: 900 },
  small: { width: 1152, height: 720 },
  phone: { width: 862, height: 390 },
};

for (const view of ['wide', 'small', 'phone'] as const) {
  for (const lang of ['en', 'fr'] as const) test.describe(view + ' ' + lang, () => {
    const phone = view === 'phone', viewport = views[view];
    test.use({ viewport, locale: lang, hasTouch: phone, isMobile: false, actionTimeout: 40_000 });
    test('opening films, first world and Credits', async ({ page }, info) => {
      test.setTimeout(420_000);
      const words = filmLabels[lang];
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const press = (key: Locator) => phone ? key.tap() : key.click();
      const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css' });
      const layer = page.locator('.film-screen');
      const movie = layer.locator('video');
      const picture = layer.locator('.film-picture');
      const entry = page.locator('.ls-auth__story .film-key');
      const enter = async (label: string, value: string) => {
        await press(page.getByLabel(label, { exact: true }));
        await page.keyboard.type(value);
      };
      const measure = async (name: string) => {
        await expect(layer.locator('.film-caption')).toHaveText(/\S/);
        await press(picture);
        await expect(layer.locator('.film-keys')).toHaveAttribute('data-hidden', 'false');
        const sizes = await layer.evaluate(async root => {
          await document.fonts.ready;
          const box = (el: Element) => {
            const { x, y, width, height, bottom, right } = el.getBoundingClientRect();
            return { x, y, width, height, bottom, right };
          };
          const caption = root.querySelector('.film-caption')!;
          const style = getComputedStyle(caption);
          const playback = root.querySelector('video')!.getVideoPlaybackQuality();
          return { width: innerWidth, height: innerHeight, picture: box(root.querySelector('.film-picture')!),
            frames: playback.totalVideoFrames, dropped: playback.droppedVideoFrames,
            keys: [...root.querySelectorAll('.film-keys button')].map(box), caption: box(caption),
            lines: Math.round((caption.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom))
              / parseFloat(style.lineHeight)) };
        });
        await info.attach(name + '.json', { body: JSON.stringify(sizes, null, 2), contentType: 'application/json' });
        await shot(name);
        expect(sizes.width).toBe(viewport.width);
        expect(sizes.picture.width).toBeCloseTo(Math.min(sizes.width, sizes.height * 4 / 3), 0);
        expect(sizes.picture.height).toBeCloseTo(Math.min(sizes.height, sizes.width * 3 / 4), 0);
        expect(sizes.keys).toHaveLength(3);
        expect(sizes.lines).toBeGreaterThan(0);
        expect(sizes.lines).toBeLessThanOrEqual(2);
        expect(sizes.caption.bottom).toBeLessThanOrEqual(sizes.height);
        for (const [index, key] of sizes.keys.entries()) {
          expect(key.width).toBeGreaterThanOrEqual(44);
          expect(key.height).toBeGreaterThanOrEqual(44);
          expect(key.x).toBeGreaterThanOrEqual(index ? sizes.keys[index - 1]!.right : 0);
          expect(key.right).toBeLessThanOrEqual(sizes.width);
          expect(key.y).toBeGreaterThanOrEqual(0);
          expect(key.bottom).toBeLessThan(sizes.caption.y);
        }
      };
      await page.goto('/');
      const email = 'relay-' + view + '-' + lang + '-' + Date.now() + '@atg.local';
      await enter('E-mail', email);
      await shot('01-sign-in');
      await expect(entry).toHaveCount(Number(released));
      if (released) {
        await expect(entry).toHaveAccessibleName(words.silence);
        await press(entry);
        await expect(movie).toHaveAttribute('src', '/film/silence-' + lang + '.mp4');
        await expect(picture).toHaveAttribute('data-tube', 'true');
        await measure('02-tube');
        await page.keyboard.press('Space');
        await expect(movie).toHaveJSProperty('paused', true);
        await press(button(words.sound));
        await expect(movie).toHaveJSProperty('muted', true);
        await press(button(words.subtitles));
        await expect(layer.locator('.film-caption')).toHaveCount(0);
        await press(button(words.skip));
        await expect(entry).toBeFocused();
        await expect(page.getByLabel('E-mail')).toHaveValue(email);
        await press(page.locator('.atg-signal'));
        await press(entry);
        await expect(picture).toHaveAttribute('data-tube', 'false');
        await measure('03-direct');
        await expect(layer.locator('.film-keys')).toHaveAttribute('data-hidden', 'true');
        await shot('04-film');
        await expect(button(words.awaken)).toBeVisible({ timeout: 200_000 });
        await shot('05-title');
        await press(button(words.awaken));
      } else {
        await press(button('No account? Awaken a new Sovereign'));
      }
      await expect(page.getByLabel('E-mail')).toHaveValue(email);
      await enter('Password', 'Relay passage 47');
      await enter('Sovereign name', 'Orin');
      await press(button('Awaken'));
      await expect(page.locator('.ls-ribbon')).toBeVisible({ timeout: 45_000 });
      await expect(layer).toHaveCount(Number(own));
      if (own) {
        await expect(movie).toHaveAttribute('src', '/film/industrialist-' + lang + '.mp4');
        await shot('06-politics');
        await page.keyboard.press('Escape');
      } else {
        const nav = page.getByRole('navigation', { name: 'Main', exact: true });
        await press(nav.getByRole('group', { name: bridgeNav.en.planets, exact: true }).getByRole('button').first());
      }
      await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
      await shot('07-first-world');
      await press(button('Bridge settings'));
      if (lang === 'fr') await press(page.getByRole('radio', { name: 'Français', exact: true }));
      await press(page.locator('.ots-credits'));
      const replays = page.locator('.credits-glass .film-key');
      await expect(page.locator('.credits-glass')).toBeVisible();
      await expect(replays).toHaveCount(Number(released) + Number(own));
      await shot('08-credits');
      for (const id of [...(released ? ['silence'] : []), ...(own ? ['industrialist'] : [])]) {
        const replay = id === 'silence' ? replays.first() : replays.last();
        await press(replay);
        await expect(movie).toHaveAttribute('src', '/film/' + id + '-' + lang + '.mp4');
        await expect(layer.locator('.film-caption')).toHaveText(/\S/);
        await page.keyboard.press('Escape');
        await expect(replay).toBeFocused();
      }
      expect(errors).toEqual([]);
    });
  });
}
