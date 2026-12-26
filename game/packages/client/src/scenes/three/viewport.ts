/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
import type { WebGLRenderer } from 'three';

/**
 * A React canvas can be mounted a second time before its first cleanup
 * finishes (StrictMode or an effect restart). A WebGL renderer's dispose
 * frees its own objects, but the browser counts the canvas context until
 * it is explicitly lost or reclaimed. Let a synchronous handoff claim it.
 */
const current = new WeakMap<HTMLCanvasElement, WebGLRenderer>();

export function ownViewport(renderer: WebGLRenderer) {
  const canvas = renderer.domElement;
  current.set(canvas, renderer);
  let live = true;
  return () => {
    if (!live) return;
    live = false;
    renderer.dispose();
    queueMicrotask(() => {
      if (current.get(canvas) !== renderer) return;
      current.delete(canvas);
      renderer.forceContextLoss();
    });
  };
}
