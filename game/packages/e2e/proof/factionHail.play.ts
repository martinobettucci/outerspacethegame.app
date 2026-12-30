/** @spec docs/BACKLOG.md §O3.6 | docs/DIPLOMACY.md §1 | docs/GAME_BOOK.md §11 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 */
/** @verifies docs/BACKLOG.md §O3.6 | docs/DIPLOMACY.md §1 | docs/GAME_BOOK.md §11 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** Career: prepareCareer.ts diplomacy court, with TIME_SCALE=1440. */
import { test, type Page } from '@playwright/test';
import {
  answer, awaitingReply, button, camera, choose, confirm, expect, field, hail, inFrench, listen, login, open, refresh, screen,
  seat, told, view, wheel, world, write,
} from './courtSteps';

test.use({ viewport: screen });
const charter = 'The League of Quiet Harbours';
const signal = (page: Page) => page.getByRole('region', { name: 'Incoming hails' });

test('Hail a faction from a member world until its banner retires', async ({ page: host, browser }, info) => {
  test.setTimeout(420_000);
  const shot = camera(info);
  const north = await seat(browser, info, 'north');
  const south = await seat(browser, info, 'south');
  const east = await seat(browser, info, 'east');
  const errors = listen([host, north, south, east]);

  try {
    await test.step('Four Sovereigns open direct channels', async () => {
      await login(host, 'embassy-1123@atg.local');
      for (const [page, address, home] of [
        [north, 'embassy-north@atg.local', 'Nulath'],
        [south, 'embassy-south@atg.local', 'Vexam'],
        [east, 'embassy-east@atg.local', 'Rykes'],
      ] as const) {
        await hail(host, home);
        await login(page, address);
        await open(page, 'Comms');
        await answer(page, 'Meridian');
      }
    });

    await test.step('The host lends its telescope to the outsider', async () => {
      await host.bringToFront();
      await open(host, 'Comms');
      await view(host, 'Charts');
      await button(host, 'Telescope').click();
      await choose(field(host, 'Recipient'), 'Eastwatch');
      await button(host, 'Share view').click();
      await confirm(host, 'Issue grant');
      await told(host, 'Live grant issued.');
    });

    await test.step('Three founders ratify a charter', async () => {
      await host.bringToFront();
      await view(host, 'Factions');
      await write(host.getByPlaceholder('Faction name'), charter);
      await write(host.getByPlaceholder('TAG'), 'LQH');
      await write(host.getByPlaceholder('What do those who fly your banner promise?'), 'Every crew finds a dock and a hearing here.');
      await button(host, 'Create draft').click();
      await told(host, 'Charter drafted.');
      for (const [founder, name] of [[north, 'Northwatch'], [south, 'Southwatch']] as const) {
        await host.bringToFront();
        await choose(field(host, 'Invite a founder'), name);
        await button(host, 'Invite').click();
        await expect(host.getByRole('listitem').filter({ hasText: name })).toContainText('Invited');
        await founder.bringToFront();
        await open(founder, 'Factions');
        await button(founder, 'Sign charter').click();
        await confirm(founder, 'Sign charter');
        await told(founder, 'Founding signature recorded.');
      }
      await refresh(host);
      await button(host, 'Ratify charter').click();
      await confirm(host, 'Ratify charter', charter);
      await told(host, 'is founded. Your faction channel is open.');
      await shot(host, '01-charter');
    });

    await test.step('Hail the faction from one of its worlds', async () => {
      const card = await world(east, 'Vexam');
      const local = card.getByRole('region', { name: 'Local diplomacy' });
      await local.getByText('Public charter').click();
      await expect(local).toContainText('Every crew finds a dock and a hearing here.');
      await button(local, 'Hail faction').click();
      await expect(local.getByText(awaitingReply)).toBeVisible();
      await expect(button(local, 'Hail faction')).toHaveCount(0);
      await shot(east, '02-faction-hail');
      await refresh(host);
      await view(host, 'Signals');
      await expect(signal(host)).toContainText('Eastwatch');
      await expect(signal(host)).toContainText('[LQH] ' + charter);
      await shot(host, '03-faction-signal');
      // The signal has arrived. The member whose world was used receives none.
      await south.bringToFront();
      await open(south, 'Comms');
      await view(south, 'Signals');
      const read = south.waitForResponse((answer) => answer.url().endsWith('/comms') && answer.ok());
      await refresh(south);
      await read;
      await expect(south.getByRole('complementary', { name: 'Signals' })).toContainText('1 open · 0 waiting');
      await expect(south.getByText('Eastwatch')).toHaveCount(0);
      await host.bringToFront();
      await button(signal(host), 'Ping back').click();
      await told(host, /Channel open/);
    });

    await test.step('The member leaves and the outsider sees a retired banner', async () => {
      await south.bringToFront();
      await open(south, 'Factions');
      await button(south, 'Leave faction').click();
      await confirm(south, 'Leave faction', charter);
      await told(south, 'You left the faction.');
      await world(east, 'Nulath');
      const card = await world(east, 'Vexam');
      const local = card.getByRole('region', { name: 'Local diplomacy' });
      await expect(local.getByText(/Retired until/)).toBeVisible();
      await local.getByText('Public charter').click();
      await expect(local).toContainText('Every crew finds a dock and a hearing here.');
      await expect(button(local, 'Hail faction')).toHaveCount(0);
      await wheel(east, card, local.getByText('Every crew finds a dock and a hearing here.'));
      await shot(east, '04-retired-banner');
      await inFrench(east, async () => {
        const place = east.getByRole('region', { name: 'Diplomatie locale' });
        await expect(place).toContainText('Charte publique');
        await expect(button(place, 'Appeler la faction')).toHaveCount(0);
        await shot(east, '05-retired-banner-fr');
      });
    });

    expect(errors).toEqual([]);
  } catch (reason) {
    for (const [name, page] of Object.entries({ north, south, east, host })) {
      await shot(page, 'last-' + name).catch(() => undefined);
    }
    throw reason;
  } finally {
    for (const page of [north, south, east]) await page.context().close();
  }
});
