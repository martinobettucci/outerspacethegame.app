/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { expect, test, type Page } from '@playwright/test';
import { aboard, button, dialog, enter, hostOpen, key, shot, tab, tune, tv } from './channelSteps';
const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: small ? { reducedMotion: 'reduce' } : {},
});
async function silicon(p: Page) {
  const source = tv(p).getByRole('combobox', { name: 'I give', exact: true });
  await source.click();
  await p.keyboard.type('silicon');
  await key(p, 'Enter');
  await expect(source).toHaveValue('silicon');
}
async function finish(p: Page) {
  const panel = dialog(p);
  await expect(button(panel, 'Sign contract')).toBeEnabled();
  await button(panel, 'Sign contract').click();
  await expect(panel.getByRole('heading', { name: 'Contract recorded' })).toBeVisible({ timeout: 15500 });
  await expect(panel.getByRole('status').filter({ hasText: 'Instruction recorded.' })).toBeVisible();
  await expect(panel).not.toContainText('Waiting for my confirmation');
  await key(p, 'Escape');
  await expect(panel).toHaveCount(0);
}
async function compose(p: Page, kind: 'call' | 'put', days: number) {
  const desk = tv(p);
  await button(desk, 'Write').click();
  const form = desk.getByRole('form', { name: 'Write an agreement' });
  await form
    .getByText(kind === 'call' ? 'Deliver on demand' : 'Take in on demand', { exact: false })
    .first()
    .click();
  await enter(form.getByRole('textbox', { name: /^Amount/ }), '1');
  await enter(form.getByRole('textbox', { name: /^Rate/ }), '2');
  await enter(form.getByRole('textbox', { name: 'Premium', exact: true }), '0.3');
  const material = form.getByRole('combobox', { name: 'Premium paid in' });
  await material.click();
  await p.keyboard.type('silicon');
  await key(p, 'Enter');
  await expect(material).toHaveValue('silicon');
  await form.getByText(days + ' days', { exact: true }).click();
  await form.getByRole('combobox', { name: 'Depot', exact: true }).press('ArrowDown');
  await button(form, 'Review the agreement').click();
  await expect(button(dialog(p), 'Sign contract')).toBeEnabled();
}
test('Three pilots receive, transfer and use a fully covered put', async ({
  page: host,
  browser,
}, proof) => {
  test.setTimeout(520_000);
  const guest = await browser.newPage({
    baseURL: proof.project.use.baseURL,
    viewport: proof.project.use.viewport,
    reducedMotion: 'reduce',
    recordVideo: { dir: proof.outputDir, size: proof.project.use.viewport! },
  });
  const buyer = await browser.newPage({
    baseURL: proof.project.use.baseURL,
    viewport: proof.project.use.viewport,
    reducedMotion: 'reduce',
  });
  const errors: string[] = [];
  for (const window of [guest, host, buyer]) window.on('pageerror', (e) => errors.push(e.message));
  try {
    await host.bringToFront();
    await hostOpen(host, proof);
    const h = tv(host),
      g = tv(guest);
    await silicon(host);
    await button(h, 'Swap the two resources').click();

    await tab(host, 'Options').click();
    await expect(h).toContainText('No offer on this pair.');
    await shot(host, proof, '03-station');
    await compose(host, 'put', 14);
    await shot(host, proof, '04-pledge');
    await key(host, 'Escape');
    await expect(button(h, 'Review the agreement')).toBeFocused();
    await shot(host, proof, '05-controls');
    await button(h, 'Review the agreement').click();
    await finish(host);
    await button(h, 'Offers').click();
    await expect(button(h, 'Review offer cancellation')).toBeVisible();
    await shot(host, proof, '06-offer');
    await guest.bringToFront();
    await aboard(guest, 'freight-87');
    await tune(guest, true);
    await button(g, /Zemi/).click();
    await silicon(guest);

    await tab(guest, 'Options').click();
    await expect(g).toContainText('Not a party');
    const buy = g.getByRole('combobox', { name: 'Depot for the purchase' });
    await buy.press('ArrowDown');
    await shot(guest, proof, '07-sale');
    await button(g, 'Review purchase').click();
    await expect(button(dialog(guest), 'Sign contract')).toBeEnabled();
    await shot(guest, proof, '08-premium');
    await finish(guest);
    await button(g, /My rights and cover/).click();
    const resell = g.getByRole('textbox', { name: /New premium in tonnes/ });
    await expect(resell).toBeVisible();
    await enter(resell, '0.5');
    await shot(guest, proof, '09-resell');
    await button(g, 'Review resale').click();
    await finish(guest);
    await expect(button(g, 'Review resale withdrawal')).toBeVisible();
    await shot(guest, proof, '10-resale');
    await buyer.bringToFront();
    await aboard(buyer, 'trader-12');
    await tune(buyer, true);
    const b = tv(buyer);
    await button(b, /Zemi/).click();
    await silicon(buyer);
    await tab(buyer, 'Options').click();
    await expect(b).toContainText('Not a party');
    await b.getByRole('combobox', { name: 'Depot for the purchase' }).press('ArrowDown');
    await button(b, 'Review purchase').click();
    await expect(button(dialog(buyer), 'Sign contract')).toBeEnabled();
    await expect(dialog(buyer)).toContainText('Buy a resold agreement');
    await expect(dialog(buyer)).toContainText('0.5');
    await shot(buyer, proof, '11-third-pilot');
    await finish(buyer);
    await button(b, /My rights and cover/).click();
    await expect(b.getByRole('textbox', { name: /New premium in tonnes/ })).toBeVisible();
    await shot(buyer, proof, '12-holder');
    await guest.bringToFront();
    await button(g, 'Refresh').click();
    await expect(g).toContainText('No option held', { timeout: 26000 });
    await expect(button(g, 'Review exercise')).toHaveCount(0);
    await tab(guest, 'Positions').click();
    // Premium received less the original 0.300 T and the 0.002 T commission.
    await expect(g.getByRole('row', { name: /Zemi Silicon/ })).toContainText('+0.198 T');
    await shot(guest, proof, '13-net-premium');
    await buyer.bringToFront();
    await b.getByRole('combobox', { name: 'Depot for the exercise' }).press('ArrowDown');
    await button(b, 'Review exercise').click();
    await expect(button(dialog(buyer), 'Sign contract')).toBeEnabled();
    await shot(buyer, proof, '14-use-put');
    await finish(buyer);
    await button(b, 'Refresh').click();
    await expect(b).toContainText('No option held', { timeout: 26000 });
    await tab(buyer, 'Positions').click();
    // Exercise after the 0.500 T second premium and 0.005 T commission.
    await expect(b.getByRole('row', { name: /Zemi Silicon/ })).toContainText('+1.495 T');
    await shot(buyer, proof, '15-net');
    await host.bringToFront();
    await tab(host, 'Positions').click();
    await button(h, 'Refresh').click();
    await expect(h.getByRole('row', { name: /Zemi Ore/ })).toContainText('+1 T');
    await shot(host, proof, '16-writer');
    expect(errors).toEqual([]);
  } finally {
    await buyer.close();
    await guest.close();
  }
});
