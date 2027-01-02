/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import { useSyncExternalStore } from 'react';
import { motionHold, motionSignal, subscribeMotion, type MotionHoldReason } from './motionSignal';
function listen(notify: () => void) {
  const query = motionSignal();
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}
function snapshot() {
  return motionSignal().matches;
}
export function useReducedMotion() {
  return useSyncExternalStore(listen, snapshot, () => true);
}
/** Why pictures are held, for the plate that says so. */
export function useMotionHold(): MotionHoldReason | null {
  return useSyncExternalStore(subscribeMotion, motionHold, () => null);
}
