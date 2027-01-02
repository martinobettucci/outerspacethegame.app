/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/**
 * The Discovery and Governance chapters, played from the home page with mouse and keyboard.
 * Career: prepareCareer.ts diplomacy neighbours, on a fresh database.
 */
import { devices, expect, test, type Locator } from '@playwright/test';
import { HELP_TOPICS, type HelpTopic } from '../../client/src/codex/help';
import { aboard, button, key } from './channelSteps';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];

/**
 * Wheel until the whole target shows, aiming at the middle of the panel that holds it.
 * The panels of a phone are too short to aim at the middle of the screen (wheelTo).
 */
async function wheelInPanel(target: Locator) {
  const page = target.page();
  await expect(async () => {
    const at = await target.evaluate((node) => {
      let panel = node.parentElement;
      while (panel && !(panel.scrollHeight > panel.clientHeight + 4 &&
        /auto|scroll/.test(getComputedStyle(panel).overflowY))) panel = panel.parentElement;
      const box = node.getBoundingClientRect();
      const frame = (panel ?? document.documentElement).getBoundingClientRect();
      return {
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
        middle: (Math.max(0, frame.top) + Math.min(window.innerHeight, frame.bottom)) / 2,
      };
    });
    await page.mouse.move(at.x, at.middle);
    if (Math.abs(at.y - at.middle) > 20)
      await page.mouse.wheel(0, Math.max(-240, Math.min(240, at.y - at.middle)));
    await expect(target).toBeInViewport({ ratio: 0.99, timeout: 500 });
  }).toPass({ timeout: 30_000 });
}

for (const [name, lang, use] of [
  ['desktop-en', 'en', { viewport: { width: 1440, height: 900 } }],
  ['desktop-fr', 'fr', { viewport: { width: 1440, height: 900 } }],
  ['small-en', 'en', { viewport: { width: 1152, height: 720 } }],
  ['small-fr', 'fr', { viewport: { width: 1152, height: 720 } }],
  ['phone-en', 'en', phone],
  ['phone-fr', 'fr', phone],
] as const)
  test.describe(name, () => {
    test.use(use);
    test('read what the chart and the council rules say, from the controls they explain', async ({ page }, info) => {
      test.setTimeout(420_000);
      const fr = lang === 'fr';
      const say = (en: string, french: string) => (fr ? french : en);
      const finger = name.startsWith('phone');
      const faults: string[] = [];
      page.on('pageerror', (e) => faults.push(e.message));
      const press = (at: Locator) => (finger ? at.tap() : at.click());
      const shot = async (label: string) => {
        await page.waitForTimeout(700);
        await page.screenshot({ path: info.outputPath(`${name}-${label}.jpeg`), type: 'jpeg', quality: 88 });
      };
      const book = page.getByRole('dialog', { name: 'Codex', exact: true });
      const article = book.getByRole('article');
      const mark = (topic: HelpTopic) =>
        page.getByRole('button', { name: `Codex${fr ? ' :' : ':'} ${HELP_TOPICS[topic][lang]}`, exact: true }).first();

      /** From the control: the named part is focused and in view, then the focus comes back. */
      const consult = async (topic: HelpTopic, label: string) => {
        const help = mark(topic);
        await wheelInPanel(help);
        await shot(label);
        await press(help);
        const part = article.getByRole('heading', { name: HELP_TOPICS[topic][lang], exact: true });
        await expect(part).toBeFocused({ timeout: 30_000 });
        await expect(part).toBeInViewport();
        await shot(label + '-codex');
        await key(page, 'Escape');
        await expect(book).toHaveCount(0);
        await expect(help).toBeFocused();
      };
      /** The whole page, screen by screen, with the exact rule open. */
      const read = async (label: string) => {
        await expect(article).toBeVisible();
        const rules = article.locator('details > summary');
        for (const rule of await rules.all()) {
          await wheelInPanel(rule);
          await press(rule);
        }
        await expect(async () => {
          await article.hover();
          await page.mouse.wheel(0, -4_000);
          await expect.poll(() => article.evaluate((e) => e.scrollTop), { timeout: 1_000 }).toBe(0);
        }).toPass({ timeout: 30_000 });
        // A phone lays the page out wider than its screen, so a wheel notch travels further.
        const zoom = await page.evaluate((height) => window.innerHeight / height, page.viewportSize()!.height);
        let screens = 0;
        do {
          await shot(`${label}-${++screens}`);
          const at = await article.evaluate((e) => ({
            top: e.scrollTop,
            height: e.clientHeight,
            more: e.scrollTop + e.clientHeight < e.scrollHeight - 2,
          }));
          if (!at.more) break;
          await article.hover();
          await page.mouse.wheel(0, Math.floor((at.height - 40) / zoom));
          await expect.poll(() => article.evaluate((e) => e.scrollTop)).toBeGreaterThan(at.top);
          await page.waitForTimeout(500);
          // Each screen overlaps the one before it: no line of the page goes unseen.
          expect(await article.evaluate((e) => e.scrollTop) - at.top).toBeLessThan(at.height);
        } while (screens < 20);
        await expect.poll(() => article.evaluate((e) => e.scrollHeight - e.clientHeight - e.scrollTop)).toBeLessThanOrEqual(2);
        expect(await article.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
      };

      await page.goto('/');
      await aboard(page, 'embassy-1123');
      if (fr) {
        await press(button(page, 'Bridge settings'));
        await press(page.getByRole('radio', { name: 'Français', exact: true }));
        await key(page, 'Escape');
      }
      const rail = page.getByRole('navigation', { name: say('Main', 'Navigation principale'), exact: true });
      await expect(rail).toBeVisible();

      // The index lists both chapters and the search finds them.
      await press(button(rail, 'Codex'));
      const chapters = [
        ['discovery', say('Discovery & telescopes', 'Observatoire'), say('telescope', 'télescope')],
        ['governance', say('Governance', 'Salle du conseil'), say('governor', 'gouverneur')],
      ] as const;
      for (const [id, title, word] of chapters) {
        await key(page, '/');
        await expect(book.getByRole('searchbox')).toBeFocused();
        await page.keyboard.type(word);
        await expect(book.getByRole('searchbox')).toHaveValue(word);
        const found = book.getByRole('option').filter({ hasText: title }).first();
        await expect(found).toBeVisible();
        await shot(id + '-search');
        await press(found);
        await expect(article).toHaveAccessibleName(title);
        await read(id);
      }
      await press(button(book, say('Previous page', 'Page précédente')));
      await expect(article).toHaveAccessibleName(chapters[0][1]);
      await key(page, 'Escape');
      await expect(book).toHaveCount(0);

      // The council panel of the home world, and the panel of its telescope.
      await key(page, 'p');
      await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 40_000 });
      await expect(mark('governors')).toBeAttached({ timeout: 30_000 });
      await consult('governors', 'governors');

      const tile = button(page, new RegExp(`^${say('Tile', 'Case')} \\d+ — ${say('Telescope', 'Télescope')}`, 'i'));
      await expect(tile).toBeAttached({ timeout: 20_000 });
      for (let i = 0; i < 180 && !(await tile.and(page.locator(':focus')).count()); i++) await key(page, 'Tab');
      await expect(tile).toBeFocused();
      await key(page, 'Enter');
      await expect(mark('telescope')).toBeAttached();
      await consult('telescope', 'telescope-panel');

      // The chart: the local telescope of the owned world, then a neighbour.
      await press(button(page, say('Back to galaxy', 'Retour à la galaxie')));
      const own = page.locator('.galaxy-label--owned[data-body=planet]').first();
      await expect(own).toBeVisible({ timeout: 40_000 });
      await press(own);
      await expect(mark('telescope')).toBeAttached({ timeout: 30_000 });
      await consult('telescope', 'telescope-chart');
      // The open panel may hide a world: press one the player can see.
      const others = page.locator('.galaxy-label[data-body=planet]:not(.galaxy-label--owned)');
      await expect(others.first()).toBeVisible({ timeout: 40_000 });
      const free = async () => {
        for (const label of await others.all())
          if (await label.evaluate((node) => {
            const box = node.getBoundingClientRect();
            const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
            return node === hit || node.contains(hit);
          })) return label;
        return null;
      };
      const other = await free();
      expect(other, 'a neighbouring world stays in the open sky').not.toBeNull();
      await press(other!);
      await expect(mark('levels')).toBeAttached({ timeout: 30_000 });
      await consult('levels', 'levels');

      // The personal ship.
      await press(button(rail, say('Fleet', 'Flotte')));
      const roster = page.getByRole('complementary', { name: say('Fleet roster', 'Liste des vaisseaux') });
      await press(roster.getByRole('button', { name: /Sovereign anchor|Ancre souveraine/ }).first());
      await press(button(page, say('Command ship', 'Commander le vaisseau')));
      await expect(mark('sovereign')).toBeAttached({ timeout: 30_000 });
      await consult('sovereign', 'sovereign');

      expect(faults).toEqual([]);
    });
  });
