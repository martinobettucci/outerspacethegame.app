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
