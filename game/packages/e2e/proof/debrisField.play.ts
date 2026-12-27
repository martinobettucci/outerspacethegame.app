/** @spec docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §§4, 22 | docs/FLIGHT.md §§13, 15, 22 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/ANIMATION.md §17 | docs/MANUAL_PLAN.md §10.82 */
/** @verifies docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §§4, 22 | docs/FLIGHT.md §§13, 15, 22 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/ANIMATION.md §17 | docs/MANUAL_PLAN.md §10.82 */
/** Played from the home page: read the rule, find the field on the orbit and the one in deep space, then collect it.
 * Prepare the database once with `prepareCareer.ts debris`, at the same TIME_SCALE. */
import { devices, expect, test, type Locator } from '@playwright/test';
import { ITEMS } from '@atg/shared';
import { debrisLabels } from '../../client/src/i18n/debrisLabels.js';
import { wheelTo } from './wheelTo';
import { openTab } from './shipTabs';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const words = {
  en: {
    codex: 'Codex', flight: /Flight & settlement/, field: /marks a debris field/, salvage: /^Select a debris field/,
    index: 'Galaxy contact index', watch: 'Recovery watch', close: 'Close recovery watch', signal: 'Debris ', debris: /^Debris/,
    nearer: 'Zoom in', farther: 'Zoom out', review: 'Review course', launch: 'Launch', plotted: 'Course plotted.',
  },
  fr: {
    codex: 'Codex', flight: /Tour de contrôle/, field: /signale un champ de débris/, salvage: /^Sélectionnez un champ de débris/,
    index: 'Contacts galactiques', watch: 'Veille de récupération', close: 'Fermer la veille de récupération', signal: 'Débris ', debris: /^Débris/,
    nearer: 'Zoomer', farther: 'Dézoomer', review: 'Vérifier la route', launch: 'Lancer', plotted: 'Route tracée.',
  },
};
const zemi = 'exchange-176@atg.local',
  tove = 'debris-67@atg.local';
/** Tonnage laid by the prepared career. It only thins out with time, and no
 * two fields are closer than a factor of two. */
const cargo = { [zemi]: { orbit: 120, deep: 60 }, [tove]: { orbit: 240, deep: 480 } };

for (const [name, lang, email, use] of [
  ['small-fr', 'fr', zemi, { viewport: { width: 1152, height: 720 } }],
  ['desktop-fr', 'fr', tove, { viewport: { width: 1440, height: 900 } }],
  ['phone-fr', 'fr', tove, phone],
  ['phone-en', 'en', tove, phone],
  ['desktop-en', 'en', zemi, { viewport: { width: 1440, height: 900 } }],
] as const)
  test.describe(name, () => {
    test.use(use);
    test('find debris on an orbit and in deep space, then send a ship', async ({ page }, info) => {
      test.setTimeout(620_000);
      const w = words[lang],
        say = debrisLabels[lang];
      const finger = name.startsWith('phone'),
        equipped = email === zemi,
        laid = cargo[email]!;
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const press = (at: Locator) => (finger ? at.tap() : at.click());
      const button = (label: string | RegExp) =>
        page.getByRole('button', { name: label, exact: typeof label === 'string' });
      const shot = async (label: string) => {
        await page.waitForTimeout(800);
        await page.screenshot({ path: info.outputPath(label + '.jpeg'), type: 'jpeg', quality: 92 });
      };

      await page.goto('/');
      await press(page.getByLabel('E-mail', { exact: true }));
      await page.keyboard.type(email);
      await page.keyboard.press('Tab');
      await page.keyboard.type('OrbitStage-47');
      await page.keyboard.press('Enter');
      await expect(page.locator('.galaxy-label').first()).toBeVisible({ timeout: 60_000 });
      await press(button(/^(Bridge settings|Réglages de passerelle)$/));
      await press(page.getByRole('radio', { name: lang === 'fr' ? 'Français' : 'English', exact: true }));
      await page.keyboard.press('Escape');

      /** A long chapter: wide turns of the wheel first, then the fine approach. */
      const read = async (at: Locator) => {
        const { width, height } = page.viewportSize()!;
        await page.mouse.move(width / 2, height / 2);
        for (let i = 0; i < 60 && (await at.boundingBox())!.y > height; i++) {
          await page.mouse.wheel(0, height * 0.8);
          await page.waitForTimeout(60);
        }
        await wheelTo(at);
      };

      // The rule, as the Codex gives it.
      await press(button(w.codex));
      await press(button(w.flight).first());
      await read(page.getByText(w.field));
      await shot('0-codex-field');
      await read(page.getByText(w.salvage));
      await expect(page.getByText(w.salvage)).toContainText(String(ITEMS.junk_collector.producerMinLevel));
      await shot('1-codex-order');
      await page.keyboard.press('Escape');

      const index = page.getByRole('combobox', { name: w.index });
      const card = page.getByRole('complementary', { name: w.watch });
      const zoom = page.locator('.hw-zoom-value');
      await expect(index.getByRole('option', { name: w.debris }).first()).toBeAttached();
      /** Pick a contact with the arrow keys alone, and give its short code. */
      const find = async (tonnes: number) => {
        const lines = await index.getByRole('option').allInnerTexts();
        const mass = (line: string) => (w.debris.test(line) ? Number(/([\d.,]+) T/.exec(line)?.[1]?.replace(',', '.')) : Infinity);
        const at = lines.findIndex((line) => mass(line) <= tonnes && mass(line) > tonnes * 0.55);
        expect(at, lines.join('\n')).toBeGreaterThan(0);
        // Picking the current entry again changes nothing, so the card closes first.
        if (await card.isVisible()) await press(card.getByRole('button', { name: w.close }));
        await expect(card).toHaveCount(0);
        await press(index);
        await page.keyboard.press('Home');
        for (let i = 0; i < at; i++) await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        const code = lines[at]!.split(' · ').pop()!.trim();
        await expect(card.locator('.watch-ident')).toContainText(code);
        return code;
      };
      /** Close the card, then find the field again on the chart itself. */
      const point = async (code: string) => {
        await press(card.getByRole('button', { name: w.close }));
        await expect(card).toHaveCount(0);
        await page.waitForTimeout(400);
        const mark = (await page.getByRole('img', { name: w.signal + code, exact: true }).boundingBox())!;
        const chart = page.getByLabel(/^(Interactive galaxy map|Carte interactive de la galaxie)/).first();
        const frame = (await chart.boundingBox())!;
        const position = { x: mark.x + mark.width / 2 - frame.x, y: mark.y + mark.height / 2 - frame.y };
        await (finger ? chart.tap({ position }) : chart.click({ position }));
        await expect(card.locator('.watch-ident')).toContainText(code);
      };

      for (const place of ['orbit', 'deep'] as const) {
        const code = await find(laid[place]);
        await expect(card).toContainText(say.collector);
        await expect(card).toContainText(lang === 'fr' ? /−[\d,]+ PV\/j/ : /−[\d.]+ HP\/d/);
        if (equipped) await expect(card).not.toContainText(say.noCollector);
        else {
          await expect(card).toContainText(say.noCollector);
          await expect(card).toContainText(say.where(ITEMS.junk_collector.producerMinLevel));
        }
        await shot(`2-${place}`);
        await point(code);
        for (let i = 0; i < 4; i++) await press(button(w.nearer).first());
        await find(laid[place]);
        await shot(`3-${place}-near-${(await zoom.innerText()).replace(/[^\d.,]/g, '')}`);
        await point(code);
        for (let i = 0; i < 9; i++) await press(button(w.farther).first());
        await find(laid[place]);
        await shot(`4-${place}-far-${(await zoom.innerText()).replace(/[^\d.,]/g, '')}`);
        await point(code);
        for (let i = 0; i < 5; i++) await press(button(w.nearer).first());
      }

      await find(laid.deep);
      const send = card.getByRole('button', { name: say.send });
      await wheelTo(send);
      await press(send);
      const first = card.locator('.watch-fleet li button').first();
      await wheelTo(first);
      await expect(first).toContainText(equipped ? say.fitted : say.unfitted);
      await shot('5-ships');
      if (!equipped) {
        expect(errors).toEqual([]);
        return;
      }
      await press(first);
      const review = page.getByRole('dialog', { name: w.review });
      await expect(review).toBeVisible();
      await shot('6-course');
      if (lang === 'fr') {
        await page.keyboard.press('Escape');
        await expect(review).toHaveCount(0);
        expect(errors).toEqual([]);
        return;
      }
      await expect(button(w.launch)).toBeEnabled();
      await press(button(w.launch));
      await expect(page.locator('.galaxy-notice')).toContainText(w.plotted);
      await shot('7-outbound');
      const scoop = page.getByRole('button', { name: 'Collect junk', exact: true, includeHidden: true });
      await expect(scoop).toBeAttached({ timeout: 340_000 });
      await openTab(page, 'Systems', { press: finger ? 'tap' : 'click' });
      await expect(scoop).toBeVisible();
      await wheelTo(scoop);
      await shot('8-on-site');
      await press(scoop);
      await expect(page.locator('.galaxy-notice')).toContainText('Scoop complete');
      await shot('9-collected');
      expect(errors).toEqual([]);
    });
  });
