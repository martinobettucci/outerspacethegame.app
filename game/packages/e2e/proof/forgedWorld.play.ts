/** @spec docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @verifies docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 */
/** One captain, two neighbouring worlds at ×1. The visit changes shares on
 * Nacre, returns to check the posts, then reads Mira's table and the Codex. */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { wheelTo } from './wheelTo';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const views = {
  wide: { viewport: { width: 1440, height: 900 } },
  small: { viewport: { width: 1152, height: 720 } },
  phone,
};
type View = keyof typeof views;
const WORDS = {
  en: { planets: 'Planets', stats: 'Planet stats', coolant: 'Coolant water', standby: 'go on standby',
    instant: 'immediately, free of charge', waiting: 'Waiting for food', lost: /Humans.*Vess.*all lost by/,
    chapter: 'Population', heading: 'Three peoples', losses: /children and seniors die first/,
    rule: /With only Forged on the world/, class: /A class lasts\s1\sgame day/ },
  fr: { planets: 'Planètes', stats: 'Bilan planétaire', coolant: 'Eau de refroidissement', standby: 'passent en veille',
    instant: 'immédiatement, sans frais', waiting: 'En attente de vivres', lost: /Humains.*Vess.*tous perdus avant/,
    chapter: 'Anneau d’habitation', heading: 'Trois peuples', losses: /les enfants et les seniors meurent d’abord/,
    rule: /Si seuls les Forgés habitent le monde/, class: /Une classe dure\s1\sjour de jeu/ },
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

async function visit(page: Page, info: TestInfo, view: View, lang: Lang) {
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
  const shot = async (name: string) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: info.outputPath(`${view}-${lang}-${name}.jpeg`), type: 'jpeg', quality: 92 });
  };
  const dialog = page.getByRole('dialog', { name: words.stats, exact: true });
  const residents = dialog.getByTestId('residents'), needs = dialog.getByTestId('needs');
  const curves = dialog.getByTestId('population-ages').locator('.ages-chart');
  const alarms = dialog.getByTestId('survival-alarms');
  const handle = school.locator('[role="slider"][data-trade="engineer"]');
  const engineers = school.locator('[data-corner="engineer"] b'), send = school.getByTestId('trade-send');
  const openStats = async (world: string) => {
    await expect(nav).toBeVisible({ timeout: 60_000 });
    await press(button(world, nav.getByRole('group', { name: words.planets, exact: true })));
    await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
    await press(button(words.stats));
    await expect(dialog.getByRole('heading', { name: new RegExp(world) })).toBeVisible();
    await press(dialog.getByRole('tab', { name: 'Population' }));
    await expect(school).toBeAttached();
  };
  const noClass = async () => {
    await expect(school).toContainText(words.instant);
    await expect(school.locator('progress, [data-good], [data-testid="trade-state"], .trade-review')).toHaveCount(0);
    await expect(school).not.toContainText(/training|housing|lessons|formation|logements|cours/i);
  };

  await page.goto('/');
  const [email, password] = ['demo@atg.local', 'demo-password-1'] as const;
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

  await openStats('Nacre');
  await expect(alarms.locator('li')).toHaveCount(1);
  const coolant = alarms.locator('[data-supply="water"]');
  await expect(coolant).toHaveAttribute('data-tone', 'warning');
  await expect(coolant).toContainText(words.coolant);
  await expect(coolant).toContainText(words.standby);
  await expect(alarms).not.toContainText(/lost|perdus|oxygen|oxygène|food|vivres/i);
  await expect(dialog.getByTestId('births-health')).toHaveCount(0);
  await expect(residents.locator('[data-people]')).toHaveCount(1);
  await expect(residents.locator('[data-pass]')).toHaveCount(3);
  for (const pass of ['built', 'worn', 'overhauled']) {
    await expect(residents.locator('[data-pass="' + pass + '"]')).toHaveCount(1);
  }
  await expect(curves).toHaveCount(1);
  await expect(curves).toHaveAttribute('data-folk', 'forged');
  await wheelTo(coolant);
  await shot('1-coolant');
  await wheelTo(curves.locator('.ages-name'));
  await shot('2-wear');
  await expect(needs.locator('[data-need="meals"], [data-need="oxygen"]')).toHaveCount(0);
  const water = needs.locator('[data-need="water"]');
  await expect(water).toHaveAttribute('data-label', words.coolant);
  await expect(water).toHaveAttribute('data-short', 'true');
  await expect(needs.locator('[data-short]')).toHaveCount(1);
  await wheelTo(water);
  await shot('3-supplies');

  // The target moves by one rung. The posts move only after the actual order.
  await noClass();
  await expect(engineers).toHaveText(/60\s*%/);
  await wheelTo(handle);
  await press(handle);
  await page.keyboard.press('ArrowUp');
  await expect(handle).toHaveAttribute('aria-valuenow', '65');
  await expect(engineers).toHaveText(/60\s*%/);
  await noClass();
  await wheelTo(send);
  await shot('4-draft');
  await press(send);
  await expect(engineers).toHaveText(/65\s*%/, { timeout: 30_000 });
  await expect(send).toHaveAttribute('aria-disabled', 'true');
  await noClass();
  await wheelTo(handle);
  await shot('5-posts');
  await page.reload();
  await openStats('Nacre');
  await expect(handle).toHaveAttribute('aria-valuenow', '65');
  await expect(engineers).toHaveText(/65\s*%/);
  await noClass();

  // The daily count opens the mixed class. The shortage names only the diners.
  const state = school.getByTestId('trade-state');
  await expect.poll(async () => {
    await page.reload();
    await openStats('Mira');
    return state.innerText({ timeout: 10_000 });
  }, { timeout: 90_000, intervals: [1000, 3000] }).toContain(words.waiting);
  const food = alarms.locator('[data-supply="food"]');
  await expect(food).toContainText(words.lost);
  await expect(food).not.toContainText(/Forged|Forgés/);
  await expect(curves).toHaveCount(3);
  await expect(dialog.getByTestId('births-health')).toHaveCount(1);
  await expect(residents.locator('[data-pass="born"]').first()).toBeAttached();
  await expect(school).not.toContainText(words.instant);
  await wheelTo(food);
  await shot('6-hunger');
  await wheelTo(state);
  await shot('7-class');
  await page.keyboard.press('Escape');
  expect(orders).toBe(1);

  await press(button('Codex', nav));
  const reader = page.getByRole('dialog', { name: 'Codex' });
  await press(button(words.chapter, reader));
  await expect(reader.getByRole('heading', { name: words.heading })).toBeVisible();
  await wheelFar(reader.getByText(words.losses));
  await shot('8-codex-losses');
  await expect(reader.getByText(words.class)).toBeAttached();
  await wheelFar(reader.getByText(words.rule));
  await shot('9-codex-trades');
  expect(errors).toEqual([]);
}

for (const [view, options] of Object.entries(views) as [View, (typeof views)[View]][]) {
  test.describe(view, () => {
    test.use({ ...options, contextOptions: { reducedMotion: 'reduce' } });
    for (const lang of ['en', 'fr'] as const) {
      test(`Forged settlement ${view} ${lang} and its hungry neighbour`, ({ page }, info) =>
        visit(page, info, view, lang));
    }
  });
}
