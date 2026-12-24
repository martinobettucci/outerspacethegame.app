/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @verifies docs/BACKLOG.md#O1-31 | docs/GAME_BOOK.md §3/17 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O1-31 | docs/GAME_BOOK.md §3/17 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { expect, test, type Locator } from '@playwright/test';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Find colonies and orbital sites in a growing command rail', async ({ page }, info) => {
  test.setTimeout(195000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (n: number) => page.waitForTimeout(n);
  const shot = async (name: string) => {
    await wait(340);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
  };
  const button = (name: string | RegExp, parent?: Locator) =>
    (parent ?? page).getByRole('button', { name, exact: typeof name === 'string' });
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  const enter = async (label: string, text: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(text);
  };
  const auth = async (id: string, name?: string) => {
    if (name) await button('No account? Awaken a new Sovereign').click();
    await enter('E-mail', id + '@atg.local');
    await key('Tab');
    await key('Control+a');
    await page.keyboard.type('Watch-bridge-47');
    if (name) {
      await enter('Sovereign name', name);
      await page.getByRole('radio', { name: 'Civic', exact: true }).click();
      await button('Awaken').click();
    } else await button('Enter the Silence').click();
    await expect(nav).toBeVisible({ timeout: 25000 });
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  };
  const exit = async () => {
    await button(/^(Log out|Déconnexion)$/).click();
    await expect(button('Enter the Silence')).toBeVisible();
  };
  await page.goto('/');
  await auth('search-01', 'Piper');
  const index = button('World index', nav);
  const directory = page.getByRole('dialog', { name: 'World index' });
  const search = directory.getByRole('searchbox', { name: 'Search worlds' });
  const list = directory.locator('.wf-row');
  const rail = nav.locator('.world-ports button');
  const first = rail.first();
  await expect(first).toHaveCount(1);
  const home = (await first.getAttribute('aria-label'))!;
  await index.click();
  await expect(search).toBeFocused();
  await expect(list).toHaveCount(1);
  await shot('01-home');
  await page.keyboard.type('gWfc?phmb');
  await expect(list).toHaveCount(0);
  await expect(search).toHaveValue('gWfc?phmb');
  await shot('02-empty');
  await key('Escape');
  await expect(directory).toHaveCount(0);
  await expect(index).toBeFocused();
  const office = page.getByRole('region', { name: 'Planetary registry' });
  const cards = office.locator('.rg-roll button');
  await key('r');
  let orbital = '';
  let surface = '';
  let turn = 0;
  for (; turn < 12 && (!orbital || turn < 5); turn++) {
    if (turn) await button('New charter', office).click();
    await office.getByRole('radio', { name: '5 worlds' }).click();
    await button('Reserve this quote', office).click();
    await page.getByRole('switch', { name: 'Arm the purchase' }).click();
    await button('Confirm fictional purchase').click();
    await expect(cards).toHaveCount(5);
    await expect(rail).toHaveCount(1 + 5 * (turn + 1));
    for (const entry of await cards.all()) {
      const name = await entry.locator('strong').innerText();
      if ((await entry.locator('span').innerText()) === 'poison') orbital = name;
      else surface = name;
    }
  }
  expect(orbital).toBeTruthy();
  expect(surface).toBeTruthy();
  await button(home, nav).click();
  const terrain = page.getByRole('group', { name: 'Planet surface tiles' });
  await expect(terrain).toBeVisible();
  await shot('03-rail');
  if (small) {
    const labels = rail.locator('.world-mark');
    const marks = await labels.allTextContents();
    expect(marks.length).toBe(1 + 5 * turn);
    expect(new Set(marks).size).toBe(marks.length);
    await expect(labels.first()).toBeVisible();
  }
  await key('w');
  await expect(search).toBeFocused();
  await expect(list).toHaveCount(1 + 5 * turn);
  await shot('04-index');
  const face = directory.locator('.wd-view canvas');
  await expect(face).toBeVisible();
  const image = await face.screenshot({ path: info.outputPath('orrery-a.png') });
  await wait(850);
  const later = await face.screenshot({ path: info.outputPath('orrery-b.png') });
  expect(image.equals(later)).toBe(small);
  const source = directory.locator('.wf-row[data-highlighted=true]');
  await expect(source).toContainText(home);
  for (let i = 0; i < 13; i++) await key('ArrowDown');
  await expect(source).toBeInViewport();
  await shot('05-scroll');
  await key('ArrowUp');
  await expect(source).toBeInViewport();
  await key('Tab');
  const status = directory.getByRole('combobox', { name: 'World status' });
  await expect(status).toBeFocused();
  await key('End');
  await expect(status).toHaveValue('orbital');
  await expect(list.first()).toHaveAttribute('data-state', 'orbital');
  await shot('06-orbit');
  await key('Shift+Tab');
  await expect(search).toBeFocused();
  await page.keyboard.type(orbital);
  await expect(source).toContainText(orbital);
  await key('Enter');
  await expect(directory).toHaveCount(0);
  const scope = (name: string) => page.getByRole('img', { name: 'Orbital survey of ' + name });
  await expect(scope(orbital)).toBeVisible();
  await shot('07-survey');
  await key('w');
  await expect(search).toHaveValue('');
  await status.click();
  await key('Home');
  await key('ArrowDown');
  await key('ArrowDown');
  await key('Enter');
  await expect(status).toHaveValue('awaiting');
  await search.click();
  await page.keyboard.type(surface);
  await expect(source).toContainText(surface);
  await shot('08-empty-world');
  await source.click();
  await expect(scope(surface)).toBeVisible();
  await button('World index', nav).click();
  await expect(search).toBeFocused();
  await button('Close world index', directory).click();
  await expect(scope(surface)).toBeVisible();
  await key('p');
  await expect(terrain).toBeVisible();
  await button('Fleet', nav).click();
  await expect(page.getByRole('complementary', { name: 'Fleet roster' })).toBeVisible();
  await key('w');
  await expect(search).toBeFocused();
  await page.keyboard.type(home);
  await key('Enter');
  await expect(terrain).toBeVisible();
  await key('h');
  await button('Passer en français').click();
  await expect(button('Switch to English')).toBeVisible();
  await key('Escape');
  const frIndex = button('Mondes', nav);
  await frIndex.click();
  const fr = page.getByRole('dialog', { name: 'Index des mondes' });
  const filtre = fr.getByRole('searchbox', { name: 'Rechercher un monde' });
  await expect(filtre).toBeFocused();
  await key('ArrowDown');
  await key('ArrowDown');
  await shot('09-index-fr');
  await page.keyboard.type(orbital.toLocaleUpperCase('fr'));
  await expect(fr.locator('.wf-row[data-highlighted=true]')).toContainText(orbital);
  await shot('09-filter-fr');
  await key('Escape');
  await expect(frIndex).toBeFocused();
  await exit();
  await auth('search-02', 'Meris');
  await key('w');
  await expect(list).toHaveCount(1);
  await expect(search).toHaveValue('');
  await shot('09-second');
  await key('Escape');
  await expect(directory).toHaveCount(0);
  expect(errors).toEqual([]);
});
