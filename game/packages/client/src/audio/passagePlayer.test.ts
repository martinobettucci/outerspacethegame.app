/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// PassagePlayer.test.ts
import { describe, expect, it, vi } from 'vitest';
import { PassagePlayer } from './passagePlayer';

class FakeParam {
  private events: { t: number; v: number; ramp: boolean }[] = [];
  setValueAtTime(v: number, t: number) {
    this.events.push({ t, v, ramp: false });
  }
  linearRampToValueAtTime(v: number, t: number) {
    this.events.push({ t, v, ramp: true });
  }
  cancelScheduledValues(t: number) {
    this.events = this.events.filter((e) => e.t < t);
  }
  at(t: number): number {
    let prev = { t: 0, v: 1 };
    for (const e of this.events) {
      if (e.t > t) return e.ramp ? prev.v + ((e.v - prev.v) * (t - prev.t)) / (e.t - prev.t) : prev.v;
      prev = e;
    }
    return prev.v;
  }
}

class FakeNode {
  readonly outputs = new Set<FakeNode>();
  connect(n: FakeNode) {
    this.outputs.add(n);
    return n;
  }
  disconnect() {
    this.outputs.clear();
  }
}

class FakeGain extends FakeNode {
  readonly gain = new FakeParam();
}

class FakeSource extends FakeNode {
  buffer: unknown = null;
  loop = false;
  onended: (() => void) | null = null;
  ended = false;
  endAt = Infinity;
  private naturalEnd: number | null = null;
  constructor(private readonly ctx: FakeContext) {
    super();
  }
  start(when = 0, _offset = 0, duration = Infinity) {
    this.naturalEnd = this.endAt = when + duration;
  }
  stop(when = 0) {
    if (this.naturalEnd === null) throw new Error('stop before start');
    this.endAt = Math.min(this.naturalEnd, Math.max(when, this.ctx.currentTime));
  }
}

class FakeContext extends EventTarget {
  currentTime = 0;
  sampleRate = 48000;
  state = 'running';
  readonly gains: FakeGain[] = [];
  readonly sources: FakeSource[] = [];
  private pending: FakeSource[] = [];
  createBuffer() {
    return {};
  }
  createGain() {
    const g = new FakeGain();
    this.gains.push(g);
    return g;
  }
  createBufferSource() {
    const s = new FakeSource(this);
    this.sources.push(s);
    return s;
  }
  /** Renders up to `to`; deliver=false models a throttled main thread. */
  run(to: number, deliver = true) {
    if (this.state !== 'running') return;
    for (;;) {
      const s = this.sources.filter((x) => !x.ended && x.endAt <= to).sort((a, b) => a.endAt - b.endAt)[0];
      if (!s) break;
      this.currentTime = Math.max(this.currentTime, s.endAt);
      s.ended = true;
      if (deliver) s.onended?.();
      else this.pending.push(s);
    }
    this.currentTime = to;
  }
  flush() {
    for (const s of this.pending.splice(0)) s.onended?.();
  }
  setState(state: string) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
  get live() {
    return this.gains.filter((g) => g.outputs.size > 0).length;
  }
  get connected() {
    return [...this.gains, ...this.sources].filter((n) => n.outputs.size > 0).length;
  }
  level(i: number, t: number) {
    return this.gains[i]!.gain.at(t);
  }
}

function setup() {
  const ctx = new FakeContext();
  const advances: number[] = [];
  const player = new PassagePlayer(
    ctx as unknown as AudioContext,
    new FakeNode() as unknown as AudioNode,
    (token) => advances.push(token),
  );
  const buf = (duration: number) => ({ duration }) as AudioBuffer;
  const play = (token: number, energy = 1) => player.transition(token, buf(10), 0, 4, 1, energy);
  return { ctx, advances, player, buf, play };
}

describe('PassagePlayer', () => {
  it('advances before the end and crossfades at equal power', () => {
    const { ctx, advances, play } = setup();
    play(1);
    ctx.run(2.97);
    expect(advances).toEqual([]);
    ctx.run(2.99);
    expect(advances).toEqual([1]);
    play(2, 0.25); // both fades now span 3.0..4.0
    const power = ctx.level(0, 3.5) ** 2 + ctx.level(1, 3.5) ** 2;
    expect(power).toBeCloseTo((1 + 0.25) / 2, 6);
    ctx.run(4.05);
    expect(ctx.live).toBe(1);
    ctx.run(8);
    expect(advances).toEqual([1, 2]);
    expect(ctx.connected).toBe(0);
  });

  it('interrupts mid-fade without a jump or a stale callback', () => {
    const { ctx, advances, play } = setup();
    play(1);
    ctx.run(0.4);
    const before = [0.402, 0.405, 0.41].map((t) => ctx.level(0, t));
    play(2);
    [0.402, 0.405, 0.41].forEach((t, i) => expect(ctx.level(0, t)).toBeCloseTo(before[i]!, 9));
    for (let t = 0.4; t < 1.5; t += 0.001) {
      expect(Math.abs(ctx.level(0, t + 0.001) - ctx.level(0, t))).toBeLessThan(0.005);
    }
    ctx.run(10);
    expect(advances).toEqual([2]);
    expect(ctx.connected).toBe(0);
  });

  it('bounds voices in a storm even when ended events are withheld', () => {
    const { ctx, advances, play } = setup();
    for (let i = 0; i < 100; i++) {
      play(i);
      expect(ctx.live).toBeLessThanOrEqual(6);
      ctx.run(ctx.currentTime + 0.011, false);
    }
    for (let i = 100; i < 150; i++) play(i); // same instant: pending starts are replaced
    expect(ctx.live).toBeLessThanOrEqual(6);
    ctx.flush();
    ctx.run(20);
    expect(advances).toEqual([149]);
    expect(ctx.connected).toBe(0);
  });

  it('handles excerpts shorter than the overlap and rejects empty ones', () => {
    const { ctx, advances, player, buf } = setup();
    player.transition(1, buf(0.005), 0, 1, 1, 1);
    expect(() => player.transition(2, buf(1), 2, 1, 1, 1)).toThrow(RangeError);
    expect(ctx.level(0, 0.0125)).toBeCloseTo(1, 6);
    ctx.run(0.012);
    expect(advances).toEqual([1]);
    expect(ctx.live).toBe(1);
    ctx.run(0.02);
    expect(advances).toEqual([1]);
    expect(ctx.connected).toBe(0);
  });

  it('stop drops queued callbacks and pending starts; dispose cleans up', () => {
    const { ctx, advances, player, play } = setup();
    play(1);
    player.stop(); // never became audible
    expect(ctx.connected).toBe(0);

    play(2);
    ctx.run(2.99, false); // cue has ended, but its event is still queued
    player.stop();
    ctx.flush();
    expect(advances).toEqual([]);
    expect(ctx.level(1, 3.01)).toBeCloseTo(0, 9);
    ctx.run(3.1);
    expect(ctx.connected).toBe(0);

    play(3);
    ctx.run(4);
    const removed = vi.spyOn(ctx, 'removeEventListener');
    player.dispose();
    ctx.run(4.1);
    expect(ctx.connected).toBe(0);
    expect(removed).toHaveBeenCalledTimes(1);
    const created = ctx.gains.length;
    play(4);
    expect(ctx.gains.length).toBe(created);
    expect(advances).toEqual([]);
  });

  it('survives suspension without leaks, ghosts or stale callbacks', () => {
    const { ctx, advances, player, play } = setup();
    play(1);
    ctx.run(1);
    play(2);
    expect(ctx.live).toBe(2);
    ctx.setState('suspended'); // the fading voice is dropped, the current one is kept
    expect(ctx.live).toBe(1);
    ctx.run(100);
    expect(advances).toEqual([]);
    ctx.setState('running');
    ctx.run(4);
    expect(advances).toEqual([2]);

    ctx.setState('suspended');
    play(3);
    play(4);
    expect(ctx.live).toBe(1);
    player.stop();
    expect(ctx.connected).toBe(0);
    ctx.setState('running');
    ctx.run(20);
    expect(advances).toEqual([2]);
  });
});
