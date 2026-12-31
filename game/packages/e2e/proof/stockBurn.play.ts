/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.194 | docs/MANUAL_PLAN.md §10.172 */
/** @verifies docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DESIGN_SYSTEM_APP.md §14.194 | docs/MANUAL_PLAN.md §10.172 */
/**
 * A surplus of ore goes into the smelter and part of it is taken back. From the
 * stock window: the review, one order, the panel of the smelter, the stop; then
 * a small burning left to its end. With the pointer, the keys or the finger.
 * A fresh local proof world for each visit, seeded, with `stockBurn.sql`, at
 * TIME_SCALE=1440 (one game day is a minute).
 */
import { resourceName } from '@atg/shared';
import { devices, expect, test, type Locator } from '@playwright/test';
import { burnLabels } from '../../client/src/i18n/burnLabels';
import { collectClipping } from '../tests/clipping';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS } from './views';

// The phone held upright is a fourth frame of this window.
const frames = [...VIEWS, ['portrait', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: devices['Pixel 7'].userAgent }]] as const;

for (const [size, options] of frames) {
  test.describe(size, () => {
    test.use(options);
    for (const lang of LANGUAGES) {
      test(`Burn a surplus in the smelter · ${size} ${lang}`, async ({ page }, info) => {
        test.setTimeout(360_000);
        page.setDefaultTimeout(45_000);
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        const words = burnLabels[lang], fr = lang === 'fr';
        const hand = size === 'wide' ? 'mouse' : size === 'small' ? 'keys' : 'finger';
        const press = async (key: Locator) => {
          await expect(key).toBeAttached();
          if (hand === 'mouse') return key.click();
          if (hand === 'finger') return key.tap();
          await tabTo(key);
          await page.keyboard.press('Enter');
        };
        const shot = async (name: string) => {
          await page.mouse.move(2, 2);
          await page.waitForTimeout(700);
          await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
        };
        const whole = async (screen: Locator) => expect(await screen.evaluate(collectClipping)).toEqual([]);

        const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
        const cell = page.locator('.cmd-resource-deck .cmd-resource-cell').filter({
          has: page.locator('small', { hasText: new RegExp('^' + resourceName(lang, 'ore') + '$') }),
        });
        const stock = page.getByRole('dialog', { name: fr ? 'Inspection des stocks' : 'Stock inspection', exact: true });
        const key = stock.locator('.burn-key');
        const review = page.getByTestId('spend-review');
        const confirm = review.locator('.unlock-confirm');
        const panel = page.getByRole('region', { name: fr ? 'Réglages du bâtiment' : 'Building settings', exact: true });
        const account = panel.locator('[data-order="burn"]');
        const limiting = panel.locator('.ls-limiting-line');

        const openStock = async () => {
          await press(cell);
          await expect(stock).toBeVisible();
          await expect(key).toBeVisible();
        };
        const closeStock = async () => {
          await page.keyboard.press('Escape');
          await expect(stock).toHaveCount(0);
        };
        // The ground is drawn over its keyboard targets: walk back to the site.
        const openSmelter = async () => {
          const site = page.locator('.planet-tile-keyboard-target[data-occupied="true"]').first();
          await expect(site).toHaveAccessibleName(/smelter|fonderie/i);
          await press(page.locator('.surface-zoom button').first());
          for (let n = 0; n < 48 && !(await site.and(page.locator(':focus')).count()); n++) {
            await page.keyboard.press('Shift+Tab');
          }
          await expect(site).toBeFocused();
          await page.keyboard.press('Enter');
          await expect(panel).toBeVisible();
        };
        const closePanel = async () => {
          await page.mouse.move(2, 2);
          await page.waitForTimeout(650);
          await page.keyboard.press('Escape');
          await expect(panel).toHaveCount(0);
        };
        const amount = async (tonnes: number) => {
          const field = review.locator('.burn-amount input[type="number"]');
          await press(field);
          await page.keyboard.press('Control+a');
          await page.keyboard.type(String(tonnes));
          await expect(field).toHaveValue(String(tonnes));
        };

        await page.goto('/');
        for (const [label, value] of [['E-mail', 'demo@atg.local'], ['Password', 'demo-password-1']] as const) {
          await press(page.getByLabel(label, { exact: true }));
          await page.keyboard.type(value);
        }
        await page.keyboard.press('Enter');
        await expect(nav).toBeVisible({ timeout: 60_000 });
        await press(page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }));
        const tongue = page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true });
        if (hand !== 'keys') await press(tongue);
        else if (!await tongue.isChecked()) {
          await tabTo(page.getByRole('radio', { name: fr ? 'English' : 'Français', exact: true }));
          await page.keyboard.press('ArrowRight');
        }
        await expect(tongue).toBeChecked();
        await page.keyboard.press('Escape');
        await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
        await expect(cell).toBeAttached({ timeout: 60_000 });

        // The one key of the stock window, then the review. Nothing is sent yet.
        await openStock();
        await expect(key).toContainText(words.key);
        await whole(stock);
        await shot('01-stock');
        await press(key);
        await expect(review).toBeVisible();
        await expect(review.locator('[data-part="burn"] .ls-button')).toContainText('300');
        await expect(review.locator('[data-fuel]')).toHaveCount(3);
        await expect(review.locator('[data-fuel="fuel_cold"]')).toHaveAttribute('aria-pressed', 'true');
        await expect(review).toContainText(words.final);
        await expect(review).toContainText(words.notMade);
        await whole(review);
        await shot('02-review');

        // Too much is refused; a short fuel is only a warning.
        await amount(9999);
        await expect(confirm).toHaveAttribute('aria-disabled', 'true');
        await amount(60);
        await press(review.locator('[data-fuel="fuel_hot"]'));
        await expect(review.locator('.burn-warning')).toBeVisible();
        await whole(review);
        await shot('03-short-fuel');
        await press(review.locator('[data-fuel="fuel_cold"]'));
        await expect(review.locator('.burn-warning')).toHaveCount(0);
        await press(confirm);
        await expect(review).toHaveCount(0);
        await expect(key).toBeDisabled();
        await expect(key).toContainText(words.noSmelter);
        await expect(stock).not.toContainText(fr ? 'Sans explication' : 'Not explained');
        await whole(stock);
        await shot('04-ordered');
        await closeStock();
        await shot('05-works');

        // The smelter says what it burns, holds the stop key and smelts nothing.
        await openSmelter();
        await expect(account).toContainText(words.burning);
        await expect(account.locator('li')).toHaveCount(2);
        await expect(limiting).toBeVisible();
        await whole(panel);
        await shot('06-panel');
        const stop = account.getByRole('button', { name: words.stop, exact: true });
        await press(stop);
        await expect(review).toContainText(words.stopped);
        await shot('07-stop');
        await press(confirm);
        await expect(review).toHaveCount(0);
        await expect(account).toHaveCount(0);
        await shot('08-stopped');
        await closePanel();

        // Two tonnes are three seconds: the smelter takes its recipe back alone.
        await openStock();
        await expect(key).toBeEnabled();
        await press(key);
        await amount(2);
        await press(confirm);
        await expect(review).toHaveCount(0);
        await expect(key).toBeEnabled({ timeout: 60_000 });
        await closeStock();
        await openSmelter();
        await expect(account).toHaveCount(0);
        await whole(panel);
        await shot('09-recipe-again');
        expect(errors).toEqual([]);
      });
    }
  });
}
