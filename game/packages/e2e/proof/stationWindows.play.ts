/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM_APP.md §14.95 | docs/MANUAL_PLAN.md §10.77 */
/** @verifies docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.95 | docs/MANUAL_PLAN.md §§5, 10.77 */
/**
 * A new colony opens its ledger, its technology chart, its clock and the
 * production list, reads each to the end and closes it, in both languages.
 */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];

async function visit(page: Page, info: TestInfo, hand: 'mouse' | 'keyboard' | 'phone') {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name: string) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  const focused = (item: Locator) => item.and(page.locator(':focus')).count();
  /** One gesture of the chosen hand. Keyboard means Tab, then Enter. */
  const press = async (item: Locator) => {
    await expect(item).toBeVisible();
    if (hand !== 'keyboard') return item.click();
    for (let i = 0; i < 160 && !(await focused(item)); i++) await page.keyboard.press('Tab');
    await expect(item).toBeFocused();
    await page.keyboard.press('Enter');
  };
  /** Brings the last line of a glass on screen as a player does: wheel, or End from a reading inside it. */
  const readToTheEnd = async (glass: Locator, stop: Locator, last: Locator) => {
    if (hand === 'keyboard') {
      for (let i = 0; i < 60 && !(await focused(stop)); i++) await page.keyboard.press('Tab');
      await expect(stop).toBeFocused();
      await page.keyboard.press('End');
    } else {
      await glass.hover();
      for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 300);
    }
    await expect(last).toBeInViewport();
  };
  /** The painted frame, which is the dialog itself or its only child, stands whole on the screen. */
  const whole = async (dialog: Locator) => {
    const frame = dialog.and(page.locator('.hw-window')).or(dialog.locator('.hw-window'));
    const r = (await frame.boundingBox())!;
    const { width, height } = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
    expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= width + 1 && r.y + r.height <= height + 1).toBe(true);
  };

  await page.goto('/');
  await press(page.getByRole('button', { name: 'No account? Awaken a new Sovereign' }));
  for (const [field, text] of [
    ['E-mail', `windows-${hand}-${Date.now()}@atg.local`],
    ['Password', 'a pocket bridge 77'],
    ['Sovereign name', 'Ansa'],
  ] as const) {
    await page.getByLabel(field, { exact: true }).click();
    await page.keyboard.type(text);
  }
  await press(page.getByRole('button', { name: 'Awaken', exact: true }));
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 45_000 });
  await press(nav.getByRole('group', { name: /^Plan/ }).getByRole('button').first());
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 45_000 });

  for (const fr of [false, true]) {
    const tag = fr ? 'fr' : 'en';
    if (fr) {
      await press(page.getByRole('button', { name: 'Bridge settings' }));
      await page.getByRole('radio', { name: 'Français', exact: true }).click();
      await expect(nav).toHaveAccessibleName('Navigation principale');
      await page.keyboard.press('Escape');
    }

    const stats = page.getByRole('dialog', { name: fr ? 'Bilan planétaire' : 'Planet stats' });
    await press(page.getByRole('button', { name: fr ? 'Bilan planétaire' : 'Planet stats' }));
    await expect(stats).toBeVisible();
    await whole(stats);
    await shot(tag + '-1-stats');
    await readToTheEnd(stats.locator('.hw-window__glass'), stats.getByTestId('storage-curve'), stats.getByTestId('storage-curve'));
    await shot(tag + '-2-stats-end');
    await press(stats.getByRole('button', { name: /^(Close|Fermer)/ }).first());
    await expect(stats).toHaveCount(0);

    const tree = page.getByRole('dialog', { name: fr ? 'Constellation technologique' : 'Technology Constellation' });
    await press(page.getByRole('button', { name: fr ? /ADN technologique/ : /Technology DNA/ }));
    await expect(tree).toBeVisible();
    await whole(tree);
    const first = tree.locator('.tech-tree-node').first();
    await press(first);
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    await expect(tree.locator('.tech-dossier__unlock')).toBeInViewport({ ratio: 1 });
    await expect(first).toContainText(fr ? 'Débloqué' : 'Unlocked');
    await shot(tag + '-3-technology');
    await page.keyboard.press('Escape');
    await expect(tree).toHaveCount(0);

    const clock = page.getByRole('dialog', { name: fr ? 'Durées' : 'Durations' });
    await press(page.getByRole('button', { name: fr ? 'Durées' : 'Durations', exact: true }));
    await expect(clock).toBeVisible();
    await whole(clock);
    await shot(tag + '-4-durations');
    await page.keyboard.press('Escape');
    await expect(clock).toHaveCount(0);

    // The production list opens from the hand. Nothing is built.
    const card = page.locator('.ls-card-dock article[data-plan="mine"]');
    if (hand === 'keyboard') {
      for (let i = 0; i < 160 && !(await focused(card)); i++) {
        const inRack = await page.locator('.ls-card-dock article:focus').count();
        await page.keyboard.press(inRack ? 'ArrowRight' : 'Tab');
      }
      await expect(card).toBeFocused();
      await page.keyboard.press('Enter');
    } else {
      await page.mouse.move(2, 2);
      if (hand === 'mouse') await card.hover({ position: { x: 16, y: 70 } });
      else await card.click({ position: { x: 16, y: 60 } });
      await page.waitForTimeout(400);
      await press(card.getByRole('button', { name: fr ? 'Placer' : 'Place', exact: true }));
    }
    const route = page.getByRole('dialog').filter({ has: page.locator('.ls-recipe-list') });
    await expect(route).toBeVisible();
    await whole(route);
    await shot(tag + '-5-production');
    await press(route.getByRole('button', { name: /^(Cancel|Annuler)$/ }).last());
    await expect(route).toHaveCount(0);
    await page.keyboard.press('Escape');
  }

  // The handbook explains the chart the player has just read.
  await press(nav.getByRole('button', { name: 'Codex', exact: true }));
  const book = page.getByRole('dialog', { name: 'Codex', exact: true });
  await press(book.getByRole('button', { name: 'Chantier de construction' }));
  const lesson = book.getByText(/ADN technologique présente chaque technologie/);
  await expect(lesson).toBeVisible();
  if (hand !== 'keyboard') {
    const { width, height } = page.viewportSize()!;
    await page.mouse.move(width / 2, height / 2);
    // The paragraph nearly fills the reader of a phone: bring its first line up.
    for (let i = 0; i < 40 && (await lesson.boundingBox())!.y > height * 0.4; i++) {
      await page.mouse.wheel(0, 60);
      await page.waitForTimeout(60);
    }
    await expect(lesson).toBeInViewport({ ratio: 0.8 });
  }
  await shot('fr-6-codex');
  expect(errors).toEqual([]);
}

test('Read the station windows with the mouse', ({ page }, info) => visit(page, info, 'mouse'));
test.describe('compact desk', () => {
  test.use({ viewport: { width: 1152, height: 720 } });
  test('Read the station windows from the keyboard', ({ page }, info) => visit(page, info, 'keyboard'));
});
test.describe('phone', () => {
  test.use(phone);
  test('Read the station windows on a phone held sideways', ({ page }, info) => visit(page, info, 'phone'));
});
