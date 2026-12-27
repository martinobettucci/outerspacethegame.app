/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/MANUAL_PLAN.md §10.76 */
import { expect, type Page } from '@playwright/test';

/** Reads the review that opens before every unlock, then pays on its own button. */
export async function confirmUnlock(page: Page, press: 'mouse' | 'keyboard' = 'mouse') {
  const review = page.getByRole('dialog', { name: /^(Unlock |Débloquer)/ });
  const pay = review.getByRole('button', { name: /^(Unlock|Débloquer) .+ · / });
  await expect(pay).toHaveAttribute('aria-disabled', 'false');
  if (press === 'mouse') await pay.click();
  else {
    // The window itself has the focus: close, readings, cancel, then the payment.
    for (let i = 0; i < 6 && !(await pay.and(page.locator(':focus')).count()); i++) await page.keyboard.press('Tab');
    await expect(pay).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(review).toHaveCount(0, { timeout: 15_000 });
}

/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142
 * Reads the review that opens before every spending, then presses the key that
 * pays. */
export async function confirmSpend(page: Page, press: 'mouse' | 'keyboard' = 'mouse') {
  const review = page.getByTestId('spend-review');
  const pay = review.locator('.unlock-confirm');
  await expect(pay).toHaveAttribute('aria-disabled', 'false');
  if (press === 'mouse') await pay.click();
  else {
    // The window opens on its cancel key.
    for (let i = 0; i < 6 && !(await pay.and(page.locator(':focus')).count()); i++) await page.keyboard.press('Tab');
    await expect(pay).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(review).toHaveCount(0, { timeout: 15_000 });
}
