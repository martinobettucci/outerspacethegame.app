/** @verifies docs/BACKLOG.md#O1-37 | docs/BACKLOG.md#O3-2 | docs/AUDIO_PLAN.md §3/8–10 | docs/BROADCAST.md §5/7 | docs/BOURSE.md §5/9 | docs/ASSET_PIPELINE.md §10.4/10.7 | docs/MANUAL_PLAN.md §10/10.1 */
import { readdirSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ALL_SELECTABLE_KEYS, AUDIO_TAKE_COUNT, EXCHANGE_CUES, RADIO_ACTORS, RADIO_KINDS,
  RELAY_IDENTS, isRadioActor, recordingSources, type ExchangeCue, type RecordedCue,
} from '@atg/shared';
import { CueBag } from './cueBag';
import { SoundLibrary } from './soundLibrary';
import { Transmissions } from './transmissions';
import { AudioManager } from './audioManager';
import { EffectRack } from './effects';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const spoken = { family: 'radio', actor: 'probe', kind: 'accept' } as const;
const ident = { family: 'relay', channel: 2 } as const;
const ticker = { family: 'exchange', effect: 'ticker' } as const;
const banks: RecordedCue[] = [
  ...RADIO_ACTORS.flatMap((actor) =>
    RADIO_KINDS.map((kind) => ({ family: 'radio', actor, kind }) as const),
  ),
  ...([1, 2, 3] as const).map((channel) => ({ family: 'relay', channel }) as const),
  ...(Object.keys(EXCHANGE_CUES) as ExchangeCue[]).map((effect) =>
    ({ family: 'exchange', effect }) as const),
];

describe('Recorded sound banks', () => {
  it('resolves all and only the paired recordings in the three new directories', () => {
    expect(RADIO_ACTORS).toEqual([...ALL_SELECTABLE_KEYS, 'probe', 'personal']);
    expect(RADIO_KINDS).toEqual(['select', 'accept']);
    expect(RELAY_IDENTS).toEqual({ 1: 'elias', 2: 'sable', 3: 'iri' });
    expect(Object.keys(EXCHANGE_CUES).sort()).toEqual(['bell', 'delivery', 'load', 'teletype', 'ticker']);
    expect(isRadioActor('telescope')).toBe(false);
    expect(AUDIO_TAKE_COUNT).toBe(3);
    const files = ['radio', 'relay', 'exchange'].flatMap((family) => {
      const prefix = '/audio/' + family + '/';
      return readdirSync(new URL('../../public' + prefix, import.meta.url)).map((f) => prefix + f);
    });
    const wanted = banks.flatMap((cue) => [0, 1, 2].flatMap((i) => recordingSources(cue, i)));
    expect(new Set(wanted).size).toBe(252);
    expect(files.sort()).toEqual(wanted.sort());
    expect(recordingSources(ident, 1)).toEqual(['/audio/relay/sable-2.ogg', '/audio/relay/sable-2.mp3']);
    expect(recordingSources(spoken, 2)[0]).toBe('/audio/radio/probe-accept-3.ogg');
    expect(recordingSources(ticker, 0)[0]).toBe('/audio/exchange/ticker-1.ogg');
  });

  it('rejects unknown roles, functions, channels, directory fragments and non-existent takes', () => {
    for (const bad of [NaN, -1, 0.1, 3]) expect(() => recordingSources(ident, bad)).toThrow(RangeError);
    for (const bad of [
      { ...spoken, actor: 'mine' }, { ...spoken, kind: 'complete' }, { ...ident, channel: 4 },
      { ...ticker, effect: '../personal' }, { ...ticker, effect: 'constructor' },
    ]) expect(() => recordingSources(bad as RecordedCue, 0)).toThrow(RangeError);
  });

  it('shuffles each bank independently without changing the speed or attack of speech', async () => {
    const { books } = device();
    vi.spyOn(books, 'read').mockResolvedValue(buffer);
    const bag = new CueBag(21);
    const previous = new Map<RecordedCue, number>();
    for (let round = 0; round < 3; round++) {
      for (const cue of banks) {
        const cycle = new Set<number>();
        for (let i = 0; i < AUDIO_TAKE_COUNT; i++) {
          const take = await books.readTake(cue, bag);
          expect(take).toBeTruthy();
          expect(take!.index).not.toBe(previous.get(cue));
          previous.set(cue, take!.index);
          cycle.add(take!.index);
          if (cue.family !== 'exchange') {
            expect(take!.rate).toBe(1);
            expect(take!.offsetMs).toBe(0);
          }
        }
        expect(cycle.size).toBe(AUDIO_TAKE_COUNT);
      }
    }
  });

  it('uses the same take for MP3 after Ogg failure and stays silent after disposal', async () => {
    const fetch = vi.fn(async (_url: string) => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
    vi.stubGlobal('fetch', fetch);
    const { books, ctx, bag } = device();
    ctx.decodeAudioData.mockRejectedValueOnce(Error('unsupported codec'));
    const take = await books.readTake(spoken, bag);
    expect(take!.buffer).toBe(buffer);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(recordingSources(spoken, take!.index));
    books.dispose();
    expect(await books.readTake(ticker, bag)).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

const buffer = { duration: 1, numberOfChannels: 1, length: 48000, sampleRate: 48000 } as AudioBuffer;
function device() {
  const param = () => ({
    value: 0, setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn(),
    setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(),
  });
  const node = () => ({
    connect: (to: AudioNode) => to, disconnect: vi.fn(), gain: param(), pan: param(),
  });
  const source = () => ({
    ...node(), buffer: null, playbackRate: param(), start: vi.fn(), stop: vi.fn(),
  });
  const ctx = {
    currentTime: 0, state: 'running', sampleRate: 48000, destination: node(),
    createGain: node, createStereoPanner: vi.fn(node), createBufferSource: vi.fn(source),
    createBuffer: () => buffer, createChannelSplitter: node, createAnalyser: node,
    createDynamicsCompressor: () => ({
      ...node(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(),
    }),
    addEventListener: vi.fn(), removeEventListener: vi.fn(), close: vi.fn(),
    decodeAudioData: vi.fn(async () => buffer),
  };
  const host = ctx as unknown as AudioContext;
  const books = new SoundLibrary(host);
  const bag = new CueBag(42);
  const duck = vi.fn();
  const rack = new Transmissions(host, node() as unknown as GainNode, books, bag, duck);
  return { ctx, books, bag, rack, duck };
}

describe('One spoken foreground', () => {
  it('keeps the most recent receipt, blocks tuning and clicks, and clamps pan', async () => {
    const { ctx, books, rack, duck } = device();
    const read = vi.spyOn(books, 'read').mockResolvedValue(buffer);
    const old = rack.play({ ...spoken, actor: 'cargo_s' });
    const latest = rack.play(spoken, -2);
    await rack.play(ident);
    await rack.play({ ...spoken, kind: 'select' });
    await Promise.all([old, latest]);
    expect(read).toHaveBeenCalledTimes(2);
    expect(read.mock.calls[1]![0][0]).toContain('/probe-accept-');
    expect(ctx.createBufferSource).toHaveBeenCalledOnce();
    expect(ctx.createStereoPanner.mock.results[0]!.value.pan.value).toBe(-0.35);
    expect(ctx.createBufferSource.mock.results[0]!.value.playbackRate.value).toBe(1);
    expect(duck).toHaveBeenCalledWith(1);
    ctx.currentTime = 1.05;
    await rack.play(ident);
    expect(read).toHaveBeenCalledTimes(2);
    ctx.currentTime = 1.13;
    await rack.play(ident);
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('cancels the set independently of orders, including pending decodes', async () => {
    const { books, rack, ctx } = device();
    vi.spyOn(books, 'read').mockResolvedValue(buffer);
    await rack.play(ident);
    const anchor = ctx.createBufferSource.mock.results[0]!.value;
    const order = rack.play(spoken);
    rack.stop('set');
    await order;
    expect(anchor.stop).toHaveBeenCalledOnce();
    const reply = ctx.createBufferSource.mock.results[1]!.value;
    expect(reply.start).toHaveBeenCalledOnce();
    const desk = rack.play(ticker);
    rack.stop('set');
    await desk;
    expect(reply.stop).not.toHaveBeenCalled();
    expect(ctx.createBufferSource).toHaveBeenCalledTimes(2);
    rack.stop('radio');
    expect(reply.stop).toHaveBeenCalledOnce();
  });

  it('retains the audible order while a newer bank fails and honours the remaining gap', async () => {
    const { ctx, books, rack, duck } = device();
    const read = vi.spyOn(books, 'read').mockResolvedValue(buffer);
    await rack.play(spoken);
    ctx.currentTime = 0.1;
    read.mockResolvedValueOnce(null);
    await rack.play({ ...spoken, actor: 'cannon' });
    ctx.currentTime = 0.75;
    await rack.play(ident);
    expect(read).toHaveBeenCalledTimes(2);
    expect(duck).toHaveBeenCalledOnce();
    expect(ctx.createBufferSource.mock.results[0]!.value.stop).not.toHaveBeenCalled();
    ctx.currentTime = 1.14;
    await rack.play(ident);
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('fades a retuned ident before the next speaker and releases ducking on close', async () => {
    const { ctx, books, rack, duck } = device();
    vi.spyOn(books, 'read').mockResolvedValue(buffer);
    await rack.play(ident);
    ctx.currentTime = 0.22;
    rack.stop('set');
    expect(duck).toHaveBeenLastCalledWith(0);
    await rack.play({ family: 'relay', channel: 3 });
    const [old, next] = ctx.createBufferSource.mock.results.map((r) => r.value);
    expect(next.start.mock.calls[0][0]).toBeGreaterThan(old.stop.mock.calls[0][0]);
    old.onended();
    rack.stop('set');
    expect(next.stop).toHaveBeenCalledOnce();
    expect(duck).toHaveBeenLastCalledWith(0);
  });

  it('keeps only the latest of a burst of out-of-order decodes and drops a suspended result', async () => {
    const { ctx, books, rack } = device();
    const finish: ((value: AudioBuffer) => void)[] = [];
    vi.spyOn(books, 'read').mockImplementation(() => new Promise((resolve) => finish.push(resolve)));
    const loads = [rack.play(spoken), rack.play({ ...spoken, actor: 'tank_ground' }), rack.play(spoken)];
    const latest = { ...buffer, duration: 1.3 } as AudioBuffer;
    finish[2]!(latest);
    finish[1]!(buffer);
    finish[0]!(buffer);
    await Promise.all(loads);
    expect(ctx.createBufferSource).toHaveBeenCalledOnce();
    expect(ctx.createBufferSource.mock.results[0]!.value.buffer).toBe(latest);
    const paused = rack.play(ticker);
    ctx.state = 'suspended';
    finish[3]!(buffer);
    await paused;
    expect(ctx.createBufferSource).toHaveBeenCalledOnce();
  });

  it('bounds Exchange retriggers, drops late takes, and never starts after mute or suspension', async () => {
    const { ctx, books, rack, duck } = device();
    const read = vi.spyOn(books, 'read').mockResolvedValue(buffer);
    await rack.play(ticker);
    await rack.play(ticker);
    expect(read).toHaveBeenCalledOnce();
    expect(duck).not.toHaveBeenCalled();
    const late = rack.play(spoken);
    ctx.currentTime += 0.56;
    await late;
    const muted = rack.play(ident);
    rack.stop();
    await muted;
    ctx.state = 'suspended';
    await rack.play(spoken);
    expect(ctx.createBufferSource).toHaveBeenCalledOnce();
    expect(read).toHaveBeenCalledTimes(3);
  });
});

describe('Bridge controls', () => {
  it('can open on the first keyboard gesture and invalidates a deferred resume on close', async () => {
    const { ctx } = device();
    const read = vi.spyOn(SoundLibrary.prototype, 'read').mockResolvedValue(buffer);
    vi.spyOn(EffectRack.prototype, 'prime').mockResolvedValue();
    vi.spyOn(EffectRack.prototype, 'play').mockResolvedValue();
    const manager = new AudioManager({
      ctxCtor: function () { return ctx; } as unknown as typeof AudioContext, storage: null,
    });
    ctx.state = 'suspended';
    let resume!: () => void;
    Object.assign(ctx, { resume: () => new Promise<void>((done) => {
      resume = () => { ctx.state = 'running'; done(); };
    }) });
    manager.tune('power', 3);
    manager.tune(null);
    resume();
    await Promise.resolve();
    await Promise.resolve();
    expect(read).not.toHaveBeenCalled();
    ctx.state = 'suspended';
    manager.tune('power', 2);
    resume();
    await Promise.resolve();
    await Promise.resolve();
    expect(read.mock.calls[0]![0][0]).toContain('/relay/sable-');
    manager.dispose();
  });

  it('keeps physical selectors, honours explicit tuning and clears permission to sound the desk', async () => {
    const { ctx } = device();
    const read = vi.spyOn(SoundLibrary.prototype, 'read').mockResolvedValue(buffer);
    vi.spyOn(EffectRack.prototype, 'prime').mockResolvedValue();
    vi.spyOn(EffectRack.prototype, 'play').mockResolvedValue();
    const manager = new AudioManager({
      ctxCtor: function () { return ctx; } as unknown as typeof AudioContext, storage: null,
    });
    const urls = () => read.mock.calls.map(([pair]) => pair[0]!);
    manager.playSelection('cannon');
    await manager.resume();
    expect(manager.snapshot().ready).toBe(true);
    expect(urls()).toEqual([]);
    manager.setOption('responses', false);
    manager.playSelection('cannon');
    manager.acknowledge({ actor: 'probe' });
    expect(urls()).toEqual(['/audio/select/cannon.ogg']);
    manager.setOption('responses', true);
    manager.playEffect('survey');
    manager.playEffect('sovereign');
    manager.acknowledge({ actor: 'personal' });
    expect(urls().some((u) => u.includes('probe-select-'))).toBe(true);
    expect(urls().some((u) => u.includes('personal-accept-'))).toBe(true);
    manager.exchange('delivery');
    expect(urls().some((u) => u.includes('/exchange/'))).toBe(false);
    ctx.currentTime = 2;
    manager.tune('power', 1);
    expect(urls().at(-1)).toContain('/relay/elias-');
    manager.tune('detent', 4);
    expect(urls().at(-1)).toContain('/exchange/ticker-');
    manager.exchange('load');
    expect(urls().at(-1)).toContain('/exchange/load-');
    manager.tune(null);
    const count = urls().length;
    manager.exchange('delivery');
    manager.setMuted(true);
    manager.tune('power', 2);
    manager.setMuted(false);
    manager.setBusVolume('sfx', 0);
    manager.tune('detent', 3);
    manager.setBusVolume('sfx', 1);
    manager.playEffect('reject');
    manager.acknowledge({ actor: 'probe' });
    manager.dispose();
    await Promise.resolve();
    await Promise.resolve();
    expect(urls()).toHaveLength(count);
    expect(ctx.createBufferSource).not.toHaveBeenCalled();
  });
});
