/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** Fresh weather ground at ×1. Take the 26 daylight views before 75 minutes
 * have elapsed. The telescope identifies each wild shore before the flight. */
import { expect, test, type Locator } from '@playwright/test';
import { levelMark, SKY_WEATHERS, term } from '@atg/shared';
import { skyLabels } from '../../client/src/i18n/skyLabels';
import { shot } from './channelSteps';
import { LANGUAGES, VIEWS } from './views';

const shores = Object.entries(SKY_WEATHERS).flatMap(([climate, list]) =>
  list.map(weather => ({ climate, weather })));

for (const [view, options] of [VIEWS[0], VIEWS[2]]) test.describe(view + ' ground weather', () => {
  test.use(options);
  const press = (key: Locator) => view === 'phone' ? key.tap() : key.click();
  for (const lang of LANGUAGES) for (const [i, { climate, weather }] of shores.entries()) {
    test(`${lang} ${climate} ${weather}`, async ({ page }, info) => {
      test.setTimeout(180_000);
      const target = 'Maris ' + (i + 1), fr = lang === 'fr';
      const tag = [view, lang, climate, weather].join('-');
      const word = skyLabels[lang].weather[weather];
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => {
        if (m.type() === 'error' && /shader|WebGL|GL_INVALID|program log/i.test(m.text())) errors.push(m.text());
      });
      await page.goto('/');
      await press(page.getByLabel('E-mail', { exact: true }));
      await page.keyboard.type('ground-' + climate + '-' + weather + '@atg.local');
      await page.keyboard.press('Tab');
      await page.keyboard.type('OrbitStage-47');
      await page.keyboard.press('Enter');
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      const settings = page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ });
      await expect(nav).toBeVisible({ timeout: 60_000 });
      await press(settings);
      await press(page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true }));
      await expect(nav).toHaveAccessibleName(fr ? 'Navigation principale' : 'Main');
      await page.keyboard.press('Escape');

      if (climate === 'poison') {
        const index = page.getByRole('combobox', { name: fr ? 'Contacts galactiques' : 'Galaxy contact index' });
        await expect(index.getByRole('option', { name: target, exact: true })).toHaveCount(1, { timeout: 40_000 });
        const steps = (await index.getByRole('option').allTextContents()).findIndex(label => label.trim() === target);
        expect(steps).toBeGreaterThan(0);
        await index.click();
        await page.keyboard.press('Home');
        for (let n = 0; n < steps; n++) await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        const card = page.getByRole('complementary', { name: target, exact: true });
        const name = fr ? 'Bulletin météo' : 'Weather bulletin';
        await press(card.getByRole('button', { name, exact: true }));
        const panel = page.getByRole('dialog', { name, exact: true });
        await expect(panel).toContainText(target);
        await expect(panel.locator('.sky-now b')).toHaveText(word, { timeout: 30_000 });
        await page.keyboard.press('Escape');
        await expect(panel).toHaveCount(0);
        await press(nav.getByRole('button', { name: fr ? 'Défense' : 'Defense', exact: true }));
        await press(page.getByRole('button', { name: fr ? /^Combats/ : /^Battles/ }).first());
        const watch = page.locator('.fleet-optics');
        await expect(watch).toHaveAttribute('data-theater', 'hover', { timeout: 45_000 });
        await expect(watch.locator('.fleet-optics-range')).toHaveText((fr ? 'Survol' : 'Hover') + '· ' + target);
        await press(page.getByRole('button', { name: fr ? 'Agrandir le moniteur' : 'Enlarge monitor' }));
        await expect(page.getByRole('dialog')).toBeVisible();
        await expect(watch.locator('canvas')).toBeVisible();
        await expect(watch.locator('.fleet-optics-plan')).toHaveAttribute('data-survey', 'masked');
        await page.waitForTimeout(2500);
        await expect(watch.locator('.fleet-optics-off')).toHaveCount(0);
        await shot(page, info, tag);
      } else {
        const worlds = nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true });
        const visit = async () => {
          await press(worlds.getByRole('button', { name: target, exact: true }));
          await expect(page.locator('.planet-scene')).toHaveAttribute('data-climate', climate, { timeout: 30_000 });
          await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
          const key = page.locator('button.sky-reading');
          await expect(key).toHaveAttribute('data-weather', weather, { timeout: 30_000 });
          await expect(key.locator('small')).toHaveText(word);
          await page.waitForTimeout(2000);
        };
        await visit();
        await shot(page, info, tag);

        if (weather === 'thunderstorm') {
          // Leave, reduce motion at the bridge, then look at the same wet roofs
          // and inspect the bent plants under the glass.
          await press(nav.getByRole('button', { name: fr ? 'Galaxie' : 'Galaxy', exact: true }));
          await expect(page.locator('.planet-scene')).toHaveCount(0);
          await press(settings);
          const choices = page.getByRole('group', { name: fr ? 'Animations' : 'Motion', exact: true });
          await press(choices.getByRole('radio', { name: fr ? 'Réduire' : 'Reduce', exact: true }));
          await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
          await page.keyboard.press('Escape');
          await visit();
          await shot(page, info, tag + '-return');
          const farm = term(lang, 'farm') + ' ' + levelMark(lang, 2);
          const tile = new RegExp('^' + (fr ? 'Case' : 'Tile') + ' \\d+ — ' + farm, 'i');
          await page.getByRole('button', { name: tile }).press('Enter');
          const site = page.getByRole('region', { name: fr ? 'Réglages du bâtiment' : 'Building settings' });
          await press(site.getByRole('button', { name: fr ? 'Inspecter le site' : 'Inspect site' }));
          const close = page.locator('.work-monitor[role=dialog]');
          await expect(close.locator('.work-frame')).toHaveAttribute('data-signal', 'on', { timeout: 40_000 });
          await expect(close).toHaveAttribute('data-motion', 'hold');
          await page.waitForTimeout(2500);
          await shot(page, info, tag + '-farm');
          // The still sky is entitled to one new reading on a minute boundary.
          // Compare within a single minute, including the time to take both shots.
          const canvas = close.locator('canvas');
          await page.mouse.move(2, 2);
          // The browser may repaint the fractional edge of the frame: read inside it.
          const { x, y, width, height } = (await canvas.boundingBox())!;
          const inside = () => page.screenshot({ clip: { x: x + 4, y: y + 4, width: width - 8, height: height - 8 } });
          const minute = () => Math.floor(Date.now() / 60_000);
          const start = minute();
          let held = await inside();
          await page.waitForTimeout(1500);
          let next = await inside();
          if (start !== minute()) {
            held = await inside();
            await page.waitForTimeout(1500);
            next = await inside();
          }
          expect(held.equals(next)).toBe(true);
        }
      }
      expect(errors).toEqual([]);
    });
  }
});
