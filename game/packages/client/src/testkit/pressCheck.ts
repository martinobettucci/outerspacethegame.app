/** @verifies docs/BACKLOG.md#O1-117 | docs/DESIGN_SYSTEM_APP.md §14.208 */
import type { Found, LiveScreen } from './liveScreen';

/** Apply the browser's checkbox toggle before click, bypassing React's value tracker. */
export async function pressCheck(screen: LiveScreen, field: Found) {
  if (!field.disabled) {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'checked')!.set!.call(field, !field.checked);
  }
  await screen.press(field);
}
