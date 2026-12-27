/**
 * @verifies docs/BACKLOG.md §P0.3-audio “A — Audio layer”; docs/AUDIO_PLAN.md §4
 * (mix buses, ambience summing + cap, one-shot selection) and §5 (mute,
 * localStorage persistence only after an explicit action). Drives the manager
 * in SILENT mode (ctxCtor:null) so the state machine is verified without real
 * Web Audio — the same path unit tests and the E2E window hook rely on.
 */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { AudioManager } from './audioManager.js';
import { AUDIO_BUS_DEFAULTS, AUDIO_PREFS_KEY, defaultAudioPrefs } from '@atg/shared';

function fakeStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: (i) => Array.from(m.keys())[i] ?? null,
    get length() {
      return m.size;
    },
  } as Storage;
}

function make() {
  const storage = fakeStorage();
  const mgr = new AudioManager({ ctxCtor: null, storage });
  return { mgr, storage };
}

describe('AudioManager state machine (silent mode)', () => {
  it('starts at shared defaults, not muted, no beds', () => {
    const { mgr } = make();
    const s = mgr.snapshot();
    expect(s.prefs).toEqual(defaultAudioPrefs());
    expect(s.bgm).toBeNull();
    expect(s.ambience).toEqual([]);
    expect(s.lastSelection).toBeNull();
    expect(s.ready).toBe(false);
  });

  it('tracks the BGM context', () => {
    const { mgr } = make();
    mgr.setBgm('planet');
    expect(mgr.snapshot().bgm).toBe('planet');
    mgr.setBgm('galaxy');
    expect(mgr.snapshot().bgm).toBe('galaxy');
    mgr.setBgm(null);
    expect(mgr.snapshot().bgm).toBeNull();
  });

  it('dedupes ambience keys to distinct building types', () => {
    const { mgr } = make();
    mgr.setAmbience(['mine', 'mine', 'smelter']);
    expect(mgr.snapshot().ambience.sort()).toEqual(['mine', 'smelter']);
  });

  it('caps ambience at 8 voices and warns', () => {
    const { mgr } = make();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    mgr.setAmbience([
      'mine',
      'smelter',
      'refinery',
      'farm',
      'waterworks',
      'spaceport',
      'shipyard',
      'workshop',
      'warehouse',
      'depot', // 10 distinct
    ]);
    expect(mgr.snapshot().ambience.length).toBe(8);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('records the last selection (interrupt semantics on state)', () => {
    const { mgr } = make();
    mgr.playSelection('combat_m');
    expect(mgr.snapshot().lastSelection).toBe('combat_m');
    mgr.playSelection('cargo_l');
    expect(mgr.snapshot().lastSelection).toBe('cargo_l');
  });

  it('resume() is safe with no AudioContext', async () => {
    const { mgr } = make();
    mgr.setBgm('menu');
    await expect(mgr.resume()).resolves.toBeUndefined();
    expect(mgr.snapshot().ready).toBe(false); // no ctx → never "running"
  });
});

describe('AudioManager mixer + persistence (explicit actions only)', () => {
  it('clamps bus volume to [0,1] and persists on change', () => {
    const { mgr, storage } = make();
    mgr.setBusVolume('music', 1.7);
    expect(mgr.getPrefs().music).toBe(1);
    mgr.setBusVolume('music', -0.5);
    expect(mgr.getPrefs().music).toBe(0);
    const saved = JSON.parse(storage.getItem(AUDIO_PREFS_KEY)!);
    expect(saved.music).toBe(0);
  });

  it('toggles mute and persists it', () => {
    const { mgr, storage } = make();
    expect(mgr.getPrefs().muted).toBe(false);
    mgr.toggleMuted();
    expect(mgr.getPrefs().muted).toBe(true);
    expect(JSON.parse(storage.getItem(AUDIO_PREFS_KEY)!).muted).toBe(true);
  });

  it('does NOT write storage before any explicit action', () => {
    const storage = fakeStorage();
    const spy = vi.spyOn(storage, 'setItem');
    new AudioManager({ ctxCtor: null, storage });
    expect(spy).not.toHaveBeenCalled();
  });

  it('reloads persisted prefs on construction', () => {
    const storage = fakeStorage();
    storage.setItem(AUDIO_PREFS_KEY, JSON.stringify({ ...defaultAudioPrefs(), music: 0.1, muted: true }));
    const mgr = new AudioManager({ ctxCtor: null, storage });
    expect(mgr.getPrefs().music).toBe(0.1);
    expect(mgr.getPrefs().muted).toBe(true);
    // default music differs, proving the reload took effect
    expect(mgr.getPrefs().music).not.toBe(AUDIO_BUS_DEFAULTS.music);
  });
});

/** Enough of the Web Audio device to read the faders. */
function fakeDevice() {
  const param = () => ({
    value: 1,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
    setTargetAtTime: vi.fn(),
  });
  const node = (): Record<string, unknown> => ({
    gain: param(), pan: param(), frequency: param(), Q: param(), playbackRate: param(),
    threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(),
    connect: (to: unknown) => to, disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
    getFloatTimeDomainData: vi.fn(), fftSize: 0,
  });
  class Device {
    state = 'running';
    currentTime = 0;
    sampleRate = 48000;
    destination = node();
    createGain = node;
    createDynamicsCompressor = node;
    createChannelSplitter = node;
    createAnalyser = node;
    createStereoPanner = node;
    createBiquadFilter = node;
    createBufferSource = node;
    createMediaElementSource = node;
    createBuffer = () => ({ getChannelData: () => new Float32Array(8), length: 8, numberOfChannels: 1 });
    decodeAudioData = async () => null;
    resume = async () => undefined;
    close = async () => undefined;
    addEventListener = vi.fn();
    removeEventListener = vi.fn();
  }
  return Device as unknown as typeof AudioContext;
}

// @verifies docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14 | docs/DESIGN_SYSTEM_APP.md §14.143
describe('Nature and machines have their own faders', () => {
  afterEach(() => vi.unstubAllGlobals());
  const faders = async (storage = fakeStorage()) => {
    vi.stubGlobal('Audio', class {
      play = async () => undefined;
      pause = () => undefined;
      load = () => undefined;
      removeAttribute = () => undefined;
    });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
    const mgr = new AudioManager({ ctxCtor: fakeDevice(), storage });
    await mgr.resume();
    const inside = mgr as unknown as { buses: Record<string, { gain: { value: number } }> };
    const read = () => Object.fromEntries(Object.entries(inside.buses).map(([k, v]) => [k, v.gain.value]));
    return { mgr, read };
  };

  it('gives the former ambience level of a stored profile to both', async () => {
    const storage = fakeStorage();
    const { machines: _, ...former } = { ...defaultAudioPrefs(), ambience: 0.23, music: 0.6, muted: true };
    storage.setItem(AUDIO_PREFS_KEY, JSON.stringify(former));
    const { mgr } = await faders(storage);
    expect(mgr.getPrefs()).toMatchObject({ ambience: 0.23, machines: 0.23, music: 0.6, muted: true });
    mgr.dispose();
    storage.setItem(AUDIO_PREFS_KEY, JSON.stringify({ ...former, ambience: 0 }));
    expect(new AudioManager({ ctxCtor: null, storage }).getPrefs().machines).toBe(0);
    storage.setItem(AUDIO_PREFS_KEY, JSON.stringify({ ambience: 0.4, machines: 0.9 }));
    expect(new AudioManager({ ctxCtor: null, storage }).getPrefs()).toMatchObject({ ambience: 0.4, machines: 0.9 });
  });

  it('starts machines where ambience starts', () => {
    expect(AUDIO_BUS_DEFAULTS.machines).toBe(AUDIO_BUS_DEFAULTS.ambience);
  });

  it('turns one family without the other', async () => {
    const { mgr, read } = await faders();
    for (const bus of ['ambience', 'machines', 'music', 'sfx'] as const) {
      const before = read();
      mgr.setBusVolume(bus, 0.11);
      expect(read()).toEqual({ ...before, [bus]: 0.11 });
    }
    mgr.dispose();
  });

  it('says when the sound is off', async () => {
    const { mgr } = await faders();
    expect(mgr.snapshot().silent).toBeNull();
    mgr.setBusVolume('machines', 0);
    expect(mgr.snapshot().silent).toBe('machines');
    mgr.setBusVolume('ambience', 0);
    expect(mgr.snapshot().silent).toBe('both');
    mgr.setBusVolume('machines', 0.5);
    expect(mgr.snapshot().silent).toBe('ambience');
    mgr.setBusVolume('master', 0);
    expect(mgr.snapshot().silent).toBe('all');
    mgr.setBusVolume('master', 1);
    mgr.toggleMuted();
    expect(mgr.snapshot().silent).toBe('all');
    mgr.dispose();
    expect(new AudioManager({ ctxCtor: null, storage: fakeStorage() }).snapshot().silent).toBe('all');
  });
});
