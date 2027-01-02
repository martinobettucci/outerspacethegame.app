/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.202 */
import { useSyncExternalStore } from 'react';

/** A screen too low for a panel and the camera keys: the height at which the
 * style sheets already tighten the bridge. A phone on its side is one. */
export const LOW_SCREEN = '(max-height: 639px)';

const media = () => (typeof window === 'undefined' ? undefined : window.matchMedia?.(LOW_SCREEN));

function follow(change: () => void) {
  const query = media();
  query?.addEventListener('change', change);
  return () => query?.removeEventListener('change', change);
}

export function useLowScreen(): boolean {
  return useSyncExternalStore(follow, () => media()?.matches ?? false, () => false);
}
