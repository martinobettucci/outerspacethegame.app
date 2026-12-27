/** @verifies docs/BACKLOG.md#O1-68 | docs/DESIGN_SYSTEM_APP.md §14.120 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/GAME_BOOK.md §12 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §§5, 10.90 */
/**
 * Three new captains, whose first pilots are a Human, a Forged and a Vess,
 * read the reserves of their hauler on the ship panel, in the fleet, in the
 * course review and in the Codex, in both languages, then leave port.
 * The people of a first pilot follows from the address alone, so the address
 * chooses it. Everything else is done from the home page by hand.
 */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { PEOPLES, SeededStream, type People } from '@atg/shared';
import { openTab } from './shipTabs';
import { wheelTo } from './wheelTo';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const views = {
  wide: { viewport: { width: 1440, height: 900 } },
  small: { viewport: { width: 1152, height: 720 } },
  phone,
};
const own: Record<People, { en: string[]; fr: string[]; not: RegExp }> = {
  human: { en: ['Food', 'Water', 'Oxygen'], fr: ['Vivres', 'Eau', 'Oxygène'], not: /Fuel cells|Piles/ },
  forged: { en: ['Water', 'Fuel cells'], fr: ['Eau', 'Piles à combustible'], not: /Food|Vivres|Oxyg/ },
  vess: { en: ['Food', 'Water', 'Oxygen'], fr: ['Vivres', 'Eau', 'Oxygène'], not: /Fuel cells|Piles/ },
};

function addressOf(people: People, view: string) {
  for (let i = 0; ; i++) {
    const email = `${people}-${view}-${Date.now()}-${i}@atg.local`;
    const draw = new SeededStream('atg-dev-universe-0001', `starter-pilot:${email}`);
    if (PEOPLES[draw.weighted([0.6, 0.3, 0.1])] === people) return email;
  }
}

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

/** The ship panel scrolls in its own window, two rows high on a phone in flight. */
async function wheelInPanel(panel: Locator, target: Locator) {
  const middle = async (item: Locator) => {
    const box = (await item.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  await expect(async () => {
    const pane = await middle(panel.locator('.helm-scroll'));
    await target.page().mouse.move(pane.x, pane.y);
    await target.page().mouse.wheel(0, (await middle(target)).y - pane.y);
    await expect(target).toBeInViewport({ ratio: 0.99, timeout: 500 });
  }).toPass({ timeout: 20_000 });
}

async function live(page: Page, info: TestInfo, people: People, view: keyof typeof views) {
  test.setTimeout(600_000);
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
    await page.waitForTimeout(700);
    await page.screenshot({ path: info.outputPath(`${view}-${people}-${name}.jpeg`), type: 'jpeg', quality: 92 });
  };

  await page.goto('/');
  await press(button('No account? Awaken a new Sovereign'));
  for (const [field, text] of [
    ['E-mail', addressOf(people, view)], ['Password', 'a long quiet watch 38'], ['Sovereign name', 'Ilen'],
  ] as const) {
    await press(page.getByLabel(field, { exact: true }));
    await page.keyboard.type(text);
  }
  await press(button('Awaken'));
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 60_000 });
  const panel = page.getByRole('complementary', { name: /^(First hauler|Premier cargo)$/ });
  const life = panel.getByRole('region', { name: /^(Crew survival|Survie de l’équipage)$/ });

  for (const lang of ['en', 'fr'] as const) {
    const fr = lang === 'fr';
    const names = own[people][lang];
    if (fr) {
      await press(button('Bridge settings'));
      await press(page.getByRole('radio', { name: 'Français', exact: true }));
      await expect(nav).toHaveAccessibleName('Navigation principale');
      await page.keyboard.press('Escape');
    }
    // The fleet watch: only the reserves this pilot lives on.
    await press(nav.getByRole('button', { name: fr ? 'Flotte' : 'Fleet' }));
    const roster = page.getByRole('complementary', { name: fr ? 'Liste des vaisseaux' : 'Fleet roster' });
    await press(button(/First hauler|Premier cargo/, roster));
    const strip = page.locator('.supply-strip').first();
    await expect(strip).toBeVisible({ timeout: 30_000 });
    for (const name of names) await expect(strip).toContainText(name);
    await expect(strip).not.toContainText(own[people].not);
    await wheelTo(strip);
    await shot(`${lang}-1-fleet`);

    // The bridge of the ship: the same reserves, and what fails first.
    await press(button(fr ? 'Commander le vaisseau' : 'Command ship'));
    await openTab(panel, 'Flight', { press: finger ? 'tap' : 'click' });
    await expect(life.getByRole('listitem')).toHaveCount(names.length);
    for (const name of names) await expect(life).toContainText(name);
    // The reserve names the food aboard: the fine food of this people.
    if (people !== 'forged') await expect(life).toContainText(people === 'vess' ? (fr ? /Repas de culture/i : 'Cultured meals') : (fr ? /Conserves/i : 'Preserved food'));
    await expect(life).toContainText(people === 'forged'
      ? (fr ? 'les Forgés passent en veille' : 'the Forged go on standby')
      : (fr ? 'l’équipage' : 'the crew'));
    await wheelInPanel(panel, life.getByRole('list'));
    await shot(`${lang}-2-ship`);

    const berth = await panel.innerText();
    // The course review counts the same reserves on arrival.
    await press(button(fr ? 'Envoyer le vaisseau' : 'Send ship'));
    const list = page.getByRole('combobox', { name: fr ? 'Choisir la destination' : 'Choose destination', exact: true });
    // The first known body that is not the port of the ship.
    const steps = (await list.getByRole('option').allTextContents())
      .findIndex((option, i) => i > 0 && !berth.includes(option.split('·')[0]!.trim()));
    expect(steps).toBeGreaterThan(0);
    await press(list);
    await expect(list).toBeFocused();
    await page.keyboard.press('Home');
    for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    const review = page.locator('.course-slip');
    await expect(review).toBeVisible({ timeout: 30_000 });
    const rows = review.locator('[data-supply]');
    await expect(rows.first()).toBeVisible();
    for (const name of names) await expect(review).toContainText(name);
    await wheelTo(rows.last());
    await shot(`${lang}-3-course`);
    if (!fr) {
      await page.keyboard.press('Escape');
      await expect(review).toHaveCount(0);
      await page.keyboard.press('Escape');
    } else {
      // Departure: the reserves aboard now pay for the watch.
      const go = button('Lancer', review);
      await expect(go).toBeEnabled({ timeout: 30_000 });
      await press(go);
      await expect(life).toContainText(/−.*\/j/, { timeout: 60_000 });
      await wheelInPanel(panel, finger ? life.getByRole('listitem').last() : life.getByRole('list'));
      await shot('fr-4-under-way');
    }

    if (people === 'human') {
      await press(button('Codex', nav));
      const reader = page.getByRole('dialog', { name: 'Codex' });
      await press(button(fr ? 'Tour de contrôle' : 'Flight & settlement', reader));
      const rule = reader.getByRole('heading', { name: fr ? /peuple/ : /people/ });
      await expect(rule).toBeVisible();
      await wheelFar(rule);
      const list = rule.locator('xpath=following-sibling::ul[1]');
      await expect(list).toContainText(fr ? /forgé/i : 'Forged');
      await wheelTo(list);
      await shot(`${lang}-5-codex`);
      await page.keyboard.press('Escape');
    }
  }
  expect(errors).toEqual([]);
}

for (const [view, options] of Object.entries(views) as [keyof typeof views, (typeof views)[keyof typeof views]][]) {
  test.describe(view, () => {
    test.use({ ...options, contextOptions: { reducedMotion: 'reduce' } });
    for (const people of PEOPLES)
      test(`${view}: the ${people} pilot reads its own reserves`, ({ page }, info) => live(page, info, people, view));
  });
}
