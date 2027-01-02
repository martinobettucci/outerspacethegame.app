/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DAT.md §14.98 (the notice names each food) */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 */
/** @verifies docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/VEHICLE_FREIGHT.md | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM.md §6/8/9 | docs/DESIGN_SYSTEM_APP.md §14.118 | docs/MANUAL_PLAN.md §10.99 */
/**
 * Prepared `carrier` career at TIME_SCALE=3600. Mouse and keyboard only, from
 * the home page: lay the Crusader, order a vehicle and a plan before their
 * materials arrive, ferry every tonne, build a probe, send it, then bring
 * the vehicle home. The same desk is then read on the other screens.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { crusaderVehicleCapacity, PROBE, probeBuildCost, GEAR, unitBuildCost, BUILD_FUEL_FRACTION } from '@atg/shared';
import { openTab } from './shipTabs';
import { VIEWS, type Lang } from './views';
import { wheelTo } from './wheelTo';
import { confirmSpend } from './confirmUnlock';
import { FOLLOW_WORDS, followKey, headIsClear, press } from './followKey';
import { blockOf, openBlock } from '../tests/panelBlocks';

const ark = 'Northlight', ferry = 'First hauler', hold = 3;
const places = crusaderVehicleCapacity();
const steel = unitBuildCost('turret_light', 1).steel_l!;
const ore = GEAR.plan_depot!.fabricationCost.ore! + probeBuildCost(1).ore!;
const silicon = probeBuildCost(1).silicon!;
const gas = Math.ceil(PROBE.tankU * BUILD_FUEL_FRACTION);
const button = (name: string | RegExp, root: Page | Locator) =>
  root.getByRole('button', { name, exact: typeof name === 'string' });
const colony = (page: Page) => page.getByRole('region', { name: /^(Crusader — flying colony|Crusader — colonie volante)$/ });

async function signIn(page: Page, lang: Lang, hand: 'click' | 'tap') {
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true })[hand]();
  await page.keyboard.type('jump-17936@atg.local');
  await page.keyboard.press('Tab');
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 45_000 });
  if (lang === 'fr') {
    await button('Bridge settings', page)[hand]();
    await page.getByRole('radio', { name: 'Français', exact: true })[hand]();
    await expect(nav).toHaveAccessibleName('Navigation principale');
    await page.keyboard.press('Escape');
  }
  return nav;
}

async function command(page: Page, name: string, hand: 'click' | 'tap' = 'click') {
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await button(/^(Fleet|Flotte)/, nav)[hand]();
  const row = button(new RegExp(name, 'i'), page.getByRole('complementary', { name: /^(Fleet roster|Liste des vaisseaux)$/ }));
  await expect(row).toBeVisible({ timeout: 125_000 });
  await row[hand]();
  await button(/^(Command ship|Commander le vaisseau)$/, page)[hand]();
  const helm = page.getByRole('complementary', { name, exact: true });
  await expect(helm).toBeVisible();
  return helm;
}

/** The panel of a phone shows few rows: centre the target before `wheelTo`. */
async function centre(target: Locator) {
  const tab = target.page();
  const middle = await tab.evaluate(() => window.innerHeight * 0.56);
  for (let i = 0; i < 40; i++) {
    const box = (await target.boundingBox())!;
    const off = box.y + box.height / 2 - middle;
    if (Math.abs(off) <= 8) break;
    await tab.mouse.move(box.x + box.width / 2, middle);
    await tab.mouse.wheel(0, Math.max(-240, Math.min(240, off)));
    await tab.waitForTimeout(80);
  }
  await wheelTo(target);
}

test('Build a vehicle, a plan and a probe aboard a Crusader, from the keel to the delivery', async ({ page, browser }, info) => {
  test.setTimeout(1_500_000);
  const failures: string[] = [];
  const watch = (tab: Page) => {
    tab.on('pageerror', (e) => failures.push(e.message));
    tab.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) failures.push(m.text());
    });
  };
  watch(page);
  const key = (value: string) => page.keyboard.press(value);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const shot = async (name: string, tab = page) => {
    await tab.waitForTimeout(700);
    await tab.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  const write = async (field: Locator, value: string) => {
    await field.click();
    await key('Control+a');
    await page.keyboard.type(value);
  };
  const choose = async (field: Locator, text: string, value: string) => {
    await field.click();
    await key('Home');
    await page.keyboard.type(text, { delay: 25 });
    await key('Enter');
    await expect(field).toHaveValue(value);
  };
  const nav = await signIn(page, 'en', 'click');
  const notice = page.locator('.galaxy-notice');
  const desk = colony(page);
  const helm = (name: string) => page.getByRole('complementary', { name, exact: true });

  const port = page.getByRole('region', { name: 'Carrier berth' });
  const hull = page.getByRole('dialog', { name: /Open hull/ });
  const meter = hull.getByRole('region', { name: 'Quayside transfer' });
  const openHold = async (aboard: boolean) => {
    await openTab(helm(ferry), aboard ? 'Berth' : 'Flight');
    await button('Open hull', aboard ? port : helm(ferry)).first().click();
    await expect(hull).toBeVisible();
  };
  const closeHold = async () => {
    await button('Close hull', hull).click();
    await expect(hull).toHaveCount(0);
  };
  const toColony = async () => {
    await openTab(helm(ferry), 'Berth');
    await button('Undock', helm(ferry)).click();
    await button('Dock at Crusader', port).click();
    await expect(port).toContainText('Aboard the Crusader');
  };
  const toShore = async () => {
    await openTab(helm(ferry), 'Berth');
    await button(/Return to orbit · Ormir/i, port).click();
    await button('Land', helm(ferry)).click();
    await expect(button('Undock', helm(ferry))).toBeVisible();
  };
  const move = async (item: RegExp, tons: number, load: boolean) => {
    await openHold(!load);
    const shelf = hull.getByRole('region', { name: load ? 'Supplies ashore' : 'Cargo containers' });
    await button(item, shelf).first().click();
    await expect(meter).not.toContainText('Reading…');
    await write(page.getByLabel('Transfer tonnes', { exact: true }), String(tons));
    await button(`${load ? 'Load' : 'Unload'} ${tons} T`, meter).click();
    await expect(meter.getByRole('status')).toContainText(load ? 'Loaded' : 'Unloaded');
    await closeHold();
  };

  // --- The ferry takes star-fuel first. The new hull draws its first tank
  // from the same store, so the ferry fills its own tank only once the gas of
  // the probe is aboard. It needs none between Ormir and its orbit. ---
  await command(page, ferry);
  await move(/Gas/i, hold, true);

  // --- The home world changes one mine to silicon and lays the keel -------
  await button(/Ormir/, nav).click();
  await page.getByTestId('planet-canvas').locator('canvas').waitFor();
  await wait(2_400);
  const tile = async (label: RegExp) => {
    const item = button(label, page);
    await expect(item).toBeAttached();
    for (let i = 0; i < 260 && !(await item.and(page.locator(':focus')).count()); i++) await key('Tab');
    await expect(item).toBeFocused();
    await key('Enter');
  };
  await tile(/Tile 6 — mine L1/i);
  const station = page.getByRole('region', { name: 'Building settings' });
  const rate = station.getByRole('slider', { name: 'Run at' });
  await wheelTo(rate);
  await rate.click();
  await key('End');
  await expect(rate).toHaveValue('100');
  const apply = button('Apply', blockOf(station, 'make'));
  await apply.click();
  await expect(apply).toHaveAttribute('data-preview', 'false');
  await openBlock(station, 'change');
  await button('Retool', station).click();
  await button(/Extract silicon/, page.getByRole('dialog', { name: /^Choose what this industry will mint/ })).click();
  await confirmSpend(page);
  await wait(600);
  await key('Escape');
  await tile(/Tile \d+ — shipyard L3/i);
  const yard = await openBlock(page, 'hulls');
  for (const [field, value] of [['Category', 'combat'], ['Size', 'l']] as const) {
    const select = yard.getByLabel(field, { exact: true });
    await select.click();
    await key('End');
    await key('Enter');
    await expect(select).toHaveValue(value);
  }
  await write(page.getByLabel('Ship name', { exact: true }), ark);
  await button('Lay the keel', yard).click();
  await confirmSpend(page);
  await expect(page.getByRole('region', { name: 'Hull · Northlight' })).toBeVisible();
  await key('Escape');

  // --- Crew and provisions, as every new Crusader -------------------------
  await button('Fleet', nav).click();
  const roster = page.getByRole('complementary', { name: 'Fleet roster' });
  await expect(button(/Northlight/i, roster)).toBeVisible({ timeout: 125_000 });
  await button(/Northlight/i, roster).click();
  await button(/Crew manifest/, page).click();
  const crew = page.getByRole('dialog', { name: /Crew manifest.*Northlight/ });
  const ready = crew.locator('.crew-list').getByRole('button');
  for (let i = 8; i > 0; i--) {
    await expect(ready).toHaveCount(i);
    await ready.first().click();
    await button('Assign crew', crew).click();
    await expect(ready).toHaveCount(i - 1);
  }
  await key('Escape');
  await button('Command ship', page).click();
  await openTab(helm(ark), 'Berth');
  await button('Provision', helm(ark)).click();
  await expect(notice).toContainText(/Loaded · .*(Staple rations|Preserved food|Cultured meals|Fuel cells) /);

  // --- Two orders before their materials: the desk names what is missing --
  await openTab(helm(ark), 'Systems');
  await choose(desk.getByRole('combobox', { name: 'Ground vehicle', exact: true }), 'Light turret', 'turret_light');
  const rooms = desk.getByRole('group', { name: 'Places taken or on order' });
  await button('Build vehicle', desk).click();
  await confirmSpend(page);
  await expect(rooms).toContainText(`S · 1/${places.s}`, { timeout: 15_000 });
  await choose(desk.getByRole('combobox', { name: 'Fabricate aboard (auto work-order)' }), 'depot plan', 'plan_depot');
  await button('Fabricate', desk).click();
  await confirmSpend(page);
  await expect(desk).toContainText('2 orders', { timeout: 15_000 });
  await expect(desk.locator('[data-order="unit"]').getByTestId('works-account')).toContainText(/Starts at .* of /, { timeout: 15_000 });
  await expect(desk.locator('[data-order="item"]').getByTestId('works-account')).toContainText('Waiting for the line');
  await wheelTo(desk.getByText('2 orders'));
  await shot('01-orders-await-stock');
  await wheelTo(desk.locator('.probe-rack .probe-cost'));
  await expect(button('Build probe', desk)).toBeDisabled();
  await expect(desk.locator('.probe-rack')).toContainText('Not enough star-fuel in the stores for a new probe.');
  await shot('02-probe-refused');

  // --- The ferry brings every tonne ---------------------------------------
  let ashore = true;
  const deliver = async (item: RegExp, tons: number) => {
    for (let left = tons; left > 0; left -= hold) {
      const amount = Math.min(hold, left);
      if (!ashore) await toShore();
      await move(item, amount, true);
      await toColony();
      ashore = false;
      await move(item, amount, false);
    }
    console.log('Ferried', tons, 'T', String(item));
  };
  await command(page, ferry);
  await toColony();
  await move(/Gas/i, hold, false);
  ashore = false;
  await deliver(/Gas/i, gas - hold);
  await toShore();
  ashore = true;
  await openTab(helm(ferry), 'Berth');
  await button('Refuel', helm(ferry)).click();
  await expect(notice).toContainText('Tank refueled.');
  await deliver(/Light steel/i, steel);
  await deliver(/\bOre\b/i, ore);
  await deliver(/Silicon/i, silicon);

  // --- The vehicle and the plan are finished; the probe can be paid -------
  const bridge = await command(page, ark);
  // The key that follows the Crusader says what it does (O1.98).
  await headIsClear(page, bridge, 'en');
  await press(page, bridge, 'en', ark, false, (follow) => follow.click());
  await press(page, bridge, 'en', ark, true, (follow) => follow.click());
  await openTab(helm(ark), 'Systems');
  await expect(desk).toContainText('0 orders', { timeout: 60_000 });
  await expect(desk.locator('.carrier-ledger')).toContainText('depot plan L1 ×1');
  await expect(desk).toContainText('Light turret · L1 ×1');
  await wheelTo(rooms);
  await shot('03-vehicle-stored');
  const rack = desk.locator('.probe-rack');
  await button('Probe level 1', rack).click();
  await expect(button('Build probe', rack)).toBeEnabled();
  await wheelTo(button('Build probe', rack));
  await button('Build probe', rack).click();
  await confirmSpend(page);
  await expect(rack).toContainText('1 beside the ship · 1 ready');
  await expect(rack).toContainText(`${PROBE.startsPerDay.crusader - 1} / ${PROBE.startsPerDay.crusader}`);
  await shot('04-probe-born');

  // --- The probe leaves on its own tank -----------------------------------
  await button('Send probe', rack).click();
  await expect(page.locator('.galaxy-canvas canvas')).toBeFocused();
  await key('ArrowDown');
  await key('Enter');
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review).toContainText('Deep space');
  await shot('05-probe-course');
  await button('Launch', review).click();
  await expect(review).toHaveCount(0);

  // --- The desk on the other screens, in both languages -------------------
  for (const [view, options] of VIEWS) {
    for (const lang of ['en', 'fr'] as const) {
      if (view === 'wide' && lang === 'en') continue;
      const context = await browser.newContext({ ...options, baseURL: new URL(page.url()).origin });
      const tab = await context.newPage();
      watch(tab);
      const hand = view === 'phone' ? 'tap' : 'click';
      await signIn(tab, lang, hand);
      const panel = await command(tab, ark, hand);
      await expect(followKey(panel, lang)).toHaveText(FOLLOW_WORDS[lang].following);
      await headIsClear(tab, panel, lang);
      await openTab(panel, 'Systems', { press: hand });
      const bench = colony(tab);
      const parts = {
        plans: bench.locator('.carrier-ledger').getByText(/plan/i).first(),
        vehicles: bench.getByRole('group', { name: lang === 'fr' ? 'Places prises ou commandées' : 'Places taken or on order' }),
        build: button(lang === 'fr' ? 'Construire le véhicule' : 'Build vehicle', bench),
        probes: bench.locator('.probe-rack .probe-cost'),
      };
      for (const [name, part] of Object.entries(parts)) {
        await centre(part);
        await shot(`10-${name}-${view}-${lang}`, tab);
      }
      expect(await bench.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
      const help = button(/^Codex.+Plans, v/, bench).first();
      await centre(help);
      await help[hand]();
      await expect(tab.getByRole('dialog', { name: 'Codex', exact: true })).toBeVisible();
      await shot(`11-codex-${view}-${lang}`, tab);
      await context.close();
    }
  }

  // --- The vehicle comes home in the docked hold --------------------------
  await command(page, ferry);
  await openHold(true);
  await button(/Stored · Light turret/, hull.getByRole('region', { name: 'Onboard warehouses' })).click();
  await shot('06-hold-at-colony');
  await button('Load vehicle', hull).click();
  await expect(button(/Aboard · Light turret/, hull)).toBeVisible();
  await closeHold();
  await toShore();
  await openHold(false);
  await button(/Aboard · Light turret/, hull).click();
  await button('Unload vehicle', hull).click();
  await expect(button(/Stored · Light turret/, hull)).toBeVisible();
  await shot('07-delivered-home');
  await closeHold();
  await command(page, ark);
  await openTab(helm(ark), 'Systems');
  await expect(rooms).toContainText(`S · 0/${places.s}`, { timeout: 15_000 });
  await wheelTo(rooms);
  await shot('08-place-free');
  expect(failures).toEqual([]);
});
