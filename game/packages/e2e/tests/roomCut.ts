/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
import { expect, type Locator } from '@playwright/test';
import { interiorLabels } from '../../client/src/i18n/interiorLabels';

/** From the first view with the panel folded, take both corners and the
 * service run at maximum distance. Return to the usual starting place. */
export async function roomCut(room: Locator, lang: 'en' | 'fr', picture: (name: string) => Promise<void>) {
  const page = room.page(), canvas = room.locator('.room-canvas canvas'), camera = page.locator('.room-console');
  const words = interiorLabels[lang], place = camera.locator('.surface-bearing > span').last();
  const higher = camera.getByRole('button', { name: words.move.up, exact: true });
  await expect(canvas).toBeVisible();
  // Back from the door or fold key, the picture is before the plate in the Tab order.
  for (let i = 0; i < 12 && !(await canvas.and(page.locator(':focus')).count()); i++) await page.keyboard.press('Shift+Tab');
  await expect(canvas).toBeFocused();
  await page.keyboard.press('Home');
  for (let i = 0; i < 16 && await higher.isEnabled(); i++) await page.keyboard.press('-');
  await expect(higher).toBeDisabled();
  for (const [direction, end] of [['ArrowLeft', 0], ['ArrowRight', 100]] as const) {
    await expect(async () => {
      for (let i = 0; i < 5; i++) await page.keyboard.press(direction);
      await expect(place).toHaveText(words.place(end), { timeout: 350 });
    }).toPass({ timeout: 20_000 });
    await expect(canvas).toBeVisible();
    await picture('cut-' + await room.getAttribute('data-room') + '-' + end);
  }
  await page.keyboard.press('Home');
  await page.waitForTimeout(700);
}
