/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§6/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/**
 * Production and trade controls on three prepared careers. Everything goes through the home
 * page, the mouse and the keyboard. ATG_HELP_LANG=fr reads the same path in French.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { RETOOL_HOURS } from '@atg/shared';
import { HELP_TOPICS, type HelpTopic } from '../../client/src/codex/help';
import { collectClipping } from '../tests/clipping';
import { aboard, button, key } from './channelSteps';
import { wheelTo } from './wheelTo';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';
import { blockOf, openBlock } from '../tests/panelBlocks';

/** Which prepared career this database holds: commerce, combat or carrier. */
const career = process.env.ATG_HELP_CAREER ?? 'commerce';
const fr = process.env.ATG_HELP_LANG === 'fr';
const lang = fr ? 'fr' : 'en';
const say = (en: string, french: string) => (fr ? french : en);
test.use({
  viewport: process.env.ATG_SMALL_VIEW === '1' ? { width: 1280, height: 800 } : { width: 1440, height: 900 },
});

const exact = (name: string) => ({ name, exact: true });
const codex = (page: Page) => page.getByRole('dialog', exact('Codex'));
const mark = (root: Page | Locator, topic: HelpTopic) =>
  button(root, `Codex${fr ? ' :' : ':'} ${HELP_TOPICS[topic][lang]}`);

async function reads(page: Page, topic: HelpTopic) {
  const part = codex(page).getByRole('article').getByRole('heading', exact(HELP_TOPICS[topic][lang]));
  await expect(part).toBeFocused({ timeout: 30_000 });
  await expect(part).toBeInViewport();
}

function listen(page: Page) {
  const faults: string[] = [];
  page.on('pageerror', (e) => faults.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) faults.push(m.text());
  });
  return faults;
}

async function board(page: Page, address: string) {
  await aboard(page, address);
  if (fr) {
    await button(page, 'Bridge settings').click();
    await page.getByRole('radio', exact('English')).click();
    await key(page, 'ArrowRight');
    await expect(page.getByRole('radio', exact('Français'))).toBeChecked();
    await key(page, 'Escape');
  }
  const rail = page.getByRole('navigation', exact(say('Main', 'Navigation principale')));
  await expect(rail).toBeVisible();
  return rail;
}

/** The mark opens its part, the shortcut and Escape work, the focus returns. */
async function consult(page: Page, root: Page | Locator, topic: HelpTopic, frame?: (name: string) => Promise<unknown>) {
  const help = mark(root, topic);
  await help.click();
  await reads(page, topic);
  await frame?.(topic);
  await key(page, 'Escape');
  await expect(codex(page)).toHaveCount(0);
  await expect(help).toBeFocused();
}

/** Reach a parcel with the keyboard, as its label asks. */
async function choose(page: Page, tile: string, station: Locator) {
  const parcel = button(page, new RegExp(`^${say('Tile', 'Case')} ${tile}`, 'i'));
  await expect(parcel).toBeAttached({ timeout: 20_000 });
  for (let i = 0; i < 140 && !(await parcel.and(page.locator(':focus')).count()); i++) await key(page, 'Tab');
  await expect(parcel).toBeFocused();
  await key(page, 'Enter');
  await expect(station).toBeVisible();
}

/** Every mark of the open building, in order, each read once. */
async function consultAll(page: Page, station: Locator, topics: HelpTopic[]) {
  expect(await station.locator('.ls-help-mark').evaluateAll((all) => all.map((e) => (e as HTMLElement).dataset.help)))
    .toEqual(topics);
  for (const topic of new Set(topics)) {
    const help = mark(station, topic).first();
    if (!(await help.isVisible())) {
      const folded = station.locator('.panel-block:not([open])').filter({ has: page.locator('.ls-help-mark[data-help="' + topic + '"]') });
      await folded.first().locator(':scope > summary').click();
    }
    await wheelTo(help);
    await help.click();
    await reads(page, topic);
    await key(page, 'Escape');
    await expect(help).toBeFocused();
  }
}

test('The Market opens the Codex at the tab in use', async ({ page }, info) => {
  test.skip(career !== 'commerce');
  const faults = listen(page);
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${lang}-${name}.jpeg`), quality: 92, type: 'jpeg' });
  const rail = await board(page, 'exchange-176');
  await button(rail, say('Market', 'Marché')).click();
  const market = page.getByRole('navigation', exact(say('Market', 'Marché')));
  const content = page.locator('.market-content');
  const book = button(rail, 'Codex');
  const check = async (topic: HelpTopic, name: string) => {
    await expect(mark(content, topic)).toBeVisible();
    await shot(name);
    expect(await content.evaluate(collectClipping)).toEqual([]);
    await consult(page, content, topic);
    await book.click();
    await reads(page, topic);
    await shot(name + '-codex');
    await key(page, 'Escape');
    await expect(book).toBeFocused();
  };
  await check('census', '01-census');
  await button(market, say('Recruitment', 'Recrutement')).click();
  await check('recruit', '02-recruit');
  const tabs: [string, [string, HelpTopic][]][] = [
    [say('Trading', 'Échanges'), [
      [say('Pairs', 'Paires'), 'pairs'], [say('Warehouse', 'Entrepôt'), 'warehouse'],
      ['Propos', 'proposals'], [say('Hospitality', 'Accueil'), 'hospitality'],
    ]],
    [say('Auctions', 'Enchères'), [
      [say('Open sales', 'Ventes en cours'), 'sales'], [say('Sell an asset', 'Mettre en vente'), 'sales'],
      [say('Sale history', 'Historique des ventes'), 'sales'],
    ]],
    [say('Claims', 'Retraits'), [
      [say('Awaiting pickup', 'À retirer'), 'collect'], [say('Pool shares', 'Parts du fonds'), 'positions'],
    ]],
  ];
  let n = 3;
  for (const [tab, inner] of tabs) {
    await button(market, tab).click();
    for (const [name, topic] of inner) {
      await page.getByRole('tab', { name: new RegExp('^' + name) }).click();
      await check(topic, `${String(n++).padStart(2, '0')}-${topic}`);
    }
  }
  await consult(page, page, 'orders');
  await button(rail, say('Fleet', 'Flotte')).click();
  const vessel = page.getByRole('complementary', { name: say('First hauler', 'Premier cargo') });
  await button(page, say('Command ship', 'Commander le vaisseau')).click();
  await openTab(vessel, 'Trade');
  await consult(page, vessel, 'orders');
  await wheelTo(mark(vessel, 'orders'));
  expect(await vessel.evaluate(collectClipping)).toEqual([]);
  await shot('12-ship-orders');
  expect(faults).toEqual([]);
});

test('Read about a recipe change, start it and follow the stop', async ({ page }, info) => {
  test.skip(career !== 'commerce');
  const faults = listen(page);
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${lang}-${name}.jpeg`), quality: 92, type: 'jpeg' });
  const rail = await board(page, 'exchange-176');
  await rail.getByRole('group', exact(say('Planets', 'Planètes'))).getByRole('button').first().click();
  await page.getByTestId('planet-canvas').locator('canvas').waitFor();
  const station = page.getByRole('region', exact(say('Building settings', 'Réglages du bâtiment')));
  await choose(page, '11 — ', station);
  await shot('20-building');
  await consult(page, station, 'shift');
  await openBlock(station, 'change');
  await wheelTo(mark(station, 'retool'));
  expect(await station.evaluate(collectClipping)).toEqual([]);
  await shot('21-retool-key');
  await consult(page, station, 'retool', shot);
  // A second run on the same career goes back to the other recipe.
  const heavy = /steel h/.test(await station.innerText());
  await button(station, say('Retool', 'Changer d’outillage')).click();
  const list = page.getByRole('dialog', { name: say('Choose what this industry will mint', 'Choisissez la production'), exact: false });
  await expect(list).toBeVisible();
  await shot('22-recipes');
  await consult(page, list, 'retool');
  await list.locator('.ls-recipe-option').nth(heavy ? 0 : 1).click();
  await confirmSpend(page);
  await expect(list).toHaveCount(0);
  // The timer of the works says it all, and stays whole.
  const timer = blockOf(station, 'works').locator('.ls-operation-timer');
  await expect(timer).toBeVisible();
  expect(await timer.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
  expect(await station.evaluate(collectClipping)).toEqual([]);
  await shot('23-stop');
  await mark(station, 'retool').click();
  await reads(page, 'retool');
  await expect(codex(page).getByRole('article')).toContainText(
    say(`normally takes ${RETOOL_HOURS} game hours`, `prend normalement ${RETOOL_HOURS} heures de jeu`),
  );
  await shot('24-stop-codex');
  await key(page, 'Escape');
  await expect(blockOf(station, 'works')).toHaveCount(0, { timeout: 90_000 });
  await expect(button(station, say('Retool', 'Changer d’outillage'))).toBeVisible();
  await shot('25-running');
  await key(page, 'Escape');
  await expect(station).toHaveCount(0);
  const others: [string, string, HelpTopic[]][] = [
    ['8 — ', 'workshop', ['service', 'gear']],
    ['7 — ', 'warehouse', ['interior', 'service', 'warehouse', 'gear']],
    ['6 — ', 'spaceport', ['interior', 'service', 'gear']],
    ['12 — ', 'market', ['service', 'pairs', 'pairs']],
  ];
  for (const [tile, name, topics] of others) {
    await choose(page, tile, station);
    await consultAll(page, station, topics);
    expect(await station.evaluate(collectClipping)).toEqual([]);
    await shot('26-' + name);
    // A block keeps one mark: its part of the book leads to the other one.
    if (name === 'spaceport') {
      await mark(station, 'gear').click();
      await reads(page, 'gear');
      const also = codex(page).locator('[data-passage-link="press"]');
      await wheelTo(also);
      await also.click();
      await reads(page, 'press');
      await shot('26-' + name + '-press');
      await key(page, 'Escape');
    }
    await key(page, 'Escape');
    await expect(station).toHaveCount(0);
  }
  // The merchant world sells its surplus from the planet screen.
  const host = page.getByRole('region', exact(say('Hospitality (Mercantile)', 'Hospitalité marchande')));
  await wheelTo(mark(host, 'hospitality'));
  await consult(page, host, 'hospitality');
  await shot('27-host');
  // The port opens the chart on this world, where the probe rack stands.
  await choose(page, '6 — ', station);
  await openBlock(station, 'landing');
  await button(station, say('Open orbital chart', 'Ouvrir la carte orbitale')).click();
  const rack = page.getByRole('region', exact(say('Survey operations', 'Opérations de reconnaissance')));
  await expect(rack).toBeVisible({ timeout: 20_000 });
  await consult(page, rack, 'probes');
  await wheelTo(mark(rack, 'probes'));
  await shot('28-probes');
  expect(faults).toEqual([]);
});

test('Consult the production queue from the garrison', async ({ page }, info) => {
  test.skip(career !== 'combat');
  const faults = listen(page);
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${lang}-${name}.jpeg`), quality: 92, type: 'jpeg' });
  const rail = await board(page, 'combat-1288');
  await button(rail, say('Defense', 'Défense')).click();
  const desk = page.getByRole('region', exact(say('Defense', 'Défense')));
  await button(desk, say('Garrison', 'Garnison')).click();
  await button(desk, 'Production').click();
  await expect(mark(desk, 'units')).toBeVisible();
  await wheelTo(mark(desk, 'units'));
  await shot('30-units');
  await consult(page, desk, 'units', shot);
  expect(faults).toEqual([]);
});

test('Lay a keel, then consult the workshops of the new Crusader', async ({ page }, info) => {
  test.skip(career !== 'carrier');
  const faults = listen(page);
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${lang}-${name}.jpeg`), quality: 92, type: 'jpeg' });
  const rail = await board(page, 'jump-17936');
  await button(rail, /Ormir/).click();
  await page.getByTestId('planet-canvas').locator('canvas').waitFor();
  const station = page.getByRole('region', exact(say('Building settings', 'Réglages du bâtiment')));
  await choose(page, say('\\d+ — shipyard', '\\d+ — chantier naval'), station);
  const yard = blockOf(station, 'hulls');
  await expect(yard).toBeVisible();
  await shot('40-yard');
  await consultAll(page, station, ['shift', 'service', 'hull', 'gear', 'retool']);
  expect(await station.evaluate(collectClipping)).toEqual([]);
  await shot('41-yard-tooling');
  await openBlock(station, 'hulls');
  for (const [field, value] of [[say('Category', 'Catégorie'), 'combat'], [say('Size', 'Taille'), 'l']] as const) {
    const select = yard.getByLabel(field, { exact: true });
    await select.click();
    await key(page, 'End');
    await key(page, 'Enter');
    await expect(select).toHaveValue(value);
  }
  await yard.getByLabel(say('Ship name', 'Nom du vaisseau'), { exact: true }).click();
  await key(page, 'Control+a');
  await page.keyboard.type('Northlight');
  await button(yard, say('Lay the keel', 'Poser la quille')).click();
  await confirmSpend(page);
  await expect(yard).toContainText('Northlight');
  await key(page, 'Escape');
  await button(rail, say('Fleet', 'Flotte')).click();
  const roster = page.getByRole('complementary', exact(say('Fleet roster', 'Liste des vaisseaux')));
  const hull = button(roster, /Northlight/);
  await expect(hull).toBeVisible({ timeout: 125_000 });
  await hull.click();
  await button(page, say('Command ship', 'Commander le vaisseau')).click();
  const helm = page.getByRole('complementary', exact('Northlight'));
  await openTab(helm, 'Systems');
  const colony = page.getByRole('region', exact(say('Crusader — flying colony', 'Crusader — colonie volante')));
  await wheelTo(mark(colony, 'workshops'));
  await shot('42-workshops');
  await consult(page, helm, 'workshops', shot);
  expect(faults).toEqual([]);
});
