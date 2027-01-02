/** @spec docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §§9, 18 | docs/DESIGN_GUIDE.md §5 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.94 | docs/MANUAL_PLAN.md §§5, 10.76 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/DESIGN_SYSTEM_APP.md §14.23 */
import { useEffect } from 'react';

/** The card, window or panel that holds the button which opened a dialog. */
export function dialogOwner(opener: Element | null): HTMLElement | null {
  return (
    opener?.closest<HTMLElement>('article[data-plan]') ??
    opener?.closest<HTMLElement>('[role=dialog]') ??
    opener?.closest<HTMLElement>('section') ??
    null
  );
}

/**
 * A payment can replace or disable the button that opened its dialog. Focus
 * then goes back to the same card, or to the current entry of the same panel.
 * Call this before the hook that moves focus into the dialog.
 */
export function useOwnerFocus() {
  useEffect(() => {
    const owner = dialogOwner(document.activeElement);
    return () => {
      if (!owner) return;
      queueMicrotask(() => {
        if (!owner.isConnected || document.activeElement !== document.body) return;
        const next = owner.matches('article')
          ? owner
          : (owner.querySelector<HTMLElement>('button[aria-pressed=true]:not([disabled])') ??
            owner.querySelector<HTMLElement>('button:not([disabled])'));
        next?.focus({ preventScroll: true });
      });
    };
  }, []);
}
