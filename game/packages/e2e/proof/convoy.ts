/** @spec docs/BACKLOG.md#O3-2 | docs/BACKLOG.md#O6-32 | docs/BOURSE.md §§1–6/9/10 | docs/BROADCAST.md §7 | docs/AUDIO_PLAN.md §11 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §5 | docs/OVERHAUL.md §O6.32 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2 | docs/BACKLOG.md#O6-32 | docs/BOURSE.md §§1–6/9/10 | docs/BROADCAST.md §7 | docs/AUDIO_PLAN.md §11 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §5 | docs/OVERHAUL.md §O6.32 */
/** @verifies docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §§10/11 | docs/AUDIO_TAKES.md | docs/BROADCAST.md §7 */
/** @verifies docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §§10/11 | docs/AUDIO_TAKES.md | docs/BROADCAST.md §7 */
import type { Recording } from './studio';
import { BOURSE_MAX_SHARE_PCT } from '@atg/shared';
import { expect, type Browser, type Page, type TestInfo } from '@playwright/test';
import {
  aboard,
  button,
  dialog,
  enter,
  key,
  confirm,
  hostOpen,
  shot,
  tab,
  ticket,
  tune,
  tv,
} from './channelSteps';
async function selectTarget(p: Page, role: RegExp, world: string, proof: TestInfo, tag: string) {
  await p.bringToFront();
  await key(p, 'f');
  const ships = p.getByRole('complementary', { name: 'Fleet roster' });
  await button(ships, role).click();
  await button(p, 'Command ship').click();
  await button(p, 'Send ship').click();
  const list = p.getByRole('combobox', { name: 'Choose destination' });
  await expect(list.getByRole('option', { name: world, exact: true })).toHaveCount(1, { timeout: 15000 });
  await list.click();
  await p.keyboard.type(world);
  await key(p, 'Enter');
  const review = p.getByRole('dialog', { name: 'Review course' });
  await expect(review).toContainText(world);
  await expect(review).toContainText('150.78 pc');
  await shot(p, proof, tag + '-manifest');
  await button(review, 'Launch').click();
  await expect(p.locator('.galaxy-notice')).toContainText('Course plotted.');
  await expect(p.getByRole('region', { name: 'Active fleet operations' })).toContainText(world);
  await p.waitForTimeout(820);
  await shot(p, proof, tag + '-travel');
}
async function setPair(p: Page, resource: 'Ore' | 'Silicon') {
  const select = tv(p).getByRole('combobox', { name: 'I give', exact: true });
  await select.press('Home');
  await p.keyboard.type('silicon');
  await expect(select).toHaveValue('silicon');
  if (resource === 'Ore') await button(tv(p), 'Swap the two resources').click();
}

async function rejoinClaims(p: Page) {
  await key(p, 'Escape');
  await Promise.all([
    p.waitForEvent('load'),
    p.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await button(p.getByRole('navigation', { name: 'Main', exact: true }), 'Market').click();
  await button(p.getByRole('navigation', { name: 'Market', exact: true }), 'Claims').click();
}
async function collect(p: Page, what: RegExp, port: string) {
  const cargo = p
    .getByRole('tabpanel')
    .getByRole('article')
    .filter({ hasText: what })
    .filter({ hasText: port })
    .first();
  await expect(cargo).toBeVisible();
  await button(cargo, 'Collect').click();
  await button(dialog(p), 'Review collection').click();
  await button(dialog(p), 'Collect').click();
  await expect(dialog(p)).not.toBeVisible();
  await expect(p.getByRole('status').filter({ hasText: 'Collection completed.' })).toBeVisible();
}
async function arrive(p: Page) {
  await p.bringToFront();
  await expect(button(p, 'Send ship')).toBeEnabled({ timeout: 260_000 });
  await tune(p, true);
  await tab(p, 'Manifest').click();
}
async function handOver(p: Page, resource: string, proof: TestInfo, tag: string, ear?: Recording) {
  const shipment = tv(p).getByRole('article').filter({ hasText: resource });
  await expect(button(shipment, 'Deliver')).toBeEnabled();
  await button(shipment, 'Deliver').click();
  await shot(p, proof, tag + '-seal');
  await confirm(p, /^Confirm · Deliver/, ear, 'delivery');
  await expect(shipment).toHaveCount(0);
  await shot(p, proof, tag + '-handed');
}
export async function runConvoy(
  host: Page,
  browser: Browser,
  proof: TestInfo,
  capture?: () => Promise<Recording>,
) {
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
    const ear = await hostOpen(host, proof, capture);
    await guest.bringToFront();
    await aboard(guest, 'freight-87');
    await tune(guest, true);
    await expect(button(tv(guest), /Drarim/)).toBeVisible();
    await expect(tv(guest)).not.toContainText('Zemi');
    await expect(button(tv(guest), 'Open place')).toBeDisabled();
    await shot(guest, proof, '03-no-access');
    await tab(guest, 'Depots').click();
    await button(tv(guest), 'Set share · Silicon').click();
    const lever = dialog(guest).getByRole('slider', { name: 'Share cap' });
    await expect(lever).toHaveValue('50');
    await lever.press('Home');
    await expect(lever).toHaveValue('0');
    await lever.press('End');
    await expect(lever).toHaveValue(String(BOURSE_MAX_SHARE_PCT));
    for (let i = 0; i < (BOURSE_MAX_SHARE_PCT - 49); i++) {
      await lever.press('ArrowLeft');
    }
    await expect(lever).toHaveValue('49');
    await shot(guest, proof, '03-share');
    await button(dialog(guest), 'Review').click();
    await confirm(guest, /^Confirm · Set share/);
    await expect(tv(guest).getByRole('row').filter({ hasText: 'Silicon' })).toContainText('49 %');
    await key(guest, 'Escape');
    await selectTarget(guest, /Sovereign/, 'Zemi', proof, '04-visit');
    await expect(button(guest, 'Send ship')).toBeEnabled({ timeout: 260_000 });
    await host.bringToFront();
    await setPair(host, 'Ore');
    const validity = tv(host).getByRole('combobox', { name: 'Validity' });
    await validity.press('End');
    await validity.press('ArrowUp');
    await expect(validity).toHaveValue('168');
    await ticket(host, '1', '2');
    await shot(host, proof, '05-cost');
    await confirm(host, 'Sign order', ear, 'teletype');
    await expect(button(tv(host), /^Use price · Asks/).first()).toBeVisible();
    await shot(host, proof, '06-depth');
    await guest.bringToFront();
    await tune(guest, true);
    await expect(button(tv(guest), /Zemi/)).toContainText('Open', { timeout: 15000 });
    await button(tv(guest), /Zemi/).click();
    await setPair(guest, 'Silicon');
    await shot(guest, proof, '07-visitor');
    await tab(guest, 'Compare').click();
    await expect(tv(guest)).toContainText('Executable');
    await expect(tv(guest)).toContainText('0.997 T');
    await shot(guest, proof, '08-price');
    await expect(button(tv(guest), 'Open book · Zemi')).toBeVisible();
    await button(tv(guest), 'Open book · Zemi').click();
    await button(tv(guest), /^Use price · Asks/)
      .first()
      .click();
    await enter(tv(guest).getByRole('textbox', { name: /^Quantity/ }), '9');
    await enter(tv(guest).getByRole('textbox', { name: /^Maximum price/ }), '2');
    const reserve = tv(guest).getByRole('combobox', { name: /^Depot/ });
    await reserve.press('Home');
    await reserve.press('ArrowDown');
    await button(tv(guest), 'Read receipt').click();
    await expect(dialog(guest)).toContainText('This lock exceeds your share cap.');
    // The cap is a share of the silicon left in store, which varies with the career.
    await expect(dialog(guest)).toContainText(/Shortfall · [\d.]+ T Silicon/);
    await expect(button(dialog(guest), 'Sign order')).toHaveCount(0);
    await expect(button(dialog(guest), 'Get a new receipt')).toBeEnabled();
    await shot(guest, proof, '08-refusal');
    await key(guest, 'Escape');
    await expect(dialog(guest)).toHaveCount(0);
    await ticket(guest, '1', '2');
    await expect(dialog(guest)).toContainText('0.997 T');
    await expect(dialog(guest)).toContainText('Delivery bond');
    await expect(dialog(guest)).toContainText('0.2 T');
    await shot(guest, proof, '09-bond');
    await confirm(guest, 'Sign order');
    await tab(guest, 'Positions').click();
    await expect(button(tv(guest), /^Resell · Zemi · Ore/i)).toBeVisible();
    await shot(guest, proof, '10-title');
    await button(tv(guest), /^Resell · Zemi · Ore/i).click();
    await expect(tv(guest).getByRole('combobox', { name: /^Depot/ })).toHaveValue('title');
    await enter(tv(guest).getByRole('textbox', { name: /^Quantity/ }), '0.3');
    await enter(tv(guest).getByRole('textbox', { name: /^Minimum price/ }), '2');
    await button(tv(guest), 'Read receipt').click();
    await expect(dialog(guest)).toContainText('Title here');
    await shot(guest, proof, '11-resale');
    await confirm(guest, 'Sign order');
    await host.bringToFront();
    await button(tv(host), 'Refresh').click();
    await button(tv(host), 'Swap the two resources').click();
    await expect(button(tv(host), /^Use price · Asks/).first()).toBeVisible();
    await ticket(host, '0.3', '2');
    await confirm(host, 'Sign order', ear, 'bell');
    await guest.bringToFront();
    await tab(guest, 'Positions').click();
    await button(tv(guest), 'Refresh').click();
    await expect(tv(guest)).toContainText('1.402 T');
    await expect(tv(guest)).toContainText('0.697 T');
    await shot(guest, proof, '12-cleared');
    await button(tv(guest), /^Seal parcel · Zemi · Ore/i).click();
    const destination = dialog(guest).getByRole('combobox', { name: /^Destination/ });
    await destination.press('ArrowDown');
    await enter(dialog(guest).getByRole('textbox', { name: /^Quantity/ }), '0.6');
    await button(dialog(guest), 'Review').click();
    await confirm(guest, /^Confirm · Seal parcel/);
    await tab(guest, 'Manifest').click();
    const outbound = tv(guest).getByRole('article', { name: /Zemi.*Drarim.*Ore/i });
    const inbound = tv(guest).getByRole('article', { name: /Drarim.*Zemi.*Silicon/i });
    await expect(inbound).toBeVisible();
    await expect(outbound).toBeVisible();
    await shot(guest, proof, '13-routes');
    await button(outbound, 'Find a carrier').click();
    const reward = dialog(guest).getByRole('combobox', { name: /^Reward/ });
    await reward.press('Home');
    await guest.keyboard.type('carbon');
    await expect(reward).toHaveValue('carbon');
    await dialog(guest)
      .getByRole('combobox', { name: /^Depot/ })
      .press('ArrowDown');
    await enter(dialog(guest).getByRole('textbox', { name: /^Quantity/ }), '0.1');
    await button(dialog(guest), 'Review').click();
    await shot(guest, proof, '14-reward');
    await confirm(guest, /^Confirm · Find a carrier/);
    await host.bringToFront();
    await button(tv(host), 'Refresh').click();
    await tab(host, 'Haulage').click();
    await expect(tv(host)).toContainText('Drarim');
    await shot(host, proof, '15-contract');
    await button(tv(host), 'Accept trip').click();
    await dialog(host).getByRole('combobox', { name: /^Ship/ }).press('ArrowDown');
    await button(dialog(host), 'Review').click();
    await confirm(host, /^Confirm · Accept trip/);
    await tab(host, 'Manifest').click();
    await button(tv(host), 'Load').click();
    await button(dialog(host), 'Review').click();
    await confirm(host, /^Confirm · Load/, ear, 'load');
    await expect(tv(host)).toContainText('Aboard');
    await shot(host, proof, '16-in-hold');
    await expect(button(tv(host), 'Deliver')).toHaveCount(0);
    await guest.bringToFront();
    await button(inbound, 'Load').click();
    await button(dialog(guest), 'Review').click();
    await confirm(guest, /^Confirm · Load/);
    await expect(inbound).toContainText('Aboard');
    await expect(inbound).toContainText('1.402 T');
    await expect(outbound).toContainText('0.6 T');
    await expect(outbound).toContainText('0.1 T');
    await expect(outbound).toContainText('Aboard');
    await shot(guest, proof, '17-loaded');
    await expect(button(outbound, 'Deliver')).toHaveCount(0);
    await key(guest, 'Escape');
    await selectTarget(guest, /First hauler/, 'Zemi', proof, '18-silicon');
    await host.bringToFront();
    await key(host, 'Escape');
    await selectTarget(host, /First hauler/, 'Drarim', proof, '19-ore');
    await arrive(guest);
    await handOver(guest, 'Silicon', proof, '20-silicon');
    await arrive(host);
    await handOver(host, 'Ore', proof, '21-ore', ear);
    await guest.bringToFront();
    await button(tv(guest), 'Refresh').click();
    await expect(tv(guest).getByRole('article')).toHaveCount(0);
    await tab(guest, 'Positions').click();
    await expect(tv(guest)).toContainText('0.097 T');
    await shot(guest, proof, '22-title');
    await button(tv(guest), /^Withdraw · Zemi · Ore/i).click();
    await button(dialog(guest), 'Review').click();
    await confirm(guest, /^Confirm · Withdraw/);
    await expect(tv(guest)).toContainText('No outstanding titles or deliveries.');
    await rejoinClaims(guest);
    await expect(guest.getByRole('tabpanel')).toContainText('Sealed delivery');
    await expect(guest.getByRole('tabpanel')).toContainText('Title withdrawal');
    await expect(guest.getByRole('tabpanel')).toContainText('0.097 T');
    await shot(guest, proof, '23-claims');
    await collect(guest, /Ore/i, 'Drarim');
    await collect(guest, /Ore/i, 'Zemi');
    await expect(guest.getByRole('tabpanel')).toContainText('No parcels awaiting pickup');
    await shot(guest, proof, '24-stock');
    await host.bringToFront();
    await rejoinClaims(host);
    await expect(host.getByRole('tabpanel')).toContainText('Freight reward');
    await expect(host.getByRole('tabpanel')).toContainText('0.1 T');
    await shot(host, proof, '25-pay');
    await collect(host, /Carbon/i, 'Drarim');
    await expect(host.getByRole('tabpanel')).toContainText('No parcels awaiting pickup');
    await shot(host, proof, '26-payment');
    expect(errors).toEqual([]);
  } finally {
    await guest.close();
  }
}
