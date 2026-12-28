/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
import { afterEach, expect, it, vi } from 'vitest';
import { type SkyPicture, type SkyWorld } from '@atg/shared';
import { SkyPlayer } from './skyPlayer';
import { SoundLibrary } from './soundLibrary';
import { receiveSkies } from '../scenes/three/sky/skyClock';

const site: SkyWorld = { id: 'shore', climate: 'temperate', artificial: false };
function show(height: number, parts: SkyPicture['parts'] = []) {
  receiveSkies(null);
  receiveSkies({ atMs: Date.now(), skies: { shore: {
    sun: { x: 0, y: height, height, z: 0 }, parts, hour: 12, weather: parts[0]?.weather ?? 'clear',
    wind: { heading: 0, speed: 0 }, ground: { wet: 0, snow: 0 },
  } } });
}
function rig() {
  vi.useFakeTimers();
  const node = () => ({ connect: vi.fn((next: AudioNode) => next), disconnect: vi.fn() });
  const speaker = () => ({ ...node(), start: vi.fn(), stop: vi.fn(), loop: false, onended: () => {} });
  const sources: ReturnType<typeof speaker>[] = [];
  const bus = node() as unknown as AudioNode;
  const gain = () => ({ ...node(), gain: { value: 0, setTargetAtTime: vi.fn() } });
  const ctx = { currentTime: 1, state: 'running', createGain: vi.fn(gain),
    createBufferSource: () => { const s = speaker(); sources.push(s); return s; } };
  const read = vi.fn(async (_: string[]): Promise<AudioBuffer | null> => ({ duration: 14 }) as AudioBuffer);
  const release = vi.fn();
  const player = new SkyPlayer(ctx as unknown as AudioContext, bus, { read, release });
  return { player, sources, ctx, read, release, bus };
}
afterEach(() => { receiveSkies(null); vi.useRealTimers(); vi.unstubAllGlobals(); });
const pass = (ms = 250) => vi.advanceTimersByTimeAsync(ms);

it('loads only the four crossing voices, preserves phase and frees each one after fading', async () => {
  const { player, read, release, sources, ctx, bus } = rig();
  show(1);
  player.listen(site, 0);
  await pass();
  expect(read).toHaveBeenCalledTimes(1);
  show(0, [{ weather: 'wind', strength: 0.4 }, { weather: 'rain', strength: 0.6 }]);
  await pass();
  player.listen(site, 2);
  await pass();
  expect(read).toHaveBeenCalledTimes(4);
  expect(sources).toHaveLength(4);
  for (const s of sources) expect(s.start).toHaveBeenCalledOnce();
  for (const g of ctx.createGain.mock.results) expect(g.value.connect).toHaveBeenCalledWith(bus);
  show(-1);
  await pass();
  expect(release).not.toHaveBeenCalled();
  await pass(1000);
  expect(release).toHaveBeenCalledTimes(3);
  player.listen(null, 0);
  await pass(1000);
  expect(release).toHaveBeenCalledTimes(4);
  for (const s of sources) expect(s.disconnect).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it('cancels pending loads and cannot resurrect the last planet on mute or after a change of view', async () => {
  const { player, read, release, sources } = rig();
  let resolve!: (buffer: AudioBuffer) => void;
  read.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  show(1);
  player.listen(site, 0);
  player.listen(null, 0, true);
  resolve({} as AudioBuffer);
  await pass(500);
  expect(release).toHaveBeenCalledOnce();
  expect(sources).toHaveLength(0);
  player.listen({ ...site, artificial: true }, 0);
  await pass();
  expect(read).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it('keeps the old climate on a missing pair and never retries on every tick', async () => {
  const { player, read, sources } = rig();
  read.mockImplementation(async paths => paths[0]?.includes('environment') ? {} as AudioBuffer : null);
  show(1, [{ weather: 'wind', strength: 1 }]);
  player.listen(site, 0);
  await pass(3000);
  expect(read.mock.calls.map(([p]) => p[0])).toEqual(['/audio/sky/temperate-day.ogg', '/audio/sky/wind.ogg', '/audio/environment/temperate.ogg']);
  expect(sources).toHaveLength(1);
  player.listen(null, 0, true);
});

it('plays only a witnessed strike, once, after the flash and releases its tail', async () => {
  const { player, read, release, sources } = rig();
  show(-1, [{ weather: 'thunderstorm', strength: 1 }]);
  player.listen(site, 0);
  await pass();
  expect(read).toHaveBeenCalledTimes(2);
  player.flash('other', 100, 1);
  player.flash(site.id, 100, 1);
  player.flash(site.id, 100, 1);
  await pass();
  expect(read).toHaveBeenCalledTimes(3);
  const roll = sources[2]!;
  expect(roll.loop).toBe(false);
  expect(roll.start.mock.calls[0]![0]).toBeGreaterThan(1);
  roll.onended();
  expect(release).toHaveBeenCalledOnce();
  player.listen(null, 0, true);
  player.flash(site.id, 5000, 1);
  await pass(5000);
  expect(read).toHaveBeenCalledTimes(3);
  expect(release).toHaveBeenCalledTimes(3);
});

it('removes sky pages from the common cache and cancels both active and queued requests', async () => {
  const request = vi.fn((_path: string, { signal }: RequestInit) => new Promise<Response>((_, reject) =>
    signal!.addEventListener('abort', () => reject(Error('gone')))));
  vi.stubGlobal('fetch', request);
  const books = new SoundLibrary({ currentTime: 1 } as AudioContext);
  const paths = ['rain', 'wind', 'hot-day', 'hot-night', 'sand'].map(file => ['/audio/sky/' + file + '.ogg']);
  const pending = paths.map(p => books.read(p));
  expect(request).toHaveBeenCalledTimes(4);
  for (const p of paths) books.release(p);
  expect(await Promise.all(pending)).toEqual(paths.map(() => null));
  expect(request).toHaveBeenCalledTimes(4);
  const again = books.read(paths[0]!);
  expect(request).toHaveBeenCalledTimes(5);
  books.dispose();
  expect(await again).toBeNull();
});

it('reverses a fade without allocating twice and cancels scheduled rolls at the door', async () => {
  const { player, sources, read, release } = rig();
  show(1);
  player.listen(site, 0);
  await pass();
  show(-1);
  await pass();
  show(1);
  await pass(1000);
  expect(read).toHaveBeenCalledTimes(2);
  expect(sources[0]!.stop).not.toHaveBeenCalled();
  expect(release).toHaveBeenCalledOnce();
  player.flash(site.id, 100, 1);
  player.flash(site.id, 5000, 1);
  player.flash(site.id, 10000, 1);
  await pass(10);
  expect(sources.filter(s => !s.loop)).toHaveLength(2);
  player.listen(null, 0);
  for (const s of sources.filter(s => !s.loop)) expect(s.stop).toHaveBeenCalledOnce();
  await pass(1000);
  expect(vi.getTimerCount()).toBe(0);
});
