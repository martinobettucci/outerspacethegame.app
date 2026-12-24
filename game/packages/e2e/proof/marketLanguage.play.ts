/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @verifies docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { assertPublicTime } from '../../client/src/i18n/timeDisplayAudit';
import { test, expect, type Page, type Locator } from '@playwright/test';
import { button, key, shot, enter, aboard } from './channelSteps';
import { collectClipping } from '../tests/clipping';
test.use({
  viewport:
    process.env.ATG_SMALL_VIEW === '1' ? { width: 1152, height: 720 } : { width: 1280, height: 800 },
});
test('Keep the port owner in English and the visiting trader in French after a stale quote', async ({
  page: host,
  browser,
}, proof) => {
  test.setTimeout(180000);
  const guest = await browser.newPage({
    baseURL: proof.project.use.baseURL,
    viewport: host.viewportSize(),
    reducedMotion: 'reduce',
  });
  const faults: string[] = [];
  let refused = 0;
  for (const p of [host, guest]) {
    p.on('pageerror', (err) => faults.push(err.message));
    p.on('console', (m) => {
      if (m.type() !== 'error' || m.text().includes('401 (Unauthorized)')) return;
      if (p === guest && m.text().includes('404 (Not Found)')) refused++;
      else faults.push(m.text());
    });
  }
  const exact = (name: string) => ({ name, exact: true });
  const market = (p: Page, lang: string) =>
    p.getByRole('navigation', exact(lang === 'fr' ? 'Marché' : 'Market'));
  const d = (p: Page) => p.getByRole('dialog');
  const port = (p: Page, name: string) => p.getByRole('complementary', exact(name));
  const refresh = async (p: Page, where: Locator, title: string) => {
    await p.bringToFront();
    const update = button(where, title);
    await update.click();
    await expect(update).toBeEnabled();
  };
  async function sign(action: string, success: string) {
    await button(d(host), action).click();
    await expect(button(d(host), 'Back to terms')).toBeVisible();
    await button(d(host), action).click();
    await expect(d(host)).not.toBeVisible();
    await expect(host.getByRole('status').filter({ hasText: success })).toBeVisible();
  }
  try {
    await aboard(host, 'exchange-176');
    await button(host.getByRole('navigation', exact('Main')), 'Market').click();
    await button(market(host, 'en'), 'Trading').click();
    await button(host, 'Post price').first().click();
    await expect(d(host).getByRole('combobox', exact('Visitor pays'))).toHaveValue('ore');
    await expect(d(host).getByRole('combobox', exact('Planet pays'))).toHaveValue('carbon');
    await enter(d(host).getByRole('spinbutton', exact('Daily input (T)')), '2');
    await enter(d(host).getByRole('spinbutton', exact('Lifetime input (T)')), '2');
    await sign('Post fixed price', 'Market terms updated.');
    await shot(host, proof, 'en-priced');
    await guest.bringToFront();
    await aboard(guest, 'freight-87');
    await button(guest, 'Bridge settings').click();
    await guest.getByRole('radio', exact('Français')).click();
    const rail = guest.getByRole('navigation', exact('Navigation principale'));
    await expect(rail).toBeVisible();
    await key(guest, 'Escape');
    await button(rail, 'Marché').click();
    await button(market(guest, 'fr'), 'Échanges').click();
    const location = port(guest, 'Port et vaisseau');
    const where = location.getByRole('combobox', exact('Port marchand'));
    await expect(where.getByRole('option', { name: /Zemi.*Visiteur/ })).toHaveCount(1);
    await where.press('End');
    await expect(button(guest, 'Échanger').first()).toBeVisible();
    await expect(location.getByText('3 T', { exact: true })).toBeVisible();
    await shot(guest, proof, 'fr-priced');
    await button(guest, 'Échanger').first().click();
    const amount = d(guest).getByRole('spinbutton', exact('Vous payez · Minerai (T)'));
    await enter(amount, '1');
    await button(d(guest), 'Vérifier l’échange').click();
    await expect(button(d(guest), 'Confirmer l’échange')).toBeVisible();
    await expect(d(guest)).toContainText(/Marché \d+ · Emplacement 1/);
    await expect(d(guest)).not.toContainText(/Market \d+/);
    await assertPublicTime(guest.locator('body'), {
      lang: 'fr',
      forbiddenRate: Number(process.env.TIME_SCALE ?? 1),
    });
    await shot(guest, proof, 'fr-signature');
    await refresh(host, port(host, 'Port and vessel'), 'Refresh exchange');
    await button(host, 'Terms').first().click();
    await sign('Close pair', 'Pair closed.');
    await shot(host, proof, 'en-closed');
    await guest.bringToFront();
    await button(d(guest), 'Confirmer l’échange').click();
    const alert = d(guest).getByRole('alert');
    await expect(alert).toContainText('Aucune paire de marché active à cet emplacement.');
    await expect(alert).not.toContainText(/No active market pair|Action impossible/);
    await expect.poll(() => refused).toBe(1);
    await shot(guest, proof, 'fr-stale');
    console.log('SCREEN fr-stale', JSON.stringify(await d(guest).innerText()));
    expect(await guest.locator('body').evaluate(collectClipping)).toEqual([]);
    await key(guest, 'Escape');
    await expect(button(d(guest), 'Vérifier l’échange')).toBeVisible();
    await key(guest, 'Escape');
    await expect(d(guest)).not.toBeVisible();
    await refresh(guest, location, 'Actualiser le marché');
    await expect(location.getByText('3 T', { exact: true })).toBeVisible();
    await expect(button(guest, 'Échanger')).toHaveCount(0);
    await expect(host.getByRole('navigation', exact('Main'))).toBeVisible();
    expect(refused).toBe(1);
    expect(faults).toEqual([]);
  } finally {
    await guest.close();
  }
});
