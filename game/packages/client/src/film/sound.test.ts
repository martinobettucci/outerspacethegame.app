/** @spec docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
/** @verifies docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
import { expect, it, vi } from 'vitest';
import { AudioManager } from '../audio/audioManager';

it('follows master and mute without saving a film preference or losing the game mix', () => {
  const manager = new AudioManager({ ctxCtor: null, storage: null });
  const video = { volume: 1 } as HTMLVideoElement;
  const game = { gain: { value: 1 } };
  Object.assign(manager, { game });
  const before = manager.getPrefs();
  const leave = manager.filmSound(video);
  expect(game.gain.value).toBe(0);
  expect(video.volume).toBe(before.master);
  expect(manager.getPrefs()).toEqual(before);
  manager.setBusVolume('master', 0.26);
  expect(video.volume).toBeCloseTo(0.26);
  manager.setMuted(true);
  expect(video.volume).toBe(0);
  leave();
  expect(game.gain.value).toBe(1);
  manager.setMuted(false);
  expect(video.volume).toBe(0);
});

it('connects once to the real master across the development remount and disconnects on exit', () => {
  const manager = new AudioManager({ ctxCtor: null, storage: null });
  const source = { connect: vi.fn(), disconnect: vi.fn() };
  const ctx = { createMediaElementSource: vi.fn(() => source), state: 'running' };
  const master = {}, video = {} as HTMLVideoElement;
  Object.assign(manager, { ctx, master });
  manager.filmSound(video)();
  manager.filmSound(video)();
  expect(ctx.createMediaElementSource).toHaveBeenCalledOnce();
  expect(source.connect).toHaveBeenCalledWith(master);
  expect(source.disconnect).toHaveBeenCalledTimes(2);
});
