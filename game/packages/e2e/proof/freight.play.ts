/** @spec docs/BACKLOG.md#O3-2 | docs/BACKLOG.md#O6-32 | docs/BOURSE.md §§1–6/9/10 | docs/BROADCAST.md §7 | docs/AUDIO_PLAN.md §11 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §5 | docs/OVERHAUL.md §O6.32 */
/** @verifies docs/BACKLOG.md#O3-2 | docs/BACKLOG.md#O6-32 | docs/BOURSE.md §§1–6/9/10 | docs/BROADCAST.md §7 | docs/AUDIO_PLAN.md §11 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §5 | docs/OVERHAUL.md §O6.32 */
import { expect, test, type Page, type TestInfo } from '@playwright/test';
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

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: small ? { reducedMotion: 'reduce' } : {},
});
test('Visit a merchant before opening its exchange and share a convoy', async ({
  page: host,
  browser,
}, proof) => {
  test.setTimeout(800_000);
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
    await guest.bringToFront();
    await aboard(guest, 'freight-87');
    await tune(guest, true);
    await expect(button(tv(guest), /Drarim/)).toBeVisible();
    await expect(tv(guest)).not.toContainText('Zemi');
    await expect(button(tv(guest), 'Open place')).toBeDisabled();
    await shot(guest, proof, '03-no-access');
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
    await confirm(host, 'Sign order');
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
    await shot(guest, proof, '08-price');
    await expect(button(tv(guest), 'Open book · Zemi')).toBeVisible();
    await button(tv(guest), 'Open book · Zemi').click();
    await button(tv(guest), /^Use price · Asks/)
      .first()
      .click();
    await ticket(guest, '1', '2');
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
    await confirm(host, 'Sign order');
    await guest.bringToFront();
    await tab(guest, 'Positions').click();
    await button(tv(guest), 'Refresh').click();
    await expect(tv(guest)).toContainText('1.401 T');
    await expect(tv(guest)).toContainText('0.698 T');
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
    await confirm(host, /^Confirm · Load/);
    await expect(tv(host)).toContainText('Aboard');
    await shot(host, proof, '16-in-hold');
    await guest.bringToFront();
    await button(inbound, 'Load').click();
    await button(dialog(guest), 'Review').click();
    await confirm(guest, /^Confirm · Load/);
    await expect(inbound).toContainText('Aboard');
    await expect(inbound).toContainText('1.401 T');
    await expect(outbound).toContainText('0.6 T');
    await expect(outbound).toContainText('0.1 T');
    await expect(outbound).toContainText('Aboard');
    await shot(guest, proof, '17-loaded');
    expect(errors).toEqual([]);
  } finally {
    await guest.close();
  }
});
