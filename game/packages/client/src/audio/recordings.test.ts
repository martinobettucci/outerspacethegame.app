/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 | docs/BACKLOG.md#O1-37 | docs/BACKLOG.md#O3-2 | docs/AUDIO_PLAN.md §3/8–10 | docs/BROADCAST.md §5/7 | docs/BOURSE.md §5/9 | docs/ASSET_PIPELINE.md §10.4/10.7 | docs/MANUAL_PLAN.md §10/10.1 */
import { receiveSkies } from '../scenes/three/sky/skyClock';
import { readdirSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ALL_SELECTABLE_KEYS, AUDIO_TAKE_COUNT, EXCHANGE_CUES, GENDERS, NPC_ROLES, PEOPLES, RADIO_ACTORS, RADIO_KINDS,
  RELAY_IDENTS, VOICE_LANGUAGES, isRadioActor, recordingSources, type ExchangeCue, type RecordedCue,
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

const spoken = {
  family: 'radio', speaker: 'probe', voice: null, language: 'en', occasion: 'accept',
} as const;
const aboard = { people: 'vess', gender: 'she' } as const;
const hull = { ...spoken, speaker: 'cargo_s', voice: aboard } as const;
const ident = { family: 'relay', channel: 2, language: 'en' } as const;
const ticker = { family: 'exchange', effect: 'ticker' } as const;
const holders = PEOPLES.flatMap((people) => GENDERS.map((gender) => ({ people, gender })));
/** Every bank of the series: the crewed speakers for each holder, the two links once. */
const radio: RecordedCue[] = VOICE_LANGUAGES.flatMap((language) => [
  ...RADIO_ACTORS.flatMap((speaker) =>
    (speaker === 'probe' || speaker === 'personal' ? [null] : holders).flatMap((voice) =>
      RADIO_KINDS.map((occasion) => ({ family: 'radio', speaker, voice, language, occasion }) as const))),
  ...NPC_ROLES.flatMap((speaker) =>
    holders.map((voice) => ({ family: 'radio', speaker, voice, language, occasion: 'select' }) as const)),
]);
const idents: RecordedCue[] = VOICE_LANGUAGES.flatMap((language) =>
  ([1, 2, 3] as const).map((channel) => ({ family: 'relay', channel, language }) as const));
const desk: RecordedCue[] = (Object.keys(EXCHANGE_CUES) as ExchangeCue[]).map((effect) =>
  ({ family: 'exchange', effect }) as const);
const banks = [...radio, ...idents, ...desk];
const shipped = (families: string[]) => families.flatMap((family) => {
  const prefix = '/audio/' + family + '/';
  return readdirSync(new URL('../../public' + prefix, import.meta.url)).map((f) => prefix + f);
}).sort();
const wanted = (cues: RecordedCue[]) =>
  cues.flatMap((cue) => [0, 1, 2].flatMap((i) => recordingSources(cue, i))).sort();

describe('Recorded sound banks', () => {
  it('keeps the closed lists of speakers, presenters and desk sounds', () => {
    expect(RADIO_ACTORS).toEqual([...ALL_SELECTABLE_KEYS, 'probe', 'personal']);
    expect(RADIO_KINDS).toEqual(['select', 'accept']);
    expect(RELAY_IDENTS).toEqual({ 1: 'elias', 2: 'sable', 3: 'iri' });
    expect(Object.keys(EXCHANGE_CUES).sort()).toEqual(['bell', 'delivery', 'load', 'teletype', 'ticker']);
    expect(isRadioActor('telescope')).toBe(false);
    expect(AUDIO_TAKE_COUNT).toBe(3);
    expect(shipped(['exchange'])).toEqual(wanted(desk));
  });

  it('finds the 4,002 files of the voices and the Exchange, and no other', () => {
    expect(new Set(wanted(banks)).size).toBe(4002);
    expect(shipped(['radio', 'relay', 'exchange'])).toEqual(wanted(banks));
  });

  it('rejects unknown speakers, occasions, channels, directory fragments and non-existent takes', () => {
    for (const bad of [NaN, -1, 0.1, 3]) expect(() => recordingSources(ident, bad)).toThrow(RangeError);
    for (const bad of [
      { ...spoken, speaker: 'mine' }, { ...spoken, occasion: 'complete' }, { ...ident, channel: 4 },
      { ...ticker, effect: '../personal' }, { ...ticker, effect: 'constructor' },
    ]) expect(() => recordingSources(bad as RecordedCue, 0)).toThrow(RangeError);
  });

  it('shuffles each bank independently without changing the speed or attack of speech', async () => {
    const { books } = device();
    vi.spyOn(books, 'read').mockResolvedValue(buffer);
    const bag = new CueBag(21);
    const previous = new Map<RecordedCue, number>();
    // The bag remembers 256 banks: a sample of the series stays inside it.
    const sample = [...radio.filter((_, i) => i % 9 === 0), ...idents, ...desk];
    expect(sample.length).toBeLessThan(256);
    for (let round = 0; round < 3; round++) {
      for (const cue of sample) {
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
    const old = rack.play(hull);
    const latest = rack.play(spoken, -2);
    await rack.play(ident);
    await rack.play({ ...spoken, occasion: 'select' });
    await Promise.all([old, latest]);
    expect(read).toHaveBeenCalledTimes(2);
    expect(read.mock.calls[1]![0][0]).toContain('/probe-human-androgynous-en-accept-');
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
    rack.stop('desk');
    await desk;
    expect(reply.stop).not.toHaveBeenCalled();
    expect(ctx.createBufferSource).toHaveBeenCalledTimes(2);
    await rack.play(ticker);
    rack.stop('set');
    expect(ctx.createBufferSource).toHaveBeenCalledTimes(3);
    expect(ctx.createBufferSource.mock.results[2]!.value.stop).not.toHaveBeenCalled();
    rack.stop('radio');
    expect(reply.stop).toHaveBeenCalledOnce();
  });

  it('retains the audible order while a newer bank fails and honours the remaining gap', async () => {
    const { ctx, books, rack, duck } = device();
    const read = vi.spyOn(books, 'read').mockResolvedValue(buffer);
    await rack.play(spoken);
    ctx.currentTime = 0.1;
    read.mockResolvedValueOnce(null);
    await rack.play({ ...hull, speaker: 'cannon' });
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
    await rack.play({ family: 'relay', channel: 3, language: 'en' });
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
    const loads = [rack.play(spoken), rack.play({ ...hull, speaker: 'tank_ground' }), rack.play(spoken)];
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

describe('Sky at the desk', () => {
  it('keeps Machines independent and releases nature on mute, zero, hiding and disposal', async () => {
    const { ctx } = device();
    const page = Object.assign(new EventTarget(), { hidden: false });
    vi.stubGlobal('document', page);
    vi.spyOn(EffectRack.prototype, 'prime').mockResolvedValue();
    const read = vi.spyOn(SoundLibrary.prototype, 'read').mockResolvedValue(buffer);
    const release = vi.spyOn(SoundLibrary.prototype, 'release');
    const manager = new AudioManager({
      ctxCtor: function () { return ctx; } as unknown as typeof AudioContext, storage: null,
    });
    try {
      receiveSkies({ atMs: 1, skies: { surface: {
        hour: 12, weather: 'clear', parts: [], sun: { x: 0, y: 1, z: 0, height: 1 },
        ground: { wet: 0, snow: 0 }, wind: { speed: 0, heading: 0 },
      } } });
      manager.setSpace('hot', 'surface');
      expect(read).not.toHaveBeenCalled();
      await manager.resume();
      manager.setBusVolume('machines', 0);
      expect(read.mock.calls.map(([p]) => p[0])).toEqual(['/audio/sky/hot-day.ogg']);
      expect(release).not.toHaveBeenCalled();
      manager.setBusVolume('ambience', 0);
      expect(release).toHaveBeenCalledOnce();
      manager.setMuted(true);
      manager.setBusVolume('ambience', 0.3);
      expect(read).toHaveBeenCalledOnce();
      manager.setMuted(false);
      expect(read).toHaveBeenCalledTimes(2);
      page.hidden = true;
      page.dispatchEvent(new Event('visibilitychange'));
      manager.flash('surface', 3, 1);
      expect(release).toHaveBeenCalledTimes(2);
      expect(read).toHaveBeenCalledTimes(2);
      page.hidden = false;
      page.dispatchEvent(new Event('visibilitychange'));
      expect(read).toHaveBeenCalledTimes(3);
      manager.setBusVolume('master', 0);
      expect(release).toHaveBeenCalledTimes(3);
      manager.setBusVolume('master', 1);
      await Promise.resolve();
    } finally {
      manager.dispose();
      receiveSkies(null);
    }
    expect(release).toHaveBeenCalledTimes(4);
    page.dispatchEvent(new Event('visibilitychange'));
    expect(read).toHaveBeenCalledTimes(4);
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
    expect(read.mock.calls[0]![0][0]).toContain('/relay/sable-forged-androgynous-en-ident-');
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
    expect(urls().some((u) => u.includes('probe-human-androgynous-en-select-'))).toBe(true);
    expect(urls().some((u) => u.includes('personal-human-androgynous-en-accept-'))).toBe(true);
    manager.exchange('delivery');
    expect(urls().some((u) => u.includes('/exchange/'))).toBe(false);
    ctx.currentTime = 2;
    manager.tune('power', 1);
    expect(urls().at(-1)).toContain('/relay/elias-human-he-en-ident-');
    manager.openExchange();
    expect(urls().at(-1)).toContain('/exchange/ticker-');
    manager.exchange('load');
    expect(urls().at(-1)).toContain('/exchange/load-');
    manager.tune(null);
    manager.exchange('bell');
    expect(urls().at(-1)).toContain('/exchange/bell-');
    manager.closeExchange();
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

describe('The voice of who holds the post', () => {
  async function bridge() {
    const host = device();
    const read = vi.spyOn(SoundLibrary.prototype, 'read').mockResolvedValue(buffer);
    vi.spyOn(EffectRack.prototype, 'prime').mockResolvedValue();
    vi.spyOn(EffectRack.prototype, 'play').mockResolvedValue();
    const manager = new AudioManager({
      ctxCtor: function () { return host.ctx; } as unknown as typeof AudioContext, storage: null,
    });
    await manager.resume();
    const urls = () => read.mock.calls.map(([pair]) => pair[0]!);
    const spokenUrls = () => urls().filter((u) => u.includes('/radio/'));
    const later = () => { host.ctx.currentTime += 5; };
    const settle = () => new Promise((done) => setTimeout(done));
    return { ...host, read, manager, urls, spokenUrls, later, settle };
  }

  it('asks for the take of the holder, and keeps the machine alone without one', async () => {
    const { manager, urls, spokenUrls, later } = await bridge();
    manager.playSelection('cargo_s');
    later();
    manager.playSelection('cannon', null);
    expect(spokenUrls()).toEqual([]);
    expect(urls()).toEqual(['/audio/select/cargo_s.ogg', '/audio/select/cannon.ogg']);
    later();
    manager.playSelection('combat_m', { people: 'forged', gender: 'he' });
    expect(spokenUrls()[0]).toMatch(/^\/audio\/radio\/combat-m-forged-he-en-select-[123]\.ogg$/);
    manager.dispose();
  });

  it('keeps the voice with the actor of the cast, and never gives one to a stranger', async () => {
    const { manager, spokenUrls, later } = await bridge();
    manager.listener.register({}, new Map([
      ['mine', { actor: 'cargo_m', voice: { people: 'vess', gender: 'androgynous' } }],
      ['theirs', { actor: 'cargo_m' }],
    ]));
    manager.acknowledge({ id: 'theirs' });
    later();
    manager.acknowledge({ actor: 'cargo_m' });
    expect(spokenUrls()).toEqual([]);
    later();
    manager.acknowledge({ id: 'mine' });
    expect(spokenUrls()[0]).toContain('/cargo-m-vess-androgynous-en-accept-');
    later();
    manager.acknowledge({ id: 'a-world', actor: 'probe' });
    expect(spokenUrls()[1]).toContain('/probe-human-androgynous-en-accept-');
    manager.dispose();
  });

  it('lets a selected character answer, unless Order reply is off', async () => {
    const { manager, urls, spokenUrls, later } = await bridge();
    const person = { role: 'engineer', people: 'human', gender: 'she' } as const;
    manager.hail(person);
    expect(spokenUrls()[0]).toContain('/engineer-human-she-en-select-');
    expect(urls()).toHaveLength(1);
    later();
    manager.setOption('responses', false);
    manager.hail(person);
    manager.playSelection('cargo_s', { people: 'human', gender: 'he' });
    manager.hail({ role: 'stowaway', people: 'human', gender: 'she' });
    expect(spokenUrls()).toHaveLength(1);
    manager.dispose();
  });

  it('follows the language of the interface and cuts the line being spoken', async () => {
    const { manager, ctx, spokenUrls, urls, later, settle } = await bridge();
    manager.hail({ role: 'pilot', people: 'vess', gender: 'he' });
    await settle();
    const voice = ctx.createBufferSource.mock.results.at(-1)!.value;
    manager.setLanguage('en');
    expect(voice.stop).not.toHaveBeenCalled();
    manager.setLanguage('fr');
    expect(voice.stop).toHaveBeenCalledOnce();
    later();
    manager.hail({ role: 'pilot', people: 'vess', gender: 'he' });
    expect(spokenUrls().at(-1)).toContain('/pilot-vess-he-fr-select-');
    manager.tune('power', 3);
    expect(urls().at(-1)).toContain('/relay/iri-vess-she-fr-ident-');
    manager.dispose();
  });

  it('leaves the sound of the machine when the file of a line is missing', async () => {
    const { manager, ctx, read, settle } = await bridge();
    read.mockImplementation(async (paths) => (paths[0]!.includes('/radio/') ? null : buffer));
    manager.playSelection('cargo_s', { people: 'human', gender: 'he' });
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    expect(ctx.createBufferSource).toHaveBeenCalledOnce();
    manager.dispose();
  });
});
