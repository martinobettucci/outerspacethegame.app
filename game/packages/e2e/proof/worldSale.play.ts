/** @spec docs/BACKLOG.md §O3.6 | docs/BACKLOG.md#O1-73 | docs/EXCHANGE.md §7 | docs/GAME_BOOK.md §§11, 19 | docs/DESIGN_SYSTEM_APP.md §14.13/§14.108 | docs/MANUAL_PLAN.md §5/§10.92 */
/** @verifies docs/BACKLOG.md §O3.6 | docs/BACKLOG.md#O1-73 | docs/EXCHANGE.md §7 | docs/GAME_BOOK.md §§11, 19 | docs/DESIGN_SYSTEM_APP.md §14.13/§14.108 | docs/MANUAL_PLAN.md §5/§10.92 */
/** Career: prepareCareer.ts sanctuary, with TIME_SCALE=1. The seller has two
 * settled worlds. The buyer's freighter is docked with two tonnes of ore. */
import { devices, test, type Locator } from '@playwright/test';
import {
  button, camera, choose, expect, field, inFrench, listen, login, mainMenu, open, screen, seat, told, view,
  wheel, write,
} from './courtSteps';

test.use({ viewport: screen });
const PRICE = '1.5';
const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];

test('Sell a governed world to another player with its governor aboard', async ({ page: host, browser }, info) => {
  test.setTimeout(420_000);
  const shot = camera(info);
  const guest = await seat(browser, info, 'guest');
  // The seller's second station: a phone held sideways, in French, left on Fleet.
  const pocket = await (await browser.newContext({ ...phone, baseURL: info.project.use.baseURL })).newPage();
  const errors = listen([host, guest, pocket]);
  const pocketMenu = pocket.getByRole('navigation', { name: 'Navigation principale', exact: true });
  const tabs = (page: typeof host) => page.getByRole('navigation', { name: 'Market', exact: true });
  /** The seated governors, apart from the influence of a parked ship. */
  const governors = (place: Locator, label = 'Installed governors') =>
    place.locator('dl > div').filter({ hasText: label }).locator('dd');
  const form = (page: typeof host) => page.getByRole('dialog');
  const hold = (page: typeof host) => page.locator('.ex-manifest .ex-line');
  try {
    await test.step('A second station of the seller stays on Fleet', async () => {
      await login(pocket, 'haven-27847@atg.local');
      await button(pocket, 'Bridge settings').click();
      await pocket.getByRole('radio', { name: 'Français', exact: true }).click();
      await pocket.keyboard.press('Escape');
      await button(pocketMenu, 'Flotte').click();
      await expect(pocketMenu).toContainText('Umliv');
      await shot(pocket, '00-phone-fr-before');
    });

    await test.step('The seller signs with the world name', async () => {
      await login(host, 'haven-27847@atg.local');
      await open(host, 'Market');
      await button(tabs(host), 'Auctions').click();
      await choose(field(host, 'Trading port'), /Umliv/);
      await view(host, 'Sell an asset');
      const lot = host.getByRole('article').filter({ hasText: 'Umliv' });
      await shot(host, '01-seller-shelf');
      await button(lot, 'List an asset').click();
      await expect(governors(form(host))).toHaveText('Diplomatic');
      await write(form(host).getByRole('spinbutton', { name: /Asking price/ }), PRICE);
      await shot(host, '02-terms');
      await button(form(host), 'Review listing').click();
      await expect(button(form(host), 'Create listing')).toBeDisabled();
      await form(host).getByRole('checkbox', { name: 'I confirm this choice' }).click();
      await shot(host, '03-signature');
      await button(form(host), 'Create listing').click();
      await told(host, 'Listing published.');
    });

    await test.step('The buyer reads the government before paying', async () => {
      await login(guest, 'voyager-8482@atg.local');
      await expect(button(mainMenu(guest), /Umliv/)).toHaveCount(0);
      await open(guest, 'Market');
      await button(tabs(guest), 'Auctions').click();
      await choose(field(guest, 'Trading port'), /Umliv/);
      const lot = guest.getByRole('article').filter({ hasText: 'Umliv' });
      await expect(governors(lot)).toHaveText('Diplomatic');
      await expect(hold(guest)).toHaveText(/Ore\s*2 T/);
      await shot(guest, '04-public-lot');
      await inFrench(guest, async () => {
        const offer = guest.getByRole('article').filter({ hasText: 'Umliv' });
        await expect(governors(offer, 'Gouverneurs en poste')).toHaveText(/diplomatique/i);
        await shot(guest, '04-public-lot-fr');
      });
      await button(lot, 'Buy now').click();
      await button(form(guest), 'Review purchase').click();
      await expect(form(guest)).toContainText('1.5');
      await shot(guest, '05-purchase');
      await button(form(guest), 'Buy now').click();
      await told(guest, 'Purchase settled.');
      await expect(hold(guest)).toHaveText(/Ore\s*0\.5 T/);
      await shot(guest, '06-title-received');
    });

    await test.step('The world arrives with its seated governor', async () => {
      await button(guest.getByRole('article').filter({ hasText: 'Umliv' }), 'Visit colony').click();
      await expect(guest.getByTestId('planet-canvas').locator('canvas')).toBeVisible();
      await guest.waitForTimeout(2_000);
      const room = guest.getByRole('region', { name: 'Governance' });
      await room.hover();
      await expect(room).toContainText(/diplomat/i);
      await expect(room.getByTestId('governance-g')).toContainText('1/1');
      await wheel(guest, room, room.getByTestId('governance-g'));
      await shot(guest, '07-governed-world');
    });

    await test.step('The keys of the seller follow the sale without a click', async () => {
      await host.bringToFront();
      // Still on the Market station, where the listing was signed.
      await expect(mainMenu(host)).not.toContainText('Umliv');
      await expect(mainMenu(host)).toContainText('Karir');
      await shot(host, '07a-keys-1440');
      await host.setViewportSize({ width: 1152, height: 720 });
      await shot(host, '07b-keys-1152');
      await inFrench(host, async () => {
        const touches = host.getByRole('navigation', { name: 'Navigation principale', exact: true });
        await expect(touches).not.toContainText('Umliv');
        await shot(host, '07b-keys-1152-fr');
        await host.setViewportSize(screen);
        await shot(host, '07a-keys-1440-fr');
      });
      await host.setViewportSize(screen);
      await pocket.bringToFront();
      await expect(pocketMenu).not.toContainText('Umliv');
      await expect(pocketMenu).toContainText('Karir');
      await shot(pocket, '07c-phone-fr-after');
      await button(pocket, 'Réglages de passerelle').click();
      await pocket.getByRole('radio', { name: 'English', exact: true }).click();
      await pocket.keyboard.press('Escape');
      await expect(mainMenu(pocket)).not.toContainText('Umliv');
      await shot(pocket, '07c-phone-en-after');
    });

    await test.step('The seller collects and keeps the second world', async () => {
      await host.bringToFront();
      await button(host, 'Refresh exchange').click();
      await view(host, 'Sale history');
      await expect(host.getByRole('article').filter({ hasText: 'Planet · M' })).toContainText('1.5');
      await shot(host, '08-seller-receipt');
      await button(tabs(host), 'Claims').click();
      await button(host.getByRole('article').filter({ hasText: /1\.5\s*T/ }), 'Collect').click();
      await button(form(host), 'Review collection').click();
      await button(form(host), 'Collect').click();
      await told(host, 'Collection completed.');
      await shot(host, '09-proceeds-collected');
      // The colony list follows the sale once the seller looks at the map.
      await open(host, 'Galaxy');
      await expect(mainMenu(host)).not.toContainText('Umliv');
      await expect(mainMenu(host)).toContainText('Karir');
      await shot(host, '10-second-world-kept');
    });
    expect(errors).toEqual([]);
  } finally {
    await guest.context().close();
    await pocket.context().close();
  }
});
