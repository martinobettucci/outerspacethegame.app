/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/ASSET_PIPELINE.md §10.15 */
import * as T from 'three';

/** Older browsers turn or tint a decoded picture on their own. */
function trusted() {
  if (typeof createImageBitmap === 'undefined') return false;
  const agent = navigator.userAgent, safari = /^((?!chrome|android).)*safari/i.test(agent);
  const version = Number((safari ? /Version\/(\d+)/ : /Firefox\/(\d+)/).exec(agent)?.[1] ?? Infinity);
  return version >= (safari ? 17 : 98);
}
const upright = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const;
function decoded(image: ImageBitmap) {
  const texture = new T.Texture(image);
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}
let decoder: T.ImageBitmapLoader | undefined;
/** A picture of `public/`, decoded away from the main thread and already upright
 * for the card. The browser would otherwise decode it while the card waits. */
export async function loadPicture(address: string): Promise<T.Texture> {
  if (!trusted()) return new T.TextureLoader().loadAsync(address);
  decoder ??= new T.ImageBitmapLoader().setOptions(upright);
  return decoded(await decoder.loadAsync(address));
}
/** The same for a picture that the page already read: handing over an image element holds the page three times longer. */
export async function readyForCard(texture: T.Texture): Promise<T.Texture> {
  if (!trusted()) return texture;
  return decoded(await createImageBitmap(texture.image as HTMLImageElement, upright));
}
/** Frees the decoded copy at once instead of waiting for the browser to notice. */
export function closePicture(texture: T.Texture) { (texture.image as { close?: () => void } | null)?.close?.(); }
