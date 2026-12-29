/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §5.1 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.150 | docs/MANUAL_PLAN.md §10.128 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §5.1 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.150 | docs/DAT.md §14.98 | docs/MANUAL_PLAN.md §10.128 */
/**
 * A new Sovereign raises a farm from level 1 to level 3 and gives it a second,
 * then a third food. The sulfur runs dry and comes back. The desk shows two
 * peoples who eat the three foods. The same farm is then read on a small desk
 * and on a phone held sideways, in both languages. Mouse and keyboard only, on
 * a migrated base, TIME_SCALE=3600: a day of the game lasts 24 seconds.
 */
import { expect as check, test, type Page } from '@playwright/test';
import { planetTechAvailability } from '@atg/shared';
import { awaken, VIEWS, wheelIn, type Lang } from './views';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
import { wheelTo } from './wheelTo';
import { peopleLabels } from '../../client/src/i18n/peopleLabels';
import { openBlock } from '../tests/panelBlocks';

const expect = check.configure({ timeout: 30_000 });
const FARM = 5, TILES = { carbon: 2, hydrogen: 4, sulfur: 8, phosphor: 9 };

/** The plans on offer come from the address alone: take a world whose farm
 * grows to its third level. */
function address(): string {
  for (let i = 0; ; i++) {
    const email = `three-foods-${Date.now()}-${i}@atg.local`;
    if (planetTechAvailability('atg-dev-universe-0001:starter:' + email).maxLevel.get('farm') === 3) return email;
  }
}

const words = {
  en: {
    planets: 'Planets', stats: 'Planet stats', population: 'Population', panel: 'Building settings', add: 'Add a food', leave: 'Close',
    stop: 'Stop Cultured meals', start: 'Start Cultured meals', change: 'Change Preserved food', zoomOut: 'Zoom out', inspect: 'Inspect site', back: 'Return to building',
  },
  fr: {
    planets: 'Planètes', stats: 'Bilan planétaire', population: 'Population', panel: 'Réglages du bâtiment', add: 'Ajouter une nourriture', leave: 'Fermer',
    stop: 'Arrêter · Repas de culture', start: 'Démarrer · Repas de culture', change: 'Changer · Conserves', zoomOut: 'Dézoomer', inspect: 'Inspecter le site', back: 'Retour au bâtiment',
  },
};

/** What a captain sees and does at the farm, whatever the screen. */
function farmDesk(page: Page, lang: Lang) {
  const w = words[lang];
  const station = page.getByRole('region', { name: w.panel });
  const lines = page.getByTestId('farm-lines');
  const stats = page.getByRole('dialog', { name: w.stats });
  const tile = (n: number) => page.getByRole('button', { name: new RegExp('^\\S+ ' + n + ' —') }).first();
  const line = (food: string) => lines.locator(`.farm-line[data-food="${food}"]`);
  return {
    w, station, lines, stats, tile, line,
    async open(n: number) {
      // On a low screen the far tiles lie under the heading: step back first.
      const centre = async () => {
        const box = (await tile(n).boundingBox())!;
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      };
      const clear = async () => tile(n).evaluate((node, at) => {
        const top = document.elementFromPoint(at.x, at.y);
        return !!top && (node.contains(top) || top.tagName === 'CANVAS');
      }, await centre());
      for (let step = 0; step < 6 && !(await clear()); step++) {
        await page.getByRole('button', { name: w.zoomOut, exact: true }).click();
        await page.waitForTimeout(300);
      }
      const at = await centre();
      await page.mouse.click(at.x, at.y);
      await expect(station).toBeVisible();
    },
    async leave() {
      await page.keyboard.press('Escape');
      if (await station.isVisible()) await station.getByRole('button', { name: w.leave, exact: true }).click();
      await expect(station).toHaveCount(0);
    },
    async openPopulation() {
      await page.getByRole('button', { name: w.stats, exact: true }).click();
      await stats.getByRole('tab', { name: w.population, exact: true }).click();
      await expect(stats.getByTestId('needs')).toBeVisible();
    },
    async closeStats() {
      await page.keyboard.press('Escape');
      await expect(stats).toHaveCount(0);
    },
    /** The foods a people eats, read in the uses of each food on the Resources tab. */
    async plates() {
      await stats.getByRole('tab').last().click();
      const eaten: Record<'human' | 'vess', string[]> = { human: [], vess: [] };
      for (const food of ['food_1', 'food_2', 'food_3']) {
        const row = stats.locator(`.ledger-rows > li[data-resource="${food}"]`);
        if (!(await row.count())) continue;
        const key = row.locator('.ledger-row');
        if ((await key.getAttribute('aria-expanded')) === 'false') {
          await wheelIn(stats.locator('.hw-window__glass'), key);
          await key.click();
        }
        const names = await row.locator('[data-source="people"] .ledger-source').allInnerTexts();
        for (const people of ['human', 'vess'] as const)
          if (names.includes(peopleLabels[lang].names[people])) eaten[people].push(food);
      }
      return eaten;
    },
  };
}

test('A farm grows from one food to three, runs out of sulfur and feeds two peoples', async ({ page, browser }, info) => {
  test.setTimeout(1_500_000);
  const errors: string[] = [], email = address();
  const watch = (target: Page) => target.on('pageerror', (error) => errors.push(error.message));
  watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  let shots = 0;
  const shot = async (target: Page, name: string) => {
    await target.waitForTimeout(400);
    const file = `${String(++shots).padStart(2, '0')}-${name}.jpeg`;
    await target.screenshot({ path: info.outputPath(file), type: 'jpeg', quality: 92 });
    console.log(file);
  };
  /** The farm stands on the ground, seen from the orbit of the bridge. */
  const world = async (target: Page, desk: ReturnType<typeof farmDesk>, name: string) => {
    const box = (await desk.tile(FARM).boundingBox())!;
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await target.mouse.move(2, 2);
    await target.waitForTimeout(600);
    await target.screenshot({ path: info.outputPath(`${String(++shots).padStart(2, '0')}-${name}.jpeg`), type: 'jpeg', quality: 95,
      clip: { x: Math.max(0, at.x - 170), y: Math.max(0, at.y - 150), width: 340, height: 260 } });
  };

  await awaken(page, email, 'en');
  const enter = async (target: Page, lang: Lang) => {
    await target.getByRole('navigation', { name: /^(Main|Navigation principale)$/ })
      .getByRole('group', { name: words[lang].planets, exact: true }).getByRole('button').first().click();
    await expect(target.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
    await target.waitForTimeout(4000);
  };
  await enter(page, 'en');

  const desk = farmDesk(page, 'en'), { station, lines, line } = desk;
  const notice = page.locator('.planet-notice');
  const works = page.getByLabel('Active works');
  const card = (plan: string) => page.locator(`.ls-card-dock article[data-plan="${plan}"]`);
  const picker = page.getByRole('dialog').filter({ has: page.locator('.ls-recipe-list') });
  const choose = async (plan: string, action: 'Unlock' | 'Place') => {
    await page.mouse.move(2, 2);
    await card(plan).hover({ position: { x: 16, y: 70 } });
    await page.waitForTimeout(300);
    await card(plan).getByRole('button', { name: action, exact: true }).click();
  };
  const set = async (n: number) => {
    await desk.tile(n).waitFor();
    const box = (await desk.tile(n).boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await confirmSpend(page);
    await expect(desk.tile(n)).toHaveAttribute('data-occupied', 'true');
  };
  const mine = async (good: keyof typeof TILES) => {
    await choose('mine', 'Place');
    const option = picker.getByRole('button', { name: new RegExp('Extract ' + good, 'i') }).first();
    await wheelIn(picker.locator('.ls-recipe-list'), option);
    await option.click();
    await set(TILES[good]);
  };
  const idle = (timeout = 60_000) => expect(works).toHaveCount(0, { timeout });
  /** One shift: its share of the day, and the hands it keeps. */
  const tune = async (n: number, percent: number, hands?: number) => {
    await desk.open(n);
    const run = station.getByRole('slider', { name: 'Run at' });
    await wheelTo(run);
    await run.click();
    await page.keyboard.press('Home');
    for (let i = 0; i < percent / 5; i++) await page.keyboard.press('ArrowRight');
    await expect(run).toHaveValue(String(percent));
    if (hands !== undefined) {
      const crew = station.getByRole('spinbutton', { name: /Workforce/ });
      await wheelTo(crew);
      await crew.click();
      await page.keyboard.press('Control+a');
      await page.keyboard.type(String(hands));
    }
    const apply = station.getByRole('button', { name: 'Apply', exact: true });
    await wheelTo(apply);
    await apply.click();
    await expect(notice).toHaveText('Settings applied.');
    await desk.leave();
  };
  const raise = async (level: 2 | 3) => {
    await desk.open(FARM);
    await openBlock(station, 'change');
    const key = station.getByRole('button', { name: `Level up → L${level}`, exact: true });
    await wheelTo(key);
    await key.click();
    const review = page.getByTestId('spend-review');
    await expect(review).toContainText('Foods side by side');
    await shot(page, `level-${level}-review`);
    await confirmSpend(page);
    await desk.leave();
    await idle(240_000);
  };

  // 1. The mines open first, then the farm with one food. The picker says what
  // each food is worth for each people and what this world has for it.
  await mine('carbon');
  await mine('hydrogen');
  await choose('farm', 'Unlock');
  await confirmUnlock(page);
  await choose('farm', 'Place');
  await expect(picker.locator('.ls-recipe-option')).toHaveCount(3);
  await expect(picker).toContainText('Feeds Humans best');
  await expect(picker).toContainText('Feeds the Vess best');
  await expect(picker).toContainText('On this world');
  await shot(page, 'picker');
  await picker.getByRole('button', { name: /cultured meals/i }).first().click();
  await set(FARM);
  await idle();
  await tune(TILES.carbon, 100, 30);
  await tune(TILES.hydrogen, 100, 30);
  await tune(FARM, 10, 60);
  await desk.open(FARM);
  await expect(lines).toContainText('1 of 1');
  await expect(line('food_3')).toHaveAttribute('data-tone', 'success');
  await expect(lines).toContainText('Opens at level 2');
  await wheelTo(lines);
  await shot(page, 'level-1-farm');
  await desk.leave();
  await world(page, desk, 'level-1-model');

  // 2. The second level opens a second food. Little sulfur comes out of this
  // ground, so the Humans finish their meal with staple rations.
  await mine('sulfur');
  await idle();
  await tune(TILES.sulfur, 5);
  await raise(2);
  await desk.open(FARM);
  await expect(lines).toContainText('1 of 2');
  const add = lines.getByRole('button', { name: 'Add a food', exact: true });
  await wheelTo(add);
  await add.click();
  await expect(picker.locator('.ls-recipe-option')).toHaveCount(2);
  await shot(page, 'second-food-picker');
  await picker.getByRole('button', { name: /preserved food/i }).first().click();
  await expect(notice).toHaveText('The new food is growing.');
  await expect(lines).toContainText('2 of 2');
  await wheelTo(line('food_2'));
  await shot(page, 'two-foods');
  await desk.leave();
  await world(page, desk, 'level-2-model');

  // The desk of two peoples who eat three foods between them.
  await desk.openPopulation();
  await wheelTo(desk.stats.getByTestId('needs'));
  await shot(page, 'desk-meals');
  await expect.poll(() => desk.plates(), { timeout: 400_000 })
    .toEqual({ human: ['food_1', 'food_2'], vess: ['food_3'] });
  await wheelTo(desk.stats.locator('li[data-resource="food_3"] [data-source="people"]'));
  await shot(page, 'desk-three-foods');
  await desk.closeStats();

  // 3. The sulfur stops. Its line stands still and the other takes its share.
  await tune(TILES.sulfur, 0);
  await desk.open(FARM);
  await expect(line('food_2')).toContainText(/Standing still[\s\S]*Sulfur · missing/i, { timeout: 120_000 });
  await expect(line('food_2')).toContainText('The other foods take its share.');
  await expect(line('food_3')).toHaveAttribute('data-tone', 'success');
  const made = async (food: string) => {
    const text = await line(food).locator('dl > div').nth(1).innerText();
    const [, figure, unit] = text.match(/([\d.,]+)\s*(kg|T)\/day/)!;
    return Number(figure!.replace(',', '')) / (unit === 'kg' ? 1000 : 1);
  };
  const alone = await made('food_3');
  await wheelTo(line('food_2'));
  await shot(page, 'sulfur-dry');
  await desk.leave();
  await world(page, desk, 'sulfur-dry-model');
  await tune(TILES.sulfur, 100);
  await desk.open(FARM);
  await expect(line('food_2')).toHaveAttribute('data-tone', 'success', { timeout: 60_000 });
  expect(await made('food_3')).toBeLessThan(alone * 0.75);
  await wheelTo(line('food_2'));
  await shot(page, 'sulfur-back');

  // A fitted line is changed through the review of a retool. Cancel changes nothing.
  const swap = lines.getByRole('button', { name: desk.w.change, exact: true });
  await wheelTo(swap);
  await swap.click();
  await picker.getByRole('button', { name: /staple rations/i }).first().click();
  const review = page.getByTestId('spend-review');
  await expect(review).toBeVisible();
  await shot(page, 'change-review');
  await review.locator('.unlock-cancel').click();
  await expect(lines).toContainText('2 of 2');
  await desk.leave();

  // 4. The third level, its third food, and the three lines at work.
  await mine('phosphor');
  await expect.poll(async () => (await page.locator('.cmd-resource-cell')
    .filter({ has: page.getByText('Carbon', { exact: true }) }).locator('strong, b').first().innerText()).replace(/[^\d.]/g, ''), { timeout: 240_000 })
    .toMatch(/^(4[89]|[5-9]\d|\d{3})/);
  await raise(3);
  await desk.open(FARM);
  await expect(lines).toContainText('2 of 3');

  /** The same farm on another screen, with the same account. */
  const elsewhere = async (view: number, lang: Lang, look: (target: Page, there: ReturnType<typeof farmDesk>, tag: string) => Promise<void>) => {
    const [tag, options] = VIEWS[view]!;
    const context = await browser.newContext({ ...options, baseURL: info.project.use.baseURL });
    const target = await context.newPage();
    watch(target);
    await target.goto('/');
    await target.getByLabel('E-mail').click();
    await target.keyboard.type(email);
    await target.getByLabel('Password', { exact: true }).click();
    await target.keyboard.type('a quiet bridge 58');
    await target.getByRole('button', { name: 'Enter the Silence' }).click();
    await expect(target.getByRole('navigation', { name: /^(Main|Navigation principale)$/ })).toBeVisible({ timeout: 45_000 });
    if (lang === 'fr') {
      await target.getByRole('button', { name: 'Bridge settings' }).click();
      await target.getByRole('radio', { name: 'Français', exact: true }).click();
      await target.keyboard.press('Escape');
    }
    await enter(target, lang);
    await look(target, farmDesk(target, lang), `${tag}-${lang}`);
    await context.close();
  };
  const pick = async (target: Page, there: ReturnType<typeof farmDesk>, tag: string) => {
    await there.open(FARM);
    const key = there.lines.getByRole('button', { name: there.w.add, exact: true });
    await wheelTo(key);
    await key.click();
    const list = target.locator('.ls-recipe-list');
    await expect(list.locator('.ls-recipe-option')).toHaveCount(1);
    await shot(target, `picker-${tag}`);
  };
  await elsewhere(1, 'fr', pick);
  await elsewhere(2, 'fr', pick);

  await wheelTo(add);
  await add.click();
  await picker.getByRole('button', { name: /staple rations/i }).first().click();
  await expect(lines).toContainText('3 of 3');
  await desk.leave();
  await desk.open(FARM);
  for (const food of ['food_1', 'food_2', 'food_3'])
    await expect(line(food)).toHaveAttribute('data-tone', 'success', { timeout: 60_000 });
  const shares = [await made('food_1'), await made('food_2'), await made('food_3')];
  expect(Math.max(...shares) - Math.min(...shares)).toBeLessThan(0.2 * Math.max(...shares));
  await wheelTo(line('food_1'));
  await shot(page, 'three-foods');

  // The large model of the same farm.
  const eye = station.getByRole('button', { name: desk.w.inspect, exact: true });
  await wheelTo(eye);
  await eye.click();
  const monitor = page.locator('.work-monitor');
  await expect(monitor.locator('.work-frame')).toHaveAttribute('data-signal', 'on', { timeout: 40_000 });
  await page.waitForTimeout(2000);
  await shot(page, 'three-foods-inspection');
  await monitor.getByRole('button', { name: desk.w.back, exact: true }).click();
  await desk.leave();
  await world(page, desk, 'level-3-model');
  await shot(page, 'level-3-planet');

  // 5. A line stopped by hand, read on two other screens, then started again.
  await desk.open(FARM);
  const stop = lines.getByRole('button', { name: desk.w.stop, exact: true });
  await wheelTo(stop);
  await stop.click();
  await expect(line('food_3')).toContainText('Stopped by you');
  await shot(page, 'one-food-stopped');
  const read = async (target: Page, there: ReturnType<typeof farmDesk>, tag: string) => {
    await there.open(FARM);
    for (const food of ['food_3', 'food_2', 'food_1']) {
      await wheelTo(there.line(food).locator('.farm-line__state'));
      await shot(target, `lines-${food}-${tag}`);
    }
    expect(await there.lines.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await there.leave();
    await there.openPopulation();
    for (const people of ['human', 'vess']) {
      await wheelTo(there.stats.getByTestId('needs').locator(`tr[data-people="${people}"]`));
      await shot(target, `desk-${people}-${tag}`);
    }
  };
  await elsewhere(0, 'fr', read);
  await elsewhere(1, 'en', read);
  await elsewhere(2, 'fr', read);
  await elsewhere(2, 'en', read);
  const start = lines.getByRole('button', { name: desk.w.start, exact: true });
  await wheelTo(start);
  await start.click();
  await expect(notice).toHaveText('This food is back at work.');
  await expect(line('food_3')).toHaveAttribute('data-tone', 'success');
  await shot(page, 'started-again');
  expect(errors).toEqual([]);
});
