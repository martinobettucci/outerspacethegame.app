/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import {
  machineSources,
  selectionSources,
  effectSources,
  isSiteSound,
  type ActorSound,
} from '@atg/shared';
import type { SoundLibrary } from './soundLibrary';
import type { CueBag } from './cueBag';

/** One radio foreground. Selector and accepted commands are separate.
 * A short slice of the actual machine answers a command. Vary the
 * take and speed instead of stacking identical full-volume signals. */
export class ResponseRack {
  private sequence = 0;
  private next = 0;
  private commandUntil = 0;
  private active: { node: AudioBufferSourceNode; envelope: GainNode } | undefined;
  private lastSelected?: string;
  constructor(
    private ctx: AudioContext,
    private bus: GainNode,
    private library: SoundLibrary,
    private bag: CueBag,
    private duck: (seconds: number) => void,
  ) {}
  async play(actor: ActorSound, kind: 'select' | 'accept', pan: number) {
    const command = kind === 'accept';
    const start = this.ctx.currentTime;
    if (this.ctx.state !== 'running') return;
    if (!command && (start < this.commandUntil || (actor === this.lastSelected && start < this.next)))
      return;
    if (command && start + 0.19 < this.commandUntil) return;
    if (command) this.commandUntil = start + 0.47;
    this.lastSelected = actor;
    this.next = start + 0.38;
    const token = ++this.sequence;
    const sample =
      command || isSiteSound(actor)
        ? machineSources(actor)
        : actor === 'probe' || actor === 'personal'
          ? effectSources(actor === 'probe' ? 'survey' : 'sovereign')
          : selectionSources(actor);
    const data = await this.library.read(sample);
    const now = this.ctx.currentTime;
    if (!data || token !== this.sequence || now - start > 0.55 || this.ctx.state !== 'running') return;
    this.fade();
    const take = this.bag.pick(actor + '/' + kind, 5, 'machine', command ? 0.94 : 0.85);
    const excerpt = command || isSiteSound(actor);
    const span = excerpt ? (command ? 0.57 : 0.44) + take.index * 0.055 : Math.min(data.duration, 1.8);
    const offset = excerpt
      ? Math.max(0, data.duration - span) * ((take.index + (command ? 0.55 : 0.1)) / 5)
      : 0;
    const node = this.ctx.createBufferSource(),
      envelope = this.ctx.createGain();
    const loc = this.ctx.createStereoPanner();
    loc.pan.value = Math.max(-0.53, Math.min(0.53, pan || 0));
    node.buffer = data;
    const rate = take.rate * (excerpt ? (command ? 1.235 : 1.04) : 1);
    node.playbackRate.value = rate;
    node.connect(envelope).connect(loc).connect(this.bus);
    const at = now + take.offsetMs / 1000;
    const end = at + Math.min(data.duration - offset, span) / rate;
    const strength = take.level * (excerpt ? (command ? 0.75 : 0.59) : 0.75);
    const level = envelope.gain;
    level.setValueAtTime(0, at);
    level.linearRampToValueAtTime(strength, at + (excerpt ? 0.025 : 0.004));
    level.setValueAtTime(strength, Math.max(at + 0.03, end - (excerpt ? 0.2 : 0.09)));
    level.linearRampToValueAtTime(0, end);
    node.onended = () => {
      if (this.active?.node === node) this.active = undefined;
      loc.disconnect();
      envelope.disconnect();
      node.disconnect();
    };
    this.duck(end - now);
    this.active = { node, envelope };
    node.start(at, offset, span);
  }
  private fade() {
    const voice = this.active;
    if (!voice) return;
    this.active = undefined;
    const param = voice.envelope.gain;
    const now = this.ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(0, now, 0.008);
    voice.node.stop(now + 0.035);
  }
  stop() {
    this.sequence++;
    this.next = 0;
    this.commandUntil = 0;
    this.fade();
  }
}
