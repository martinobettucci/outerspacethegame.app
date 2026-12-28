/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @verifies docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { collectClipping } from '../tests/clipping';
import { VIEWS } from './views';
import { openTab } from './shipTabs';

// Seed and radarShips.sql on a fresh proof database for every view.
// At ×1200, Petrel reaches the rim in 45 s and stays inside for 72 s.
const fr = process.env.ATG_PROOF_LANG === 'fr';
const phone = process.env.ATG_PHONE_VIEW === '1', small = process.env.ATG_SMALL_VIEW === '1';
const screen = VIEWS[phone ? 2 : small ? 1 : 0][1];
test.use(screen);
const press = (key: Locator) => phone ? key.tap() : key.click();
const button = (where: Page | Locator, name: string | RegExp) =>
  where.getByRole('button', { name, exact: typeof name === 'string' });
const index = (p: Page) => p.getByRole('combobox', { name: fr ? 'Contacts galactiques' : 'Galaxy contact index', exact: true });
const news = (p: Page, name: string) => index(p).getByRole('option', { name: name + ' · Sovereign Neighbor', exact: true });
const navigation = (p: Page) => p.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
const toggle = (p: Page, name: string) => p.getByRole('switch', { name: (fr ? 'Me prévenir · ' : 'Warn me · ') + name, exact: true });

async function login(p: Page, guest = false) {
  await p.goto('/');
  await press(p.getByLabel('E-mail', { exact: true }));
  await p.keyboard.type(guest ? 'neighbor@atg.local' : 'demo@atg.local');
  await press(p.getByLabel('Password', { exact: true }));
  await p.keyboard.type(guest ? 'demo-password-2' : 'demo-password-1');
  await p.keyboard.press('Enter');
  await expect(p.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60_000 });
  if (fr) {
    await press(button(p, 'Bridge settings'));
    await press(p.getByRole('radio', { name: 'Français', exact: true }));
    await p.keyboard.press('Escape');
  }
  await expect(index(p)).toBeVisible();
}

async function choose(list: Locator, name: string) {
  await expect(list.getByRole('option', { name }).first()).toBeAttached({ timeout: 20_000 });
  const position = (await list.getByRole('option').allTextContents()).findIndex(label => label.trim().startsWith(name));
  expect(position, name).toBeGreaterThan(0);
  await list.click();
  const keyboard = list.page().keyboard;
  await keyboard.press('Home');
  for (let i = 0; i < position; i++) await keyboard.press('ArrowDown');
  await keyboard.press('Enter');
}

test('two captains see a passing ship and only the incoming ship rings', async ({ browser, page, baseURL }, info) => {
  test.setTimeout(330_000);
  const pilot = await browser.newPage({ ...screen, baseURL });
  const errors: string[] = [];
  for (const p of [page, pilot]) p.on('pageerror', e => errors.push(e.message));
  const shot = (name: string, p = page) =>
    p.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  const card = page.locator('.radar-card');
  const desk = page.locator('.watch-desk');
  const pressGroup = async (label: RegExp, value: boolean) => {
    const key = button(desk, label);
    await expect(key).toBeEnabled();
    await press(key);
    await expect(key).toHaveAttribute('aria-pressed', String(value));
    await expect(key).toBeEnabled();
  };
  try {
    await login(pilot, true);
    await login(page);
    await choose(index(page), 'Sentry Bay');
    const world = toggle(page, 'Sentry Bay');
    await expect(world).toHaveAttribute('aria-checked', 'true');
    await press(world);
    await expect(world).toHaveAttribute('aria-checked', 'false');
    await shot('01-world');
    await choose(index(page), 'Sentinel');
    await openTab(page, 'Flight', { press: phone ? 'tap' : 'click' });
    const watch = toggle(page, 'Sentinel');
    await expect(watch).toHaveAttribute('aria-checked', 'false');
    await press(watch);
    await expect(watch).toHaveAttribute('aria-checked', 'true');
    await shot('02-probe');
    await press(button(page, fr ? 'Tous les réglages radar' : 'All radar settings'));
    await expect(desk).toBeVisible({ timeout: 25_000 });
    await expect(world).toHaveAttribute('aria-checked', 'false');
    await expect(watch).toHaveAttribute('aria-checked', 'true');
    await expect(desk.getByText('Petrel')).toHaveCount(0);
    await pressGroup(/^(All worlds|Tous les mondes)/, true);
    await expect(world).toHaveAttribute('aria-checked', 'true');
    const ships = /^(All ships|Tous les vaisseaux)/;
    await expect(button(desk, ships)).toHaveAttribute('aria-pressed', 'false');
    await pressGroup(ships, true);
    await pressGroup(ships, false);
    const probes = /^(All probes|Toutes les sondes)/;
    if (await button(desk, probes).getAttribute('aria-pressed') === 'mixed') await pressGroup(probes, true);
    await pressGroup(probes, false);
    await pressGroup(probes, true);
    await expect(watch).toHaveAttribute('aria-checked', 'true');
    expect(await desk.evaluate(collectClipping)).toEqual([]);
    await shot('03-all');
    await press(button(navigation(page), fr ? 'Galaxie' : 'Galaxy'));
    await expect(news(page, 'Swift')).toHaveCount(1, { timeout: 20_000 });
    await expect(news(page, 'Skua')).toHaveCount(1);
    await expect(news(page, 'Petrel')).toHaveCount(0);
    await choose(index(page), 'Swift');
    await expect(card).toContainText('Sovereign Neighbor');
    await page.keyboard.press('Escape');
    await expect(card).toHaveCount(0);
    await expect(index(page)).toBeFocused();
    const pair = button(page, fr ? '2 contacts radar' : '2 radar contacts');
    await expect(pair).toBeInViewport();
    const target = await pair.boundingBox();
    expect(Math.min(target!.width, target!.height)).toBeGreaterThanOrEqual(44);
    await press(pair);
    await expect(card).toContainText('Skua');
    await shot('04-pair');
    await press(button(card, /Swift/));
    await expect(card).toContainText('Swift');
    await expect(card).not.toContainText('Destination');
    await press(button(card, fr ? 'Ouvrir dans Défense' : 'Open in Defense'));
    await expect(page.locator('.def-right .def-subject')).toContainText('Swift', { timeout: 25_000 });
    const reports = () => press(button(page.locator('.def-header'), /^(Reports|Rapports)/));
    await reports();
    const recorded = page.locator('.def-reports .def-choice');
    await expect(recorded.filter({ hasText: /Swift|Skua/ })).toHaveCount(0);
    await press(button(navigation(page), fr ? 'Galaxie' : 'Galaxy'));
    await choose(index(page), 'Sentinel');
    await expect(watch).toHaveAttribute('aria-checked', 'true');
    await press(button(page, fr ? 'Cadrer la portée' : 'Frame range'));

    await choose(index(pilot), 'Petrel');
    await press(button(pilot, fr ? 'Envoyer le vaisseau' : 'Send ship'));
    await choose(pilot.getByRole('combobox', { name: fr ? 'Choisir la destination' : 'Choose destination' }), 'Northreach');
    await expect(pilot.getByRole('dialog')).toContainText('Northreach');
    await press(button(pilot, fr ? 'Lancer' : 'Launch'));
    await expect(button(pilot, fr ? 'Changer de cap' : 'Change course')).toBeVisible({ timeout: 20_000 });
    await shot('05-departure', pilot);
    await expect(news(page, 'Petrel')).toHaveCount(1, { timeout: 85_000 });
    await expect(navigation(page).locator('.radar-bell')).toHaveCount(1, { timeout: 15_000 });
    await expect(page.getByRole('status').filter({ hasText: fr ? 'Nouvelle entrée radar' : 'New radar entry' })).toHaveCount(1);
    await shot('06-crossing');
    await choose(index(page), 'Petrel');
    await expect(card).toContainText('Sovereign Neighbor');
    const place = card.locator('dd').filter({ hasText: / pc$/ });
    const first = await place.innerText();
    await expect(place).not.toHaveText(first, { timeout: 18_000 });
    await expect(card).not.toContainText(/Destination|Cargaison|Equipment/);
    expect(await card.evaluate(collectClipping)).toEqual([]);
    await shot('07-moving');
    await press(button(card, fr ? 'Ouvrir dans Défense' : 'Open in Defense'));
    await expect(page.locator('.def-right .def-subject')).toContainText('Petrel', { timeout: 18_000 });
    await expect(page.locator('.def-header .radar-bell')).toHaveCount(1);
    await reports();
    const entry = recorded.filter({ hasText: 'Petrel' });
    await expect(entry).toHaveCount(1, { timeout: 18_000 });
    await expect(entry).toContainText('Sovereign Neighbor');
    await expect(entry).toContainText('Sentinel');
    await expect(recorded.filter({ hasText: /Swift|Skua/ })).toHaveCount(0);
    await press(entry);
    await shot('08-reports');
    await press(button(page, fr ? 'Voir le point d’entrée sur la carte' : 'Show the crossing on the chart'));
    await expect(page.locator('.galaxy-notice')).toContainText('Petrel', { timeout: 18_000 });
    await shot('09-dated');
    await choose(index(page), 'Petrel');
    await expect(card).toContainText('Petrel');
    await expect(news(page, 'Petrel')).toHaveCount(0, { timeout: 105_000 });
    await expect(card).toHaveCount(0);
    await expect(page.locator('.radar-mark[aria-label*="Petrel"]')).toHaveCount(0);
    await expect(news(page, 'Swift')).toHaveCount(1);
    await shot('10-lost');
    expect(errors).toEqual([]);
  } finally {
    await pilot.close();
  }
});
