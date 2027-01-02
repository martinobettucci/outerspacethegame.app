/** @spec docs/BACKLOG.md#O1-113 | @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 | docs/MANUAL_PLAN.md §10.178 */
/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1/§11.4 | docs/DESIGN_SYSTEM_APP.md §14.119 | docs/MANUAL_PLAN.md §10.100 */
/** @verifies docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1/§11.4 | docs/DESIGN_SYSTEM_APP.md §14.119 | docs/MANUAL_PLAN.md §10.100 */
/**
 * The wait before the first recruitment, at the production clock. Played from
 * the home page: a new Sovereign opens the recruitment window, reads how long
 * they wait in game days and in real time, then reads the same rule in the
 * Codex. Fresh development database, TIME_SCALE=4.
 */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];

/** Wheel inside the panel that holds the target, until the target shows whole. */
async function reveal(page: Page, target: Locator) {
  await expect(target).toBeVisible({ timeout: 30_000 });
  await expect(async () => {
    const at = await target.evaluate((node) => {
      let panel = node.parentElement;
      while (panel && !(panel.scrollHeight > panel.clientHeight + 4 &&
        /auto|scroll/.test(getComputedStyle(panel).overflowY))) panel = panel.parentElement;
      const box = node.getBoundingClientRect();
      const frame = (panel ?? document.documentElement).getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2,
        middle: (Math.max(0, frame.top) + Math.min(window.innerHeight, frame.bottom)) / 2 };
    });
    await page.mouse.move(at.x, at.middle);
    if (Math.abs(at.y - at.middle) > 20)
      await page.mouse.wheel(0, Math.max(-240, Math.min(240, at.y - at.middle)));
    await expect(target).toBeInViewport({ ratio: 0.9, timeout: 500 });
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
    test('a new account reads a wait of 45 game days, about eleven real days', async ({ page }, info) => {
      test.setTimeout(240_000);
      expect(Number(process.env.TIME_SCALE)).toBe(4);
      const fr = lang === 'fr';
      const say = <T>(en: T, french: T) => (fr ? french : en);
      const finger = name.startsWith('phone');
      const faults: string[] = [];
      page.on('pageerror', (e) => faults.push(e.message));
      const press = async (at: Locator) => {
        await expect(at).toBeEnabled({ timeout: 30_000 });
        if (finger) await at.tap();
        else await at.click();
      };
      const button = (label: string | RegExp, root?: Locator) =>
        (root ?? page).getByRole('button', { name: label, exact: typeof label === 'string' });
      const shot = async (label: string) => {
        await page.waitForTimeout(700);
        await page.screenshot({ path: info.outputPath(`${name}-${label}.jpeg`), type: 'jpeg', quality: 88 });
      };

      await page.goto('/');
      await press(button('No account? Awaken a new Sovereign'));
      await press(page.getByLabel('E-mail'));
      await page.keyboard.type(`clock-${name}-${Date.now()}@atg.local`);
      await press(page.getByLabel('Password', { exact: true }));
      await page.keyboard.type('Clockwork-' + Date.now());
      await press(page.getByLabel('Sovereign name'));
      await page.keyboard.type('Newcomer');
      await press(button('Awaken'));
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      await expect(nav).toBeVisible({ timeout: 45_000 });
      if (fr) {
        await press(button('Bridge settings'));
        await press(page.getByRole('radio', { name: 'Français', exact: true }));
        await page.keyboard.press('Escape');
        await expect(nav).toHaveAccessibleName('Navigation principale');
      }

      // The recruitment window says what is asked and until when.
      await press(button(say('Market', 'Marché'), nav));
      await press(button(say('Recruitment', 'Recrutement')));
      const lock = page.getByTestId('recruit-age-lock');
      // The key cannot be pressed: it says why, with what is left of the 45 game days.
      await expect(lock).toContainText(say(
        /New accountPods open in 4[45] d.* in game · 11 d [\d h]*real time/,
        /Compte trop récentLes capsules ouvrent dans 4[45] j.* en jeu · 11 j [\d h]*en temps réel/,
      ), { timeout: 45_000 });
      await expect(lock).toBeDisabled();
      await reveal(page, lock);
      await shot('1-recruit-lock');

      // The same rule in the Codex, from the mark beside the title.
      await press(page.getByRole('button', {
        name: say('Codex: Recruitment', 'Codex : Recrutement'), exact: true,
      }));
      const book = page.getByRole('dialog', { name: 'Codex', exact: true });
      const article = book.getByRole('article');
      // The passage says the wait in game days, among the reasons of a closed key.
      const rule = article.getByText(say('New account: the first pod opens after 45 days in game.',
        'Nouveau compte : la première capsule s’ouvre après 45 jours de jeu.'));
      await expect(rule).toBeVisible({ timeout: 30_000 });
      await reveal(page, rule);
      await shot('2-codex-exchange');

      const chapters = book.getByRole('navigation', { name: say('Chapters', 'Chapitres') });
      const chapter = async (title: RegExp, sentence: RegExp, label: string) => {
        const entry = button(title, chapters);
        // The chapter list runs down the side, or across the top on a short screen.
        await expect(async () => {
          const box = (await entry.boundingBox())!;
          const list = (await chapters.boundingBox())!;
          await page.mouse.move(list.x + list.width / 2, list.y + list.height / 2);
          const across = box.x + box.width / 2 - (list.x + list.width / 2);
          const down = box.y + box.height / 2 - (list.y + list.height / 2);
          if (Math.abs(across) > list.width / 2 - box.width / 2) await page.mouse.wheel(Math.sign(across) * 160, 0);
          else if (Math.abs(down) > list.height / 2 - box.height / 2) await page.mouse.wheel(0, Math.sign(down) * 160);
          await expect(entry).toBeInViewport({ ratio: 0.95, timeout: 500 });
        }).toPass({ timeout: 30_000 });
        await press(entry);
        const text = article.getByText(sentence).first();
        await expect(text).toBeVisible({ timeout: 30_000 });
        await reveal(page, text);
        await shot(label);
      };
      await chapter(say(/^Cargo & the hold$/, /^Terminal de fret$/),
        say(/The account age asked before the first recruitment is counted in game days/,
          /L’âge de compte demandé avant le premier recrutement se compte en jours de jeu/), '3-codex-durations');
      expect(faults).toEqual([]);
    });
  });
