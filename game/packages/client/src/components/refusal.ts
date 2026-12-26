/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81, 14.82 | docs/MANUAL_PLAN.md §§4, 6 */
import { useLayoutEffect, useRef, useState } from 'react';

type Scrollable = Pick<HTMLElement, 'scrollIntoView'>;

/**
 * Brings the locked key into view after a refused entry, only as far as needed.
 * A limit that falls while the player reads elsewhere moves nothing.
 */
export function followEntry() {
  let last: number | undefined;
  return (refused: boolean, entry: number, key: Scrollable | null) => {
    const typed = last !== undefined && last !== entry;
    last = entry;
    if (typed && refused) key?.scrollIntoView({ block: 'nearest' });
  };
}

/**
 * The reason pushes the locked key down, out of a short panel, and so does a
 * longer staffing reading that wraps with the next digit. Each refused entry
 * brings the key back so that field, reason and key read together. The panel
 * stays where the player scrolls it between two entries.
 */
export function useRefusedKey(refused: boolean, entry: number) {
  const key = useRef<HTMLButtonElement>(null);
  const [entered] = useState(followEntry);
  useLayoutEffect(() => entered(refused, entry, key.current), [entered, refused, entry]);
  return key;
}
