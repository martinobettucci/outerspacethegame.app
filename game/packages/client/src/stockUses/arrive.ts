/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 | docs/MANUAL_PLAN.md §10.177 */
/** The one way a use arrives: wait for its place, open it, hand it the keyboard.
 * A place names itself with data-use-target and its order key with data-use-key.
 * Nothing is pressed. */

import { unfold } from '../components/panel/unfold';

const STEP_MS = 80;
/** A screen reads its world first: about eight seconds. */
const TRIES = 100;
/** A key that waits for its own reading gets this long before its block takes the keyboard. */
const PATIENCE = 12;

export function arriveAt(mark: string) {
  let tries = TRIES, patience = PATIENCE;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
    tries = 0;
    document.removeEventListener('pointerdown', stop, true);
    document.removeEventListener('keydown', stop, true);
  };
  const look = () => {
    const block = document.querySelector<HTMLElement>('[data-use-target="' + mark + '"]');
    if (block) {
      unfold(block);
      if (!block.closest('[hidden]')) {
        const key = block.matches('[data-use-key]:not(:disabled)') ? block
          : block.querySelector<HTMLElement>('[data-use-key]:not(:disabled)');
        const waits = !key && (block.hasAttribute('data-use-key') || !!block.querySelector('[data-use-key]'));
        if (!waits || --patience <= 0) {
          const hold = key ?? block;
          if (!key) block.setAttribute('tabindex', '-1');
          stop();
          hold.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
          hold.focus({ preventScroll: true });
          return;
        }
      }
    }
    if (--tries > 0) timer = setTimeout(look, STEP_MS);
    else stop();
  };
  // A player who acts keeps the keyboard.
  document.addEventListener('pointerdown', stop, true);
  document.addEventListener('keydown', stop, true);
  timer = setTimeout(look, STEP_MS);
  return stop;
}
