/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { motionSignal } from '../access/motionSignal';
/** @spec docs/BACKLOG.md#O1-31 | docs/GAME_BOOK.md §3/17 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
export function filmLoop(draw: (time: number, still: boolean) => void, period: number) {
  const quiet = motionSignal();
  let last = -Infinity,
    frame = 0,
    start = performance.now();
  function screen(now: number) {
    if (now - last >= period || quiet.matches) {
      draw((now - start) / 1000, quiet.matches);
      last = now;
    }
    if (!quiet.matches) frame = requestAnimationFrame(screen);
  }
  function resume() {
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    start = performance.now();
    last = -Infinity;
    screen(start);
  }
  resume();
  document.addEventListener('visibilitychange', resume);
  quiet.addEventListener('change', resume);
  return () => {
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', resume);
    quiet.removeEventListener('change', resume);
  };
}
