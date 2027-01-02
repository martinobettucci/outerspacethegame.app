/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 | docs/MANUAL_PLAN.md §10.178 */
/** @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 | docs/DESIGN_GUIDE.md §11.4 */
/**
 * What a recruitment pod costs, before the press. Played from the home page
 * with a mouse, a finger or a keyboard: the board opens on a good the world can
 * pay, a pod is opened, a count changes the prices without a reload, and a good
 * the world cannot pay keeps the key closed with the missing amount. Career
 * `flight`, TIME_SCALE=360: a count every real minute.
 */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { payWith, podKey } from './podBoard';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const views = [
  { name: 'desk-en', lang: 'en', finger: false, use: { viewport: { width: 1440, height: 900 } } },
  { name: 'small-fr', lang: 'fr', finger: false, use: { viewport: { width: 1152, height: 720 } } },
  { name: 'phone-en', lang: 'en', finger: true, use: phone },
  { name: 'narrow-fr', lang: 'fr', finger: true, use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
] as const;

/** Wheel inside the panel that holds the target, until the target shows. */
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

for (const view of views) {
  test.describe(view.name, () => {
    test.use(view.use);
    test('the board says the price, the key says the deal', async ({ page }, info) => {
      test.setTimeout(420_000);
      const fr = view.lang === 'fr';
      const say = <T>(en: T, french: T) => (fr ? french : en);
      const faults: string[] = [];
      page.on('pageerror', (e) => faults.push(e.message));
      const press = async (at: Locator) => {
        await expect(at).toBeEnabled({ timeout: 30_000 });
        if (view.finger) await at.tap();
        else await at.click();
      };
      const button = (label: string, root: Page | Locator = page) =>
        root.getByRole('button', { name: label, exact: true });
      const shot = async (label: string) => {
        await page.waitForTimeout(500);
        await page.screenshot({ path: info.outputPath(`${view.name}-${label}.jpeg`), type: 'jpeg', quality: 88 });
      };

      await page.goto('/');
      await press(page.getByLabel('E-mail', { exact: true }));
      await page.keyboard.type('flight-2628@atg.local');
      await press(page.getByLabel('Password', { exact: true }));
      await page.keyboard.type('OrbitStage-47');
      await page.keyboard.press('Enter');
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      await expect(nav).toBeVisible({ timeout: 45_000 });
      // The language stays on the account: each view asks for its own.
      await press(page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }));
      await press(page.getByRole('radio', { name: say('English', 'Français'), exact: true }));
      await page.keyboard.press('Escape');
      await expect(nav).toHaveAccessibleName(say('Main', 'Navigation principale'));
      await press(button(say('Market', 'Marché'), nav));
      await press(button(say('Recruitment', 'Recrutement')));

      // The screen opens on a good this world can pay, the first of the board.
      const tiles = page.locator('.pod-tile');
      await expect(tiles.first()).toBeVisible({ timeout: 90_000 });
      await expect(tiles.first().getByRole('radio')).toBeChecked();
      await expect(tiles.first()).not.toHaveAttribute('data-short', 'true');
      await expect(tiles.first().getByRole('radio'))
        .toHaveAccessibleName(say(/\sT a pod, .*\sT in store/, /\sT la capsule, .*\sT en réserve/));
      const key = podKey(page);
      await expect(key).toBeEnabled();
      await expect(key).toHaveText(say(/^Open a pod ·\s[\d.,]+\sT of /, /^Ouvrir une capsule ·\s[\d\s,]+\sT d(e |’)/));
      await expect(page.getByTestId('pod-count')).toContainText(say('Prices change in', 'Les prix changent dans'));
      await reveal(page, page.locator('.pod-deal .pod-title'));
      await shot('1-board');

      // The press opens a pod: the recruit takes the place of the drawing.
      await reveal(page, key);
      await press(key);
      const recruit = page.locator('.pod-reveal');
      await expect(recruit).toBeVisible({ timeout: 30_000 });
      await expect(recruit).toContainText(say(/Paid\s[\d.,]+\sT of /, /Payé\s[\d\s,]+\sT d(e |’)/));
      await reveal(page, recruit);
      await shot('2-recruit');

      // A count changes the prices while the screen stays: the recruit is still there.
      await expect(page.locator('.pod-tile__up, .pod-tile__down').first()).toBeVisible({ timeout: 200_000 });
      await expect(recruit).toBeVisible();
      await reveal(page, page.locator('.pod-deal .pod-title'));
      await shot('3-new-prices');

      // A good this world cannot pay: the key is closed and says what is missing.
      let short = page.locator('.pod-tile[data-short]').first();
      if (!(await short.count())) {
        await press(page.locator('.pod-fold'));
        short = page.locator('.pod-tile[data-short]').first();
      }
      await press(short);
      await expect(short.getByRole('radio')).toBeChecked();
      await expect(key).toBeDisabled();
      await expect(key).toHaveText(say(/^[\d.,]+\sT of .+ missing$/, /^Il manque\s[\d\s,]+\sT d/));
      // The chosen tile leaves the missing amount to the key.
      await expect(page.locator('.pod-tile:has(input:checked) .pod-tile__missing')).toBeHidden();
      await expect(recruit).toHaveCount(0);
      await reveal(page, key);
      await shot('4-cannot-pay');

      // The arrows of a keyboard move along the board.
      if (!view.finger) {
        const first = tiles.first();
        await payWith(page, (await first.getAttribute('data-good'))!, press);
        await page.keyboard.press('ArrowRight');
        await expect(tiles.nth(1).getByRole('radio')).toBeChecked();
      }

      // Why this price, from the mark beside the title, with the figures of the moment.
      const mark = button(say('Codex: Recruitment', 'Codex : Recrutement'));
      await reveal(page, mark);
      await press(mark);
      const book = page.getByRole('dialog', { name: 'Codex', exact: true });
      const example = book.locator('.ls-book-pod-example');
      await expect(example).toContainText(say('Right now a pod costs', 'En ce moment, une capsule coûte'));
      await reveal(page, example);
      await shot('5-codex');
      await page.keyboard.press('Escape');
      await expect(book).toHaveCount(0);
      expect(faults).toEqual([]);
    });
  });
}
