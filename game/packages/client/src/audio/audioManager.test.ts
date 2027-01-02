/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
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
  const node = (kind = 'gain'): Record<string, unknown> => ({
    kind, outputs: [] as unknown[],
    gain: param(), pan: param(), frequency: param(), Q: param(), playbackRate: param(),
    threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(),
    connect(this: { outputs: unknown[] }, to: unknown) { this.outputs.push(to); return to; }, disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
    getFloatTimeDomainData: vi.fn(), fftSize: 0,
  });
  class Device {
    state = 'running';
    currentTime = 0;
    sampleRate = 48000;
    destination = node('speaker');
    createGain = node;
    createDynamicsCompressor = () => node('limiter');
    createChannelSplitter = () => node('meter');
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

  it('leaves 1.5 dB at the speakers and meter on a full-scale mix, even at maximum Machines', async () => {
    const { mgr } = await faders();
    try {
      for (const bus of ['master', 'music', 'ambience', 'machines', 'sfx'] as const) mgr.setBusVolume(bus, 1);
      type Wire = { kind: string; outputs: Wire[]; gain: { value: number } };
      const { buses } = mgr as unknown as { buses: Record<string, Wire> };
      // Drive every connected path with a short PCM block. Preserve a crest
      // at unity through the compressor as in the recorded overshoot. This
      // tests the real routing and gain, without modelling its attack.
      const inputs = { machines: [.81, -.68, .47, -.6], ambience: [.08, -.12, .02, -.04],
        music: [.1, -.14, .06, -.22], sfx: [.01, -.06, 0, -.05] };
      const sums = { limiter: [0,0,0,0], speaker: [0,0,0,0], meter: [0,0,0,0] };
      const send = (node: Wire, block: number[]) => {
        if (Object.hasOwn(sums, node.kind)) {
          const mix = sums[node.kind as keyof typeof sums];
          block.forEach((v, i) => { mix[i] = mix[i]! + v; });
          if (node.kind !== 'limiter') return;
        }
        const gain = node.kind === 'gain' ? node.gain.value : 1;
        for (const next of node.outputs) send(next, block.map(v => v * gain));
      };
      for (const [bus, block] of Object.entries(inputs)) send(buses[bus]!, block);
      expect(sums.limiter[0]).toBeCloseTo(1);
      expect(sums.limiter[1]).toBeCloseTo(-1);
      expect(sums.meter).toEqual(sums.speaker);
      for (let i = 0; i < 4; i++)
        expect(sums.speaker[i]).toBeCloseTo(sums.limiter[i]! * 10 ** (-1.5 / 20), 6);
    } finally { mgr.dispose(); }
  });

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
