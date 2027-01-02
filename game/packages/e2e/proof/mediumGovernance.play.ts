/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O5-22 | docs/GAME_BOOK.md §11 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM_APP.md §14.119 | docs/MANUAL_PLAN.md §10.100 */
/** @verifies docs/BACKLOG.md#O5-22 | docs/GAME_BOOK.md §11 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM_APP.md §14.119 | docs/MANUAL_PLAN.md §10.100 */
/**
 * A medium world with no governor produces at three quarters. Played from the
 * home page: a new Sovereign founds a mine, reads the ledger with their ship
 * landed, lifts off, reads it again and opens the rule in the Codex.
 * Fresh development database at TIME_SCALE 1200: the mine opens in seconds and
 * both readings fall on the same game day, with the same crew.
 */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { SeededStream } from '@atg/shared';
import { openCard } from '../tests/lib';
import { openTab } from './shipTabs';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];

/** The starter size is a pure draw from the address: choose one that lands on a medium world. */
function mediumAddress(prefix: string) {
  for (let i = 0; i < 800; i++) {
    const email = `${prefix}-${i}@atg.local`;
    if (new SeededStream(`atg-dev-universe-0001:starter:${email}`, 'starter-roll').float() >= 0.5) return email;
  }
  throw new Error('No medium starter for ' + prefix);
}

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
    test('a medium world with no governor keeps three quarters of its production', async ({ page }, info) => {
      test.setTimeout(300_000);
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
      await page.keyboard.type(mediumAddress(`quarter-${name}-${Date.now()}`));
      await press(page.getByLabel('Password', { exact: true }));
      await page.keyboard.type('Quarter-' + Date.now());
      await press(page.getByLabel('Sovereign name'));
      await page.keyboard.type('Warden');
      await press(button('Awaken'));
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      await expect(nav).toBeVisible({ timeout: 45_000 });
      if (fr) {
        await press(button('Bridge settings'));
        await press(page.getByRole('radio', { name: 'Français', exact: true }));
        await page.keyboard.press('Escape');
        await expect(nav).toHaveAccessibleName('Navigation principale');
      }
      const planet = () => nav.getByRole('group', { name: say('Planets', 'Planètes'), exact: true }).getByRole('button').first();
      const governance = page.getByRole('region', { name: say('Governance', 'Gouvernance'), exact: true });
      const badge = governance.getByTestId('governance-g');
      const whole = 'G ×1';
      const short = say('G ×0.75', 'G ×0,75');

      // The first mine, so that the ledger has a production to read.
      await press(planet());
      await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 45_000 });
      const hand = page.getByRole('region', { name: /^(Construction cards|Cartes de construction)$/ });
      const mine = hand.getByRole('article').filter({ hasText: /^mine/i }).first();
      await openCard(mine);
      await shot('0-mine-card');
      await press(mine.getByRole('button', { name: say('Place', 'Placer'), exact: true }));
      // The order asks what the mine extracts, then where it stands.
      const routing = page.getByRole('dialog');
      await press(routing.getByRole('button', { name: say(/^Extract ore/i, /minerai/i) }).first());
      await expect(routing).toHaveCount(0);
      const free = page.getByRole('button', { name: say(/^Tile \d+ — build /, /^Case \d+ — construire /) }).first();
      await free.press('Enter');
      await press(page.getByTestId('spend-review').locator('.unlock-confirm'));

      const stats = async (label: string) => {
        const opener = button(say('Planet stats', 'Bilan planétaire'));
        await press(opener);
        const window = page.getByRole('dialog');
        await expect(window).toBeVisible();
        const row = window.locator('.ledger-row').filter({ has: page.getByText(say(/^Ore$/, /^Minerai$/)) });
        const balance = row.locator('.ledger-figure b').last();
        await expect(balance).toHaveText(/^\+[\d.,]+\sT/, { timeout: 45_000 });
        await reveal(page, row);
        await shot(label);
        const made = Number((await balance.innerText()).replace(',', '.').match(/[\d.]+/)![0]);
        await page.keyboard.press('Escape');
        await expect(window).toHaveCount(0);
        return made;
      };

      await expect(badge).toContainText('0/1', { timeout: 30_000 });
      await expect(badge).toContainText(whole);
      await reveal(page, badge);
      await shot('1-ship-governs');
      const governed = await stats('2-ledger-whole');

      // Lift off: Fleet, the flagship, its berth.
      await press(button(say('Fleet', 'Flotte'), nav));
      const roster = page.getByRole('complementary', { name: say('Fleet roster', 'Liste des vaisseaux') });
      await press(roster.getByRole('button', { name: new RegExp(say('Sovereign anchor', 'Ancre souveraine')) }).first());
      await press(button(say('Command ship', 'Commander le vaisseau')));
      const helm = page.getByRole('complementary', { name: say('Sovereign anchor', 'Ancre souveraine') });
      await expect(helm).toBeVisible();
      await openTab(helm, 'Berth', { press: finger ? 'tap' : 'click' });
      await press(button(say('Undock', 'Décoller'), helm));
      await expect(page.locator('.galaxy-notice')).toBeVisible({ timeout: 30_000 });

      await press(planet());
      await expect(badge).toContainText(short, { timeout: 45_000 });
      const warning = governance.getByText(say(
        /Under-governed — world produces at 75%/,
        /Gouvernance insuffisante\. Le monde produit à 75\s%\./,
      ));
      await expect(warning).toBeVisible();
      await reveal(page, warning);
      await shot('3-three-quarters');
      expect(await stats('4-ledger-short') / governed).toBeCloseTo(0.75, 2);

      // The rule, from the mark beside the panel.
      const help = page.getByRole('button', {
        name: say('Codex: Appoint a governor', 'Codex : Nommer un gouverneur'), exact: true,
      }).first();
      await reveal(page, help);
      await press(help);
      const book = page.getByRole('dialog', { name: 'Codex', exact: true });
      const sentence = book.getByRole('article').getByText(say(
        'With a required seat empty, a medium world runs at 75% and a large one at 50%.',
        'Tant qu’un siège requis reste vide, un monde moyen tourne à 75 % et un grand à 50 %.',
      ));
      await expect(sentence).toBeVisible({ timeout: 30_000 });
      await reveal(page, sentence);
      await shot('5-codex');
      expect(faults).toEqual([]);
    });
  });
