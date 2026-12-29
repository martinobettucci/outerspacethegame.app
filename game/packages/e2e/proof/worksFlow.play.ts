/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-28 | docs/BACKLOG.md#O5-32 | docs/DESIGN_GUIDE.md §6.0 | docs/DESIGN_SYSTEM_APP.md §14.149 | docs/MANUAL_PLAN.md §10.127 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/BACKLOG.md#O5-32 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.143 | docs/DESIGN_SYSTEM_APP.md §14.149 | docs/MANUAL_PLAN.md §10.127 */
/** A new Sovereign starts more works than the silicon of the store can feed. The
 * review warns and lets the order through. The works stop, the mailbox says it
 * once, then the older works are abandoned: half of what they took comes back
 * and the younger works start again alone. A second captain raises a depot
 * without any light steel: the order is accepted and waits. From the home page, mouse and
 * keyboard only. A game day lasts four minutes (TIME_SCALE=360). */
import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import { planetTechAvailability } from '@atg/shared';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
import { awaken, VIEWS, wheelIn, type Lang } from './views';
import { blockOf, openBlock } from '../tests/panelBlocks';

const words = {
  en: {
    nav: 'Main', planets: 'Planets', unlock: 'Unlock', place: 'Place', raise: 'Level up → L2', price: 'Taken while it is built',
    short: 'The store runs short in', rule: 'Nothing is paid now.', plate: 'Goods of the works', waits: 'Waits for: Silicon', restarts: /Restarts at .* of silicon/,
    abandon: 'Abandon the works', keep: 'Keep the works', back: 'What comes back', done: /^Works abandoned/, list: /^(Active works|Surface watch)$/,
    stats: 'Planet stats', takes: 'Still to take by the works', defense: 'Defense', reports: 'Reports', history: 'Report history',
    mail: /works stopped/, detail: 'Event detail', kind: 'Colony', waitsFor: 'waits for silicon.', level: 'telescope L1',
    empty: /does not cover the first hour of the works: Light steel .*You can start them now/, will: 'Will wait for: Light steel', steel: 'Waits for: Light steel', starts: /Starts at .* of light steel/,
  },
  fr: {
    nav: 'Navigation principale', planets: 'Planètes', unlock: 'Débloquer', place: 'Placer', raise: 'Améliorer → N2', price: 'Pris pendant les travaux',
    short: 'Le stock manque dans', rule: 'Rien n’est payé maintenant.', plate: 'Matières des travaux', waits: 'Attend : Silicium', restarts: /Reprend à .* de silicium/,
    abandon: 'Abandonner les travaux', keep: 'Garder les travaux', back: 'Ce qui revient', done: /^Travaux abandonnés/, list: /^(Chantiers en cours|Veille de surface)$/,
    stats: 'Bilan planétaire', takes: 'Encore à prendre par les travaux', defense: 'Défense', reports: 'Rapports', history: 'Historique des rapports',
    mail: /travaux arrêtés/, detail: 'Détail de l’événement', kind: 'Colonie', waitsFor: 'silicium', level: 'télescope N1',
    empty: /ne couvre pas la première heure des travaux\s: Acier léger .*Vous pouvez les lancer maintenant/, will: 'Attendra : Acier léger', steel: 'Attend : Acier léger', starts: /Commence à .* d’acier léger/,
  },
};
/** The telescope stands on the first plot, the workshop on the second. */
const PLOTS = [7, 8] as const;

/** The plans on offer come from the address alone. */
function address(tag: string): string {
  for (let i = 0; ; i++) {
    const email = `works-${tag}-${Date.now()}-${i}@atg.local`;
    const { maxLevel } = planetTechAvailability('atg-dev-universe-0001:starter:' + email);
    if ((maxLevel.get('telescope') ?? 0) >= 2 && (maxLevel.get('workshop') ?? 0) >= 2) return email;
  }
}

/** A new captain on the ground of the first world, and the gestures of both journeys. */
async function land(browser: Browser, info: TestInfo, view: (typeof VIEWS)[number], lang: Lang, email: string) {
  const w = words[lang], errors: string[] = [];
  const context = await browser.newContext({ ...view[1], baseURL: info.project.use.baseURL });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (step: string) => {
    await page.waitForTimeout(600);
    await page.screenshot({ path: info.outputPath(`${view[0]}-${lang}-${step}.jpeg`), type: 'jpeg', quality: 92 });
  };
  const nav = await awaken(page, email, lang);
  const home = nav.getByRole('group', { name: w.planets, exact: true }).getByRole('button').first();
  await home.click();
  await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(4000);

  const card = (plan: string) => page.locator(`.ls-card-dock article[data-plan="${plan}"]`);
  const choose = async (plan: string, action: string) => {
    await page.mouse.move(2, 2);
    await card(plan).hover({ position: { x: 16, y: 70 } });
    await page.waitForTimeout(300);
    await card(plan).getByRole('button', { name: action, exact: true }).click();
  };
  const plot = (n: number) => page.getByRole('button', { name: new RegExp('^\\S+ ' + n + ' —') }).first();
  const press = async (n: number) => {
    await plot(n).waitFor();
    const box = (await plot(n).boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  const review = page.getByTestId('spend-review');
  const fits = async (what: string) => {
    const spill = await review.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect.soft(spill, `${view[0]} ${lang}: ${what} fits its window`).toBeLessThanOrEqual(1);
  };
  const plate = page.getByTestId('works-account');
  const list = page.getByRole('region', { name: w.list });
  return { w, errors, context, page, shot, nav, home, choose, plot, press, review, fits, plate, list };
}

/** The order is given while the store holds none of one good. */
async function emptyStore(browser: Browser, info: TestInfo, view: (typeof VIEWS)[number], lang: Lang) {
  const { w, errors, context, page, shot, choose, press, review, fits, plate, list } =
    await land(browser, info, view, lang, `empty-${view[0]}${lang}-${Date.now()}@atg.local`);
  await choose('depot', w.place);
  await press(PLOTS[0]);
  await confirmSpend(page);
  await press(PLOTS[0]);
  const raise = page.getByRole('button', { name: w.raise, exact: true });
  await expect(blockOf(page, 'change')).toBeVisible({ timeout: 120_000 });
  await openBlock(page, 'change');
  await raise.click();
  await expect(review.getByTestId('works-short')).toHaveText(w.empty);
  await expect(review.getByTestId('works-short-soon')).toContainText(w.will);
  await expect(review.getByTestId('works-short-soon')).toBeInViewport({ ratio: 1 });
  await fits('the warning of an empty store');
  await shot('a-review-empty-store');
  await confirmSpend(page);
  await expect(plate).toHaveAttribute('data-state', 'waiting');
  await expect(plate).toContainText(w.starts);
  // The account says it. The crew under it repeats nothing until the slider moves.
  await expect(page.getByTestId('crew-editor')).not.toContainText(w.will);
  await expect(list).toContainText(w.steel);
  await shot('b-panel-waits-from-the-start');
  expect(errors).toEqual([]);
  await context.close();
}

async function play(browser: Browser, info: TestInfo, view: (typeof VIEWS)[number], lang: Lang) {
  const { w, errors, context, page, shot, nav, home, choose, plot, press, review, fits, plate, list } =
    await land(browser, info, view, lang, address(view[0] + lang));

  // 1. A telescope: the store covers it, the review says so.
  await choose('telescope', w.place);
  await press(PLOTS[0]);
  await expect(review).toContainText(w.price);
  await expect(review).toContainText(w.rule);
  await expect(review.getByTestId('works-covered')).toBeVisible();
  await fits('the review of a covered work');
  await shot('1-review-covered');
  await confirmSpend(page);
  await choose('workshop', w.unlock);
  await confirmUnlock(page);
  await choose('workshop', w.place);
  await press(PLOTS[1]);
  await confirmSpend(page);
  await expect(plot(PLOTS[1])).toHaveAttribute('data-occupied', 'true', { timeout: 20_000 });
  await press(PLOTS[1]);
  await expect(plate).toHaveAttribute('data-state', 'running');
  await shot('2-panel-running');
  const raise = page.getByRole('button', { name: w.raise, exact: true });
  await expect(blockOf(page, 'change')).toBeVisible({ timeout: 90_000 });

  // 2. Two second levels ask more silicon than there is: a warning, never a refusal.
  await press(PLOTS[0]);
  await openBlock(page, 'change');
  await raise.click();
  await confirmSpend(page);
  await press(PLOTS[1]);
  await openBlock(page, 'change');
  await raise.click();
  await expect(review.getByTestId('works-short')).toContainText(w.short);
  // On every screen the key that orders and the warning are read together.
  await expect(review.getByTestId('works-short-soon')).toBeInViewport({ ratio: 1 });
  await fits('the warning');
  await shot('3-review-short');
  await confirmSpend(page);

  // 3. The silicon runs out. The oldest work names what it waits for, everywhere.
  await press(PLOTS[0]);
  await expect(plate).toHaveAttribute('data-state', 'waiting', { timeout: 240_000 });
  await expect(plate).toContainText(w.restarts);
  await shot('4-panel-waiting');
  await expect(list).toContainText(w.waits);

  // 4. The ledger counts the works, and the mailbox said it once.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: w.stats }).click();
  const stats = page.getByRole('dialog', { name: w.stats });
  const good = stats.locator('.ledger-rows > li[data-resource="silicon"]');
  await wheelIn(stats.locator('.hw-window__glass'), good);
  await good.locator('.ledger-row').click();
  const takes = stats.getByTestId('works-takes');
  await expect(takes).toContainText(w.takes);
  await expect(takes.locator('li')).toHaveCount(2);
  await expect(takes).toContainText(w.waits);
  await wheelIn(stats.locator('.hw-window__glass'), takes);
  await shot('5-ledger');
  await page.keyboard.press('Escape');
  await nav.getByRole('button', { name: w.defense, exact: true }).click();
  await page.getByRole('button', { name: w.reports, exact: true }).click();
  const reports = page.getByRole('region', { name: w.history }).getByRole('button', { name: w.mail });
  await reports.first().click();
  await expect(page.getByRole('region', { name: w.detail })).toContainText(w.waitsFor);
  await expect(page.getByRole('region', { name: w.detail })).toContainText(w.kind);
  await shot('6-report');
  const said = await reports.count();
  expect(said, 'one report for each stopped work').toBeLessThanOrEqual(2);

  // 5. The older work is given up: exact goods, then the younger one starts again.
  await home.click();
  await press(PLOTS[0]);
  await page.getByRole('button', { name: w.abandon, exact: true }).click();
  await expect(review).toContainText(w.back);
  await expect(review.locator('.unlock-cancel')).toHaveText(w.keep);
  await fits('the review of an abandon');
  await shot('7-abandon-review');
  await review.locator('.unlock-cancel').click();
  await expect(plate, 'keeping the works changes nothing').toHaveAttribute('data-state', 'waiting');
  await page.getByRole('button', { name: w.abandon, exact: true }).click();
  await confirmSpend(page);
  await expect(page.locator('.planet-notice')).toHaveText(w.done);
  await shot('8-abandoned');
  await expect(plot(PLOTS[0])).toHaveAccessibleName(new RegExp(w.level));
  await expect(list).not.toContainText(w.waits, { timeout: 60_000 });
  await press(PLOTS[1]);
  await expect(plate).toHaveAttribute('data-state', /running|short/);
  await shot('9-younger-restarts');
  expect(errors).toEqual([]);
  await context.close();
}

for (const view of VIEWS) for (const lang of ['en', 'fr'] as const) {
  test(`the works stop, wait, and are given up on the ${view[0]} screen in ${lang}`, async ({ browser }, info) => {
    test.setTimeout(900_000);
    await play(browser, info, view, lang);
  });
  test(`an order on an empty store is accepted and waits on the ${view[0]} screen in ${lang}`, async ({ browser }, info) => {
    test.setTimeout(420_000);
    await emptyStore(browser, info, view, lang);
  });
}
