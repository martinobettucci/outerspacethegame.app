/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §9.3 | docs/DESIGN_SYSTEM_APP.md §14.143 */
/** Reads the Web Audio graph of the development build from the page. Each family is
 * tapped where its sounds leave: nature before its fader, every machine strip, the
 * music, and the final mix. Levels are mean square in dB, faders applied, with the
 * frequency weighting of loudness measurement (ITU-R BS.1770): the measure in which
 * the loops and their levels are set. */
import type { Page } from '@playwright/test';

export interface MeasuredSource {
  id: string;
  clip: string;
  firstMs: number;
  lastMs: number;
  strongestMs: number;
  rms: number;
  pan: number;
  rate: number;
  gain: number;
}

export interface Gauge {
  /** Non-silent samples, after the pan, grouped by source and actual take.
   * Times are offsets from the start of this section in the stereo recording. */
  sources: MeasuredSource[];
  peak: number;
  maxLoops: number;
  maxHits: number;
  /** The same machines and music without the frequency weighting. */
  plain: { machines: number; music: number };
  nature: number;
  machines: number;
  music: number;
  mix: number;
  /** Loops that play, loudest first, with the gain that the desk asks for each. */
  loops: { id: string; clip: string; gain: number }[];
}

export async function gauge(page: Page, ms = 6000): Promise<Gauge> {
  return page.evaluate(async (span) => {
    const manager = (window as unknown as { __atgAudio: { manager: any } }).__atgAudio.manager;
    const ctx: AudioContext = manager.ctx;
    type Strip = {
      id: string; clip: string; source: AudioBufferSourceNode | null;
      pan: StereoPannerNode; gain: GainNode; level: number;
    };
    type Strike = { owner: string; file: string; trim: GainNode; side: StereoPannerNode };
    const loops = () => (manager.listener.stage.strips as Strip[]).filter(s => s.source && s.level > 0);
    const hits: Map<AudioBufferSourceNode, Strike> = manager.things.voices;
    const machineBus = manager.buses.machines ?? manager.buses.ambience;
    const tap = (from: AudioNode[], level: number, weighted = true) => {
      // Meters of our own beside the graph: nothing of the game is set or changed.
      const sum = new GainNode(ctx, { gain: level });
      for (const node of from) node.connect(sum);
      const meter = new AnalyserNode(ctx, { fftSize: 8192 });
      if (weighted) {
        // The two stages of the K weighting: the head, then the low cut.
        const head = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 1682, gain: 4 });
        const low = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 38, Q: -6 });
        sum.connect(head).connect(low).connect(meter);
      } else sum.connect(meter);
      return { from, sum, meter, block: new Float32Array(meter.fftSize), heard: [] as number[] };
    };
    const taps = {
      // After the stage that steps nature back, when there is one.
      nature: tap(manager.natureStep ? [manager.natureStep] : [], manager.buses.ambience.gain.value),
      machines: tap([machineBus], 1),
      music: tap(manager.bgmVoice ? [manager.bgmVoice.gain] : [], manager.buses.music.gain.value * manager.bed.gain.value),
      mix: tap(manager.masterMeter, .5),
      plainMachines: tap([machineBus], 1, false),
      plainMusic: tap(manager.bgmVoice ? [manager.bgmVoice.gain] : [], manager.buses.music.gain.value * manager.bed.gain.value, false),
    };
    // A strip can retire and be reused. Its next buffer gets a new probe,
    // with an empty history. A fading strip never proves a new source.
    const probes = new Map<AudioBufferSourceNode, { side: StereoPannerNode; meter: AnalyserNode }>();
    const block = new Float32Array(2048), sources = new Map<string, MeasuredSource>();
    const start = performance.now();
    let maxLoops = 0, maxHits = 0, peak = -100;
    const listen = (source: AudioBufferSourceNode, side: StereoPannerNode,
      id: string, clip: string, gain: number) => {
      const probe = probes.get(source);
      if (!probe) {
        const meter = new AnalyserNode(ctx, { fftSize: block.length });
        side.connect(meter);
        probes.set(source, { side, meter });
        return;
      }
      probe.meter.getFloatTimeDomainData(block);
      let energy = 0;
      for (const v of block) energy += v * v;
      const rms = 10 * Math.log10(energy / block.length * machineBus.gain.value ** 2);
      if (!(rms > -85)) return;
      const ms = Math.round(performance.now() - start), key = id + '/' + clip;
      const previous = sources.get(key);
      if (previous && previous.rms >= rms) { sources.set(key, { ...previous, lastMs: ms }); return; }
      sources.set(key, { id, clip, firstMs: previous?.firstMs ?? ms, lastMs: ms, strongestMs: ms,
        rms, pan: +side.pan.value.toFixed(3), gain: +gain.toFixed(4),
        rate: +source.playbackRate.value.toFixed(4) });
    };
    const release = (source: AudioBufferSourceNode) => {
      const probe = probes.get(source)!;
      // The game can have disconnected all outputs when this buffer ended.
      try { probe.side.disconnect(probe.meter); } catch { /* already retired */ }
      probe.meter.disconnect();
      probes.delete(source);
    };
    try {
      while (performance.now() - start < span) {
        const current = loops(), active = new Set<AudioBufferSourceNode>();
        maxLoops = Math.max(maxLoops, current.length);
        maxHits = Math.max(maxHits, hits.size);
        for (const s of current) {
          active.add(s.source!);
          listen(s.source!, s.pan, s.id, s.clip, s.gain.gain.value);
        }
        for (const [source, h] of hits) {
          active.add(source);
          listen(source, h.side, h.owner, h.file, h.trim.gain.value);
        }
        for (const source of probes.keys()) if (!active.has(source)) release(source);
        peak = Math.max(peak, ...manager.stereoPeak());
        if (performance.now() - start >= 180) for (const one of Object.values(taps)) {
          one.meter.getFloatTimeDomainData(one.block);
          let sum = 0;
          for (const v of one.block) sum += v * v;
          one.heard.push(sum / one.block.length);
        }
        await new Promise((done) => setTimeout(done, 30));
      }
    } finally {
      for (const source of probes.keys()) release(source);
      for (const one of Object.values(taps)) {
        for (const node of one.from) {
          try { node.disconnect(one.sum); } catch { /* already retired */ }
        }
        one.sum.disconnect();
      }
    }
    const db = ({ heard }: { heard: number[] }) => {
      const mean = heard.reduce((total, v) => total + v, 0) / Math.max(1, heard.length);
      return Math.round(100 * Math.log10(Math.max(1e-12, mean))) / 10;
    };
    const reading = {
      // Round for the report only. Two readings can share the same printed
      // value and still have different levels and positions.
      sources: [...sources.values()].map(s => ({ ...s, rms: +s.rms.toFixed(2) })),
      maxLoops, maxHits, peak,
      plain: { machines: db(taps.plainMachines), music: db(taps.plainMusic) },
      nature: db(taps.nature),
      machines: db(taps.machines),
      music: db(taps.music),
      mix: db(taps.mix),
      loops: loops()
        .map((s) => ({ id: s.id as string, clip: s.clip as string, gain: Math.round(s.level * 1000) / 1000 }))
        .sort((a, b) => b.gain - a.gain),
    };
    return reading;
  }, ms);
}

/** Where the listening desk hears each source of the view that it listens to: ±1 are the edges. */
export const places = (page: Page) =>
  page.evaluate(() => {
    const desk = (window as unknown as { __atgAudio: { manager: any } }).__atgAudio.manager.listener;
    return ((desk.active?.points ?? []) as { id: string; clip: string; x: number; y: number; power: number }[]).map(
      ({ id, clip, x, y, power }) => ({ id, clip, x, y, power }),
    );
  });

/** Read actual connected tracks after the fade, including the room and chart boundaries. */
export function skyTracks(page: Page) {
  return page.evaluate(() => {
    type Track = { file: string; source?: AudioBufferSourceNode; trim?: GainNode };
    type Sky = { loops: Map<string, Track>; rolls: Set<Track> };
    const { sky } = (window as unknown as { __atgAudio: { manager: { sky: Sky } } }).__atgAudio.manager;
    return [...sky.loops.values(), ...sky.rolls]
      .filter(v => v.source?.buffer && v.trim && v.trim.gain.value > 0.0001)
      .map(v => v.file).sort();
  });
}
