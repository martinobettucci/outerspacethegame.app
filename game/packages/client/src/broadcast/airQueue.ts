/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7.3 | docs/SCHEMA.md §074–075 | docs/DAT.md §14.5–14.6 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21–14.22 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
// air-queue.ts
export type Item = { id: string; edition: string; duration: number };
export type Command = 'pause' | 'resume' | 'next' | 'previous' | 'replay';
export type View = {
  id: string | null;
  /** Position in the latest de-duplicated snapshot (newest = 0), or -1 when empty. */
  index: number;
  count: number;
  /** Seconds on air, always within 0..duration. */
  elapsed: number;
  paused: boolean;
  /** Play generation: +1 per start, never reset, unchanged by pause/resume. */
  serial: number;
};

type Entry = Item & { rank: number; seen: boolean };

const MAX_ITEMS = 50;
const MIN_SECONDS = 1;
const MAX_SECONDS = 90;

/** Copies the snapshot: first duplicate wins, durations clamped, non-finite durations dropped. */
function admit(list: readonly Item[]): Map<string, Entry> {
  const out = new Map<string, Entry>();
  for (const { id, edition, duration } of list) {
    if (out.size === MAX_ITEMS) break;
    if (out.has(id) || !Number.isFinite(duration)) continue;
    const seconds = Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, duration));
    out.set(id, { id, edition, duration: seconds, rank: out.size, seen: false });
  }
  return out;
}

/**
 * Invariants between public calls:
 *  - ring and fresh are disjoint and together hold exactly the latest snapshot;
 *  - cursor addresses the visible entry, or is -1 when the queue is empty;
 *  - each call starts at most one item, always at elapsed 0.
 */
export class AirQueue {
  /** Cyclic play order. */
  private ring: Entry[] = [];
  /** Arrivals not yet aired, first in first out. */
  private fresh: Entry[] = [];
  private cursor = -1;
  /** True after an arrival airs: the next slot belongs to the ring if it has unseen items. */
  private owed = false;
  private paused = false;
  private serial = 0;
  private clock = -Infinity;
  /** Clock reading at the last start or resume. */
  private since = 0;
  /** Seconds already played before `since`. */
  private banked = 0;

  /** Installs a whole snapshot. Removed ids are released before anything new can start. */
  replace(list: readonly Item[], t: number): View {
    this.sync(t);
    const incoming = admit(list);
    const adopt = (old: Entry): Entry[] => {
      const next = incoming.get(old.id);
      if (!next) return [];
      incoming.delete(old.id);
      next.seen = old.seen && old.edition === next.edition;
      return [next];
    };

    const current = this.current;
    const before = this.ring.slice(0, Math.max(0, this.cursor)).flatMap(adopt);
    const kept = current ? adopt(current) : [];
    const after = this.ring.slice(this.cursor + 1).flatMap(adopt);
    this.ring = [...before, ...kept, ...after];
    this.fresh = this.fresh.flatMap(adopt);

    const arrivals = [...incoming.values()];
    if (this.ring.length + this.fresh.length === 0) this.ring = arrivals;
    else this.fresh.push(...arrivals);

    const survivor = kept[0];
    if (current && survivor) {
      this.cursor = before.length;
      if (survivor.edition !== current.edition) this.start();
      else this.settle();
    } else {
      // Park just before the gap so that advancing lands on the removed item's successor.
      this.cursor = before.length - 1;
      this.advance();
    }
    return this.view();
  }

  tick(t: number): View {
    this.sync(t);
    this.settle();
    return this.view();
  }

  /** next, previous and replay start an item but keep the paused state. */
  command(cmd: Command, t: number): View {
    this.sync(t);
    switch (cmd) {
      case 'pause':
        // Freezes what the viewer sees, even if it expired since the last tick.
        if (!this.paused) {
          this.banked = this.elapsed();
          this.paused = true;
        }
        break;
      case 'resume':
        if (this.paused) {
          this.paused = false;
          this.since = this.clock;
        }
        this.settle();
        break;
      case 'next':
      case 'previous':
        this.select(cmd === 'next' ? 1 : -1);
        break;
      case 'replay':
        this.start();
        break;
    }
    return this.view();
  }

  /** Releases all content, pause state and time origin. The serial is kept so it stays monotonic. */
  clear(): void {
    this.ring = [];
    this.fresh = [];
    this.cursor = -1;
    this.owed = false;
    this.paused = false;
    this.clock = -Infinity;
    this.since = 0;
    this.banked = 0;
  }

  private get current(): Entry | undefined {
    return this.ring[this.cursor];
  }

  /** Rejects non-finite time before any mutation; a backwards reading counts as no progress. */
  private sync(t: number): void {
    if (!Number.isFinite(t)) throw new RangeError('AirQueue: time must be a finite number');
    this.clock = Math.max(this.clock, t);
  }

  private elapsed(): number {
    const entry = this.current;
    if (!entry) return 0;
    const running = this.paused ? 0 : this.clock - this.since;
    return Math.min(entry.duration, this.banked + running);
  }

  /** Ends the visible item if it is over. Overshoot is dropped, so a long sleep costs one step. */
  private settle(): void {
    const entry = this.current;
    if (entry && !this.paused && this.elapsed() >= entry.duration) this.advance();
  }

  /** The control points at the edition index printed on the receiver.
   * Automatic sequencing can still prefer arrivals after manual play. */
  private select(direction: -1 | 1): void {
    const current = this.current;
    if (!current) return;
    const count = this.ring.length + this.fresh.length;
    const rank = (current.rank + direction + count) % count;
    const index = this.ring.findIndex((entry) => entry.rank === rank);
    if (index >= 0) {
      this.cursor = index;
      this.owed = false;
    } else {
      const queued = this.fresh.findIndex((entry) => entry.rank === rank);
      if (queued < 0) return;
      const selected = this.fresh.splice(queued, 1)[0]!;
      if (direction === 1) this.cursor++;
      this.ring.splice(this.cursor, 0, selected);
      this.owed = true;
    }
    this.start();
  }

  private advance(): void {
    const ringFirst = this.owed && this.ring.some((entry) => !entry.seen);
    const arrival = ringFirst ? undefined : this.fresh.shift();
    if (arrival) {
      this.cursor += 1;
      this.ring.splice(this.cursor, 0, arrival);
    } else {
      this.cursor = this.ring.length > 0 ? (this.cursor + 1) % this.ring.length : -1;
    }
    this.owed = arrival !== undefined;
    this.start();
  }

  private start(): void {
    const entry = this.current;
    if (!entry) return;
    entry.seen = true;
    this.serial += 1;
    this.banked = 0;
    this.since = this.clock;
  }

  private view(): View {
    const entry = this.current;
    return {
      id: entry?.id ?? null,
      index: entry?.rank ?? -1,
      count: this.ring.length + this.fresh.length,
      elapsed: this.elapsed(),
      paused: this.paused,
      serial: this.serial,
    };
  }
}
