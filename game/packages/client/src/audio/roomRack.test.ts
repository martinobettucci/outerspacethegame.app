/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-78 | docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §§8.3, 13 */
/** @verifies docs/BACKLOG.md#O1-78 | docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §§8.3, 13 | docs/ASSET_PIPELINE.md §10.17 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { ROOM_FILES, ROOM_HIT_VOICES, ROOM_HITS, fileSources } from '@atg/shared';
import { AudioManager } from './audioManager';
import { CueBag } from './cueBag';
import { RoomRack, shipped } from './roomRack';
import { SoundLibrary } from './soundLibrary';

const full = { pan: 0, level: 1, ceiling: 20_000 };
function device(ready: (f: string) => boolean = () => true) {
  const param = () => ({ value: 0, setTargetAtTime: vi.fn() });
  const node = () => ({ connect: (to: AudioNode) => to, disconnect: vi.fn(), gain: param(), pan: param(), frequency: param(), Q: param() });
  const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; onended?: () => void }[] = [], sides: ReturnType<typeof node>[] = [], veils: ReturnType<typeof node>[] = [], trims: ReturnType<typeof node>[] = [];
  const keep = <X>(list: X[], x: X) => { list.push(x); return x; };
  const ctx = {
    currentTime: 1, state: 'running', sampleRate: 48_000,
    createGain: () => keep(trims, node()), createBiquadFilter: () => keep(veils, node()), createStereoPanner: () => keep(sides, node()),
    createBufferSource: () => keep(sources, { ...node(), buffer: null, playbackRate: param(), start: vi.fn(), stop: vi.fn() } as never),
  };
  const read = vi.fn(async (_: string[]) => ({ duration: 0.3 }) as AudioBuffer | null);
  return { ctx, read, sources, sides, veils, trims, rack: new RoomRack(ctx as unknown as AudioContext, node() as unknown as AudioNode, { read }, new CueBag(3), ready) };
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('short sounds of a room', () => {
  it('plays a take on its side, at its level, behind its veil', async () => {
    const d = device();
    await d.rack.play('step', { pan: -0.6, level: 0.5, ceiling: 1500 });
    expect(d.read.mock.calls[0]![0][0]).toMatch(/^\/audio\/room\/step-\d\.ogg$/);
    expect(d.sources[0]!.start).toHaveBeenCalledOnce();
    expect(d.sides[0]!.pan.value).toBe(-0.6);
    expect(d.veils[0]!.frequency.value).toBe(1500);
    expect(d.trims[0]!.gain.value).toBeLessThanOrEqual(ROOM_HITS.step.gain * 0.5);
    expect(d.trims[0]!.gain.value).toBeGreaterThan(ROOM_HITS.step.gain * 0.3);
  });
  it('holds its limit of voices and the least time between two', async () => {
    const d = device();
    for (let i = 0; i < 20; i++) { await d.rack.play('step', full); d.ctx.currentTime += 0.1; }
    expect(d.sources).toHaveLength(ROOM_HIT_VOICES);
    d.sources[0]!.onended!();
    await d.rack.play('step', full);
    await d.rack.play('step', full);
    expect(d.sources).toHaveLength(ROOM_HIT_VOICES + 1);
  });
  it('uses the takes that exist, and asks for no file that does not', async () => {
    const d = device((f) => f === 'room/step-2');
    d.rack.prime(['step']);
    for (let i = 0; i < 4; i++) { await d.rack.play('step', full); await d.rack.play('tread', full); d.ctx.currentTime += 1; }
    expect(new Set(d.read.mock.calls.map(([p]) => p[0]))).toEqual(new Set(['/audio/room/step-2.ogg']));
    expect(d.sources).toHaveLength(4);
  });
  it('drops a sound that is read too late or after leaving, and fades the others', async () => {
    const d = device();
    let give: (b: AudioBuffer) => void = () => {};
    await d.rack.play('case', full);
    d.read.mockImplementationOnce(() => new Promise((ok) => { give = ok; }));
    const late = d.rack.play('pallet', full);
    d.ctx.currentTime += 0.5; give({} as AudioBuffer); await late;
    expect(d.sources).toHaveLength(1);
    d.read.mockImplementationOnce(() => new Promise((ok) => { give = ok; }));
    const left = d.rack.play('lift', full);
    d.rack.stop(); give({} as AudioBuffer); await left;
    expect(d.sources).toHaveLength(1);
    expect(d.sources[0]!.stop.mock.lastCall![0]).toBeLessThan(d.ctx.currentTime + 0.1);
  });
  it('strikes at once after long loops have pushed its recordings out of the library', async () => {
    const d = device();
    // Real library, room for one long loop only. A second reading is a new download.
    const loop = { length: 480_000, numberOfChannels: 2, sampleRate: 48_000, getChannelData: () => new Float32Array(480_000) };
    const short = { length: 24_000, numberOfChannels: 2, sampleRate: 48_000 };
    const fetched: string[] = [];
    vi.stubGlobal('fetch', async (path: string) => {
      fetched.push(path);
      return { ok: true, arrayBuffer: async () => path };
    });
    const ctx = Object.assign(d.ctx, { decodeAudioData: async (path: string) => path.includes('/tip-') ? short : loop });
    const library = new SoundLibrary(ctx as unknown as AudioContext, 4 * 1024 * 1024);
    const bus = { connect: vi.fn() } as unknown as AudioNode;
    const rack = new RoomRack(ctx as unknown as AudioContext, bus, library, new CueBag(3), () => true);
    rack.prime(['tip']);
    for (const name of ['pour', 'rolling', 'furnace']) await library.read(fileSources('machine/' + name));
    const before = fetched.length;
    await rack.play('tip', full);
    expect(fetched.length).toBe(before);
    expect(d.sources).toHaveLength(1);
    library.dispose();
  });
  it('asks again for a recording that failed', async () => {
    const d = device((f) => f === 'machine/tip-1');
    d.read.mockResolvedValueOnce(null);
    d.rack.prime(['tip']);
    await Promise.resolve(); await Promise.resolve();
    await d.rack.play('tip', full);
    expect(d.read).toHaveBeenCalledTimes(2);
    expect(d.sources).toHaveLength(1);
  });
  it('prepares only the contacts of this place and shares six slots with the room', async () => {
    const d = device();
    d.rack.prime(['tip']);
    expect(d.read.mock.calls.map(([p]) => p[0])).toEqual(ROOM_HITS.tip.files.map(file => '/audio/' + file + '.ogg'));
    for (const hit of ['plate', 'press', 'bar', 'step', 'hood', 'tip', 'seal', 'discharge', 'scale', 'tread', 'coupling', 'dip', 'hook'] as const) await d.rack.play(hit, full);
    expect(d.sources).toHaveLength(6);
  });
  it('ships both codecs for the rooms and the sky, with every room sound in the build', () => {
    const sky = [
      ...['temperate', 'cold', 'hot', 'poison'].flatMap(c => [c + '-day', c + '-night']),
      'rain', 'acid-rain', 'wind', 'snow-wind', 'sand', 'thunder-1', 'thunder-2', 'thunder-3',
    ];
    expect(new Set(ROOM_FILES).size).toBe(64);
    for (const file of [...ROOM_FILES, ...sky.map(name => 'sky/' + name)]) {
      for (const path of fileSources(file)) expect(existsSync(new URL('../../public' + path, import.meta.url)), path).toBe(true);
    }
    for (const file of ROOM_FILES) expect(shipped(file), file).toBe(true);
    expect(shipped('room/unknown')).toBe(false);
    expect(shipped('repair')).toBe(true);
    for (const hit of ['hook', 'rest', 'release'] as const) for (const path of fileSources(ROOM_HITS[hit].files[0])) expect(existsSync(new URL('../../public' + path, import.meta.url)), path).toBe(true);
  });
  it('stays silent when the sound is off', () => {
    const manager = new AudioManager({ ctxCtor: null, storage: null });
    expect(() => { manager.roomHit('step', full); manager.silenceRoom(); }).not.toThrow();
    manager.dispose();
  });
});
