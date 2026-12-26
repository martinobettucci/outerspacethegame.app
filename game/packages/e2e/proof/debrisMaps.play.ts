/** @spec docs/BACKLOG.md#O1-75 | docs/DAT.md §14.113 | docs/DESIGN_SYSTEM_APP.md §14.130 */
/** @verifies docs/BACKLOG.md#O1-75 | docs/DAT.md §14.113 | docs/DESIGN_SYSTEM_APP.md §14.130 */
/** Played from the home page: take one field of each family that the
 * captain sees, look at it from the usual distance, then from as close as the
 * chart allows. Prepare the database once with `prepareCareer.ts debris`, at the
 * same TIME_SCALE. The families follow the field identifiers, so one career may
 * miss a family: ATG_DEBRIS_FAMILIES (comma separated) asks a second one for it. */
import { devices, expect, test, type Locator } from '@playwright/test';
import { debrisLabels } from '../../client/src/i18n/debrisLabels.js';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const words = {
  en: { index: 'Galaxy contact index', watch: 'Recovery watch', close: 'Close recovery watch', signal: 'Debris ', debris: /^Debris/, nearer: 'Zoom in', farther: 'Zoom out' },
  fr: { index: 'Contacts galactiques', watch: 'Veille de récupération', close: 'Fermer la veille de récupération', signal: 'Débris ', debris: /^Débris/, nearer: 'Zoomer', farther: 'Dézoomer' },
};
/** The painted pictures that each family puts on the chart. */
const painted: Record<string, string[]> = {
  hull: ['torn-plating'],
  cargo: ['scratched-corrugated-steel'],
  engine: ['burnt-nozzle'],
  solar: ['solar-cells'],
  slag: ['cooled-slag', 'torn-plating'],
};
const wanted = process.env.ATG_DEBRIS_FAMILIES?.split(',') ?? Object.keys(painted);

for (const [name, lang, use] of [
  ['desktop-fr', 'fr', { viewport: { width: 1440, height: 900 } }],
  ['small-en', 'en', { viewport: { width: 1152, height: 720 } }],
  ['phone-fr', 'fr', phone],
] as const)
  test.describe(name, () => {
    test.use(use);
    test('every debris family, far and near', async ({ page }, info) => {
      test.setTimeout(600_000);
      const w = words[lang],
        say = debrisLabels[lang];
      const errors: string[] = [];
      const fetched = new Set<string>();
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('response', (r) => {
        const map = /\/generated\/debris\/([a-z-]+?)(?:-normal|-height)?\.webp/.exec(r.url())?.[1];
        if (map && r.ok()) fetched.add(map);
      });
      const button = (label: string) => page.getByRole('button', { name: label, exact: true });

      await page.goto('/');
      await page.getByLabel('E-mail', { exact: true }).click();
      await page.keyboard.type('debris-67@atg.local');
      await page.keyboard.press('Tab');
      await page.keyboard.type('OrbitStage-47');
      await page.keyboard.press('Enter');
      await expect(page.locator('.galaxy-label').first()).toBeVisible({ timeout: 60_000 });
      await page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }).click();
      await page.getByRole('radio', { name: lang === 'fr' ? 'Français' : 'English', exact: true }).click();
      await page.keyboard.press('Escape');

      const index = page.getByRole('combobox', { name: w.index });
      const card = page.getByRole('complementary', { name: w.watch });
      const zoom = page.locator('.hw-zoom-value');
      await expect(index.getByRole('option', { name: w.debris }).first()).toBeAttached();
      const lines = await index.getByRole('option').allInnerTexts();
      const tonnage = (line: string) => Number(/([\d.]+) T/.exec(line)?.[1]);
      const contacts = lines
        .map((line, at) => ({ line, at }))
        .filter(({ line }) => w.debris.test(line))
        .sort((a, b) => tonnage(b.line) - tonnage(a.line));
      expect(contacts.length).toBeGreaterThan(0);

      const close = async () => {
        if (await card.isVisible()) await card.getByRole('button', { name: w.close }).click();
        await expect(card).toHaveCount(0);
      };
      /** Picking a contact with the arrow keys also brings it to the middle. */
      const pick = async (at: number, code: string) => {
        await close();
        await index.click();
        await page.keyboard.press('Home');
        for (let i = 0; i < at; i++) await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await expect(card.locator('.watch-ident')).toContainText(code);
      };
      const mark = async (code: string) => (await page.getByRole('img', { name: w.signal + code, exact: true }).boundingBox())!;
      const nearest = async (to: string) => {
        for (let i = 0; i < 16; i++) {
          const before = await zoom.innerText();
          if (!(await button(to).first().isEnabled())) break;
          await button(to).first().click();
          await page.waitForTimeout(150);
          if ((await zoom.innerText()) === before) break;
        }
      };

      const seen: string[] = [],
        done = new Set<string>();
      for (const { line, at } of contacts) {
        const code = line.split(' · ').pop()!.trim();
        await pick(at, code);
        const title = await card.locator('.watch-ident b').innerText();
        const family = Object.entries(say.families).find(([, said]) => said.toLowerCase() === title.toLowerCase())?.[0];
        expect(family, title).toBeTruthy();
        if (done.has(family!) || !wanted.includes(family!)) continue;
        done.add(family!);
        const label = family!;
        seen.push(`${label} ${tonnage(line)} T`);
        await page.screenshot({ path: info.outputPath(`card-${label}.jpeg`), type: 'jpeg', quality: 90 });
        await close();
        await page.waitForTimeout(1500);
        await page.screenshot({ path: info.outputPath(`normal-${label}.jpeg`), type: 'jpeg', quality: 92 });

        await pick(at, code);
        await nearest(w.nearer);
        await pick(at, code);
        await close();
        await page.waitForTimeout(1500);
        const box = await mark(code),
          { width, height } = page.viewportSize()!,
          side = Math.min(440, height);
        const inside = (value: number, size: number) => Math.round(Math.max(0, Math.min(size - side, value - side / 2)));
        await page.screenshot({
          path: info.outputPath(`close-${label}.jpeg`),
          type: 'jpeg',
          quality: 94,
          clip: { x: inside(box.x + box.width / 2, width), y: inside(box.y + box.height / 2, height), width: side, height: side },
        });
        await page.screenshot({ path: info.outputPath(`near-${label}.jpeg`), type: 'jpeg', quality: 90 });
        await pick(at, code);
        await nearest(w.farther);
        // The farthest view is too far for the next field: come back a few steps.
        for (let i = 0; i < 5; i++) await button(w.nearer).first().click();
      }
      console.log(name, 'fields seen:', seen.join(', '));
      expect(errors).toEqual([]);
      // Red on the hull pictures that these fields wore before.
      expect([...fetched].sort()).toEqual(expect.arrayContaining([...done].flatMap((family) => painted[family]!)));
    });
  });
