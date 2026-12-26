/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
import { devices, expect, test, type Page } from '@playwright/test';
import { decimal } from '@atg/shared';
import { collectClipping } from './clipping';
import { registerSovereign, shot } from './lib.js';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const views = [
  { name: '1440', use: { viewport: { width: 1440, height: 900 } } },
  { name: '1152', use: { viewport: { width: 1152, height: 720 } } },
  { name: 'phone', use: phone },
];

async function speak(page: Page, lang: 'en' | 'fr') {
  await page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }).click();
  await page.getByRole('radio', { name: lang === 'fr' ? 'Français' : 'English', exact: true }).click();
  await expect(page.getByRole('navigation', { name: lang === 'fr' ? 'Navigation principale' : 'Main' })).toBeVisible();
  await page.keyboard.press('Escape');
}

for (const view of views) {
  test.describe(view.name, () => {
    test.use(view.use);
    test('a refusal received in either language is rewritten with its quantities', async ({ page }) => {
      await registerSovereign(page, `e2e-refusal-${view.name}-${Date.now().toString(36)}@test.local`, 'Interpreter');
      expect((await page.request.post('/api/test/age-account', { data: { days: 46 } })).ok()).toBe(true);
      const pricesReply = await page.request.get('/api/pods/prices');
      expect(pricesReply.ok()).toBe(true);
      const { prices } = (await pricesReply.json()) as { prices: Record<string, number> };
      const price = prices.steel_h!;

      const replies: { message: string; detail: { key: string; args: unknown[]; en: string } }[] = [];
      page.on('response', async (r) => {
        if (r.url().includes('/pods/open')) replies.push(await r.json());
      });
      const english = `Recruitment refused — Not enough stock to open a pod (0/${price} T of heavy steel).`;
      const french = new RegExp(`^Recrutement refusé — Stock insuffisant pour ouvrir une capsule \\(0\\/${decimal(price)}\\sT d’acier lourd\\)\\.$`, 'i');
      const refusal = page.locator('.ops-notice');

      await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Market' }).click();
      const tab = (name: string) => page.getByRole('navigation', { name: 'Market' }).getByRole('button', { name });
      await expect(async () => {
        await tab('Census').click();
        await tab('Recruitment').click();
        await page.getByLabel(/Pay with/).selectOption('steel_h', { timeout: 3_000 });
      }).toPass({ timeout: 30_000 });
      const clean = async (name: string) => {
        await refusal.scrollIntoViewIfNeeded();
        await shot(page, `refusal-${view.name}-${name}`);
        expect(await page.locator('body').evaluate(collectClipping)).toEqual([]);
      };

      await page.locator('.recruit-open').click();
      await expect(refusal).toHaveText(english);
      await clean('01-en');
      await speak(page, 'fr');
      await expect(refusal).toHaveText(french);
      await clean('02-fr');
      expect(replies).toHaveLength(1);

      // The same order again, now sent from a French bridge.
      await page.locator('.recruit-open').click();
      await expect.poll(() => replies.length).toBe(2);
      await expect(refusal).toHaveText(french);
      await speak(page, 'en');
      await expect(refusal).toHaveText(english);
      expect(replies).toHaveLength(2);
      expect(replies[1]!.message).not.toBe(replies[0]!.message);
      expect(replies[1]!.detail).toEqual(replies[0]!.detail);
      expect(replies[0]!.detail).toMatchObject({ key: 'notices.podStock', args: [0, price, 'steel_h'] });
    });
  });
}
