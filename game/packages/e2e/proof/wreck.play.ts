/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §3 | docs/FLIGHT.md §13 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/GEAR_CATALOG.md §4.1 | docs/OVERHAUL.md §O6.1 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O4-20 | docs/COMBAT.md §3 | docs/FLIGHT.md §13 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/GEAR_CATALOG.md §4.1 | docs/OVERHAUL.md §O6.1 | docs/MANUAL_PLAN.md §6 */
/** Career `conquest raider`, TIME_SCALE=120, on a database of its own: the
 * visitor's hull is destroyed, its metal collected, then turned into steel. The
 * wreck costs the next take-off a few hull points, until it is collected. */
/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
import { expect, test, type Locator } from '@playwright/test';
import { board, command, hauler, order, reach, screen, sight, t } from './conquestBridge';
import { openTab } from './shipTabs';
import { hullPoints, overhead } from './debrisOverhead';

test.use(screen);

const junk = t('Space junk', 'Débris spatiaux');
const steel = t('Light steel', 'Acier léger');
const tons = (text: string) => Number(text.match(/([\d.,]+) T/)![1]!.replace(',', '.'));

test('Destroy a hull, collect its wreck and recycle it into steel', async ({ page }, info) => {
  test.setTimeout(290_000);
  const errors: string[] = [];
  const b = await board(page, info, 'flight-2628', errors);
  const notice = page.locator('.galaxy-notice');
  /** The hull of a ship, from its row in the fleet. */
  const open = async (name: string) => {
    const helm = await command(b, name);
    await openTab(helm, 'Flight');
    await reach(b, b.button(t('Open hull', 'Examiner la coque'), helm));
    const hull = page.getByRole('dialog', { name: t('Open hull', 'Examiner la coque') + ' ' + name });
    await expect(hull).toBeVisible();
    return hull;
  };
  /** Pick a good in the hold or ashore, take all of it, then move it. */
  const freight = async (hull: Locator, good: string, way: 'load' | 'unload') => {
    await reach(b, b.button(new RegExp(good, 'i'), hull).first());
    const quay = hull.getByRole('region', { name: t('Quayside transfer', 'Transfert à quai') });
    await reach(b, b.button(way === 'load' ? t(/^Fit /, /^Ajuster /) : t(/^All /, /^Tout /), quay));
    const key = b.button(way === 'load' ? t(/^Load /, /^Charger /) : t(/^Unload /, /^Décharger /), quay);
    const moved = tons(await key.innerText());
    await reach(b, key);
    await expect(quay.getByRole('status')).toContainText(way === 'load' ? t('Loaded', 'Chargé') : t('Unloaded', 'Déchargé'),
      { timeout: 25_000 });
    return moved;
  };

  // 1. Destroy.
  const deck = await sight(b, 'Grapnel', 'Outbound');
  await b.shot('01-contact');
  await order(b, t('Engage', 'Engager'), '02-warning');
  await b.press(b.button(t(/^Reports/, /^Rapports/), deck));
  const loss = b.button(t(/^Destroyed · /, /^Détruit · /), deck);
  await expect(loss.first()).toBeVisible({ timeout: 150_000 });
  await b.press(loss.first());
  await expect(deck.getByRole('heading', { name: t(/^Destroyed · /, /^Détruit · /) })).toBeVisible();
  await b.shot('03-destroyed');

  // 2. Collect. The wreck is a debris field above the port.
  await b.press(b.button(t('Galaxy', 'Galaxie'), b.nav));
  const index = page.getByRole('combobox', { name: t('Galaxy contact index', 'Contacts galactiques') });
  await expect(index.getByRole('option', { name: t(/^Debris ·/, /^Débris ·/) })).toHaveCount(1, { timeout: 30_000 });
  await b.pick(index, t('Debris ·', 'Débris ·'));
  await b.shot('04-field');
  const helm = await command(b, hauler);
  await openTab(helm, 'Flight');
  const parked = await hullPoints(helm);
  await openTab(helm, 'Berth');
  const quoted = await overhead(helm, t('Take-off', 'Décollage'));
  await b.shot('04a-overhead');
  await reach(b, b.button(t('Undock', 'Décoller'), helm));
  await expect(notice).toContainText(t('Airborne', 'Décollage'));
  // The next landing would cross the same field.
  expect(await overhead(helm, t('Landing', 'Atterrissage'))).toBeCloseTo(quoted, 0);
  await openTab(helm, 'Flight');
  // Before the scoop, the hull loses the quoted hit once, plus minutes of slow wear.
  await expect.poll(async () => Math.abs(parked - (await hullPoints(helm)) - quoted)).toBeLessThan(0.25);
  await openTab(helm, 'Systems');
  const scoop = b.button(t('Collect junk', 'Collecter les débris'), helm);
  await expect(scoop).toBeVisible({ timeout: 20_000 });
  await b.shot('05-scoop');
  await reach(b, scoop);
  await expect(notice).toContainText(t('Scoop complete', 'Collecte terminée'));
  await b.shot('06-collected');
  await openTab(helm, 'Berth');
  // The hold is full and some debris is left: the next landing costs less.
  await expect.poll(() => overhead(helm, t('Landing', 'Atterrissage'))).toBeLessThan(quoted - 0.05);
  await reach(b, b.button(t('Land', 'Atterrir'), helm));
  await expect(notice).toContainText(t('Touchdown', 'Atterrissage'));

  // 3. Recycle. The scrap goes ashore, then aboard the hull with the furnace.
  let hull = await open(hauler);
  const collected = await freight(hull, junk, 'unload');
  await b.shot('07-ashore');
  await b.press(b.button(t('Close hull', 'Fermer la coque'), hull));
  hull = await open('Crucible');
  const loaded = await freight(hull, junk, 'load');
  expect(loaded).toBe(collected);
  await b.shot('08-furnace-hull');
  await reach(b, b.button(t(/arc furnace/i, /four à arc/i), hull).first());
  await b.shot('09-furnace');
  await hull.getByRole('slider', { name: t('Output throttle', 'Cadence de production') }).press('End');
  await b.shot('10-forecast');
  await reach(b, b.button(t('Activate system', 'Activer le système'), hull));
  await b.shot('11-running');
  const boxes = (within: Locator, good: string) =>
    within.getByRole('region', { name: t('Cargo containers', 'Conteneurs de fret') }).getByRole('button', { name: new RegExp(good, 'i') });
  await expect(boxes(hull, junk)).toHaveCount(0, { timeout: 60_000 });
  // Nothing wears a hull on the ground. The workshop holds the full hull, which gains nothing.
  await expect(hull).toContainText(t(/Hull flow\s*0\.00/i, /Variation de coque\s*0[.,]00/i));
  await b.shot('12-melted');

  // 4. After a reload, half the weight of the scrap is steel in the hold.
  await b.press(b.button(t('Close hull', 'Fermer la coque'), hull));
  await b.reload();
  hull = await open('Crucible');
  const melted = (await boxes(hull, steel).allInnerTexts()).map(tons);
  console.log('Scrap', loaded, 'T, steel', melted.join(' + '), 'T');
  expect(melted.reduce((sum, w) => sum + w, 0)).toBeCloseTo(loaded / 2, 1);
  await b.shot('13-steel');
  expect(errors).toEqual([]);
});
