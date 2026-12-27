/** @spec docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3-2 | docs/AUDIO_PLAN.md §3/8–10 | docs/BROADCAST.md §5/7 | docs/BOURSE.md §5/9 | docs/ASSET_PIPELINE.md §10.4/10.7 | docs/MANUAL_PLAN.md §10/10.1 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { AUDIO_TAKE_COUNT, isRoomLoop, recordingBank, recordingSources, type RecordedCue } from '@atg/shared';
import type { CueBag } from './cueBag';
import { weldLoop } from './lab/weldLoop';
/** Constrain decoded seconds, not the size of compressed network responses.
 * Only caller-supplied manifest pairs are loaded; failed pairs retry on a
 * later visit, never on every projection frame. */
interface Page {
  bytes: number;
  read: Promise<AudioBuffer | null>;
  retry: number;
}
export class SoundLibrary {
  private bytes = 0;
  private pages = new Map<string, Page>();
  private inflight = 0;
  private queue: { begin: () => void; skip: () => void }[] = [];
  private shutdown = new AbortController();
  constructor(
    private ctx: AudioContext,
    private budget = 56 * 1024 * 1024,
  ) {}
  /** Draw one take on demand. A codec fallback stays on the same reading. */
  async readTake(cue: RecordedCue, bag: CueBag) {
    const { id, gain, gapMs } = recordingBank(cue);
    const category = cue.family === 'exchange' ? 'button' : 'speech';
    const pick = bag.pick(cue.family + '/' + id, AUDIO_TAKE_COUNT, category);
    const buffer = await this.read(recordingSources(cue, pick.index));
    return buffer && { ...pick, buffer, level: gain * pick.level, gapMs };
  }
  read(paths: string[]): Promise<AudioBuffer | null> {
    const id = paths[0];
    if (!id || this.shutdown.signal.aborted) return Promise.resolve(null);
    const cached = this.pages.get(id);
    if (cached) {
      this.pages.delete(id);
      if (!cached.retry || cached.retry > this.ctx.currentTime) {
        this.pages.set(id, cached);
        return cached.read;
      }
    }
    const entry: Page = {
      bytes: 0,
      retry: 0,
      read: new Promise((resolve) => {
        const begin = () => {
          this.inflight++;
          this.decode(paths)
            .then(resolve)
            .finally(() => {
              this.inflight--;
              this.queue.shift()?.begin();
            });
        };
        if (this.inflight < 4) begin();
        else {
          if (this.queue.length >= 16) this.queue.shift()?.skip();
          this.queue.push({ begin, skip: () => resolve(null) });
        }
      }),
    };
    this.pages.set(id, entry);
    entry.read.then((buf) => {
      if (this.pages.get(id) !== entry) return;
      if (!buf) {
        entry.retry = this.ctx.currentTime + 5;
      } else {
        entry.bytes = buf.length * buf.numberOfChannels * 4;
        this.bytes += entry.bytes;
      }
      // An actor currently playing holds its own reference. Eviction cannot
      // interrupt it or replace the engine under a moving ship.
      for (const [key, p] of this.pages) {
        if (this.bytes <= this.budget && this.pages.size <= 46) break;
        if (!p.bytes && !p.retry) continue;
        this.pages.delete(key);
        this.bytes -= p.bytes;
      }
    });
    return entry.read;
  }
  private async decode(paths: string[]) {
    const signal = this.shutdown.signal;
    for (const path of paths) {
      if (signal.aborted) return null;
      try {
        const response = await fetch(path, { signal });
        if (!response.ok) continue;
        const buf = await this.ctx.decodeAudioData(await response.arrayBuffer());
        if (signal.aborted) return null;
        if (/\/audio\/(ambience|machine)\//.test(path) || isRoomLoop(path.replace(/^\/audio\/|\.\w+$/g, ''))) {
          const data = Array.from({ length: buf.numberOfChannels }, (_, index) =>
            buf.getChannelData(index),
          );
          weldLoop(data, buf.sampleRate);
        }
        return buf;
      } catch {
        /* Try the other shipped codec. */
      }
    }
    return null;
  }
  dispose() {
    this.shutdown.abort();
    for (const q of this.queue) q.skip();
    this.queue = [];
    this.pages.clear();
    this.bytes = 0;
  }
}
