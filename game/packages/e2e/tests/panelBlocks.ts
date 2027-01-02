/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** The blocks of a building panel, as a player opens and reads them. */
import { expect, type Locator, type Page } from '@playwright/test';
import type { PanelBlockId } from '../../client/src/i18n/panelBlocks';

export const blockOf = (root: Page | Locator, id: PanelBlockId) => root.locator('.panel-block[data-block="' + id + '"]');
export const lineOf = (block: Locator) => block.locator(':scope > summary');

/** Open one block by its line. A block already open stays as it is. */
export async function openBlock(root: Page | Locator, id: PanelBlockId, press = (line: Locator) => line.click()): Promise<Locator> {
  const block = blockOf(root, id);
  await expect(block).toBeVisible();
  if (await block.getAttribute('open') === null) await press(lineOf(block));
  await expect(block).toHaveAttribute('open', '');
  return block;
}

/** The name and the level in the head of the panel: « mine · L2 ». */
export async function panelTitle(panel: Locator): Promise<string> {
  const read = async (part: string) => (await panel.locator(part).textContent({ timeout: 2_000 })) ?? '';
  return await read('.cmd-building-title') + ' · ' + await read('.panel-state > b');
}

/** The works of a building are over. The head then says « active », or only the limit that keeps it still. */
export async function worksOver(panel: Locator, timeout: number): Promise<void> {
  await expect(panel).toBeVisible({ timeout });
  await expect(blockOf(panel, 'works')).toHaveCount(0, { timeout });
}
