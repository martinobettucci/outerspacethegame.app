/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { expect, type Page, type TestInfo } from '@playwright/test';
export async function printMine(page: Page, info: TestInfo) {
  await page.keyboard.press('p');
  const board = page.getByRole('group', { name: 'Planet surface tiles' });
  const port = board.getByRole('button', { name: /Tile .*spaceport/i }).first();
  await expect(port).toBeAttached({ timeout: 15000 });
  const camera = page.getByTestId('planet-canvas');
  await expect(camera).toBeVisible();
  await page.waitForTimeout(1250);
  const box = (await port.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const press = page.locator('.design-press');
  const select = press.getByRole('combobox', { name: 'Building plan' });
  await expect(select).toBeVisible({ timeout: 12000 });
  await select.click();
  await page.keyboard.type('Mine');
  await page.keyboard.press('Enter');
  await expect(select).toHaveValue('plan_mine');
  await expect(press).toContainText('6 game hours');
  const shot = async (name: string) => {
    await page.waitForTimeout(390);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
  };
  await press.hover();
  await shot('00-press');
  const review = press.getByRole('button', { name: 'Review print', exact: true });
  await review.click();
  await press.getByRole('button', { name: 'Cancel', exact: true }).click();
  await review.click();
  const send = press.getByRole('button', { name: 'Print one plan', exact: true });
  await send.hover();
  await shot('00-review');
  await send.click();
  await expect(press).toContainText('Order accepted');
  await shot('00-start');
  const stores = page.locator('.ls-building-panel .cmd-fabrication-balance').first();
  await expect(stores).toContainText('plan mine', { timeout: 35000 });
  await stores.hover();
  await shot('00-made');
}
