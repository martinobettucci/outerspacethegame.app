/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §9.3 | docs/DESIGN_SYSTEM_APP.md §14.143 */
/** Reads the Web Audio graph of the development build from the page. Each family is
 * tapped where its sounds leave: nature before its fader, every machine strip, the
 * music, and the final mix. Levels are mean square in dB, faders applied, with the
 * frequency weighting of loudness measurement (ITU-R BS.1770): the measure in which
 * the loops and their levels are set. */
import type { Page } from '@playwright/test';

export interface Gauge {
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
    const strips = (manager.listener.stage.strips as any[]).filter((s) => s.source);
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
      return { sum, meter, block: new Float32Array(meter.fftSize), heard: [] as number[] };
    };
    const taps = {
      // After the stage that steps nature back, when there is one.
      nature: tap(manager.natureStep ? [manager.natureStep] : [], manager.buses.ambience.gain.value),
      machines: tap(strips.map((s) => s.pan), machineBus.gain.value),
      music: tap(manager.bgmVoice ? [manager.bgmVoice.gain] : [], manager.buses.music.gain.value * manager.bed.gain.value),
      mix: tap([manager.master], 1),
      plainMachines: tap(strips.map((s) => s.pan), machineBus.gain.value, false),
      plainMusic: tap(manager.bgmVoice ? [manager.bgmVoice.gain] : [], manager.buses.music.gain.value * manager.bed.gain.value, false),
    };
    const end = performance.now() + span;
    await new Promise((done) => setTimeout(done, 200));
    while (performance.now() < end) {
      for (const one of Object.values(taps)) {
        one.meter.getFloatTimeDomainData(one.block);
        let sum = 0;
        for (const v of one.block) sum += v * v;
        one.heard.push(sum / one.block.length);
      }
      await new Promise((done) => setTimeout(done, 90));
    }
    const db = ({ heard }: { heard: number[] }) => {
      const mean = heard.reduce((total, v) => total + v, 0) / Math.max(1, heard.length);
      return Math.round(100 * Math.log10(Math.max(1e-12, mean))) / 10;
    };
    const reading = {
      plain: { machines: db(taps.plainMachines), music: db(taps.plainMusic) },
      nature: db(taps.nature),
      machines: db(taps.machines),
      music: db(taps.music),
      mix: db(taps.mix),
      loops: strips
        .filter((s) => s.source)
        .map((s) => ({ id: s.id as string, clip: s.clip as string, gain: Math.round(s.level * 1000) / 1000 }))
        .sort((a, b) => b.gain - a.gain),
    };
    for (const one of Object.values(taps)) one.sum.disconnect();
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
