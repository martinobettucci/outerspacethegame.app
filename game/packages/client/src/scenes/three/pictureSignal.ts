/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 | CLAUDE.md §21 */
/** The player's picture preference. Separate from the renderer so that a page
 * without any 3D surface, such as the login form, does not load three.js. */
const key = 'atg.picture.direct';
export function directSignal() {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}
export function changeSignal(direct: boolean) {
  try {
    localStorage.setItem(key, direct ? '1' : '0');
  } catch {
    /* ephemeral preference */
  }
  document.documentElement.dataset.picture = direct ? 'direct' : 'crt';
  window.dispatchEvent(new CustomEvent<boolean>('atg-picture', { detail: direct }));
}

/** Acquisition is defined in the live display's monotonic clock only.
 * A recording or a still can seek across zero without tuning the receiver again. */
export function acquisitionLoss(now: number, acquired: number, fixed: boolean) {
  const age = now - acquired;
  return !fixed && now > 0 && age >= 0 && age < 440 ? 1 - age / 440 : 0;
}
