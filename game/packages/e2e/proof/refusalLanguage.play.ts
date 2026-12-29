/** @spec docs/BACKLOG.md#O1-113 | @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** prepareCareer.ts damage. The patrol already hovers over a foreign world. No order changes the career. */
import { devices, expect, test } from '@playwright/test';
import { payWith, podKey } from './podBoard';
import { aboard, button, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';
import { wheelTo } from './wheelTo';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const phoneView = process.env.ATG_PHONE_VIEW === '1';
test.use(
  phoneView
    ? phone
    : { viewport: process.env.ATG_SMALL_VIEW === '1' ? { width: 1152, height: 720 } : { width: 1440, height: 900 } },
);

test('The reason that holds an occupation and a refused recruitment are read in both languages', async ({ page }, proof) => {
  test.setTimeout(240_000);
  const faults: string[] = [];
  const orders: string[] = [];
  page.on('pageerror', (e) => faults.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/401 \(Unauthorized\)|409 \(Conflict\)/.test(m.text())) faults.push(m.text());
  });
  page.on('request', (r) => {
    if (r.method() !== 'GET' && r.url().includes('/api/')) orders.push(new URL(r.url()).pathname);
  });
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  const speak = async (lang: 'en' | 'fr') => {
    await button(page, lang === 'fr' ? 'Bridge settings' : 'Réglages de passerelle').click();
    await page.getByRole('radio', { name: lang === 'fr' ? 'Français' : 'English', exact: true }).click();
    await expect(nav).toHaveAccessibleName(lang === 'fr' ? 'Navigation principale' : 'Main');
    await key(page, 'Escape');
  };
  const read = async (name: string) => {
    await page.waitForTimeout(400);
    await shot(page, proof, name);
    expect(await page.locator('body').evaluate(collectClipping)).toEqual([]);
  };

  await aboard(page, 'combat-1288');
  await button(nav, 'Defense').click();
  await button(page, /Comet Watch/).first().click();
  await button(page, /^Surface/).first().click();
  await expect(button(page, 'Force landing')).toBeDisabled();
  let sent = orders.length;
  const held = { en: 'The original starter binding still protects this world.', fr: 'Le lien initial du monde de départ le protège encore.' };
  await wheelTo(page.getByText(held.en));
  await read('01-occupation-en');
  await speak('fr');
  await wheelTo(page.getByText(held.fr));
  await expect(page.getByText(held.en)).toHaveCount(0);
  await read('02-occupation-fr');
  await speak('en');
  await expect(page.getByText(held.en)).toBeVisible();
  expect(orders).toHaveLength(sent);

  await button(nav, 'Market').click();
  await button(page.getByRole('navigation', { name: 'Market', exact: true }), 'Recruitment').click();
  // The colony has never extracted uranium: the key cannot be pressed and says what is missing.
  await payWith(page, 'uranium');
  const deal = podKey(page);
  await expect(deal).toBeDisabled();
  await expect(deal).toHaveText(/^[\d.,]+\sT of uranium missing$/);
  await read('03-recruitment-en');
  sent = orders.length;
  await speak('fr');
  await expect(deal).toBeDisabled();
  await expect(deal).toHaveText(/^Il manque\s[\d\s,]+\sT\sd’uranium$/);
  await read('04-recruitment-fr');
  expect(orders).toHaveLength(sent);
  expect(faults).toEqual([]);
});
