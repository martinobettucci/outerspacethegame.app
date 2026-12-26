/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 */
import { describe, expect, it, vi } from 'vitest';
import { freshAddress, loadScene } from './scene';

const lost = new TypeError('Failed to fetch dynamically imported module: https://atg.example/assets/stage-B_Oz.js');

describe('loading of a room', () => {
  it('asks for a lost module at a new address', () => {
    expect(freshAddress(lost, 7)).toBe('https://atg.example/assets/stage-B_Oz.js?again=7');
    expect(freshAddress(new Error('error loading dynamically imported module: http://localhost:5173/src/stage.ts?t=4'), 8)).toBe('http://localhost:5173/src/stage.ts?t=4&again=8');
    expect(freshAddress(new Error('Importing a module script failed.'), 9)).toBeNull();
  });
  it('gets the room after a loss that the browser remembers', async () => {
    const again = vi.fn(async () => 'room');
    await expect(loadScene(() => Promise.reject(lost), again)).resolves.toBe('room');
    expect(again).toHaveBeenCalledTimes(1);
  });
  it('reports the first loss when there is no address, and the second when there is one', async () => {
    const silent = new Error('Importing a module script failed.'), offline = new Error('offline');
    await expect(loadScene(() => Promise.reject(silent), async () => 'room')).rejects.toBe(silent);
    await expect(loadScene(() => Promise.reject(lost), () => Promise.reject(offline))).rejects.toBe(offline);
  });
});
