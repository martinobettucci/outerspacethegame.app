/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O2-43 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.101 | docs/MANUAL_PLAN.md §10.84 */
/** @verifies docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.101 | docs/MANUAL_PLAN.md §10.84 */
/**
 * A Crusader leaves with its orbit. On a fresh `carrier` career at
 * TIME_SCALE=3600: the captain lays the keel, frees the two craft of the home
 * port, reads who follows on three screens in both languages, at the helm and
 * at the fleet desk, then launches twice. Mouse and keyboard only.
 */
/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
import { expect as expected, test, type Browser, type Locator, type Page } from '@playwright/test';
import { LANGUAGES, VIEWS, type Lang } from './views';
import { wheelTo } from './wheelTo';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';
import { openBlock } from '../tests/panelBlocks';

// The workstation is shared: a loaded machine draws the chart slowly.
const expect = expected.configure({ timeout: 30_000 });
test.use({ actionTimeout: 60_000 });

const HOST = 'Northlight';
const HAULER = 'First hauler';
const ANCHOR = 'Sovereign anchor';
/** The two issued craft are named in the reading language. */
const issued = { en: { hauler: HAULER, anchor: ANCHOR }, fr: { hauler: 'Premier cargo', anchor: 'Ancre souveraine' } };

const names = (page: Page) => page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
const button = (name: string | RegExp, root: Page | Locator) =>
  root.getByRole('button', { name, exact: typeof name === 'string' });

async function login(page: Page) {
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type('jump-17936@atg.local');
  await page.keyboard.press('Tab');
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  await expect(names(page)).toBeVisible({ timeout: 45_000 });
}

/** The bridge keeps the language of the last visit. */
async function speak(page: Page, lang: Lang) {
  await button(/^(Bridge settings|Réglages de passerelle)$/, page).click();
  await page.getByRole('radio', { name: lang === 'fr' ? 'Français' : 'English', exact: true }).click();
  await expect(names(page)).toHaveAccessibleName(lang === 'fr' ? 'Navigation principale' : 'Main');
  await page.keyboard.press('Escape');
}

async function fleet(page: Page, name: string) {
  await button(/^(Fleet|Flotte)$/, names(page)).click();
  const roster = page.getByRole('complementary', { name: /^(Fleet roster|Liste des vaisseaux)$/ });
  const row = button(new RegExp(name, 'i'), roster);
  await expect(row).toBeVisible({ timeout: 125_000 });
  await row.click();
}
const helm = (page: Page, name: string) => page.getByRole('complementary', { name, exact: true });
async function command(page: Page, name: string) {
  await fleet(page, name);
  await button(/^(Command ship|Commander le vaisseau)$/, page).click();
  await expect(helm(page, name)).toBeVisible();
}

/** Deep space, two steps below the carrier, then the departure review. */
async function plot(page: Page) {
  await button(/^(Send ship|Envoyer le vaisseau)$/, helm(page, HOST)).click();
  await expect(page.locator('.galaxy-canvas canvas')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const review = page.getByRole('dialog', { name: /^(Review course|Vérifier la route)$/ });
  await expect(review).toBeVisible();
  return review;
}

async function position(desk: Locator) {
  const text = (await desk.locator('.wing-source').innerText()).split('·').slice(1).join('·');
  const [x = NaN, y = NaN] = text.replace(/[^0-9.,/]/g, '').split('/').map((part) =>
    Number(part.includes('.') ? part.replaceAll(',', '') : part.replace(',', '.')));
  return [x, y] as const;
}

/** A paragraph may be taller than a phone: bring its first line to the top. */
async function readFrom(article: Locator, target: Locator) {
  const page = article.page();
  await expect(async () => {
    const frame = (await article.boundingBox())!, box = (await target.boundingBox())!;
    const offset = box.y - frame.y - 12;
    await page.mouse.move(frame.x + frame.width / 2, Math.min(frame.y + frame.height / 2, page.viewportSize()!.height - 20));
    if (Math.abs(offset) > 24) await page.mouse.wheel(0, Math.max(-200, Math.min(200, offset)));
    expect(Math.abs(offset)).toBeLessThanOrEqual(24);
  }).toPass({ timeout: 40_000 });
}

async function view(browser: Browser, options: (typeof VIEWS)[number][1], baseURL: string) {
  const context = await browser.newContext({ ...options, baseURL });
  const page = await context.newPage();
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  await login(page);
  return { context, page, failures };
}

test('a flying colony leaves with its orbit', async ({ browser }, info) => {
  test.setTimeout(1_500_000);
  const baseURL = info.project.use.baseURL!;
  const shot = (page: Page, name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 90 });

  // --- The career: a keel, its crew, and the two craft of the home port free.
  const first = await view(browser, VIEWS[0][1], baseURL);
  const page = first.page;
  const enter = async (label: string, value: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await page.keyboard.press('Control+a');
    await page.keyboard.type(value);
  };
  await speak(page, 'en');
  await button(/Ormir/, names(page)).click();
  await page.getByTestId('planet-canvas').locator('canvas').waitFor();
  const yardKey = button(/Tile \d+ — shipyard L3/i, page);
  await expect(yardKey).toBeAttached();
  for (let i = 0; i < 95 && !(await yardKey.and(page.locator(':focus')).count()); i++) await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const yard = await openBlock(page, 'hulls');
  for (const [field, value] of [['Category', 'combat'], ['Size', 'l']] as const) {
    const select = yard.getByLabel(field, { exact: true });
    await select.click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(select).toHaveValue(value);
  }
  await enter('Ship name', HOST);
  await button('Lay the keel', yard).click();
  await confirmSpend(page);
  await expect(page.getByRole('region', { name: 'Hull · Northlight' })).toBeVisible();
  await page.keyboard.press('Escape');

  await fleet(page, HOST);
  await button(/Crew manifest/, page).click();
  const crew = page.getByRole('dialog', { name: /Crew manifest.*Northlight/ });
  const ready = crew.locator('.crew-list').getByRole('button');
  for (let i = 8; i > 0; i--) {
    await expect(ready).toHaveCount(i);
    await ready.first().click();
    await button('Assign crew', crew).click();
    await expect(ready).toHaveCount(i - 1);
  }
  await page.keyboard.press('Escape');
  await command(page, HOST);
  await openTab(helm(page, HOST), 'Berth');
  await button('Provision', helm(page, HOST)).click();
  await expect(page.locator('.galaxy-notice')).toContainText('Loaded');

  await command(page, HAULER);
  await openTab(helm(page, HAULER), 'Berth');
  await button('Refuel', helm(page, HAULER)).click();
  await button('Provision', helm(page, HAULER)).click();
  await button('Undock', helm(page, HAULER)).click();
  await expect(button('Land', helm(page, HAULER))).toBeVisible({ timeout: 60_000 });
  await command(page, ANCHOR);
  await openTab(helm(page, ANCHOR), 'Berth');
  await button('Undock', helm(page, ANCHOR)).click();
  await expect(button('Land', helm(page, ANCHOR))).toBeVisible({ timeout: 60_000 });
  await first.context.close();

  // --- The same orbit on every screen and in both languages; nothing leaves.
  for (const [size, options] of VIEWS)
    for (const lang of LANGUAGES) {
      const { context, page, failures } = await view(browser, options, baseURL);
      const fr = lang === 'fr';
      const tag = `${size}-${lang}`;
      await speak(page, 'en');
      await command(page, HOST);
      if (fr) await speak(page, 'fr');
      const review = await plot(page);
      const orbit = review.getByRole('region', { name: fr ? `Partent avec ${HOST}` : `Leaving with ${HOST}` });
      await expect(orbit).toContainText(fr ? '1 suit · 1 reste' : '1 follows · 1 stays');
      const hauler = orbit.getByRole('listitem').filter({ hasText: issued[lang].hauler });
      const anchor = orbit.getByRole('listitem').filter({ hasText: issued[lang].anchor });
      await expect(hauler).toContainText(fr ? 'Suit · en orbite ici' : 'Follows · in orbit here');
      await expect(hauler).toContainText(fr ? 'Carburant' : 'Fuel');
      await expect(anchor).toContainText(fr ? 'Reste' : 'Stays');
      await wheelTo(hauler);
      await shot(page, `${tag}-1-follows`);
      const keep = button(`${fr ? 'Laisser ici : ' : 'Keep behind: '}${issued[lang].hauler}`, orbit);
      await keep.click();
      await expect(keep).toHaveAttribute('aria-pressed', 'true');
      await expect(orbit).toContainText(fr ? '0 suivent · 2 restent' : '0 follow · 2 stay');
      await expect(hauler).toContainText(fr ? 'Reste ici sur votre ordre.' : 'Kept behind by your order.');
      await wheelTo(keep);
      await shot(page, `${tag}-2-kept`);
      await wheelTo(anchor);
      await shot(page, `${tag}-3-reason`);
      // The keyboard reaches the same key and takes the choice back.
      await keep.click();
      await expect(keep).toHaveAttribute('aria-pressed', 'false');
      await page.keyboard.press('Space');
      await expect(keep).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('Escape');
      await expect(review).toHaveCount(0);

      // The fleet desk asks for its own signed review.
      await button(/^(Fleet|Flotte)$/, names(page)).click();
      await button(/^(Fleets and expeditions|Flottes et expéditions)$/, page).click();
      const desk = page.getByRole('region', { name: fr ? 'Flottes et expéditions' : 'Fleets and expeditions' });
      const pick = desk.locator('.wing-pick').getByRole('button', { name: new RegExp(HOST) });
      await wheelTo(pick);
      await pick.click();
      await button('Point', desk).click();
      const x = desk.getByLabel('X · pc');
      await wheelTo(x);
      await x.click();
      // A point two parsecs from the carrier, read off the position shown below.
      const [east, north] = await position(desk);
      await page.keyboard.type((east + 2).toFixed(2));
      await desk.getByLabel('Y · pc').click();
      await page.keyboard.type(north.toFixed(2));
      await button(fr ? 'Vérifier le départ' : 'Review departure', desk).click();
      const listed = desk.getByRole('region', { name: fr ? `Partent avec ${HOST}` : `Leaving with ${HOST}` });
      await expect(listed).toContainText(fr ? '1 suit · 1 reste' : '1 follows · 1 stays', { timeout: 20_000 });
      const stay = listed.getByRole('button', { name: new RegExp(issued[lang].hauler) });
      await wheelTo(stay);
      await stay.click();
      await expect(listed).toContainText(fr ? '0 suivent · 2 restent' : '0 follow · 2 stay', { timeout: 20_000 });
      await expect(stay).toBeFocused();
      await shot(page, `${tag}-4-desk`);

      // The manual says the same rule, with the range of the server.
      await button('Codex', names(page)).click();
      const reader = page.getByRole('dialog', { name: 'Codex', exact: true });
      const chapter = button(fr ? 'Dock du Crusader' : 'Flying colony', reader);
      await chapter.click();
      const rule = reader.getByRole('article').getByText(fr ? 'Il part avec toute son orbite.' : 'It leaves with its orbit.');
      await expect(rule).toContainText(fr ? 'à moins de 1 pc' : 'within 1 pc');
      await readFrom(reader.getByRole('article'), rule);
      await shot(page, `${tag}-5-codex`);
      expect(failures).toEqual([]);
      await context.close();
    }

  // --- First departure with the defaults: the hauler joins and arrives.
  const out = await view(browser, VIEWS[0][1], baseURL);
  await speak(out.page, 'en');
  await command(out.page, HOST);
  let review = await plot(out.page);
  await expect(review).toContainText('1 follows · 1 stays');
  await button('Launch', review).click();
  const ops = out.page.getByRole('region', { name: 'Active fleet operations' });
  await expect(ops).toContainText(HOST);
  await command(out.page, HAULER);
  await openTab(helm(out.page, HAULER), 'Berth');
  const port = out.page.getByRole('region', { name: 'Carrier berth' });
  await expect(port).toContainText('Escorting Crusader');
  await expect(port).toContainText(HOST);
  await shot(out.page, '5-following');
  await command(out.page, ANCHOR);
  await openTab(helm(out.page, ANCHOR), 'Berth');
  await expect(button('Land', helm(out.page, ANCHOR))).toBeVisible();
  await expect(ops).toHaveCount(0, { timeout: 180_000 });

  // --- Second departure: the escort is kept behind, and stays.
  await command(out.page, HOST);
  review = await plot(out.page);
  const orbit = review.getByRole('region', { name: `Leaving with ${HOST}` });
  const hauler = orbit.getByRole('listitem').filter({ hasText: HAULER });
  await expect(hauler).toContainText('Follows · in escort');
  const keep = button(`Keep behind: ${HAULER}`, review);
  await wheelTo(keep);
  await keep.click();
  await expect(review).toContainText('0 follow');
  await shot(out.page, '6-escort-kept');
  await button('Launch', review).click();
  await expect(ops).toContainText(HOST);
  await command(out.page, HAULER);
  await expect(helm(out.page, HAULER).locator('.helm-signal')).toContainText('idle');
  await expect(out.page.getByText('Escorting Crusader')).toHaveCount(0);
  await shot(out.page, '7-stayed');
  expect(out.failures).toEqual([]);
  await out.context.close();
});
