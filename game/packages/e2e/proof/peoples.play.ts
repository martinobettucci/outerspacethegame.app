/** @spec docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12/§19 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §§5/10.98 */
/**
 * A new captain reads who lives on the first world, what each people needs, what
 * runs out next and why no Forged can be built yet, ranks the uses of silicon,
 * then finds the rules in the Codex. From the home page, with the mouse, the wheel
 * and the keyboard only, or a finger on a phone. Both languages.
 */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { wheelTo } from './wheelTo';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const views = {
  wide: { viewport: { width: 1440, height: 900 } },
  small: { viewport: { width: 1152, height: 720 } },
  phone,
};
const WORDS = {
  en: { nav: 'Main', population: 'Population', stats: 'Planet stats', mix: 'Residents by people', people: ['Humans', 'Forged', 'Vess'],
    hold: 'Build a workshop.', order: 'Order', up: 'Move up · Farms of cultured meals', apply: 'Apply this order',
    first: 'Farms of cultured meals', draft: 'New order', chapter: 'Population', heading: 'Three peoples', next: 'Next shortage' },
  fr: { nav: 'Navigation principale', population: 'Population', stats: 'Bilan planétaire', mix: 'Habitants par peuple', people: ['Humains', 'Forgés', 'Vess'],
    hold: 'Construisez un atelier.', order: 'Commander', up: 'Monter · Pièces des Forgés', apply: 'Appliquer cet ordre',
    first: 'Pièces des Forgés', draft: 'Nouvel ordre', chapter: 'Anneau d’habitation', heading: 'Trois peuples', next: 'Prochaine pénurie' },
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

    // Who lives here, beside the population.
    const mix = page.getByRole('list', { name: words.mix });
    await wheelTo(mix);
    await expect(mix.getByRole('listitem')).toHaveCount(3);
    for (const [i, name] of words.people.entries()) await expect(mix.getByRole('listitem').nth(i)).toContainText(name);
    await shot(`${lang}-1-colony`);

    // The stats page: each people, the next shortage, the workshop, the silicon.
    await press(button(words.stats));
    const page1 = page.getByRole('dialog', { name: words.stats });
    const residents = page1.getByRole('tab', { name: 'Population' });
    await press(residents);
    const ages = page1.getByTestId('population-ages');
    await expect(ages.locator('dl')).toHaveCount(3);
    await expect(ages).toContainText(lang === 'fr' ? 'Décès de vieillesse' : 'Deaths from old age');
    await expect(ages).toContainText(lang === 'fr' ? 'Révisés' : 'Overhauled');
    await wheelFar(ages.locator('dl').first());
    await shot(`${lang}-daily`);
    const groups = ages.locator('.ages-chart');
    await expect(groups).toHaveCount(3);
    if (finger) {
      const first = (await groups.first().boundingBox())!;
      expect((await groups.nth(1).boundingBox())!.y).toBeGreaterThanOrEqual(first.y + first.height - 1);
    }
    const columns = groups.first().getByRole('button');
    await expect(columns).toHaveCount(5);
    const column = columns.nth(1);
    await wheelFar(column);
    await press(column);
    await expect(column).toHaveAttribute('aria-expanded', 'true');
    if (!finger) {
      await page.keyboard.press('Tab');
      await expect(columns.nth(2)).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(columns.nth(2)).toHaveAttribute('aria-expanded', 'true');
      await expect(column).toHaveAttribute('aria-expanded', 'false');
    }
    const key = groups.first().locator('.ages-key');
    await expect(key.locator('b')).toHaveCount(3);
    await expect(key).toContainText(lang === 'fr' ? 'Adultes' : 'Adults');
    const rows = groups.first().getByRole('table').locator('tbody tr');
    await expect(rows).toHaveCount(5);
    const cells = rows.nth(finger ? 1 : 2).getByRole('cell');
    await expect(cells).toHaveCount(4);
    for (let i = 0; i < 3; i++)
      await expect(key.locator('b').nth(i)).toHaveText(await cells.nth(i).textContent() ?? '');
    await wheelTo(key);
    await expect(key).toBeInViewport({ ratio: 0.99 });
    expect(await ages.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await shot(`${lang}-ages-open`);
    const cards = page1.locator('[data-people]');
    await expect(cards).toHaveCount(3);
    await wheelFar(cards.first());
    await shot(`${lang}-2-peoples`);
    const next = page1.getByTestId('next-shortage');
    await expect(next).toContainText(words.next);
    await wheelTo(next);
    await shot(`${lang}-3-shortage`);
    const workshop = page1.getByTestId('forged-workshop');
    await wheelTo(workshop.getByText(words.hold));
    await expect(button(words.order, workshop)).toBeDisabled();
    const silicon = page1.getByTestId('silicon-order');
    const up = button(words.up, silicon);
    await wheelTo(up);
    await press(up);
    await expect(silicon.getByRole('columnheader', { name: words.draft })).toBeVisible();
    await wheelTo(silicon.getByRole('table'));
    await shot(`${lang}-4-silicon-draft`);
    const apply = button(words.apply, silicon);
    await wheelTo(apply);
    await press(apply);
    await expect(apply).toBeDisabled({ timeout: 15_000 });
    await expect(silicon.getByRole('listitem').first()).toContainText(words.first);
    await page.keyboard.press('Escape');
    // The order is kept by the world, not by the page.
    await press(button(words.stats));
    await press(residents);
    await expect(silicon.getByRole('listitem').first()).toContainText(words.first);
    await wheelFar(silicon.getByRole('listitem').first());
    await shot(`${lang}-5-silicon-kept`);
    await page.keyboard.press('Escape');

    // The same rules in the Codex.
    await press(button('Codex', nav));
    const reader = page.getByRole('dialog', { name: 'Codex' });
    await press(button(words.chapter, reader));
    const heading = reader.getByRole('heading', { name: words.heading });
    await expect(heading).toBeVisible();
    await wheelFar(heading);
    await expect(reader).toContainText(lang === 'fr' ? 'Les nouveau-nés' : 'Newborns');
    await shot(`${lang}-6-codex`);
    const exact = reader.getByText(lang === 'en' ? 'Exact rule & formula' : 'Règle et formule exactes').first();
    await wheelFar(exact);
    await press(exact);
    await wheelFar(reader.getByText(lang === 'en' ? 'One overhaul' : 'Une révision', { exact: true }));
    await shot(`${lang}-7-codex-figures`);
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
