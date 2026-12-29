/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { expect, type Page, type TestInfo } from '@playwright/test';
import { tabTo } from './tabTo';
import { openBlock } from '../tests/panelBlocks';
export async function printMine(page: Page, info: TestInfo, twins = false) {
  await page.keyboard.press('p');
  const board = page.getByRole('group', { name: 'Planet surface tiles' });
  const port = board.getByRole('button', { name: /Tile .*spaceport/i }).first();
  await expect(port).toBeAttached({ timeout: 15000 });
  // From the keyboard: the mark of the ships in the warehouse can lie over the middle of the port.
  await tabTo(port);
  await page.keyboard.press('Enter');
  await openBlock(page, 'gear');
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
  const send = press.getByRole('button', { name: /^Print one plan( ·.*)?$/ });
  await send.hover();
  await shot('00-review');
  await send.click();
  await expect(press).toContainText('Order accepted');
  await shot('00-start');
  const stores = page.locator('.ls-building-panel .cmd-fabrication-balance').first();
  await expect(stores).toContainText('mine plan', { timeout: 35000 });
  await stores.hover();
  await shot('00-made');
  if (twins) {
    const count = stores.locator('header strong');
    const before = parseInt(await count.innerText(), 10);
    await review.click();
    await send.click();
    await expect(press).toContainText('Order accepted');
    await expect(count).toContainText(before + 1 + '/', { timeout: 35000 });
    await stores.hover();
    await shot('00-twins');
  }
}
