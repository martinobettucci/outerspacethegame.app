/** @spec docs/BACKLOG.md#O1-58 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §§5, 10.94 */
/** @verifies docs/BACKLOG.md#O1-58 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §§5, 10.94 */
/** Prepared `commerce` career, from the home page: a port with a visiting hull
 * and a warehouse with five articles. A wide desk with the mouse, a small desk
 * with the keyboard alone, and a phone held sideways, in both languages.
 * Nothing is changed, so the same database serves every visit. The visitor
 * leaves after 720 game hours: prepare the career less than 25 minutes before. */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { wheelTo } from './wheelTo';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const words = {
  en: {
    port: /^Tile \d+ — spaceport/i, store: /^Tile \d+ — warehouse/i, enter: 'Go inside', leave: 'Back to the colony',
    inPort: 'Inside the spaceport', inStore: 'Inside the warehouse', berth: /^Berth \d · S · visiting hull S/, landing: 'Landing policy',
    article: /^Rack .+: [1-9]\d* in stock/, item: /^Hull patch kit × 1$/i, reserve: 'Warehouse command deck', close: 'Close warehouse',
    fold: 'Fold the panel', unfold: 'Show the panel', desk: /^Duty board/, bays: /^Size S bays: 0 stored/,
  },
  fr: {
    port: /^Case \d+ — port spatial/i, store: /^Case \d+ — entrepôt/i, enter: 'Entrer', leave: 'Retour à la colonie',
    inPort: 'Dans le port spatial', inStore: 'Dans l’entrepôt', berth: /^Quai \d · S · coque S en visite/, landing: 'Autorisations d’atterrissage',
    article: /^Rayon .+ : [1-9]\d* en stock/, item: /× 1$/, reserve: /entrepôt/i, close: /Fermer l’entrepôt/,
    fold: 'Replier le panneau', unfold: 'Afficher le panneau', desk: /^Tableau de service/, bays: /^Baies de taille S : 0 en réserve/,
  },
};
const reachable = (control: Locator) =>
  control.evaluate((n) => {
    const r = n.getBoundingClientRect();
    return r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
      n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });

async function aboard(page: Page, fr: boolean) {
  await page.goto('/');
  await page.getByLabel('E-mail').click();
  await page.keyboard.type('exchange-176@atg.local');
  await page.getByLabel('Password', { exact: true }).click();
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 45_000 });
  if (fr) {
    await page.getByRole('button', { name: 'Bridge settings' }).click();
    await page.getByRole('radio', { name: 'Français', exact: true }).click();
    await expect(nav).toHaveAccessibleName('Navigation principale');
    await page.keyboard.press('Escape');
  }
  return nav;
}

async function visit(page: Page, lang: 'en' | 'fr', keyboard: boolean, folder: (name: string) => string, folded = false) {
  const w = words[lang], errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name: string) => {
    await page.waitForTimeout(1500);
    await page.screenshot({ path: folder(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  const press = async (control: Locator) => {
    if (!keyboard) {
      if (!(await reachable(control))) await wheelTo(control);
      return control.click();
    }
    await control.waitFor();
    const here = control.and(page.locator(':focus'));
    for (let i = 0; i < 200 && !(await here.count()); i++) await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
    await page.keyboard.press('Enter');
  };
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
  const room = (name: string) => page.getByRole('region', { name, exact: true });
  /** A building of the colony: under the pointer, or by its place in the Tab order. */
  const choose = async (name: RegExp) => {
    const site = page.locator('.planet-tile-keyboard-target').and(page.getByRole('button', { name }));
    if (keyboard) return press(site);
    const box = (await site.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  const enter = async (site: RegExp, name: string) => {
    await choose(site);
    await press(button(w.enter));
    await expect(room(name)).toBeVisible();
    // The focus enters the room with the player.
    await expect(room(name).getByRole('button', { name: w.leave })).toBeFocused();
    await expect(room(name).locator('.room-sign').first()).toBeAttached({ timeout: 30_000 });
    await expect(page.getByTestId('planet-canvas')).toBeHidden();
    await expect(page.locator('.ls-card-dock')).toBeHidden();
    await page.waitForTimeout(2500);
    // No sign hides another one, and none is under the plate or the camera.
    const clash = await room(name).evaluate((view) => {
      const box = (n: Element) => n.getBoundingClientRect();
      const signs = [...view.querySelectorAll('.room-sign[data-shown=true]')].map(box);
      const fixed = [view.querySelector('.room-plate')!, document.querySelector('.room-console')!].map(box);
      return signs.filter((a, i) => [...signs.slice(i + 1), ...fixed].some((b) =>
        a.x < b.right - 1 && b.x < a.right - 1 && a.y < b.bottom - 1 && b.y < a.bottom - 1)).length;
    });
    expect(clash).toBe(0);
  };

  const nav = await aboard(page, lang === 'fr');
  await press(nav.getByRole('group', { name: lang === 'fr' ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(4000);
  await shot('1-colony');

  await enter(w.port, w.inPort);
  const panel = page.locator('.ls-building-panel');
  expect(await panel.isVisible()).toBe(!folded);
  await shot('2-port');
  // The visiting hull leads to the landing rules, in the panel beside it.
  await press(room(w.inPort).getByRole('button', { name: w.berth }));
  const rules = panel.getByRole('region', { name: w.landing });
  await expect(rules).toBeVisible();
  await expect(rules.getByRole('combobox').first()).toBeFocused();
  await shot('3-landing-rules');
  await press(button(w.fold));
  await expect(panel).toBeHidden();
  await shot('4-port-folded');
  await page.keyboard.press('Escape');
  await expect(room(w.inPort)).toHaveCount(0);
  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  await expect(button(w.enter)).toBeFocused();
  await expect.poll(() => reachable(button(w.enter))).toBe(true);
  await shot('5-back');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  await enter(w.store, w.inStore);
  await expect(room(w.inStore).getByRole('button', { name: w.bays })).toBeVisible();
  await shot('6-warehouse');
  // An article on its rack opens the reserve on itself.
  const article = room(w.inStore).getByRole('button', { name: w.item }).first();
  const name = (await article.getAttribute('aria-label'))!;
  if (keyboard) await press(article);
  else {
    const box = (await article.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(room(w.inStore).locator('.room-tag')).toBeVisible();
    await shot('7-article-aimed');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
  const reserve = page.getByRole('dialog', { name: w.reserve });
  await expect(reserve).toBeVisible();
  if (keyboard) await expect(reserve.getByRole('heading', { name })).toBeVisible();
  await shot('8-reserve');
  await press(button(w.close));
  await expect(reserve).toHaveCount(0);
  await expect(room(w.inStore)).toBeVisible();
  await press(room(w.inStore).getByRole('button', { name: w.desk }));
  await expect(panel.locator('.service-shift')).toHaveAttribute('open', '');
  await shot('9-service');
  await press(room(w.inStore).getByRole('button', { name: w.leave }));
  await expect(button(w.enter)).toBeFocused();
  expect(errors).toEqual([]);
}

test.describe('small desk', () => {
  test.use({ viewport: { width: 1152, height: 720 }, contextOptions: { reducedMotion: 'reduce' } });
  test('Walk into both buildings with the keyboard alone, in French', async ({ page }, info) => {
    await visit(page, 'fr', true, (n) => info.outputPath(n));
  });
});
test.describe('phone', () => {
  test.use(phone);
  for (const lang of ['en', 'fr'] as const)
    test('Walk into both buildings on a phone held sideways, ' + lang, async ({ page }, info) => {
      await visit(page, lang, false, (n) => info.outputPath(n), true);
    });
});
test('Walk into both buildings from a wide desk', async ({ page }, info) => {
  await visit(page, 'en', false, (n) => info.outputPath(n));
});
