/** @spec docs/BACKLOG.md §O3.6 | docs/DIPLOMACY.md §1 | docs/COMBAT.md §1 | docs/GAME_BOOK.md §§11, 23 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md §O3.6 | docs/DIPLOMACY.md §1 | docs/COMBAT.md §1 | docs/GAME_BOOK.md §§11, 23 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** Career: prepareCareer.ts sanctuary, with TIME_SCALE=1. Both small
 * fighters already hover above the harbour. */
import { test } from '@playwright/test';
import {
  answer, button, camera, choose, command, expect, field, hail, inFrench, listen, login, open, screen, seat,
  told, view, world,
} from './courtSteps';
import { openTab } from './shipTabs';

test.use({ viewport: screen });
test('Clear a fighter to land, respect the truce at the dock and lose it on launch', async ({ page: host, browser }, info) => {
  test.setTimeout(420_000);
  const shot = camera(info);
  const guest = await seat(browser, info, 'guest');
  const errors = listen([host, guest]);
  const defense = host.getByRole('region', { name: 'Defense', exact: true });
  const contact = defense.getByRole('button', { name: /Grey Heron/ });
  const engage = button(host, 'Engage');
  const watch = async () => {
    await host.bringToFront();
    await open(host, 'Defense');
    await button(host, 'Refresh defense').click();
    await button(defense, /Breakwater/).first().click();
    await contact.first().click();
  };
  try {
    await login(guest, 'voyager-8482@atg.local');
    await login(host, 'haven-27847@atg.local');

    await test.step('The sanctuary refuses an uncleared fighter', async () => {
      const card = await world(guest, 'Umliv');
      await expect(card).toContainText('Sanctuary · combat landings require explicit clearance');
      await shot(guest, '01-sanctuary-card');
      await inFrench(guest, async () => {
        await expect(guest.getByRole('region', { name: 'Diplomatie locale' })).toContainText(/Sanctuaire/);
        await shot(guest, '01-sanctuary-card-fr');
      });
      const helm = await command(guest, /Grey Heron/);
      await openTab(helm, 'Berth');
      await button(helm, 'Land').click();
      await expect(guest.getByText('Combat hulls need explicit clearance to land in a sanctuary.').first()).toBeVisible();
      await expect(button(helm, 'Undock')).toHaveCount(0);
      await shot(guest, '02-landing-refused');
    });

    await test.step('The owner grants a landing clearance', async () => {
      await hail(guest, 'Umliv');
      await host.bringToFront();
      await open(host, 'Comms');
      await answer(host, 'Longreach');
      await view(host, 'Access');
      await choose(field(host, 'Colony'), 'Umliv');
      await choose(field(host, 'Visitor'), 'Longreach');
      const clearance = host.getByRole('checkbox', { name: /Combat landing clearance/ });
      await expect(clearance).not.toBeChecked();
      await clearance.click();
      await shot(host, '03-clearance');
      await button(host, 'Save access').click();
      await told(host, 'Access for Longreach updated on Umliv.');
    });

    await test.step('The fighter lands under the truce', async () => {
      const helm = await command(guest, /Grey Heron/);
      await openTab(helm, 'Berth');
      await button(helm, 'Land').click();
      await expect(button(helm, 'Undock')).toBeVisible();
      await shot(guest, '04-landed');
      await watch();
      await expect(contact.getByLabel('Protected')).toBeVisible();
      await expect(engage).toBeDisabled();
      await expect(defense.getByText('This contact is protected.').first()).toBeVisible();
      await shot(host, '05-truce-at-dock');
    });

    await test.step('The hover band is ordinary space', async () => {
      const helm = await command(guest, /Grey Heron/);
      await openTab(helm, 'Berth');
      await button(helm, 'Undock').click();
      await expect(button(helm, 'Land')).toBeVisible();
      await watch();
      await expect(contact.getByLabel('Protected')).toHaveCount(0);
      await expect(engage).toBeEnabled();
      await engage.click();
      const order = host.getByRole('dialog', { name: 'Engage' });
      await expect(order).toContainText('Grey Heron');
      await shot(host, '06-hover-target');
      await button(order, 'Confirm order').click();
      await expect(defense.getByText(/Engagement ordered/)).toBeVisible();
      await shot(host, '07-engaged');
    });
    expect(errors.filter((line) => !line.includes('403 (Forbidden)'))).toEqual([]);
    expect(errors.filter((line) => line.includes('403 (Forbidden)'))).toHaveLength(1);
  } finally {
    await guest.context().close();
  }
});
