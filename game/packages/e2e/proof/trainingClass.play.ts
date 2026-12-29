/** @spec docs/BACKLOG.md#O2-56 | docs/DESIGN_GUIDE.md §4.4 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.213 | docs/MANUAL_PLAN.md §10.191 */
/** @verifies docs/BACKLOG.md#O2-56 | docs/DESIGN_GUIDE.md §4.4 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.213 | docs/MANUAL_PLAN.md §10.191 */
/**
 * Two captains read the class of the day on their first world, in both
 * languages. One world is far from its shares, the other has reached them.
 * Then each reads the rule in the Codex.
 * The journey starts from the local seed and trainingClass.sql, at the pace of
 * one. From the home page, with the mouse and the keyboard, or a finger on a
 * phone. No order is sent.
 */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { wheelTo } from './wheelTo';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const views = {
  wide: { viewport: { width: 1440, height: 900 } },
  small: { viewport: { width: 1152, height: 720 } },
  phone,
};
type View = keyof typeof views;
const captains = {
  far: ['demo@atg.local', 'demo-password-1'],
  reached: ['neighbor@atg.local', 'demo-password-2'],
} as const;
const WORDS = {
  en: { planets: 'Planets', stats: 'Planet stats', renewal: 'Daily renewal', accepted: 'Order in force',
    ends: 'Class ends', daily: 'Extra per game day', total: 'Left to take', draft: 'If you set these shares',
    trained: /\d+k?\sof\s[1-9]\d*k\strained/, today: /Today’s class:\s[1-9]\d*k\sEngineers/,
    adults: /New adults studying today:\s[1-9]\d*k\sEngineers/,
    old: /complete|studying ·|of lessons/, plan: /[1-9]\d*k\sto train\s·.*of lessons/,
    chapter: 'Population', heading: 'Three peoples', rule: /A class lasts\s1\sgame day/ },
  fr: { planets: 'Planètes', stats: 'Bilan planétaire', renewal: 'Renouvellement quotidien', accepted: 'Ordre en vigueur',
    ends: 'Fin du cours', daily: 'En plus par jour de jeu', total: 'Reste à prendre', draft: 'Si vous fixez ces parts',
    trained: /\d+k?\ssur\s[1-9]\d*k\sformés/, today: /Classe du jour\s:\s[1-9]\d*k\sIngénieurs/,
    adults: /Nouveaux actifs en cours aujourd’hui\s:\s[1-9]\d*k\sIngénieurs/,
    old: /accomplis|en cours ·|de cours ·|à former/, plan: /[1-9]\d*k\sà former\s·.*de cours/,
    chapter: 'Anneau d’habitation', heading: 'Trois peuples', rule: /Une classe dure\s1\sjour de jeu/ },
} as const;
type Lang = keyof typeof WORDS;

/** Long chapters take wide turns of the wheel before the last small ones. */
async function wheelFar(target: Locator) {
  const page = target.page();
  const { width, height } = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
  await page.mouse.move(width * 0.6, height / 2);
  for (let i = 0; i < 60; i++) {
    const away = (await target.boundingBox())!.y - height / 2;
    if (Math.abs(away) < 500) break;
    await page.mouse.wheel(0, Math.sign(away) * 450);
    await page.waitForTimeout(60);
  }
  await wheelTo(target);
}

async function visit(page: Page, info: TestInfo, view: View, lang: Lang, world: keyof typeof captains) {
  test.setTimeout(300_000);
  const words = WORDS[lang], fr = lang === 'fr', finger = view === 'phone';
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)')) errors.push(message.text());
  });
  let orders = 0;
  page.on('request', (sent) => { if (sent.method() === 'POST' && sent.url().endsWith('/trades')) orders++; });
  const press = (item: Locator) => (finger ? item.tap() : item.click());
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  const school = page.getByTestId('trade-school');
  const order = school.getByTestId('trade-order'), state = school.getByTestId('trade-state');
  const shot = async (name: string) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: info.outputPath(`${view}-${lang}-${name}.jpeg`), type: 'jpeg', quality: 92 });
  };
  /** The window of the stats of the first world, on its population tab. */
  const openStats = async () => {
    await press(nav.getByRole('group', { name: words.planets, exact: true }).getByRole('button').first());
    await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
    await press(button(words.stats));
    const dialog = page.getByRole('dialog', { name: words.stats });
    await press(dialog.getByRole('tab', { name: 'Population' }));
    await expect(school).toBeAttached();
  };

  await page.goto('/');
  const [email, password] = captains[world];
  for (const [label, value] of [['E-mail', email], ['Password', password]] as const) {
    await press(page.getByLabel(label, { exact: true }));
    await page.keyboard.type(value);
  }
  await page.keyboard.press('Enter');
  await expect(nav).toBeVisible({ timeout: 60_000 });
  if (fr) {
    await press(button('Bridge settings'));
    await press(page.getByRole('radio', { name: 'Français', exact: true }));
    await expect(nav).toHaveAccessibleName('Navigation principale');
    await page.keyboard.press('Escape');
  }

  // The server opens the class at its due count; the window reads it once opened.
  await expect.poll(async () => {
    await page.reload();
    await expect(nav).toBeVisible({ timeout: 60_000 });
    await openStats();
    return state.innerText({ timeout: 10_000 });
  }, { timeout: 90_000, intervals: [1000, 3000] }).toMatch(world === 'far' ? words.today : words.adults);

  const ends = order.locator('time');
  await expect(order).toContainText(words.ends);
  await expect(ends).toHaveCount(1);
  expect(Date.parse((await ends.getAttribute('datetime'))!)).toBeGreaterThan(Date.now());
  const ration = order.locator('[data-good="food_2"]');
  await expect(ration).toContainText(words.daily);
  await expect(school).not.toContainText(words.old);

  if (world === 'far') {
    await expect(order).toContainText(words.accepted);
    await expect(order).not.toContainText(words.renewal);
    await expect(state).toContainText(words.trained);
    const bar = school.locator('progress');
    await expect(bar).toHaveCount(1);
    await expect(bar).toHaveAttribute('value', '0');
    await expect(bar).toHaveAttribute('max', /^[1-9]\d*$/);
    await expect(ration).toContainText(words.total);
    await wheelTo(state);
    await shot('1-catching-up');
    await wheelTo(ration);
    await shot('2-food');

    // A draft says what the new shares would take, and nothing of today.
    const handle = school.locator('[role="slider"][data-trade="engineer"]');
    await wheelTo(handle);
    await press(handle);
    await page.keyboard.press('ArrowUp');
    await expect(handle).toHaveAttribute('aria-valuenow', '65');
    const draft = school.getByTestId('trade-draft');
    await expect(draft).toContainText(words.draft);
    await expect(draft).toContainText(words.total);
    await expect(draft).not.toContainText(words.trained);
    await expect(draft.locator('time')).toHaveCount(0);
    await expect(school.getByTestId('trade-send')).toContainText(words.plan);
    await expect(state).toContainText(words.today);
    await wheelTo(school.getByTestId('trade-send'));
    await shot('3-draft');
    const reset = school.getByTestId('trade-reset');
    await wheelTo(reset);
    await press(reset);
    await expect(draft).toHaveCount(0);
  } else {
    await expect(order).toContainText(words.renewal);
    await expect(order).not.toContainText(words.accepted);
    await expect(school.locator('progress')).toHaveCount(0);
    await expect(order).not.toContainText(words.trained);
    await expect(order).not.toContainText(words.total);
    await wheelTo(state);
    await shot('4-renewal');
    await wheelTo(ration);
    await shot('5-food');
  }
  expect(orders).toBe(0);
  await page.keyboard.press('Escape');

  // The rule, in the Codex.
  await press(button('Codex', nav));
  const reader = page.getByRole('dialog', { name: 'Codex' });
  await press(button(words.chapter, reader));
  await expect(reader.getByRole('heading', { name: words.heading })).toBeVisible();
  const rule = reader.getByText(words.rule);
  await wheelFar(rule);
  await shot(`6-codex-${world}`);
  expect(errors).toEqual([]);
}

for (const [view, options] of Object.entries(views) as [View, (typeof views)[View]][]) {
  test.describe(view, () => {
    test.use({ ...options, contextOptions: { reducedMotion: 'reduce' } });
    for (const lang of ['en', 'fr'] as const) {
      test(`${view} ${lang}: the class of a world far from its shares`, ({ page }, info) =>
        visit(page, info, view, lang, 'far'));
      test(`${view} ${lang}: the daily renewal of a world that has reached them`, ({ page }, info) =>
        visit(page, info, view, lang, 'reached'));
    }
  });
}
