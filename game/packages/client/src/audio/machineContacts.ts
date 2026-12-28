/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
import type { RoomHit } from '@atg/shared';
import { aimMix, type LocalSound } from './aimMix';
import type { Struck } from './roomRack';

export interface Contact extends LocalSound {
  hit: RoomHit;
  seconds: number;
  /** A closed joint (0 or 1), or the number of landings of a walking person. */
  mark: number;
}
export interface ContactSink {
  prime(hits: RoomHit[]): void;
  play(hit: RoomHit, how: Struck, owner: string): void;
  stop(): void;
}

const none = new Set<string>();
/** Compare successive pictures of the foreground alone. A decode, an
 * uncover or an audio resume only establishes a new starting reading. */
export function crossings(sink: ContactSink, last: readonly Contact[], now: readonly Contact[],
  zoom: number, inspecting: boolean) {
  const armed = new Set(last.map(point => point.hit)), wanted = new Set<RoomHit>();
  for (const point of now) {
    if (!armed.has(point.hit)) wanted.add(point.hit);
    const previous = last.find(p => p.id === point.id);
    if (!previous || point.mark !== previous.mark + 1) continue;
    const dt = point.seconds - previous.seconds;
    if (!(dt > 0 && dt <= .25)) continue;
    const [voice] = aimMix([point], zoom, none, 1, inspecting ? 'inspect' : 'near');
    if (!voice) continue;
    const level = Math.min(1, voice.gain) * (point.hit === 'tread' ? .54 : 1);
    sink.play(point.hit, { pan: voice.pan, level, ceiling: voice.cutoff }, point.id);
  }
  if (wanted.size) sink.prime([...wanted]);
}
