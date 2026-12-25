/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 | docs/MANUAL_PLAN.md §10.32 */
import { test, expect } from '@playwright/test';
import { aboard, button, enter, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';

test.use({
  viewport: process.env.ATG_SMALL_VIEW === '1' ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
});

test('A market notice and a chart notice are read again after each language change', async ({ page }, proof) => {
  test.setTimeout(180_000);
  const faults: string[] = [];
  const orders: string[] = [];
  page.on('pageerror', (e) => faults.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) faults.push(m.text());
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
  const dialog = page.getByRole('dialog');
  const said = (text: string) => page.getByRole('status').filter({ hasText: text });
  const clean = async () => expect(await page.locator('body').evaluate(collectClipping)).toEqual([]);

  await aboard(page, 'exchange-176');
  await button(nav, 'Market').click();
  await button(page.getByRole('navigation', { name: 'Market', exact: true }), 'Trading').click();
  await button(page, 'Post price').first().click();
  await enter(dialog.getByRole('spinbutton', { name: 'Daily input (T)', exact: true }), '2');
  await button(dialog, 'Post fixed price').click();
  await button(dialog, 'Post fixed price').click();
  await expect(said('Market terms updated.')).toBeVisible();
  await shot(page, proof, '01-market-en');
  let sent = orders.length;
  await speak('fr');
  await expect(said('Conditions du marché mises à jour.')).toBeVisible();
  await expect(said('Market terms updated.')).toHaveCount(0);
  await shot(page, proof, '02-market-fr');
  await clean();
  await speak('en');
  await expect(said('Market terms updated.')).toBeVisible();
  expect(orders).toHaveLength(sent);

  await button(nav, 'Galaxy').click();
  await key(page, 'f');
  await button(page, 'Command ship').first().click();
  const vessel = page.getByRole('complementary').filter({ has: button(page, 'Trade') });
  // The tab comes first. Each local offer below adds its own Trade button once it has loaded.
  await button(vessel, 'Trade').first().click();
  await button(vessel, 'Automatic orders').click();
  await button(dialog, 'Add order').click();
  await button(dialog, 'Review orders').click();
  await button(dialog, 'Save orders').click();
  await expect(said('Automatic orders saved.')).toBeVisible();
  await shot(page, proof, '03-chart-en');
  sent = orders.length;
  await speak('fr');
  await expect(said('Ordres automatiques enregistrés.')).toBeVisible();
  await shot(page, proof, '04-chart-fr');
  await clean();
  await expect(said('Ordres automatiques enregistrés.')).toHaveCount(0, { timeout: 12_000 });
  expect(orders).toHaveLength(sent);
  expect(faults).toEqual([]);
});
