/** @spec docs/BACKLOG.md#O1-113 | @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
import { devices, expect, test, type Page } from '@playwright/test';
import { decimal } from '@atg/shared';
import { collectClipping } from './clipping';
import { registerSovereign, shot } from './lib.js';
import { overstateStore } from './overstateStore';
import { payWith, podTile } from '../proof/podBoard';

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

      const replies: { message: string; detail: { key: string; args: unknown[]; en: string } }[] = [];
      page.on('response', async (r) => {
        if (r.url().includes('/pods/open')) replies.push(await r.json());
      });
      const english = (price: number) => `Recruitment refused — Not enough stock to open a pod (0/${price} T of heavy steel).`;
      const french = (price: number) => new RegExp(`^Recrutement refusé — Stock insuffisant pour ouvrir une capsule \\(0\\/${decimal(price)}\\sT d’acier lourd\\)\\.$`, 'i');
      const refusal = page.locator('.ops-notice');

      await overstateStore(page, 'steel_h');
      await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Market' }).click();
      const tab = (name: string) => page.getByRole('navigation', { name: 'Market' }).getByRole('button', { name });
      await expect(async () => {
        await tab('Census').click();
        await tab('Recruitment').click();
        await expect(podTile(page, 'steel_h')).toBeVisible({ timeout: 3_000 });
      }).toPass({ timeout: 30_000 });
      await payWith(page, 'steel_h');
      const clean = async (name: string) => {
        await refusal.scrollIntoViewIfNeeded();
        await shot(page, `refusal-${view.name}-${name}`);
        expect(await page.locator('body').evaluate(collectClipping)).toEqual([]);
      };

      await page.locator('.recruit-open').click();
      await expect.poll(() => replies.length).toBe(1);
      const first = replies[0]!.detail.args[1] as number;
      expect(first).toBeGreaterThan(0);
      await expect(refusal).toHaveText(english(first));
      await clean('01-en');
      await speak(page, 'fr');
      await expect(refusal).toHaveText(french(first));
      await clean('02-fr');
      expect(replies).toHaveLength(1);

      // The same order again, now sent from a French bridge.
      await page.locator('.recruit-open').click();
      await expect.poll(() => replies.length).toBe(2);
      const second = replies[1]!.detail.args[1] as number;
      await expect(refusal).toHaveText(french(second));
      await speak(page, 'en');
      await expect(refusal).toHaveText(english(second));
      expect(replies).toHaveLength(2);
      expect(replies[1]!.message).not.toBe(replies[0]!.message);
      for (const [reply, price] of [[replies[0]!, first], [replies[1]!, second]] as const) {
        expect(reply.detail).toMatchObject({ key: 'notices.podStock', args: [0, price, 'steel_h'] });
      }
    });
  });
}
