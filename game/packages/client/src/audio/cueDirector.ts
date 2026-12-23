/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// cue-director.ts
export type Visible = 'idle' | 'work' | 'trade' | 'battle';
export type CueEvent = 'work' | 'trade' | 'battle' | 'reset';
export type Mood = Visible | 'release';
export interface Cue {
  mood: Mood;
  energy: number;
  nextMs: number | null;
}
type Activity = 'work' | 'trade';

const NEVER = Infinity;
const CONFIRM_MS = 750; // a tab must stay put this long to count
const BATTLE_HOLD_MS = 10_000;
const RELEASE_MS = 13_000;
const ACTIVITY_HOLD_MS = 16_000;
const SETTLE_MS = 1_200; // ordinary level change
const RECOVER_MS = 2_500; // pulse back to resting level
const STEP_MS = 250; // coarse resample while energy moves; the host eases between
const PULSE = 0.6; // fraction of remaining headroom taken by an event
const LEVEL = { idle: 0, background: 0.12, trade: 0.35, work: 0.4, battle: 0.8 } as const;

/**
 * Host contract: sample on every visible change, on every event, and at nextMs.
 *
 * Invariants
 * 1. Deadlines are replayed in order at their own timestamps, so late (resumed)
 *    and punctual sampling agree, and expired holds never restart on wake.
 * 2. After a sample every live deadline is > now. Repeating it changes nothing,
 *    and an identical event at the same millisecond is coalesced.
 * 3. Energy is a closed-form ramp between values in [0, 1]. New ramps start at
 *    the current value; only event pulses and reset may jump.
 * 4. tab === 'battle' implies battle; battleEnd is NEVER while that tab is shown.
 * 5. tab === 'work' implies activity !== 'trade'.
 * 6. No deadline and no ramp means nextMs === null.
 */
export class CueDirector {
  private last = -Infinity;
  private raw: Visible = 'idle'; // as reported
  private rawAt = -Infinity;
  private tab: Visible = 'idle'; // as confirmed
  private commitAt = NEVER;
  private battle = false;
  private battleEnd = NEVER;
  private releaseEnd = NEVER; // finite only while releasing
  private activity: Activity | null = null;
  private activityEnd = NEVER;
  private e0 = 0;
  private e1 = 0;
  private t0 = -Infinity;
  private t1 = -Infinity;
  private lastEvent: CueEvent | undefined;
  private lastEventAt = -Infinity;

  sample(nowMs: number, visible: Visible, event?: CueEvent): Cue {
    if (!Number.isFinite(nowMs)) throw new RangeError('nowMs must be finite');
    const now = Math.max(this.last, nowMs); // clamp clock regressions
    this.last = now;

    this.advance(now);
    this.observe(now, visible);
    if (event !== undefined && !(event === this.lastEvent && now === this.lastEventAt)) {
      this.lastEvent = event;
      this.lastEventAt = now;
      if (event === 'reset') this.reset(now);
      else this.trigger(now, event);
    }
    this.aim(now);

    const next = Math.min(this.deadline(), this.nextStep(now));
    return { mood: this.mood(), energy: this.energyAt(now), nextMs: next === NEVER ? null : next };
  }

  private deadline(): number {
    return Math.min(this.commitAt, this.battleEnd, this.releaseEnd, this.activityEnd);
  }

  /** Terminates: each pass clears a due deadline and only creates later ones. */
  private advance(now: number): void {
    for (let t = this.deadline(); t <= now; t = this.deadline()) {
      if (t === this.commitAt) this.commit();
      if (t === this.battleEnd) this.beginRelease(t);
      if (t === this.releaseEnd) this.releaseEnd = NEVER;
      if (t === this.activityEnd) this.dropActivity();
      this.aim(t);
    }
  }

  private observe(now: number, visible: Visible): void {
    if (visible === this.raw) return;
    if (this.tab === 'battle') {
      if (visible === 'battle')
        this.battleEnd = NEVER; // brief flicker, never left
      else if (this.raw === 'battle') this.battleEnd = now + BATTLE_HOLD_MS;
    }
    this.raw = visible;
    this.rawAt = now;
    this.commitAt = visible === this.tab ? NEVER : now + CONFIRM_MS;
  }

  private commit(): void {
    const from = this.tab;
    const to = this.raw;
    this.tab = to;
    this.commitAt = NEVER;
    if (to === 'battle') {
      this.battle = true;
      this.battleEnd = NEVER;
      this.releaseEnd = NEVER;
    }
    const switched =
      (to === 'work' && this.activity === 'trade') || (to === 'trade' && this.activity === 'work');
    if (switched) this.dropActivity();
    else if (from === 'work' && to !== 'trade') this.hold('work', this.rawAt);
  }

  private beginRelease(t: number): void {
    this.battle = false;
    this.battleEnd = NEVER;
    this.releaseEnd = t + RELEASE_MS;
    if (this.tab === 'battle') {
      // Tabs fluttered for the whole hold: battle must now be confirmed afresh.
      this.tab = 'idle';
      if (this.raw === 'idle') this.commitAt = NEVER;
    }
  }

  private trigger(now: number, event: Visible & Exclude<CueEvent, 'reset'>): void {
    const before = this.energyAt(now);
    this.releaseEnd = NEVER; // any new event cuts a release short
    if (event === 'battle') {
      const end = now + BATTLE_HOLD_MS;
      this.battleEnd = this.battle ? Math.max(this.battleEnd, end) : end;
      this.battle = true;
    } else {
      // A live activity yields only to its own kind or to the tab on show.
      const current = this.activity ?? (this.tab === 'work' ? 'work' : null);
      if (current === null || current === event || this.tab === event) this.hold(event, now);
    }
    const peak = Math.min(1, before + (1 - before) * PULSE);
    this.ramp(now, peak, this.level(), RECOVER_MS);
  }

  private reset(now: number): void {
    this.tab = 'idle';
    this.rawAt = now;
    this.commitAt = this.raw === 'idle' ? NEVER : now + CONFIRM_MS;
    this.battle = false;
    this.battleEnd = NEVER;
    this.releaseEnd = NEVER;
    this.dropActivity();
    this.ramp(now, 0, 0, 0);
  }

  private hold(kind: Activity, at: number): void {
    const end = at + ACTIVITY_HOLD_MS;
    this.activityEnd = this.activity === kind ? Math.max(this.activityEnd, end) : end;
    this.activity = kind;
  }

  private dropActivity(): void {
    this.activity = null;
    this.activityEnd = NEVER;
  }

  private mood(): Mood {
    if (this.battle) return 'battle';
    if (this.releaseEnd !== NEVER) return 'release';
    return this.activity ?? this.tab;
  }

  /** Resting level. A release aims at whatever follows it, avoiding a dip. */
  private level(): number {
    if (this.battle) return LEVEL.battle;
    if (this.activity !== null) return LEVEL[this.activity];
    return this.tab === 'trade' ? LEVEL.background : LEVEL[this.tab];
  }

  private aim(t: number): void {
    const level = this.level();
    if (level === this.e1) return;
    const left = this.releaseEnd === NEVER ? 0 : this.releaseEnd - t;
    this.ramp(t, this.energyAt(t), level, Math.max(SETTLE_MS, left));
  }

  private ramp(t: number, from: number, to: number, ms: number): void {
    this.t0 = t;
    this.t1 = t + ms;
    this.e0 = from;
    this.e1 = to;
  }

  private energyAt(t: number): number {
    if (t >= this.t1) return this.e1;
    const u = (t - this.t0) / (this.t1 - this.t0);
    return this.e0 + (this.e1 - this.e0) * u * u * (3 - 2 * u); // smoothstep
  }

  private nextStep(now: number): number {
    if (now >= this.t1) return NEVER;
    let step = this.t0 + (Math.floor((now - this.t0) / STEP_MS) + 1) * STEP_MS;
    if (step <= now) step += STEP_MS; // guard fractional clock rounding
    return Math.min(step, this.t1);
  }
}
