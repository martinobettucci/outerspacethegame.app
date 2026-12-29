/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2 | docs/GAME_BOOK.md §25 | docs/DESIGN_SYSTEM_APP.md §14.122 | docs/MANUAL_PLAN.md §10.103 */
/** @verifies docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2 | docs/GAME_BOOK.md §25 | docs/DESIGN_SYSTEM_APP.md §14.122 | docs/MANUAL_PLAN.md §10.103 */
/** Prepared `orbital standing` career with `farHabitat.sql`, from the home page. The hauler flies
 * past the sight of the yard world and lights a far area. Each screen then
 * chooses a place there, with the mouse, the keyboard alone or a finger. Only
 * the last visit commissions the world, so one database serves the whole file.
 * The yard world loses residents with each game day. On the same database, play
 * `-g near` at TIME_SCALE=60, `-g light` at 3600, then `-g "far (phone|small|wide)"` at 60. */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { LANGUAGES, VIEWS, type Lang } from './views';
import { openTab } from './shipTabs';
import { wheelTo } from './wheelTo';
import { openBlock } from '../tests/panelBlocks';

const words = {
  en: {
    yard: /^Tile \d+ — artificial planet yard L1/i, prepare: 'Prepare deployment', desk: 'Commission habitat',
    all: 'Show everything I see', closer: 'Zoom in', name: 'Habitat name', survey: 'Survey this place first.', crowded: /at least 1 pc/,
    review: 'Review deployment', launch: 'Commission world', back: 'Back', cancel: 'Cancel', from: 'From Rysh', supplies: 'Supplies by people', peoples: ['Humans', 'Forged', 'Vess'], days: /(Lasts|:) \d+ d in game/,
    drive: /Drive fuel cells\s*[\d.,]+ T/, borrow: 'the Forged use the cells of the drive',
  },
  fr: {
    yard: /^Case \d+ — chantier planétaire/i, works: 'Chantier orbital', prepare: 'Préparer le déploiement', desk: 'Mise en service de l’habitat',
    all: 'Montrer tout ce que je vois', closer: 'Zoomer', name: 'Nom de l’habitat', survey: 'Explorez d’abord cet endroit.', crowded: /1 pc/,
    review: 'Vérifier le déploiement', launch: 'Mettre le monde en service', back: 'Retour', cancel: 'Annuler', from: 'Depuis Rysh', supplies: 'Vivres par peuple', peoples: ['Humains', 'Forgés', 'Vess'], days: /: \d+ j en jeu/,
    drive: /Piles de propulsion\s*[\d\s.,]+ T/, borrow: 'les Forgés puisent dans celles de la propulsion',
  },
};
type Hand = 'click' | 'tap';
const button = (name: string | RegExp, root: Page | Locator) => root.getByRole('button', { name, exact: typeof name === 'string' });
const names = (page: Page) => page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });

async function signIn(page: Page, lang: Lang, hand: Hand) {
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true })[hand]();
  await page.keyboard.type('atlas-30476766@atg.local');
  await page.keyboard.press('Tab');
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  await expect(names(page)).toBeVisible({ timeout: 45_000 });
  if (lang === 'fr') {
    await button('Bridge settings', page)[hand]();
    await page.getByRole('radio', { name: 'Français', exact: true })[hand]();
    await expect(names(page)).toHaveAccessibleName('Navigation principale');
    await page.keyboard.press('Escape');
  }
}

/** The colony, the yard building, then the navigator. */
async function openNavigator(page: Page, lang: Lang, hand: Hand) {
  const w = words[lang];
  await button(/Rysh/, names(page))[hand]();
  const tile = button(w.yard, page);
  await expect(tile).toBeAttached({ timeout: 45_000 });
  for (let i = 0; i < 140 && !(await tile.and(page.locator(':focus')).count()); i++) await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const works = await openBlock(page, 'world', (line) => line[hand]());
  await expect(button(w.prepare, works)).toBeEnabled({ timeout: 30_000 });
  await button(w.prepare, works)[hand]();
  const desk = page.getByRole('dialog', { name: w.desk, exact: true });
  await expect(desk).toBeVisible();
  return desk;
}

const place = async (desk: Locator) =>
  [Number(await desk.getByLabel('X', { exact: true }).inputValue()), Number(await desk.getByLabel('Y', { exact: true }).inputValue())] as const;
const near = (at: readonly [number, number], goal: readonly [number, number], reach: number) =>
  Math.hypot(at[0] - goal[0], at[1] - goal[1]) < reach;

/** Two presses on the chart give its scale, as they would to a careful eye.
 * The third lands on the goal. */
async function pointAt(page: Page, desk: Locator, goal: readonly [number, number], hand: Hand) {
  const chart = desk.getByRole('application');
  await expect(chart).toBeInViewport({ ratio: 0.95 });
  const box = (await chart.boundingBox())!;
  const press = async (x: number, y: number) => {
    const position = { x, y };
    await chart[hand]({ position });
    return place(desk);
  };
  const [ax, ay, bx, by] = [box.width * 0.35, box.height * 0.35, box.width * 0.6, box.height * 0.6];
  const a = await press(ax, ay), b = await press(bx, by);
  const across = (b[0] - a[0]) / (bx - ax), down = (b[1] - a[1]) / (by - ay);
  return press(ax + (goal[0] - a[0]) / across, ay + (goal[1] - a[1]) / down);
}

/** The arrows move the chart and Enter takes its centre. Plus makes shorter steps. */
async function steerTo(page: Page, desk: Locator, goal: readonly [number, number]) {
  const chart = desk.getByRole('application');
  for (let i = 0; i < 40 && !(await chart.and(page.locator(':focus')).count()); i++) await page.keyboard.press('Tab');
  await expect(chart).toBeFocused();
  await page.keyboard.press('Home');
  for (let i = 0; i < 6; i++) await page.keyboard.press('+');
  await page.keyboard.press('Enter');
  let at = await place(desk);
  for (let i = 0; i < 80 && !near(at, goal, 8); i++) {
    const [dx, dy] = [goal[0] - at[0], goal[1] - at[1]];
    await page.keyboard.press(Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 'ArrowDown' : 'ArrowUp') : dx > 0 ? 'ArrowRight' : 'ArrowLeft');
    await page.keyboard.press('Enter');
    at = await place(desk);
  }
  return at;
}

const yard = [511812.14, 488122.13] as const;

/** The helm of the hauler, where the captain reads its position. */
async function haulerHelm(page: Page, hand: Hand) {
  await button(/^(Fleet|Flotte)/, names(page))[hand]();
  await button(/First hauler|Premier cargo/i, page.getByRole('complementary', { name: /^(Fleet roster|Liste des vaisseaux)$/ }))[hand]();
  await button(/^(Command ship|Commander le vaisseau)$/, page)[hand]();
  const helm = page.getByRole('complementary', { name: /^(First hauler|Premier cargo)$/ });
  await expect(helm).toBeVisible();
  return helm;
}
let outpost: readonly [number, number] | null = null;
async function readOutpost(page: Page, hand: Hand) {
  const helm = await haulerHelm(page, hand);
  const [x = NaN, y = NaN] = (await helm.innerText()).match(/(\d+[.,]\d+) · (\d+[.,]\d+) pc/)!.slice(1).map((n) => Number(n.replace(',', '.')));
  expect(near([x, y], yard, 78)).toBe(false);
  return [x, y] as const;
}

/** One visit from the home page: a place that is not seen, then a lit one. */
async function visit(page: Page, view: (typeof VIEWS)[number][0], lang: Lang, far: boolean, shot: (name: string) => Promise<void>) {
  const w = words[lang], hand: Hand = view === 'phone' ? 'tap' : 'click';
  await signIn(page, lang, hand);
  if (far) outpost ??= await readOutpost(page, hand);
  const desk = await openNavigator(page, lang, hand);
  const go = button(w.review, desk);
  await expect(go).toBeDisabled();
  await desk.getByLabel(w.name, { exact: true })[hand]();
  await page.keyboard.type('Kepler Reach');
  // Each people aboard: its own take, and how long it lasts.
  const plates = desk.getByRole('list', { name: w.supplies, exact: true }).getByRole('listitem');
  await expect(plates).toHaveCount(3);
  for (const [i, people] of w.peoples.entries()) {
    await expect(plates.nth(i)).toContainText(people);
    await expect(plates.nth(i)).toContainText(w.days);
  }
  await expect(desk).toContainText(w.drive);
  await expect(desk).toContainText(w.borrow);
  await expect(desk).toContainText(w.from);
  await wheelTo(plates.last());
  await shot(far ? '1-supplies' : '0-supplies');
  await wheelTo(desk.getByRole('application'));
  await button(w.all, desk)[hand]();
  await page.waitForTimeout(700);
  if (far) {
    // South-east of the yard, past what the captain sees and still on the chart.
    const beyond = [yard[0] + 95, yard[1] + 95] as const;
    const dark = view === 'small' ? await steerTo(page, desk, beyond) : await pointAt(page, desk, beyond, hand);
    expect(near(dark, beyond, 9)).toBe(true);
    await expect(desk.getByRole('alert')).toHaveText(w.survey);
    await expect(go).toBeDisabled();
    await shot('1-unseen');
  }
  const goal = outpost ? ([outpost[0] + 5, outpost[1] + 4] as const) : ([yard[0] - 22, yard[1] + 26] as const);
  const lit = view === 'small' ? await steerTo(page, desk, goal) : await pointAt(page, desk, goal, hand);
  expect(near(lit, goal, 9)).toBe(true);
  await expect(desk.getByRole('alert')).toHaveCount(0);
  await expect(go).toBeEnabled();
  if (far) expect(Math.hypot(lit[0] - yard[0], lit[1] - yard[1])).toBeGreaterThan(60);
  else {
    const hulls = desk.locator('#stationed-hull');
    for (let i = 0; i < 40 && !(await hulls.and(page.locator(':focus')).count()); i++) await page.keyboard.press('Tab');
    await page.keyboard.type(lang === 'fr' ? 'Premier' : 'First');
    await expect(hulls.locator('option:checked')).toHaveText(/First hauler|Premier cargo/);
    await expect(desk).toContainText(/ U (of|sur) [\d.,]+ U/);
  }
  await shot(far ? '2-far' : '0-near');
  await go[hand]();
  await expect(button(w.launch, desk)).toBeEnabled();
  await shot(far ? '3-review' : '0-near-review');
  return { desk, lit };
}

test.describe.configure({ mode: 'serial' });

for (const far of [false, true]) {
  if (far)
    test('light a far area with the hauler', async ({ page }, info) => {
      test.setTimeout(400_000);
      await signIn(page, 'en', 'click');
      const helm = await haulerHelm(page, 'click');
      await button('Send ship', page).click();
      await expect(page.locator('.galaxy-canvas canvas')).toBeFocused();
      for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      const review = page.getByRole('dialog', { name: 'Review course' });
      await expect(review).toContainText('Free coordinates');
      await button('Launch', review).click();
      await expect(review).toHaveCount(0);
      await expect(button('Change course', helm)).toBeVisible();
      await expect(button('Send ship', helm)).toBeVisible({ timeout: 300_000 });
      await page.screenshot({ path: info.outputPath('outpost.jpeg'), type: 'jpeg', quality: 92 });
    });
  // The widest desk in English comes last: that visit commissions the world.
  for (const [view, options] of [...VIEWS].reverse())
    for (const lang of [...LANGUAGES].reverse())
      test(`${far ? 'far' : 'near'} ${view} ${lang}`, async ({ browser, baseURL }, info) => {
        test.setTimeout(480_000);
        const context = await browser.newContext({ ...options, baseURL });
        const page = await context.newPage();
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        const shot = async (name: string) => {
          await page.waitForTimeout(700);
          await page.screenshot({ path: info.outputPath(`${view}-${lang}-${name}.jpeg`), type: 'jpeg', quality: 92 });
        };
        const { desk, lit } = await visit(page, view, lang, far, shot);
        if (far && view === 'wide' && lang === 'en') {
          await button(words.en.launch, desk).click();
          await expect(button('Set course', page)).toBeVisible({ timeout: 30_000 });
          await expect(button(/Kepler Reach/, names(page))).toBeVisible();
          await shot('4-arrived');
          await button('Set course', page).click();
          const drive = page.getByRole('dialog', { name: 'Orbital navigation', exact: true });
          // The header gives two decimals, as the galaxy panels do.
          await expect(drive.locator('.orbit-fix b').first()).toHaveText(`${lit[0].toFixed(2)} · ${lit[1].toFixed(2)}`);
          await shot('5-position');
        } else {
          await button(words[lang].back, desk)[view === 'phone' ? 'tap' : 'click']();
          await expect(button(words[lang].review, desk)).toBeVisible();
        }
        expect(errors).toEqual([]);
        await context.close();
      });
}
