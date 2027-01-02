/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/ASSET_PIPELINE.md §10.15 */
import * as T from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closePicture, loadPicture, readyForCard } from './decodedPicture';

const agents = {
  chrome: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  firefox: 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0',
  oldFirefox: 'Mozilla/5.0 (X11; Linux x86_64; rv:91.0) Gecko/20100101 Firefox/91.0',
  safari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  oldSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 12_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Safari/605.1.15',
};
const bitmap = { width: 4, height: 4, close: vi.fn() };
function browser(agent: string) {
  const decode = vi.fn(async () => bitmap);
  vi.stubGlobal('navigator', { userAgent: agent });
  vi.stubGlobal('createImageBitmap', decode);
  return decode;
}
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('decoded pictures', () => {
  it.each(['chrome', 'firefox', 'safari'] as const)('hands the card a picture that is already upright, in %s', async (name) => {
    const decode = browser(agents[name]), page = new T.Texture({ width: 4, height: 4 } as never), ready = await readyForCard(page);
    expect(decode).toHaveBeenCalledWith(page.image, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    expect(ready.image).toBe(bitmap);
    expect(ready.flipY).toBe(false);
    expect(ready.version).toBeGreaterThan(0);
  });
  it.each(['oldFirefox', 'oldSafari'] as const)('leaves the picture to the page in %s, which would turn or tint it', async (name) => {
    const decode = browser(agents[name]), page = new T.Texture(), load = vi.spyOn(T.TextureLoader.prototype, 'loadAsync').mockResolvedValue(page);
    expect(await readyForCard(page)).toBe(page);
    expect(await loadPicture('/generated/plating.webp')).toBe(page);
    expect(load).toHaveBeenCalledWith('/generated/plating.webp');
    expect(decode).not.toHaveBeenCalled();
  });
  it('says when a picture does not arrive', async () => {
    browser(agents.chrome);
    vi.spyOn(T.ImageBitmapLoader.prototype, 'loadAsync').mockRejectedValue(new Error('404'));
    await expect(loadPicture('/generated/none.webp')).rejects.toThrow('404');
  });
  it('frees the decoded copy, and accepts a picture without one', () => {
    closePicture(new T.Texture(bitmap as never));
    expect(bitmap.close).toHaveBeenCalled();
    expect(() => closePicture(new T.Texture())).not.toThrow();
  });
});
