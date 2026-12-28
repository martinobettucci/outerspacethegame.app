/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fileSources, machineSources } from '@atg/shared';
import { SoundLibrary } from './soundLibrary';
import { ResponseRack } from './responses';
import { CueBag } from './cueBag';
import { Score } from './score';
import { PassagePlayer } from './passagePlayer';
import { ActionState } from './listeningDesk';
import { call } from '../api';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
const turn = async () => {
  for (let i = 0; i < 16; i++) await Promise.resolve();
};
const data = { length: 48000 * 24, duration: 24, sampleRate: 48000, numberOfChannels: 1 } as AudioBuffer;
const read = (value: AudioBuffer | null) =>
  ({ read: vi.fn(async () => value) }) as unknown as SoundLibrary;
function pending<T>() {
  let give!: (v: T) => void;
  const then = new Promise<T>((resolve) => {
    give = resolve;
  });
  return { then, give };
}
function device() {
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
    setTargetAtTime: vi.fn(),
  });
  const node = () => ({ connect: (b: AudioNode) => b, disconnect: vi.fn(), pan: param(), gain: param() });
  const source = () => ({ ...node(), playbackRate: param(), start: vi.fn(), stop: vi.fn() });
  const g = node();
  const ctx = {
    currentTime: 0,
    state: 'running',
    createStereoPanner: node,
    createGain: node,
    createBufferSource: vi.fn(source),
    decodeAudioData: vi.fn(async () => data),
    createBuffer: vi.fn(() => data),
    sampleRate: 48000,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  return { host: ctx, ctx: ctx as unknown as AudioContext, bus: g as unknown as GainNode };
}
const ok = () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(16) });
describe('Decode ownership', () => {
  it('welds a running part but leaves its short contacts untouched in either codec', async () => {
    const { ctx, host } = device(), books = new SoundLibrary(ctx);
    const samples = vi.fn(() => new Float32Array(48000));
    const buffer = { ...data, duration: 1, length: 48000, getChannelData: samples } as AudioBuffer;
    host.decodeAudioData.mockResolvedValue(buffer).mockRejectedValueOnce(Error('first codec'));
    const fetch = vi.fn(async (_url: string) => ok());
    vi.stubGlobal('fetch', fetch);
    for (const name of ['machine/dip-1', 'machine/coupling-3', 'machine/tip-2', 'room/scale-1'])
      expect(await books.read(fileSources(name))).toBe(buffer);
    expect(fetch.mock.calls.slice(0, 2).map(([path]) => path)).toEqual(fileSources('machine/dip-1'));
    expect(samples).not.toHaveBeenCalled();
    expect(await books.read(machineSources('drill'))).toBe(buffer);
    expect(samples).toHaveBeenCalledOnce();
    books.dispose();
  });
  it('keeps a second working part when the first is absent or unreadable and never retries every frame', async () => {
    const { ctx, host } = device(), books = new SoundLibrary(ctx);
    const buffer = { ...data, getChannelData: () => new Float32Array(48000) } as AudioBuffer;
    const fetch = vi.fn(async (_url: string) => ok()).mockResolvedValueOnce({ ...ok(), ok: false });
    vi.stubGlobal('fetch', fetch);
    host.decodeAudioData.mockRejectedValueOnce(Error('second codec')).mockResolvedValue(buffer);
    const lost = machineSources('cable'), kept = machineSources('crusher');
    expect(await books.read(lost)).toBeNull();
    for (let frame = 0; frame < 60; frame++) expect(await books.read(lost)).toBeNull();
    expect(await books.read(kept)).toBe(buffer);
    expect(fetch.mock.calls.map(([path]) => path)).toEqual([...lost, kept[0]]);
    books.dispose();
  });
  it('decodes a pair once, falls through and evicts the least recently heard buffer', async () => {
    const { ctx } = device();
    const fetch = vi.fn(async () => ok()).mockRejectedValueOnce(Error('first codec'));
    vi.stubGlobal('fetch', fetch);
    const books = new SoundLibrary(ctx, data.length * 4 * 2);
    const load = (s: string) => books.read([s + '.ogg', s + '.mp3']);
    const one = load('a');
    expect(load('a')).toBe(one);
    expect(await one).toBe(data);
    expect(fetch).toHaveBeenCalledTimes(2);
    await load('b');
    await load('a');
    await load('c');
    await load('a');
    expect(fetch).toHaveBeenCalledTimes(4);
    await load('b');
    expect(fetch).toHaveBeenCalledTimes(5);
    books.dispose();
    expect(await load('a')).toBeNull();
  });
  it('retries unavailable codecs on a later visit only', async () => {
    const { host, ctx } = device();
    const fetch = vi.fn(async () => ({ ok: false }));
    vi.stubGlobal('fetch', fetch);
    const books = new SoundLibrary(ctx);
    for (const time of [0, 1, 3, 4.99]) {
      host.currentTime = time;
      expect(await books.read(['none', 'no'])).toBeNull();
    }
    expect(fetch).toHaveBeenCalledTimes(2);
    host.currentTime = 5.1;
    await books.read(['none', 'no']);
    expect(fetch).toHaveBeenCalledTimes(4);
    books.dispose();
  });
  it('caps concurrent requests, sheds oldest queued jobs and drains promises on shutdown', async () => {
    const p = pending<ReturnType<typeof ok>>();
    const fetch = vi.fn(() => p.then);
    vi.stubGlobal('fetch', fetch);
    const books = new SoundLibrary(device().ctx);
    const jobs = Array.from({ length: 28 }, (_, i) => books.read([String(i)]));
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(await jobs[4]).toBeNull();
    books.dispose();
    p.give(ok());
    expect((await Promise.all(jobs)).every((v) => v === null)).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(4);
  });
});
describe('Intent, not data fetching', () => {
  it('never sends an affirmative response on GET, preview, rejected POST or malformed receipt', async () => {
    const fire = vi.fn();
    vi.stubGlobal('window', { dispatchEvent: fire });
    vi.stubGlobal(
      'CustomEvent',
      class {
        constructor(
          public type: string,
          public options: unknown,
        ) {}
      },
    );
    const fetch = vi.fn(async () => ({ ok: true, json: async () => ({ ok: true }) }));
    vi.stubGlobal('fetch', fetch);
    await call('GET', '/ships/k');
    await call('POST', '/ships/k/preview');
    fetch.mockResolvedValueOnce({ ok: false, json: async () => ({ ok: false }) });
    await expect(call('POST', '/ships/k/move')).rejects.toBeTruthy();
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => {
        throw Error('broken');
      },
    });
    // A malformed receipt is an indeterminate order. Keep the parser's
    // diagnostic private and never acknowledge or replay the write.
    await expect(call('POST', '/ships/k/move')).rejects.toMatchObject({
      status: 0,
      error: 'unavailable',
      message: expect.stringMatching(/^Order unconfirmed\./),
    });
    expect(fetch).toHaveBeenCalledTimes(4);
    const orders = () => fire.mock.calls.map((x) => x[0]).filter((e) => e.type === 'atg-receipt');
    expect(orders()).toHaveLength(0);
    await call('POST', '/ships/k/move', { x: 300, y: -100 });
    expect(orders()).toHaveLength(1);
    expect(orders()[0].options.detail).toEqual({ id: 'k' });
  });
  it('reserves one lane for the latest acknowledgement, including quiet while decoding', async () => {
    const { host, ctx, bus } = device();
    const p = pending<AudioBuffer>();
    const books = { read: vi.fn(() => p.then) } as unknown as SoundLibrary;
    const duck = vi.fn();
    const rack = new ResponseRack(ctx, bus, books, new CueBag(5), duck);
    const a = rack.play('cargo_m', 'select', 0);
    const b = rack.play('cargo_l', 'accept', 0);
    await rack.play('personal', 'select', 0);
    p.give(data);
    await Promise.all([a, b]);
    expect(host.createBufferSource).toHaveBeenCalledTimes(1);
    const s = host.createBufferSource.mock.results[0]!.value;
    expect(s.start).toHaveBeenCalledTimes(1);
    expect(duck).toHaveBeenCalledOnce();
    host.currentTime = 2;
    const stale = rack.play('telescope', 'select', -0.5);
    rack.stop();
    await stale;
    expect(s.stop).toHaveBeenCalledOnce();
    expect(host.createBufferSource).toHaveBeenCalledTimes(1);
    const late = rack.play('combat_s', 'accept', 0.3);
    host.currentTime += 0.8;
    await late;
    expect(host.createBufferSource).toHaveBeenCalledTimes(1);
  });
  it('gives a live attack precedence over trade, waits for release, and releases timers', () => {
    vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout'] });
    const d = new ActionState(() => {});
    const desk = {};
    d.visible(desk, 'trade');
    vi.advanceTimersByTime(800);
    expect(d.now.mood).toBe('trade');
    d.pulse('battle');
    expect(d.now.mood).toBe('battle');
    vi.advanceTimersByTime(10001);
    expect(d.now.mood).toBe('release');
    vi.advanceTimersByTime(13001);
    expect(d.now.mood).toBe('trade');
    d.visible(desk, null);
    d.pulse('reset');
    expect(d.now.mood).toBe('idle');
    d.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });
});
describe('Recorded passages', () => {
  it('rejects stale music after an activity switch, a mute or a shutdown', async () => {
    const { ctx, bus } = device();
    const first = pending<AudioBuffer>();
    const library = read(data);
    vi.mocked(library.read).mockImplementationOnce(() => first.then);
    const go = vi.spyOn(PassagePlayer.prototype, 'transition').mockImplementation(() => {});
    const halt = vi.spyOn(PassagePlayer.prototype, 'stop');
    const music = new Score(ctx, bus, library, new CueBag(42), vi.fn());
    music.update({ mood: 'trade', energy: 0.4, nextMs: null }, true);
    music.update({ mood: 'battle', energy: 0.9, nextMs: null }, true);
    await turn();
    expect(go).toHaveBeenCalledOnce();
    expect(go.mock.calls[0]![0]).toBe(2);
    first.give(data);
    await turn();
    expect(go).toHaveBeenCalledOnce();
    music.update({ mood: 'work', energy: 0.4, nextMs: null }, true);
    music.update({ mood: 'work', energy: 0.4, nextMs: null }, false);
    await turn();
    expect(go).toHaveBeenCalledOnce();
    expect(halt).toHaveBeenCalled();
    music.update({ mood: 'battle', energy: 0.6, nextMs: null }, true);
    music.dispose();
    await turn();
    expect(go).toHaveBeenCalledOnce();
  });
  it('recovers the underlying atmosphere after exhausting all takes', async () => {
    const { ctx, bus } = device();
    const library = read(null);
    const bed = vi.fn();
    const music = new Score(ctx, bus, library, new CueBag(42), bed);
    music.update({ mood: 'work', energy: 0.6, nextMs: null }, true);
    await turn();
    expect(new Set(vi.mocked(library.read).mock.calls.map(([p]) => p[0])).size).toBe(3);
    expect(bed).toHaveBeenCalledWith(1, 0.7);
    music.dispose();
  });
});
