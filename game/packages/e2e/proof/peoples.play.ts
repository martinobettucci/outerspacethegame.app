/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.129 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O5-33 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.129 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12/§19 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §§5/10.98 */
/**
 * A new captain reads who lives on the first world, how each
 * people changes in a day and in the days to come, and what it needs and receives,
 * then finds the rules in the Codex. From the home page, with the mouse, the wheel
 * and the keyboard only, or a finger on a phone. Both languages.
 */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { readTabs } from './statsTabs';
import { wheelTo } from './wheelTo';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const views = {
  wide: { viewport: { width: 1440, height: 900 } },
  small: { viewport: { width: 1152, height: 720 } },
  phone,
};
const WORDS = {
  en: { nav: 'Main', population: 'Population', stats: 'Planet stats', mix: 'Residents by people', people: ['Humans', 'Forged', 'Vess'],
    order: 'Order', chapter: 'Population', heading: 'Three peoples',
    sharing: 'Farms and other industries share the rest in proportion to their needs.' },
  fr: { nav: 'Navigation principale', population: 'Population', stats: 'Bilan planétaire', mix: 'Habitants par peuple', people: ['Humains', 'Forgés', 'Vess'],
    order: 'Commander', chapter: 'Anneau d’habitation', heading: 'Trois peuples',
    sharing: 'Les fermes et les autres industries se partagent le reste en proportion de leurs besoins.' },
} as const;

/** Long pages take wide turns of the wheel before the last small ones. */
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

async function live(page: Page, info: TestInfo, view: keyof typeof views) {
  test.setTimeout(400_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)')) errors.push(message.text());
  });
  const finger = view === 'phone';
  const press = (item: Locator) => (finger ? item.tap() : item.click());
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const shot = async (name: string) => {
    await page.waitForTimeout(600);
    await page.screenshot({ path: info.outputPath(`${view}-${name}.jpeg`), type: 'jpeg', quality: 92 });
  };

  await page.goto('/');
  await press(button('No account? Awaken a new Sovereign'));
  for (const [field, text] of [
    ['E-mail', `peoples-${view}-${Date.now()}@atg.local`], ['Password', 'three peoples one world'], ['Sovereign name', 'Maren'],
  ] as const) {
    await press(page.getByLabel(field, { exact: true }));
    await page.keyboard.type(text);
  }
  await press(button('Awaken'));

  for (const lang of ['en', 'fr'] as const) {
    const words = WORDS[lang];
    const nav = page.getByRole('navigation', { name: lang === 'en' ? 'Main' : /^(Main|Navigation principale)$/ });
    await expect(nav).toBeVisible({ timeout: 60_000 });
    if (lang === 'fr') {
      await press(button('Bridge settings'));
      await press(page.getByRole('radio', { name: 'Français', exact: true }));
      await expect(nav).toHaveAccessibleName(words.nav);
      await page.keyboard.press('Escape');
    }
    await press(nav.getByRole('group', { name: lang === 'en' ? 'Planets' : 'Planètes', exact: true }).getByRole('button').first());
    await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });

    // Who lives here, beside the population: one line for each people.
    const mix = page.getByRole('list', { name: words.mix });
    await wheelTo(mix);
    await expect(mix.getByRole('listitem')).toHaveCount(3);
    for (const [i, name] of words.people.entries()) await expect(mix.getByRole('listitem').nth(i)).toContainText(name);
    await shot(`${lang}-1-colony`);

    // A new captain has enough of every reserve for the forecast period.
    await press(button(words.stats));
    const page1 = page.getByRole('dialog', { name: words.stats });
    await expect(page1.getByTestId('net-production')).toBeVisible();
    await expect(page1.getByTestId('survival-alarms')).toHaveCount(0);
    await shot(`${lang}-2-reserves`);

    // The residents: a line for each people, its ages and what passes in a day.
    await press(page1.getByRole('tab', { name: 'Population' }));
    const lines = page1.getByTestId('residents').locator('.people-flow > li');
    await expect(lines).toHaveCount(3);
    for (const [i, name] of words.people.entries()) await expect(lines.nth(i)).toContainText(name);
    for (const who of ['human', 'vess'])
      for (const pass of ['born', 'toActives', 'toSeniors', 'seniorDeaths'])
        await expect(page1.locator(`.people-flow [data-people="${who}"] [data-pass="${pass}"]`)).toHaveCount(1);
    for (const pass of ['built', 'worn', 'overhauled'])
      await expect(page1.locator(`.people-flow [data-people="forged"] [data-pass="${pass}"]`)).toHaveCount(1);
    await wheelFar(lines.nth(1));
    await shot(`${lang}-3-residents`);

    const ages = page1.getByTestId('population-ages');
    const groups = ages.locator('.ages-chart');
    await expect(groups).toHaveCount(3);
    // Today stands in the residents above: only the days to come open.
    const columns = groups.first().getByRole('button');
    await expect(columns).toHaveCount(4);
    const column = columns.first();
    await wheelFar(column);
    await press(column);
    await expect(column).toHaveAttribute('aria-expanded', 'true');
    if (!finger) {
      await page.keyboard.press('Tab');
      await expect(columns.nth(1)).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(columns.nth(1)).toHaveAttribute('aria-expanded', 'true');
      await expect(column).toHaveAttribute('aria-expanded', 'false');
    }
    const reading = groups.first().locator('.ages-reading');
    await expect(reading.locator('b')).toHaveCount(3);
    await expect(reading).toContainText(lang === 'fr' ? 'Adultes' : 'Adults');
    const rows = groups.first().getByRole('table').locator('tbody tr');
    await expect(rows).toHaveCount(4);
    const cells = rows.nth(finger ? 0 : 1).getByRole('cell');
    await expect(cells).toHaveCount(4);
    for (let i = 0; i < 3; i++)
      await expect(reading.locator('b').nth(i)).toHaveText(await cells.nth(i).textContent() ?? '');
    await wheelTo(reading);
    await expect(reading).toBeInViewport({ ratio: 0.99 });
    expect(await ages.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await shot(`${lang}-4-forecast-open`);

    const needs = page1.getByTestId('needs');
    await expect(needs.locator('tbody tr')).toHaveCount(3);
    await wheelFar(needs.locator('tbody tr').nth(1));
    await shot(`${lang}-5-needs`);
    // Forged are ordered at the workshop, and this world has none.
    await expect(button(words.order, page1)).toHaveCount(0);
    await readTabs(page1, press, name => shot(`${lang}-6-${name}`));
    await page.keyboard.press('Escape');

    // The same rules in the Codex.
    await press(button('Codex', nav));
    const reader = page.getByRole('dialog', { name: 'Codex' });
    await press(button(words.chapter, reader));
    const heading = reader.getByRole('heading', { name: words.heading });
    await expect(heading).toBeVisible();
    await wheelFar(heading);
    await expect(reader).toContainText(lang === 'fr' ? 'Les nouveau-nés' : 'Newborns');
    await expect(reader).toContainText(words.sharing);
    await shot(`${lang}-7-codex`);
    const exact = reader.getByText(lang === 'en' ? 'Exact rule & formula' : 'Règle et formule exactes').first();
    await wheelFar(exact);
    await press(exact);
    await wheelFar(reader.getByText(lang === 'en' ? 'One overhaul' : 'Une révision', { exact: true }));
    await shot(`${lang}-8-codex-figures`);
    await page.keyboard.press('Escape');
  }
  expect(errors).toEqual([]);
}

for (const [view, options] of Object.entries(views) as [keyof typeof views, (typeof views)[keyof typeof views]][]) {
  test.describe(view, () => {
    test.use({ ...options, contextOptions: { reducedMotion: 'reduce' } });
    test(`${view}: a captain reads the peoples of the first world`, ({ page }, info) => live(page, info, view));
  });
}
