/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.81 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
/** @verifies docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
/** @spec docs/BACKLOG.md §P0.4 | docs/BACKLOG.md#O6-30 | docs/MVP.md §§1–10 | docs/GAME_BOOK.md §§3–4, 9–11, 19 | docs/DESIGN_GUIDE.md §§2.2, 3.2-v2, 3.3–3.4, 5–6 | docs/DESIGN_SYSTEM_APP.md §8/14.30 | docs/MANUAL_PLAN.md §§6, 10.4, 10.8 */
/** @verifies docs/BACKLOG.md §P0.4 | docs/BACKLOG.md#O6-30 | docs/MVP.md §§1–10 | docs/GAME_BOOK.md §§3–4, 9–11, 19 | docs/DESIGN_GUIDE.md §§2.2, 3.2-v2, 3.3–3.4, 5–6 | docs/DESIGN_SYSTEM_APP.md §8/14.30 | docs/MANUAL_PLAN.md §§6, 10.4, 10.8 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
import { expect as check, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { confirmUnlock } from './confirmUnlock';
import { readTabs } from './statsTabs';
import { openBlock } from '../tests/panelBlocks';

/**
 * One career in an empty universe, from the registration form to the day
 * after a famine deadline. The first half is played with the mouse, the
 * second with the keyboard alone. Everything read or ordered is on screen.
 */
const expect = check.configure({ timeout: 20_000 });
const small = process.env.ATG_SMALL_VIEW === '1';
const EMAIL = 'solo-world@atg.local';
const PASSWORD = 'Watch-bridge-47';
/** Run on a newly migrated development universe with no other pilot. */

test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

interface Hand {
  /** Press a visible control. */
  press(target: Locator): Promise<void>;
  /** Replace the text of a field. */
  type(target: Locator, text: string): Promise<void>;
}

function mouse(page: Page): Hand {
  return {
    press: (target) => target.click(),
    async type(target, text) {
      await target.click();
      await page.keyboard.press('Control+a');
      await page.keyboard.type(text);
    },
  };
}

const focused = (target: Locator) => target.evaluate((el) => el === document.activeElement);

function keyboard(page: Page): Hand & { reach(target: Locator): Promise<void> } {
  /** Tab until the control holds focus, as a player without a pointer would. */
  async function reach(target: Locator) {
    await expect(target).toBeVisible();
    for (let i = 0; i < 260; i++) {
      if (await focused(target)) return;
      await page.keyboard.press('Tab');
    }
    throw Error('Tab never reached ' + target);
  }
  return {
    reach,
    async press(target) {
      await expect(target).toBeEnabled();
      await reach(target);
      await page.keyboard.press('Enter');
    },
    async type(target, text) {
      await reach(target);
      await page.keyboard.press('Control+a');
      await page.keyboard.type(text);
    },
  };
}

const num = (text: string) => Number(text.replaceAll(',', ''));

function bridge(page: Page, info: TestInfo) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const began = Date.now();
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  let shots = 0;
  const shot = async (name: string) => {
    await page.waitForTimeout(350);
    const file = String(++shots).padStart(2, '0') + '-' + name + '.jpeg';
    await page.screenshot({ path: info.outputPath(file), type: 'jpeg', quality: 92 });
    console.log(((Date.now() - began) / 1000).toFixed(0).padStart(4) + ' s  ' + file);
  };
  return { button, shot, errors };
}

test('One Sovereign alone feeds a world, lets the water run out, saves it and returns', async ({
  page,
}, info) => {
  test.setTimeout(900_000);
  const { button, shot, errors } = bridge(page, info);
  const key = (value: string) => page.keyboard.press(value);
  const keys = keyboard(page);
  let hand: Hand = mouse(page);

  const nav = page.getByRole('navigation', { name: 'Main' });
  const notice = page.locator('.planet-notice');
  const dock = page.locator('.ls-card-dock');
  const station = page.getByRole('region', { name: 'Building settings' });
  const stats = page.getByRole('dialog', { name: 'Planet stats' });
  const school = page.getByRole('dialog', { name: 'Training receiver' });
  const works = page.getByLabel('Active works');
  const tile = (n: number) => button(new RegExp('^Tile ' + n + ' —'));
  /** The mouse aims at the ground itself; the keyboard at the tile's own control. */
  async function plot(target: Locator) {
    if (hand === keys) return hand.press(target);
    await expect(target).toBeVisible();
    await expect(target).toBeInViewport();
    const box = (await target.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
  const card = (name: string) => dock.getByRole('article', { name: new RegExp('^' + name + ' · ') });
  const run = station.getByRole('slider', { name: 'Run at' });
  const crew = station.getByRole('spinbutton', { name: /Workforce/ });
  const apply = button('Apply', station);

  /** Choose the action printed on a construction card. */
  async function play(name: string, action: 'Place' | 'Unlock') {
    if (hand === keys) {
      await keys.reach(dock.getByRole('article').first());
      await key('Home');
      for (let i = 0; i < 40 && !(await focused(card(name))); i++) await key('ArrowRight');
      await expect(card(name)).toBeFocused();
      await expect(button(action, card(name))).toBeVisible();
      await key('Enter');
    } else {
      await page.mouse.move(2, 2);
      await card(name).hover({ position: { x: 16, y: 70 } });
      await page.waitForTimeout(300);
      await button(action, card(name)).click();
    }
  }
  /** The review of a spending, answered with the same hand. */
  const pay = () => hand.press(page.getByTestId('spend-review').locator('.unlock-confirm'));
  async function pick(name: string, recipe?: RegExp) {
    await play(name, 'Place');
    if (recipe) await hand.press(button(recipe, page.getByRole('dialog')).first());
  }
  async function build(name: string, n: number, recipe?: RegExp) {
    await pick(name, recipe);
    await plot(tile(n));
    await pay();
    await expect(notice).toHaveText('Construction started.');
    await expect(tile(n)).toHaveAttribute('data-occupied', 'true');
  }
  async function unlock(name: string) {
    await play(name, 'Unlock');
    await confirmUnlock(page, hand === keys ? 'keyboard' : 'mouse');
    await expect(card(name)).toHaveAccessibleName(name + ' · placeable');
  }
  async function inspect(n: number) {
    await plot(tile(n));
    await expect(station).toBeVisible();
  }
  const leave = async () => {
    await key('Escape');
    if (await station.isVisible()) await hand.press(button('Close', station));
    await expect(station).toHaveCount(0);
  };
  async function setRun(percent: number) {
    if (hand === keys) await keys.reach(run);
    else await run.click();
    await key('Home');
    for (let i = 0; i < percent / 5; i++) await key('ArrowRight');
    await expect(run).toHaveValue(String(percent));
  }
  /** Save one line, then read the saved controls back from a fresh panel. */
  async function tune(n: number, percent: number, workers?: number) {
    await inspect(n);
    if ((await run.inputValue()) !== String(percent)) await setRun(percent);
    if (workers !== undefined) await hand.type(crew, String(workers));
    await hand.press(apply);
    await expect(notice).toHaveText('Settings applied.');
    await leave();
    // Feed mines show their effect in the balance below.
    if (workers !== undefined) return;
    await inspect(n);
    await expect(run).toHaveValue(String(percent));
    await leave();
  }
  const openStats = async () => {
    await hand.press(button('Planet stats'));
    await expect(stats).toBeVisible();
  };
  const closeStats = async () => {
    await key('Escape');
    await expect(stats).toHaveCount(0);
  };
  const alarms = stats.getByTestId('survival-alarms').locator('li');
  const alarm = (family: 'Water' | 'Food') => alarms.and(stats.locator(`[data-supply="${family.toLowerCase()}"]`));
  // Stock, made, used and balance, each in its own unit: a balance under a tonne reads in kilograms.
  async function figures(row: Locator) {
    const [amount, , , rate] = (await row.locator('.ledger-figure b').allTextContents()).map((text) => {
      const [, figure, unit] = text.match(/([+-]?[\d.,]+)\s*(kg|T)/)!;
      return num(figure!) / (unit === 'kg' ? 1000 : 1);
    });
    return { amount: amount!, rate: rate! };
  }
  /** The stock of a supply and its balance for a day, from the rows of the ledger. */
  async function reserve(family: 'Water' | 'Food') {
    const sum = { amount: 0, rate: 0 };
    for (const good of family === 'Water' ? ['water'] : ['food_1', 'food_2', 'food_3']) {
      const row = stats.locator(`.ledger-rows > li[data-resource="${good}"] > .ledger-row`);
      if (!(await row.count())) continue;
      const { amount, rate } = await figures(row);
      sum.amount += amount;
      sum.rate += rate;
    }
    return sum;
  }
  const stock = (name: string) =>
    figures(stats.locator('.ledger-row').filter({ has: page.getByText(name, { exact: true }) }));
  // The lines of the peoples write their ages in thousands, as the whole bridge does (O1.71).
  const people = () => Promise.all(['children', 'actives', 'seniors'].map(async (age) =>
    (await stats.getByTestId('residents').locator(`[data-age="${age}"] b`).allInnerTexts())
      .reduce((sum, text) => sum + num(text.replace(/k$/, '')) * (text.endsWith('k') ? 1_000 : 1), 0)));
  const capacity = async () => {
    const text = await page.locator('.planet-inspector').getByTestId('storage-curve').innerText();
    return num(text.match(/ \/ ([\d.,]+)\s*t/i)![1]!);
  };
  const lesson = (n: number, done: boolean) =>
    expect(button(new RegExp('^Lesson ' + n + ', .*completed'), school)).toHaveCount(done ? 1 : 0);
  const idle = () => expect(works).toHaveCount(0, { timeout: 60_000 });

  // 1. Register from the welcome screen and find home on the chart.
  await page.goto('/');
  await hand.press(button('No account? Awaken a new Sovereign'));
  await hand.type(page.getByLabel('E-mail', { exact: true }), EMAIL);
  await hand.type(page.getByLabel('Password', { exact: true }), PASSWORD);
  await hand.type(page.getByLabel('Sovereign name', { exact: true }), 'Lior');
  await page.getByRole('radio', { name: 'Scientific' }).hover();
  await expect(page.locator('.ls-archetype-detail')).toHaveAttribute('data-archetype', 'scientific');
  await expect(page.getByRole('radio', { name: 'Industrialist' })).toBeChecked();
  await shot('register');
  await hand.press(button('Awaken'));
  await expect(nav).toBeVisible({ timeout: 25_000 });
  const home = page.locator('.galaxy-label--owned').first();
  await expect(home).toBeVisible();
  const name = (await home.locator('span').innerText()).trim();
  await shot('chart');
  await hand.press(button(name, nav.getByRole('group', { name: 'Planets' })));
  const title = page.getByRole('heading', { level: 2, name, exact: true });
  await expect(title).toBeVisible();
  await expect(page.locator('.planet-plaque')).toContainText('Colony grace until');
  await expect(page.getByTestId('first-steps-hint')).toContainText('place a Mine');
  await tile(1).waitFor({ state: 'detached' });
  await page.waitForTimeout(1500);
  await shot('home');

  // 2. The first lesson is earned by looking, the second only points.
  await hand.press(button('First watch', nav));
  await lesson(1, true);
  await hand.press(button(/^Lesson 2,/, school));
  await hand.press(button('Find the telescope', school));
  await expect(card('telescope')).toBeFocused();
  await expect(works).toHaveCount(0);

  // 4 before 3. The ore Mine works while the survey is prepared.
  await openStats();
  const opening = await people();
  await shot('opening-ledger');
  await readTabs(stats, (key) => hand.press(key), shot);
  await closeStats();
  const before = await capacity();
  await build('mine', 2, /Extract ore/i);
  await expect(page.getByTestId('first-steps-hint')).toHaveCount(0);
  await build('telescope', 3);
  await pick('depot');
  await expect(tile(6)).toHaveAccessibleName(/build depot/);
  await shot('placement');
  await plot(tile(6));
  await pay();
  await expect(notice).toHaveText('Construction started.');
  expect(await capacity()).toBe(before);
  await play('probe pad', 'Place');
  await pay();
  await expect(notice).toHaveText('Construction started.');
  await shot('works');
  await idle();
  // Its crew mixes peoples and needs one game day to settle: the depot gives
  // the last tonne of its 200 after that day (DESIGN_GUIDE §3.4.1).
  await expect.poll(capacity, { timeout: 60_000 }).toBe(before + 200);
  await shot('depot-online');

  // 7. The feed mines come first: an unfed Waterworks drinks the opening stock.
  await build('mine', 8, /Extract hydrogen/i);
  await build('mine', 4, /Extract oxygen/i);

  // 6. An excessive shift is explained in place, then corrected.
  await inspect(2);
  await hand.type(crew, '999');
  await expect(station.getByRole('alert')).toHaveText(/Choose a whole number up to (0|\d[\d,]*k)\./);
  await expect(crew).toHaveAccessibleDescription(/Choose a whole number up to (0|\d[\d,]*k)\./);
  await expect(apply).toBeDisabled();
  // Field, reason and key read together, on the small window too (O1.50).
  await expect(apply).toBeInViewport({ ratio: 1 });
  // A lit key announces an order ready to send. This one cannot be sent.
  await expect(apply).toHaveAttribute('data-preview', 'true');
  const ready = /rgb\(201, 239, 255\)/;
  await expect(apply).not.toHaveCSS('background-image', ready);
  await shot('shift-refused');
  await hand.type(crew, '15');
  await expect(station.getByRole('alert')).toHaveCount(0);
  await expect(station.locator('.shift-forecast')).toBeVisible();
  await expect(apply).toHaveCSS('background-image', ready);
  await station.locator('.ls-efficiency').click();
  await hand.press(apply);
  await expect(notice).toHaveText('Settings applied.');
  await leave();
  await inspect(2);
  await expect(crew).toHaveValue('15');
  await shot('shift-saved');
  await leave();

  // 5. Waterworks from its card. Unlocking and placing are paid apart.
  await unlock('waterworks');
  await build('waterworks', 7, /^water/i);
  await idle();
  await tune(7, 40);
  // 190 adults run every line here, so each mine keeps the crew its line needs.
  await tune(8, 100, 27);
  await tune(4, 100, 15);
  await shot('water-line');

  // 3. A scout for the nearest wild world, assembled at the active pad.
  const pier = button(/^Service pier 1/);
  await plot(pier);
  await openBlock(station, 'probes', hand.press);
  await expect(station).toContainText('Started in the last game day');
  await hand.press(button('Open orbital chart', station));
  const rack = page.getByRole('region', { name: 'Survey operations' });
  await expect(rack).toContainText('5 / 5 slots');
  await hand.press(button('Probe level 1', rack));
  await hand.press(button('Build probe', rack));
  await pay();
  await expect(rack).toContainText('1 in orbit');
  await expect(rack).toContainText('4 / 5 slots');
  const wild = (
    await page.locator('.galaxy-label[data-body=planet]:not(.galaxy-label--owned)').first().innerText()
  ).trim();
  await shot('scout-ready');
  await hand.press(button('First watch', nav));
  await lesson(2, true);
  await lesson(3, false);
  await lesson(4, true);
  await lesson(6, true);
  await shot('watch-halfway');
  await key('Escape');

  // From here to the end the pointer stays where it is.
  hand = keys;
  await key('g');
  /** The name plate under a body on the chart, also a target while a course is laid. */
  const plate = (body: string) => page.locator('button.galaxy-label', { hasText: body });
  await hand.press(plate(name));
  await hand.press(button('Send probe', rack));
  await hand.press(plate(wild));
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review).toContainText(wild);
  await shot('course');
  await hand.press(button('Launch', review));
  await expect(page.locator('.galaxy-notice')).toContainText('Probe away.');
  await shot('launched');

  // 5. The Farm comes from the DNA graph while the scout flies.
  await key('p');
  await expect(title).toBeVisible();
  await hand.press(button(/Technology DNA/));
  const dna = page.getByRole('dialog', { name: /technology/i });
  await hand.press(button(/^Farm, tier 1/, dna));
  await expect(dna).toContainText('Placement cost');
  await shot('dna-farm');
  await hand.press(button('Unlock', dna));
  await confirmUnlock(page, hand === keys ? 'keyboard' : 'mouse');
  await expect(button('Technology unlocked', dna)).toBeVisible();
  // The pressed control is now disabled. Escape must still belong to this window.
  await key('Escape');
  await expect(dna).toHaveCount(0);
  await build('farm', 5, /^cultured meals/i);
  await build('mine', 9, /Extract carbon/i);
  await build('mine', 10, /Extract silicon/i);
  await shot('food-line');

  // 3. The report exists once the scout is on station.
  await key('g');
  await hand.press(plate(wild));
  await expect(page.getByRole('region', { name: 'Intel L4' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('region', { name: 'Intel L4' })).toContainText('Deep sight');
  // Deposits and technologies carry their names, not the keys of the survey.
  await expect(page.getByRole('region', { name: 'Intel L4' })).not.toContainText('_');
  await shot('wild-report');

  // 7–8. Both reserves grow, and still do after a daily count.
  await key('w');
  const index = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('searchbox', { name: 'Search worlds' }) });
  await page.keyboard.type(name);
  await key('Enter');
  await expect(index).toHaveCount(0);
  await expect(title).toBeVisible();
  await idle();
  await tune(5, 25);
  // Carbon opened with the spare crew. It gives some up before silicon can grow.
  await tune(9, 100, 18);
  await tune(10, 100, 18);
  await openStats();
  // The opening cells last beyond the forecast. As chassis wear out,
  // fewer draw on the stock. Both living supplies hold as well.
  await expect(alarms).toHaveCount(0);
  const evening = { water: await reserve('Water'), food: await reserve('Food'), people: await people() };
  await shot('balance');
  expect(evening.water.rate).toBeGreaterThan(0);
  expect(evening.food.rate).toBeGreaterThan(0);
  await expect.poll(async () => (await people())[0], { timeout: 60_000 }).toBeLessThan(evening.people[0]!);
  const morning = { water: await reserve('Water'), food: await reserve('Food') };
  await shot('daily-count');
  for (const family of ['water', 'food'] as const) {
    expect(morning[family].amount).toBeGreaterThan(evening[family].amount);
    expect(morning[family].rate).toBeGreaterThan(0);
  }

  // 9. A second ore Mine is refused before any payment, on a tile that stays free.
  const purse = await stock('Ore');
  await closeStats();
  await pick('mine', /Extract ore/i);
  await plot(tile(1));
  await pay();
  // The review says why, beside its key, and stays open.
  const answer = page.getByTestId('spend-review').locator('.unlock-answer');
  await expect(answer).not.toBeEmpty();
  const refusal = await answer.innerText();
  await shot('duplicate-refused');
  expect(errors.splice(0).every((e) => e.includes('409'))).toBe(true);
  await key('Escape');
  await expect(page.getByTestId('spend-review')).toHaveCount(0);
  await expect(tile(1)).toHaveAttribute('data-occupied', 'false');
  await key('Escape');
  await expect(tile(1)).toHaveCount(0);
  await key('?');
  const codex = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('heading', { name: 'Codex', exact: true }) });
  await expect(codex.getByRole('heading', { name: 'Deposits & mining' })).toBeVisible();
  await hand.press(codex.locator('summary', { hasText: 'Exact rule & formula' }).first());
  await shot('codex-deposits');
  await key('Escape');
  await expect(codex).toHaveCount(0);
  await openStats();
  const intact = await stock('Ore');
  expect(intact.amount).toBeGreaterThanOrEqual(purse.amount);
  await closeStats();
  expect(refusal).toMatch(/already has an extractor/i);
  await build('mine', 1, /Extract (lithium|gold)/i);
  await openStats();
  const paid = await stock('Ore');
  await shot('alternative-paid');
  expect(paid.amount).toBeLessThan(intact.amount);
  await closeStats();

  // 9. Stop the Waterworks and keep the greenhouse drinking.
  await tune(5, 100);
  await tune(7, 0);
  await openStats();
  await expect(alarm('Water').locator('time')).toHaveText(/ left$/);
  await shot('projection');
  await expect(alarm('Water')).toHaveAttribute('data-tone', 'danger', { timeout: 260_000 });
  // The deadline is three game days after the stock-out, so never later than this.
  const speed = Number(process.env.TIME_SCALE);
  expect(speed).toBeGreaterThan(0);
  const deadline = Date.now() + (3 * 86_400_000) / speed;
  expect((await reserve('Water')).amount).toBe(0);
  await expect(alarm('Water')).toContainText('None left');
  await expect(alarm('Water')).toContainText('all lost by');
  await shot('death-clock');
  await closeStats();

  // 10. Rescue with the same controls.
  await tune(7, 40);
  await tune(5, 10);
  await openStats();
  await expect(alarm('Water')).toHaveCount(0, { timeout: 30_000 });
  expect(Date.now()).toBeLessThan(deadline);
  const survivors = await people();
  await shot('alarm-lifted');
  await closeStats();
  await hand.press(button('Log out'));
  await expect(button('Enter the Silence')).toBeVisible();
  await hand.type(page.getByLabel('E-mail', { exact: true }), EMAIL);
  await hand.type(page.getByLabel('Password', { exact: true }), PASSWORD);
  await key('Enter');
  await expect(nav).toBeVisible({ timeout: 25_000 });
  await key('p');
  await expect(title).toBeVisible();
  await openStats();
  await shot('returned');
  await page.waitForTimeout(Math.max(0, deadline - Date.now()) + 5000);
  await expect(alarm('Water')).toHaveCount(0);
  await expect(alarm('Food')).toHaveCount(0);
  expect((await reserve('Water')).amount).toBeGreaterThan(0);
  expect((await reserve('Food')).amount).toBeGreaterThan(0);
  const alive = await people();
  console.log(JSON.stringify({ opening, evening: evening.people, survivors, alive }));
  expect(alive.reduce((a, b) => a + b)).toBeGreaterThan(opening.reduce((a, b) => a + b) / 2);
  await shot('after-deadline');
  await closeStats();
  await inspect(7);
  await expect(run).toHaveValue('40');
  await leave();
  await key('h');
  for (const n of [1, 2, 3, 4, 5, 6]) await lesson(n, true);
  // Nobody else lives here. The last lesson waits for a neighbour.
  await lesson(7, false);
  await shot('watch-kept');
  expect(errors).toEqual([]);
});
