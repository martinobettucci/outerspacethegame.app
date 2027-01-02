/** @spec docs/BACKLOG.md#O1 | docs/DAT.md §14.114 */
import { WebGLRenderer, type WebGLRendererParameters } from 'three';

/**
 * The one place where the game makes a renderer. Reading the report of a shader
 * program makes the page wait for the card, and a lost card has no report to
 * give: three.js then throws on the empty answer. The reports are read while
 * the game is written, and never once the card is lost. The card is asked at
 * each read, as the loss can reach the program before its event does.
 */
export function createRenderer(parameters?: WebGLRendererParameters): WebGLRenderer {
  const renderer = new WebGLRenderer(parameters);
  Object.defineProperty(renderer.debug, 'checkShaderErrors', {
    enumerable: true,
    get: () => import.meta.env.DEV && !renderer.getContext().isContextLost(),
  });
  return renderer;
}
