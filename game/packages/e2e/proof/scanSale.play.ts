/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md §O3.6 | docs/DIPLOMACY.md §3 | docs/GAME_BOOK.md §11 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md §O3.6 | docs/DIPLOMACY.md §3 | docs/GAME_BOOK.md §11 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** Career: prepareCareer.ts commerce, with TIME_SCALE=1440. The visitor is
 * already docked at the host port with three tonnes of ore. */
import { test, type Page } from '@playwright/test';
import {
  answer, button, camera, choose, command, confirm, expect, field, hail, inFrench, listen, login, open, refresh,
  screen, seat, told, view, wheel, world, write,
} from './courtSteps';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';
import { openBlock } from '../tests/panelBlocks';

test.use({ viewport: screen });
const PRICE = 1.25;

test('Buy a dated scan from the hold and reopen the same copy later', async ({ page: host, browser }, info) => {
  test.setTimeout(420_000);
  const shot = camera(info);
  const guest = await seat(browser, info, 'guest');
  const errors = listen([host, guest]);
  const sheet = (page: Page) => page.locator('.dip-sheet');
  const buildings = (page: Page) => sheet(page).locator('details').filter({ hasText: /^Buildings/ });
  const mines = async (page: Page) =>
    (await buildings(page).innerText()).split('\n').filter((line) => /^Mine/.test(line)).sort();
  try {
    await test.step('Open a direct channel', async () => {
      await login(guest, 'freight-87@atg.local');
      await hail(guest, 'Zemi');
      await login(host, 'exchange-176@atg.local');
      await open(host, 'Comms');
      await answer(host, 'Outbound');
    });

    await test.step('Offer a scan of the port world for ore', async () => {
      await view(host, 'Charts');
      await choose(field(host, 'Recipient'), 'Outbound');
      await button(host, 'Share view').click();
      await confirm(host, 'Issue grant');
      await told(host, 'Live grant issued.');
      await button(host, 'New share').click();
      await button(host, 'Scan report').click();
      await choose(field(host, 'Recipient'), 'Outbound');
      await choose(field(host, 'Deep scan target'), 'Zemi');
      await host.getByRole('checkbox', { name: /Ask for payment/ }).click();
      await choose(field(host, 'Payment resource'), 'Ore');
      await write(host.getByRole('spinbutton', { name: 'Amount in tons' }), String(PRICE));
      await button(host, 'Offer report').click();
      await shot(host, '01-host-terms');
      await confirm(host, 'Offer report');
      await told(host, 'Report offered.');
    });

    await test.step('Read the price without the report, then pay', async () => {
      await guest.bringToFront();
      await open(guest, 'Comms');
      await view(guest, 'Charts');
      await button(guest, /Zemi.*Offer from Portmaster/).click();
      await expect(sheet(guest)).toContainText('1.25 T Ore');
      await expect(guest.getByText(/Recorded intel/)).toHaveCount(0);
      await expect(field(sheet(guest), /Pay from/i).locator('option:checked')).toHaveText(/3 T Ore/);
      await shot(guest, '02-sealed-offer');
      await inFrench(guest, async () => {
        await expect(button(guest, 'Acheter le rapport')).toBeEnabled();
        await shot(guest, '02-sealed-offer-fr');
      });
      await button(guest, 'Buy report').click();
      await shot(guest, '03-payment');
      await confirm(guest, 'Pay and open');
      await expect(guest.getByText(/Recorded intel/)).toBeVisible();
      await expect(button(guest, 'Buy report')).toHaveCount(0);
      await buildings(guest).locator('summary').click();
      await shot(guest, '04-delivered');
    });
    const dated = (await sheet(guest).locator('time').first().getAttribute('datetime'))!;
    const recorded = await mines(guest);
    expect(recorded).toEqual(['Mine · L1', 'Mine · L2']);

    await test.step('Both sides see the settled price', async () => {
      const helm = await command(guest, /First hauler/i);
      await openTab(helm, 'Hold');
      await expect(helm.getByRole('region', { name: 'Cargo hold' })).toContainText(/ore · 1\.[78]/);
      await shot(guest, '05-hold-debited');
      await refresh(host);
      await button(host, /Zemi.*Copy to Outbound/).click();
      await expect(sheet(host)).toContainText('1.25 T Ore');
      await expect(button(host, 'Withdraw offer')).toHaveCount(0);
      await shot(host, '06-host-receipt');
    });

    await test.step('The port world changes after the sale', async () => {
      await open(host, /Zemi/);
      const site = button(host, /^Tile \d+ — mine L1/i);
      await site.waitFor();
      await host.waitForTimeout(2_000);
      const tile = (await site.boundingBox())!;
      await host.mouse.click(tile.x + tile.width / 2, tile.y + tile.height / 2);
      const station = host.getByRole('region', { name: 'Building settings' });
      await openBlock(station, 'change');
      await button(station, 'Level up → L2').click();
      await confirmSpend(host);
      await expect(button(host, /^Tile \d+ — mine L2/i)).toHaveCount(2, { timeout: 120_000 });
      await expect(station.locator('.ls-status-pill').first()).toHaveText('active', { timeout: 60_000 });
      await shot(host, '07-mine-raised');
    });

    await test.step('After signing in again the copy keeps its date and its content', async () => {
      await guest.bringToFront();
      await button(guest, 'Log out').click();
      await login(guest, 'freight-87@atg.local');
      const live = await world(guest, 'Zemi');
      await shot(guest, '08-live-world');
      await expect(live).toContainText('mine L2 (active), mine L2 (active)');
      await open(guest, 'Comms');
      await view(guest, 'Charts');
      await button(guest, /Zemi.*Copy from Portmaster/).click();
      await expect(sheet(guest).locator('time').first()).toHaveAttribute('datetime', dated);
      await buildings(guest).locator('summary').click();
      expect(await mines(guest)).toEqual(recorded);
      await wheel(guest, sheet(guest), buildings(guest).getByText('Market · L2'));
      await shot(guest, '09-copy-reopened');
    });
    expect(errors).toEqual([]);
  } catch (reason) {
    for (const [name, page] of Object.entries({ guest, host })) await shot(page, 'last-' + name).catch(() => undefined);
    throw reason;
  } finally {
    await guest.context().close();
  }
});
