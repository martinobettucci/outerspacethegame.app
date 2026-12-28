/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
import { fileSources, type SkyWorld } from '@atg/shared';
import { motionSignal } from '../access/motionSignal';
import { latestSky, skyNow } from '../scenes/three/sky/skyClock';
import { skyLevel, skyMix, thunder } from './skyMix';
import type { SoundLibrary } from './soundLibrary';

interface Voice {
  file: string;
  source?: AudioBufferSourceNode;
  trim?: GainNode;
  end?: ReturnType<typeof setTimeout>;
  target: number;
  due?: number;
}
const MAX_LOOPS = 4;
const MAX_ROLLS = 2;

/** One sky per listening position. A loading or fading loop still occupies
 * its slot. A reversal can take it back without restarting the recording. */
export class SkyPlayer {
  private world: SkyWorld | null = null;
  private clock?: ReturnType<typeof setInterval>;
  private level = 0;
  private loops = new Map<string, Voice>();
  private rolls = new Set<Voice>();
  private missing = new Set<string>();
  private lastStrike?: number;

  constructor(
    private ctx: AudioContext,
    private bus: AudioNode,
    private library: Pick<SoundLibrary, 'read' | 'release'>,
  ) {}

  listen(world: SkyWorld | null, sites: number, immediate = false) {
    if (world?.artificial) world = null;
    if (world?.id !== this.world?.id || !world) {
      clearInterval(this.clock);
      this.clock = undefined;
      this.missing.clear();
      this.lastStrike = undefined;
      for (const voice of [...this.loops.values(), ...this.rolls]) {
        if (immediate) this.free(voice);
        else this.fade(voice);
      }
    }
    this.world = world;
    if (!world) return;
    this.level = skyLevel(world.climate, sites);
    this.clock ??= setInterval(() => this.update(), 200);
    this.update();
  }

  private update() {
    const world = this.world;
    if (!world) return;
    const still = motionSignal().matches;
    if (!latestSky(world.id)) {
      for (const v of this.loops.values()) this.fade(v);
      for (const v of this.rolls) this.fade(v);
      return;
    }
    if (still) for (const v of this.rolls) this.fade(v);
    const sky = skyNow(world, still);
    const mix = skyMix(world.climate, sky.sun.height, sky.parts, this.missing);
    for (const [file, voice] of this.loops) {
      if (!mix.has(file)) this.fade(voice);
    }
    for (const [file, gain] of mix) {
      if (this.missing.has(file)) continue;
      let voice = this.loops.get(file);
      if (!voice) {
        if (this.loops.size >= MAX_LOOPS) continue;
        voice = { file, target: 0 };
        this.loops.set(file, voice);
        void this.load(voice);
      }
      clearTimeout(voice.end);
      voice.end = undefined;
      const level = gain * this.level;
      if (voice.target !== level) {
        voice.target = level;
        voice.trim?.gain.setTargetAtTime(level, this.ctx.currentTime, 0.18);
      }
    }
  }

  /** Called after drawing a lit frame. A single flash has two pulses. */
  flash(id: string, struckAt: number, storm: number) {
    if (this.world?.id !== id || this.lastStrike === struckAt || !(storm > 0) || motionSignal().matches) return;
    this.lastStrike = struckAt;
    const { file, delay } = thunder(id, struckAt);
    if (this.rolls.size >= MAX_ROLLS || this.missing.has(file)) return;
    const voice = { file, target: 0.45 * storm * this.level, due: this.ctx.currentTime + delay };
    this.rolls.add(voice);
    void this.load(voice);
  }

  private async load(voice: Voice) {
    const { due } = voice;
    const buffer = await this.library.read(fileSources(voice.file));
    if (this.loops.get(voice.file) !== voice && !this.rolls.has(voice)) return;
    if (!buffer || (due !== undefined && this.ctx.currentTime > due + 0.25)) {
      if (!buffer) this.missing.add(voice.file);
      this.free(voice);
      return;
    }
    const source = voice.source = this.ctx.createBufferSource();
    const trim = voice.trim = this.ctx.createGain();
    source.buffer = buffer;
    source.loop = due === undefined;
    trim.gain.value = source.loop ? 0 : voice.target;
    if (source.loop) trim.gain.setTargetAtTime(voice.target, this.ctx.currentTime, 0.18);
    source.connect(trim).connect(this.bus);
    source.onended = () => this.free(voice);
    source.start(due ?? this.ctx.currentTime);
  }

  private fade(voice: Voice) {
    if (voice.end !== undefined) return;
    if (!voice.trim || (voice.due !== undefined && voice.due > this.ctx.currentTime)) return this.free(voice);
    voice.target = 0;
    voice.trim.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
    voice.end = setTimeout(() => this.free(voice), 720);
  }

  private free(voice: Voice) {
    clearTimeout(voice.end);
    if (voice.source) {
      voice.source.onended = null;
      voice.source.stop();
      voice.source.disconnect();
      voice.trim?.disconnect();
    }
    this.loops.delete(voice.file);
    this.rolls.delete(voice);
    if (![...this.rolls].some(other => other.file === voice.file))
      this.library.release(fileSources(voice.file));
  }
}
