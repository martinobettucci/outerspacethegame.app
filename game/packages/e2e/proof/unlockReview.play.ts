/** @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 */
/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/MANUAL_PLAN.md §10.76 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §§9, 18 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.94 | docs/MANUAL_PLAN.md §§5, 10.76 */
/**
 * A new colony reads the price of a design, walks away, comes back and pays
 * once. The played suite accepts the pointer and the keyboard only: taps are
 * proved in tests/unlock-review.spec.ts, on the same phone.
 */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];

/** The control is on the screen and nothing covers it. */
const reachable = (control: Locator) =>
  control.evaluate((n) => {
    const r = n.getBoundingClientRect();
    return (
      r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
      [0.06, 0.5, 0.94].every((k) => n.contains(document.elementFromPoint(r.x + r.width * k, r.y + r.height / 2)))
    );
  });

async function career(page: Page, info: TestInfo, hand: 'mouse' | 'keyboard' | 'phone') {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let paid = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/unlock')) paid++;
  });
  const shot = async (name: string) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  const focused = (item: Locator) => item.and(page.locator(':focus')).count();
  /** One gesture of the chosen hand. Keyboard means Tab, then Enter. */
  const press = async (item: Locator, twice = false) => {
    await expect(item).toBeVisible();
    if (hand !== 'keyboard') await item.click({ clickCount: twice ? 2 : 1 });
    else {
      for (let i = 0; i < 140 && !(await focused(item)); i++) await page.keyboard.press('Tab');
      await expect(item).toBeFocused();
      await page.keyboard.press('Enter');
      if (twice) await page.keyboard.press('Enter');
    }
  };

  await page.goto('/');
  await press(page.getByRole('button', { name: 'No account? Awaken a new Sovereign' }));
  for (const [field, text] of [
    ['E-mail', `unlock-${hand}-${Date.now()}@atg.local`],
    ['Password', 'a pocket bridge 77'],
    ['Sovereign name', 'Ansa'],
  ] as const) {
    const box = page.getByLabel(field, { exact: true });
    await box.click();
    await page.keyboard.type(text);
  }
  await press(page.getByRole('button', { name: 'Awaken', exact: true }));
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 45_000 });
  const speak = async (fr: boolean) => {
    await press(page.getByRole('button', { name: /^(Bridge settings|Réglages.*)$/ }));
    const choice = page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true });
    await choice.click();
    await expect(nav).toHaveAccessibleName(fr ? 'Navigation principale' : 'Main');
    await page.keyboard.press('Escape');
  };
  await press(nav.getByRole('group', { name: /^Plan/ }).getByRole('button').first());
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 45_000 });

  const rack = page.locator('.ls-card-dock');
  const plan = await rack.locator('article[data-state="unlockable"]').last().getAttribute('data-plan');
  const card = rack.locator(`article[data-plan="${plan}"]`);
  const review = page.getByRole('dialog', { name: /^(Unlock |Débloquer)/ });
  const pay = review.getByRole('button', { name: /^(Unlock|Débloquer) .+ · .+ T / });
  const cancel = review.getByRole('button', { name: /^(Cancel|Annuler)$/ });
  const close = review.getByRole('button', { name: /^(Close unlock review|Fermer la vérification)$/ });
  const ask = async () => {
    if (hand === 'keyboard') {
      for (let i = 0; i < 140 && !(await focused(card)); i++) {
        const inRack = await rack.locator('article:focus').count();
        await page.keyboard.press(inRack ? 'ArrowRight' : 'Tab');
      }
      await expect(card).toBeFocused();
      await page.keyboard.press('Enter');
    } else {
      await page.mouse.move(2, 2);
      if (hand === 'mouse') await card.hover({ position: { x: 16, y: 70 } });
      else await card.click({ position: { x: 16, y: 60 } });
      await page.waitForTimeout(400);
      await press(card.getByRole('button', { name: /^(Unlock|Débloquer)/ }));
    }
    await expect(review).toBeVisible();
  };

  // Read it in both languages, then leave by each way out. Nothing is paid.
  for (const fr of [false, true]) {
    const tag = fr ? 'fr' : 'en';
    if (fr) await speak(true);
    await ask();
    await expect(review).toContainText(fr ? 'Ce paiement n’est pas rendu.' : 'This payment does not come back.');
    await expect(review).toContainText(fr ? 'apprend à construire' : 'learns to build');
    await expect(review).toContainText(fr ? 'Restera à payer pour un bâtiment' : 'Still to pay for one building');
    await shot(tag + '-1-review');
    for (const key of [pay, cancel, close]) expect(await reachable(key)).toBe(true);
    if (fr) await press(close);
    else await press(cancel);
    await expect(review).toHaveCount(0);
    if (hand !== 'phone') {
      await ask();
      await page.keyboard.press('Escape');
      await expect(review).toHaveCount(0);
    }
  }
  expect(paid).toBe(0);
  await expect(card).toHaveAttribute('data-state', 'unlockable');

  // A programme beyond the means of a new colony: the review says so and does not pay.
  await press(page.getByRole('button', { name: /^Débloquer programme colonial/i }));
  await expect(review).toContainText('Ce monde ne peut pas encore payer le déblocage.');
  await shot('fr-2-short');
  await press(cancel);

  // Two presses, one payment.
  await ask();
  await press(pay, true);
  await expect(review).toHaveCount(0);
  await expect(card).toHaveAttribute('data-state', 'placeable', { timeout: 15_000 });
  expect(paid).toBe(1);
  await shot('fr-3-paid');
  expect(errors).toEqual([]);
}

test('Read and pay an unlock with the mouse', ({ page }, info) => career(page, info, 'mouse'));
test.describe('compact desk', () => {
  test.use({ viewport: { width: 1152, height: 720 } });
  test('Read and pay an unlock from the keyboard', ({ page }, info) => career(page, info, 'keyboard'));
});
test.describe('phone', () => {
  test.use(phone);
  test('Read and pay an unlock on a phone held sideways', ({ page }, info) => career(page, info, 'phone'));
});
