/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-25 | docs/GAME_BOOK.md §18 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.129 */
/** @verifies docs/BACKLOG.md#O5-25 | docs/SCHEMA.md §137 | docs/DESIGN_GUIDE.md §3.4.1 | docs/MANUAL_PLAN.md §10.129 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/**
 * One probe pad per planet, on a desk and on a phone, in both languages.
 * A pilot whose world had three pads reads the message of the change, then the
 * one pad left, its quota and the card that refuses a second one. A new
 * Sovereign reads « one per planet » before the click, places the pad and reads
 * the refusal and the quota of the level and of the next one, then the Codex.
 * Mouse, keyboard and finger only. Preparation: `prepareCareer.ts flight`, onePad.sql,
 * then migration 137 again. TIME_SCALE=3600: a day of the game lasts 24 seconds.
 */
import { expect as check, test, type Browser, type Page } from '@playwright/test';
import { pickSite } from './phoneReadings';
import { cardsKeepApart } from './cardBoxes';
import { confirmSpend } from './confirmUnlock';
import { awaken, VIEWS, wheelIn, type Lang } from './views';
import { blockOf, openBlock } from '../tests/panelBlocks';

const expect = check.configure({ timeout: 30_000 });
const words = {
  en: {
    nav: 'Main', settings: 'Bridge settings', tongue: 'English', planets: 'Planets', panel: 'Building settings', pier: /^Service pier 1/,
    defense: 'Defense', reports: /^Reports/, history: 'Report history', detail: 'Event detail', title: /one probe pad per planet/,
    message: '2 extra probe pads removed. Returned to this world’s store: carbon 25 T, ore 40 T.',
    single: 'One per planet', refused: 'One per planet: this world already has it.', place: 'Place', works: 'Active works',
    top: 'Level 3: 15 starts a game day, full staff.', first: 'Level 1: 5 starts a game day, full staff. Level 2: 10.',
    target: /^(Best crew|Take everyone)/, apply: 'Apply', chart: 'Open orbital chart', rack: 'Survey operations', slots: '15 / 15 slots',
    raise: /^Level up → L2/, row: 'Probe starts a day, full staff',
    chapter: 'Discovery & telescopes', search: 'telescope', note: 'A world has one pad.', book: 'Codex',
  },
  fr: {
    nav: 'Navigation principale', settings: 'Réglages de passerelle', tongue: 'Français', planets: 'Planètes', panel: 'Réglages du bâtiment',
    pier: /^Ponton de service 1/, defense: 'Défense', reports: /^Rapports/, history: 'Historique des rapports', detail: 'Détail de l’événement',
    title: /une seule rampe de sondes par planète/,
    message: '2 rampes de sondes en trop retirées. Rendu à la réserve de ce monde : carbone 25 T, minerai 40 T.',
    single: 'Un seul par planète', refused: 'Un seul par planète : ce monde l’a déjà.', place: 'Placer', works: 'Chantiers en cours',
    top: 'Niveau 3 : 15 départs par jour de jeu, équipe complète.', first: 'Niveau 1 : 5 départs par jour de jeu, équipe complète. Niveau 2 : 10.',
    target: /^(Meilleure équipe|Prendre tout)/, apply: 'Appliquer', chart: 'Ouvrir la carte orbitale', rack: 'Opérations de reconnaissance', slots: '15 / 15',
    raise: /^Améliorer →/, row: 'Départs de sondes par jour, équipe complète',
    chapter: 'Observatoire', search: 'télescope', note: 'Un monde a une seule rampe.', book: 'Codex',
  },
} as const;
const sizes = Object.fromEntries(VIEWS) as Record<(typeof VIEWS)[number][0], (typeof VIEWS)[number][1]>;

const settle = (page: Page) => page.waitForTimeout(700);

async function speak(page: Page, lang: Lang) {
  await page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }).click();
  await page.getByRole('radio', { name: words[lang].tongue, exact: true }).click();
  await expect(page.getByRole('navigation', { name: words[lang].nav, exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: words[lang].settings })).toHaveCount(0);
}

async function signIn(page: Page) {
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type('flight-2628@atg.local');
  await page.getByLabel('Password', { exact: true }).click();
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ })).toBeVisible({ timeout: 45_000 });
}

function bridge(page: Page, lang: Lang, finger = false) {
  const w = words[lang];
  const nav = page.getByRole('navigation', { name: w.nav, exact: true });
  const station = page.getByRole('region', { name: w.panel });
  const card = page.locator('.ls-card-dock article[data-plan="probe_pad"]');
  const pier = page.getByRole('button', { name: w.pier });
  return {
    w, nav, station, card, pier,
    async planet() {
      await nav.getByRole('group', { name: w.planets, exact: true }).getByRole('button').first().click();
      await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(4000);
    },
    /** The card of the pad, brought in front of its neighbours. */
    async raise() {
      await expect(card).toHaveCount(1);
      await card.hover({ position: { x: 16, y: 40 } });
      await settle(page);
    },
    async open() {
      await pickSite(page, pier, finger);
      await expect(station).toBeVisible();
    },
    async close() {
      await page.keyboard.press('Escape');
      await expect(station).toHaveCount(0);
    },
    async message() {
      await nav.getByRole('button', { name: w.defense, exact: true }).click();
      await page.getByRole('button', { name: w.reports }).first().click();
      const history = page.getByRole('region', { name: w.history });
      await history.getByRole('button', { name: w.title }).click();
      await expect(page.getByRole('region', { name: w.detail })).toContainText(w.message);
    },
  };
}

function camera(page: Page, path: (name: string) => string, tag: string) {
  return async (name: string) => {
    await settle(page);
    await page.screenshot({ path: path(`${tag}-${name}.jpeg`), type: 'jpeg', quality: 92 });
    console.log(`${tag}-${name}.jpeg`);
  };
}

const other = async (browser: Browser, view: keyof typeof sizes) => {
  const context = await browser.newContext({ ...sizes[view], baseURL: test.info().project.use.baseURL });
  return context.newPage();
};

test('One pad left of three: the message, the quota and the refusal', async ({ page, browser }, info) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize(sizes.wide.viewport!);
  await signIn(page);

  // The desk, in both languages: the message, then the pad.
  for (const lang of ['fr', 'en'] as const) {
    await speak(page, lang);
    const desk = bridge(page, lang), shot = camera(page, (n) => info.outputPath(n), 'wide-' + lang);
    await desk.message();
    await shot('01-message');
  }
  const desk = bridge(page, 'en'), shot = camera(page, (n) => info.outputPath(n), 'wide-en');
  await desk.planet();
  await desk.open();
  await openBlock(desk.station, 'probes');
  await expect(desk.station).toContainText(desk.w.top);
  await desk.close();
  // Every adult of this world is at work: the workshop stands its team down first.
  const shift = blockOf(desk.station, 'shift');
  const workshop = (await page.getByRole('button', { name: /Tile \d+ — workshop L2/i }).boundingBox())!;
  await page.mouse.click(workshop.x + workshop.width / 2, workshop.y + workshop.height / 2);
  await expect(desk.station).toContainText(/workshop/i);
  await shift.getByRole('slider', { name: /^Crew/ }).click();
  await page.keyboard.press('Home');
  await shift.getByRole('button', { name: desk.w.apply, exact: true }).click();
  await expect(shift.getByRole('button', { name: desk.w.apply, exact: true })).toHaveAttribute('data-preview', 'false');
  await expect(shift.getByRole('spinbutton')).toHaveValue('0');
  await desk.close();
  await desk.open();
  await shift.getByRole('button', { name: desk.w.target }).click();
  await shift.getByRole('button', { name: desk.w.apply, exact: true }).click();
  await expect(desk.station.locator('.service-reading dd').last()).toHaveText('15');
  await shot('02-pad');
  await desk.close();
  await desk.raise();
  await expect(desk.card).toContainText(desk.w.refused);
  await shot('03-card-refused');
  await desk.open();
  await openBlock(desk.station, 'probes');
  await desk.station.getByRole('button', { name: desk.w.chart, exact: true }).click();
  await expect(page.getByRole('region', { name: desk.w.rack })).toContainText(desk.w.slots);
  await shot('04-slots');

  // The smaller screens read the same things, in both languages.
  for (const view of ['small', 'phone'] as const) {
    const target = await other(browser, view);
    target.on('pageerror', (error) => errors.push(error.message));
    await signIn(target);
    for (const lang of ['en', 'fr'] as const) {
      await speak(target, lang);
      const there = bridge(target, lang, view === 'phone'), snap = camera(target, (n) => info.outputPath(n), `${view}-${lang}`);
      await there.message();
      await snap('01-message');
      await there.planet();
      await snap('02-first-view');
      await there.open();
      await openBlock(there.station, 'probes', (line) => view === 'phone' ? line.tap() : line.click());
      await expect(there.station).toContainText(there.w.top);
      await snap('02-pad');
      await there.close();
      await there.raise();
      await expect(there.card).toContainText(there.w.refused);
      await snap('03-card-refused');
    }
    await speak(target, 'en');
    await target.context().close();
  }
  expect(errors).toEqual([]);
});

for (const [view, lang] of [['wide', 'en'], ['phone', 'fr'], ['small', 'fr']] as const) {
  test(`A new Sovereign places the one pad · ${view} ${lang}`, async ({ browser }, info) => {
    test.setTimeout(600_000);
    const errors: string[] = [];
    const page = await other(browser, view);
    page.on('pageerror', (error) => errors.push(error.message));
    await awaken(page, `one-pad-${view}-${Date.now()}@atg.local`, lang);
    const desk = bridge(page, lang, view === 'phone'), w = desk.w, shot = camera(page, (n) => info.outputPath(n), `${view}-${lang}-new`);
    await desk.planet();
    await desk.raise();
    await expect(desk.card).toContainText(w.single);
    await expect(desk.card).not.toContainText(w.refused);
    // The name and the limit are read whole: nothing sticks out of the text part of the card.
    const area = (await desk.card.locator('.ls-card-body').boundingBox())!;
    for (const part of ['.ls-card-title', '.ls-card-single']) {
      const box = (await desk.card.locator(part).boundingBox())!;
      expect(box.y, part).toBeGreaterThanOrEqual(area.y - 0.5);
      expect(box.y + box.height, part).toBeLessThanOrEqual(area.y + area.height + 0.5);
    }
    await shot('01-card');
    await cardsKeepApart(page, shot);
    await desk.raise();
    await desk.card.getByRole('button', { name: w.place, exact: true }).click();
    await confirmSpend(page);
    await page.mouse.move(2, 2);
    await expect(desk.pier).toHaveCount(1);
    await expect(page.getByLabel(w.works)).toHaveCount(0, { timeout: 60_000 });
    await desk.raise();
    await expect(desk.card).toContainText(w.refused);
    await shot('02-card-refused');
    await cardsKeepApart(page);
    await page.mouse.move(2, 2);
    await desk.open();
    await openBlock(desk.station, 'probes');
    await expect(desk.station).toContainText(w.first);
    await shot('03-pad');
    await openBlock(desk.station, 'change');
    await desk.station.getByRole('button', { name: w.raise }).click();
    const review = page.getByRole('dialog').filter({ hasText: w.row });
    await expect(review).toBeVisible();
    await shot('04-level');
    await page.keyboard.press('Escape');
    await desk.close();

    // The Codex says the same.
    await desk.nav.getByRole('button', { name: w.book, exact: true }).click();
    const book = page.getByRole('dialog', { name: w.book, exact: true });
    await page.keyboard.press('/');
    await expect(book.getByRole('searchbox')).toBeFocused();
    await page.keyboard.type(w.search);
    await book.getByRole('option').filter({ hasText: w.chapter }).first().click();
    const passage = book.getByText(w.note);
    await wheelIn(book.getByRole('article'), passage);
    await shot('05-codex');
    await page.context().close();
    expect(errors).toEqual([]);
  });
}
