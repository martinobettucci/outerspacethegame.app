/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { expect, test, type Page } from '@playwright/test';
import {
  aboard,
  button,
  confirm,
  dialog,
  enter,
  hostOpen,
  key,
  shot,
  tab,
  ticket,
  tune,
  tv,
} from './channelSteps';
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
test('Sell for a given date, resell from the right book and deliver only after maturity', async ({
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
  const errors: string[] = [];
  for (const window of [guest, host]) window.on('pageerror', (e) => errors.push(e.message));
  try {
    await host.bringToFront();
    await hostOpen(host, proof);
    const h = tv(host),
      g = tv(guest);
    await silicon(host);
    await button(h, 'Swap the two resources').click();

    await h.getByRole('radio', { name: /D\+7/ }).click();
    await expect(h).toContainText('Date not fixed');
    const duration = h.getByRole('combobox', { name: /^(Order duration|Validity|Duration|Keep)/ });
    await duration.press('End');
    await duration.press('ArrowUp');
    await expect(duration).toHaveValue('168');
    await ticket(host, '1', '2');
    await expect(dialog(host)).toContainText('Maturity');
    await shot(host, proof, '03-forward-estimate');
    await confirm(host, 'Sign order');
    await expect(button(h, /^Use price · Asks/).first()).toBeVisible();
    await shot(host, proof, '04-open');
    await h.getByRole('radio', { name: /^Spot/ }).click();
    await expect(h).toContainText('No orders on this pair.');
    await expect(button(h, /^Use price · Asks/)).toHaveCount(0);
    await h.getByRole('radio', { name: /D\+14/ }).click();
    await expect(h).toContainText('Date not fixed');
    await expect(h).toContainText('No orders on this pair.');
    await h.getByRole('radio', { name: /D\+7/ }).click();
    await expect(button(h, /^Use price · Asks/).first()).toBeVisible();
    await tab(host, 'Orders').click();
    await expect(h).toContainText('Maturity');
    await shot(host, proof, '05-expiry');
    await guest.bringToFront();
    await aboard(guest, 'freight-87');
    await tune(guest, true);
    await button(g, /Zemi/).click();
    await silicon(guest);

    await tab(guest, 'Compare').click();
    const term = g.getByRole('combobox', { name: 'Series' });
    await term.press('ArrowDown');
    await expect(term).toHaveValue('7');
    await expect(g).toContainText('0.997 T');
    await shot(guest, proof, '06-query');
    await button(g, 'Open book · Zemi').click();
    await expect(button(g, /^Use price · Asks/).first()).toBeVisible();
    await ticket(guest, '1', '2');
    await expect(dialog(guest)).toContainText('Delivery bond');
    await expect(dialog(guest)).toContainText('0.2 T');
    await shot(guest, proof, '07-term-bond');
    await confirm(guest, 'Sign order');
    await tab(guest, 'Manifest').click();
    await expect(g).toContainText('No outstanding trips');
    await tab(guest, 'Positions').click();
    await expect(g).toContainText('Forward position');
    await expect(button(g, /^Seal parcel/)).toHaveCount(0);
    await expect(button(g, /^Withdraw/)).toHaveCount(0);
    await shot(guest, proof, '08-rights');
    await button(g, /^Resell · Zemi · Ore/i).click();
    const reserve = g.getByRole('combobox', { name: /^Depot/ });
    await expect(reserve).toHaveValue('title');
    await enter(g.getByRole('textbox', { name: /^Quantity/ }), '0.3');
    await enter(g.getByRole('textbox', { name: /^Minimum price/ }), '2');
    await button(g, 'Read receipt').click();
    await expect(dialog(guest)).toContainText('Title here');
    await shot(guest, proof, '09-titles');
    await confirm(guest, 'Sign order');
    await host.bringToFront();
    await tab(host, 'Book').click();
    await button(h, 'Refresh').click();
    await button(h, 'Swap the two resources').click();
    await expect(button(h, /^Use price · Asks/).first()).toBeVisible();
    await ticket(host, '0.3', '2');
    await confirm(host, 'Sign order');
    await guest.bringToFront();
    await tab(guest, 'Positions').click();
    await button(g, 'Refresh').click();
    await expect(g).toContainText('1.402 T');
    await expect(g).toContainText('0.697 T');
    await shot(guest, proof, '10-offset');
    await key(guest, 'Escape');
    await Promise.all([
      guest.waitForEvent('load'),
      guest.getByRole('link', { name: 'Reconnect to bridge' }).click(),
    ]);
    await expect(guest.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await tune(guest);
    await tab(guest, 'Positions').click();
    await expect(g).toContainText('0.697 T');
    await expect(button(g, /^Seal parcel · Zemi · Ore/i)).toBeVisible({ timeout: 260000 });
    await expect(g).not.toContainText('Forward position');
    await shot(guest, proof, '11-mature');
    await tab(guest, 'Manifest').click();
    await expect(g.getByRole('article', { name: /Drarim.*Zemi.*Silicon/i })).toBeVisible();
    await shot(guest, proof, '12-manifest');
    expect(errors).toEqual([]);
  } finally {
    await guest.close();
  }
});
