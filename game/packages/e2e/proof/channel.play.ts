/** @spec docs/BACKLOG.md#O3-2 | docs/BACKLOG.md#O6-32 | docs/BOURSE.md §§1–6/9/10 | docs/BROADCAST.md §7 | docs/AUDIO_PLAN.md §11 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §5 | docs/OVERHAUL.md §O6.32 */
/** @verifies docs/BACKLOG.md#O3-2 | docs/BACKLOG.md#O6-32 | docs/BOURSE.md §§1–6/9/10 | docs/BROADCAST.md §7 | docs/AUDIO_PLAN.md §11 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §5 | docs/OVERHAUL.md §O6.32 */
import { expect, test } from '@playwright/test';
import { aboard, button, confirm, hostOpen, shot, tab, ticket, tune, tv } from './channelSteps';
const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: small ? { reducedMotion: 'reduce' } : {},
});
test('Channel four pairs a governor and a pilot by their visited ports', async ({
  page: host,
  browser,
}, proof) => {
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
    await button(tv(host), 'Swap the two resources').click();
    await ticket(host, '1', '2');
    await shot(host, proof, '03-draft');
    await confirm(host, 'Sign order');
    await expect(button(tv(host), /^Use price · Asks/).first()).toBeVisible();
    await shot(host, proof, '04-depth');
    await guest.bringToFront();
    await aboard(guest, 'freight-87');
    await tune(guest, true);
    await expect(button(tv(guest), /Zemi/)).toContainText('Open');
    await shot(guest, proof, '05-visitor');
    await tab(guest, 'Compare').click();
    await expect(tv(guest)).toContainText('Executable');
    await shot(guest, proof, '06-depth');
    await tab(guest, 'Depots').click();
    await shot(guest, proof, '07-depot');
    await expect(tv(guest)).toContainText('Drarim');
    const siliconRow = tv(guest).getByRole('row').filter({ hasText: 'Silicon' });
    await expect(siliconRow).toBeVisible();
    // The Forged of the port wear out a few kilograms of the 30 T delivered.
    const held = Number((await siliconRow.innerText()).match(/([\d.]+)\s*T/)![1]);
    expect(held).toBeGreaterThan(29.7);
    expect(held).toBeLessThanOrEqual(30);
    await expect(button(tv(guest), 'Set share · Silicon')).toBeEnabled();
    expect(errors).toEqual([]);
  } finally {
    await guest.close();
  }
});
