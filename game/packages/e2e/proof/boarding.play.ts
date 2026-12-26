/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §5 | docs/DESIGN_GUIDE.md §10.3 | docs/OVERHAUL.md §O6.1 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O4-20 | docs/COMBAT.md §5 | docs/DESIGN_GUIDE.md §10.3 | docs/OVERHAUL.md §O6.1 | docs/MANUAL_PLAN.md §6 */
/** Career `conquest raider`, TIME_SCALE=120: two game hours last one minute.
 * Outbound ran dry above Ornev. Wayfinder's fighter is on station beside it. */
import { expect, test } from '@playwright/test';
import { COMBAT } from '@atg/shared';
import { board, flagship, hauler, order, roster, screen, secondBridge, sight, t } from './conquestBridge';

test.use(screen);

test('Board a hull without fuel for two game hours and see it change fleet on both accounts', async ({ page, browser }, info) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  const mine = await board(page, info, 'flight-2628', errors);
  const theirs = await secondBridge(browser, info, 'freight-87', errors);
  const telemetry = (b: typeof mine) => b.page.getByRole('region', { name: t('Fleet telemetry', 'Télémétrie de flotte') });

  // The hull has a code of its own, so the same ship is followed on both bridges.
  const adrift = await roster(theirs, hauler);
  await expect(adrift).toHaveCount(1);
  const code = /[0-9A-F]{6}/.exec(await adrift.innerText())![0];
  await theirs.press(adrift);
  await theirs.shot('01-owner-adrift');
  await expect(await roster(mine, code)).toHaveCount(0);

  await sight(mine, 'Grapnel', 'Outbound');
  await mine.shot('02-contact');
  await order(mine, t('Board', 'Aborder'), '03-warning');
  const started = Date.now();
  const deck = mine.page.locator('main');
  await expect(deck).toContainText(t('Boarding has begun.', 'Abordage en cours.'));
  await mine.press(mine.button(t(/^Reports/, /^Rapports/), deck));
  await mine.shot('04-hold');

  // The owner is told while the hull can still be saved.
  await theirs.press(theirs.button(t('Defense', 'Défense'), theirs.nav));
  await expect(theirs.page.locator('.def-banner[data-risk]')).toContainText(hauler, { timeout: 20_000 });
  await theirs.shot('05-owner-warned');

  const seized = (b: typeof mine) => b.button(t(/^Ship seized · First hauler/, /^Vaisseau capturé · First hauler/));
  await expect(seized(mine)).toBeVisible({ timeout: 120_000 });
  const held = (Date.now() - started) / 1000;
  const due = (COMBAT.boardingHours * 3600) / Number(process.env.TIME_SCALE);
  console.log('Held for', held.toFixed(1), 's, due', due, 's');
  // The order was accepted a moment before its confirmation was read.
  expect(held).toBeGreaterThan(due - 3);
  await mine.press(seized(mine));
  await mine.shot('06-seized');
  await theirs.press(theirs.button(t(/^Reports/, /^Rapports/)).last());
  await theirs.press(seized(theirs));
  await theirs.shot('07-owner-told');

  for (const b of [mine, theirs]) await b.reload();
  await expect(await roster(theirs, flagship)).toHaveCount(1);
  await expect(theirs.page.getByRole('button', { name: new RegExp(code) })).toHaveCount(0);
  await theirs.shot('08-owner-fleet');
  const prize = await roster(mine, code);
  await expect(prize).toHaveCount(1);
  await mine.press(prize);
  // The three tonnes of the visitor travelled with the hull.
  await expect(telemetry(mine)).toContainText('3 / 3');
  await mine.shot('09-prize');
  expect(errors).toEqual([]);
});
