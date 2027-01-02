/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { describe, expect, it, vi } from 'vitest';
import { LocalStage, type Heard } from './localStage';

type Event = { kind: 'set' | 'target'; v: number; t: number; tau: number };

/** Has no cancel methods, so any attempt to cancel automation throws. */
class FakeParam {
  readonly events: Event[] = [];
  constructor(public value: number) {}
  setValueAtTime(v: number, t: number): void {
    this.events.push({ kind: 'set', v, t, tau: 1 });
  }
  setTargetAtTime(v: number, t: number, tau: number): void {
    this.events.push({ kind: 'target', v, t, tau });
  }
  at(time: number): number {
    let v = this.value,
      target = v,
      tau = 1,
      t0 = 0;
    const evaluate = (t: number): number => target + (v - target) * Math.exp(-(t - t0) / tau);
    for (const e of this.events) {
      if (e.t > time) break;
      v = e.kind === 'set' ? e.v : evaluate(e.t);
      target = e.v;
      tau = e.tau;
      t0 = e.t;
    }
    return evaluate(time);
  }
}

class FakeNode {
  readonly outputs = new Set<unknown>();
  connect(node: unknown): unknown {
    this.outputs.add(node);
    return node;
  }
  disconnect(): void {
    this.outputs.clear();
  }
}
class FakeGain extends FakeNode {
  readonly gain = new FakeParam(1);
}
class FakePan extends FakeNode {
  readonly pan = new FakeParam(0);
}
class FakeFilter extends FakeNode {
  type = 'lowpass';
  readonly frequency = new FakeParam(350);
  readonly Q = new FakeParam(1);
}
class FakeSource extends FakeNode {
  buffer: AudioBuffer | null = null;
  loop = false;
  onended: (() => void) | null = null;
  readonly playbackRate = new FakeParam(1);
  startedAt = -1;
  offset = -1;
  stopAt = Infinity;
  stops = 0;
  ended = false;
  start(t: number, offset: number): void {
    this.startedAt = t;
    this.offset = offset;
  }
  stop(t: number): void {
    this.stopAt = t;
    this.stops++;
  }
}

class FakeContext {
  currentTime = 0;
  sampleRate = 48000;
  state = 'running';
  loseEnded = false;
  readonly sources: FakeSource[] = [];
  readonly gains: FakeGain[] = [];
  readonly pans: FakePan[] = [];
  readonly filters: FakeFilter[] = [];
  createBufferSource(): FakeSource {
    return keep(this.sources, new FakeSource());
  }
  createGain(): FakeGain {
    return keep(this.gains, new FakeGain());
  }
  createStereoPanner(): FakePan {
    return keep(this.pans, new FakePan());
  }
  createBiquadFilter(): FakeFilter {
    return keep(this.filters, new FakeFilter());
  }
  advance(dt: number): void {
    this.currentTime += dt;
    for (const s of this.sources) {
      if (s.ended || s.stopAt > this.currentTime) continue;
      s.ended = true;
      if (!this.loseEnded) s.onended?.();
    }
  }
}

function keep<T>(list: T[], item: T): T {
  list.push(item);
  return item;
}
function nth<T>(list: readonly T[], i: number): T {
  const item = list[i];
  if (item === undefined) throw new Error(`missing item ${i}`);
  return item;
}
const makeBuffer = (duration = 2): AudioBuffer => ({ duration }) as unknown as AudioBuffer;
const machine = (id: string, over: Partial<Heard> = {}): Heard => ({
  id,
  clip: `${id}.wav`,
  pan: 0,
  gain: 0.8,
  cutoff: 5000,
  rate: 1,
  ...over,
});

async function flush(): Promise<void> {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}
function deferred() {
  let resolve!: (b: AudioBuffer | null) => void;
  const promise = new Promise<AudioBuffer | null>((ok) => {
    resolve = ok;
  });
  return { promise, resolve };
}
function rig(decode: (clip: string) => Promise<AudioBuffer | null> = async () => makeBuffer()) {
  const ctx = new FakeContext();
  const bus = new FakeNode();
  const resolve = vi.fn(decode);
  const stage = new LocalStage(ctx as unknown as AudioContext, bus as unknown as AudioNode, resolve);
  const bring = async (...heard: Heard[]): Promise<void> => {
    stage.update(heard);
    await flush();
    stage.update(heard);
  };
  return { ctx, bus, resolve, stage, bring };
}
function expectSamePhase(a: number, b: number, duration: number): void {
  const d = Math.abs(a - b) % duration;
  expect(Math.min(d, duration - d)).toBeLessThan(1e-4);
}

describe('LocalStage', () => {
  it('shares one decode between ids and starts on the update after it settles', async () => {
    const job = deferred();
    const { ctx, bus, resolve, stage } = rig(() => job.promise);
    const heard = [machine('a', { clip: 'saw' }), machine('b', { clip: 'saw' })];
    stage.update(heard);
    stage.update(heard);
    expect(resolve).toHaveBeenCalledTimes(1);
    job.resolve(makeBuffer());
    await flush();
    expect(ctx.sources).toHaveLength(0);
    stage.update(heard);
    stage.update(heard);
    expect(ctx.sources).toHaveLength(2);
    expect(nth(ctx.sources, 0).loop).toBe(true);
    expect(nth(ctx.sources, 0).offset).not.toBe(nth(ctx.sources, 1).offset);
    expect(nth(ctx.pans, 0).outputs.has(bus)).toBe(true);
  });

  it('ignores decodes that settle after exit, stop or dispose', async () => {
    for (const leave of ['exit', 'stop', 'dispose'] as const) {
      const job = deferred();
      const { ctx, stage } = rig(() => job.promise);
      stage.update([machine('a')]);
      if (leave === 'exit') stage.update([]);
      else stage[leave]();
      job.resolve(makeBuffer());
      await flush();
      stage.update([]);
      expect(ctx.sources).toHaveLength(0);
    }
  });

  it('reuses a pending decode when a machine leaves and returns', async () => {
    const job = deferred();
    const { ctx, resolve, stage } = rig(() => job.promise);
    stage.update([machine('a')]);
    stage.stop();
    stage.update([machine('a')]);
    job.resolve(makeBuffer());
    await flush();
    stage.update([machine('a')]);
    expect(resolve).toHaveBeenCalledTimes(1);
    expect(ctx.sources).toHaveLength(1);
  });

  // @verifies docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14.2
  it('lets a stopped machine slow down and die instead of cutting it', async () => {
    const { ctx, stage, bring } = rig();
    await bring(machine('a'));
    ctx.advance(0.5);
    stage.update([], new Set(['a']));
    const source = nth(ctx.sources, 0);
    const gain = nth(ctx.gains, 0).gain;
    expect(source.stopAt - ctx.currentTime).toBeGreaterThan(1.2);
    expect(gain.at(ctx.currentTime + 0.3)).toBeGreaterThan(0.2);
    expect(gain.at(source.stopAt)).toBeLessThan(0.02);
    expect(source.playbackRate.at(ctx.currentTime + 1)).toBeLessThan(0.7);
    ctx.advance(2);
    expect(source.ended).toBe(true);
  });

  it('gives its speed back to a machine that starts again while it winds down', async () => {
    const { ctx, stage, bring } = rig();
    await bring(machine('a'));
    ctx.advance(0.5);
    stage.update([], new Set(['a']));
    ctx.advance(0.4);
    stage.update([machine('a')]);
    ctx.advance(3);
    const source = nth(ctx.sources, 0);
    expect(ctx.sources).toHaveLength(1);
    expect(source.ended).toBe(false);
    expect(source.playbackRate.at(ctx.currentTime)).toBeCloseTo(1, 3);
    expect(nth(ctx.gains, 0).gain.at(ctx.currentTime)).toBeCloseTo(0.8, 3);
  });

  it('holds a lifted voice above unity', async () => {
    const { ctx, bring } = rig();
    await bring(machine('a', { gain: 2.4 }));
    expect(nth(ctx.gains, 0).gain.at(2)).toBeCloseTo(2.4, 3);
  });

  it('revives a fading voice without a jump in gain or pan', async () => {
    const { ctx, stage, bring } = rig();
    await bring(machine('a', { pan: -1 }));
    ctx.advance(0.2);
    stage.update([]);
    expect(nth(ctx.sources, 0).stopAt).toBeCloseTo(0.46, 6);
    ctx.advance(0.05);
    stage.update([machine('a', { pan: 1 })]);
    ctx.advance(1);
    expect(ctx.sources).toHaveLength(1);
    expect(nth(ctx.sources, 0).ended).toBe(false);
    for (const p of [nth(ctx.gains, 0).gain, nth(ctx.pans, 0).pan]) {
      for (let t = 0.021; t < 1.2; t += 0.001) {
        expect(Math.abs(p.at(t) - p.at(t - 0.001))).toBeLessThan(0.06);
      }
    }
    expect(nth(ctx.gains, 0).gain.at(1.2)).toBeCloseTo(0.8, 6);
  });

  it('resumes at the integrated phase after being virtualized', async () => {
    const { ctx, stage, bring } = rig();
    await bring(machine('a'));
    ctx.advance(0.1);
    stage.update([machine('a', { rate: 1.5 })]);
    ctx.advance(0.2);
    stage.update([]);
    ctx.advance(1);
    await bring(machine('a', { rate: 0.8 }));
    const old = nth(ctx.sources, 0);
    const next = nth(ctx.sources, 1);
    expect(old.ended).toBe(true);
    const steps = 20000;
    const h = (next.startedAt - old.startedAt) / steps;
    let pos = old.offset;
    for (let i = 0; i < steps; i++) pos += h * old.playbackRate.at(old.startedAt + (i + 0.5) * h);
    expectSamePhase(pos, next.offset, 2);
    expect(ctx.gains).toHaveLength(1);
  });

  it('keeps 96 phases and falls back to the seeded offset after eviction', async () => {
    for (const others of [95, 96]) {
      const { ctx, bring } = rig();
      await bring(machine('first'));
      for (let i = 0; i < others; i++) {
        ctx.advance(0.3);
        await bring(machine(`other${i}`));
      }
      ctx.advance(0.3);
      await bring(machine('first'));
      const a = nth(ctx.sources, 0);
      const b = nth(ctx.sources, ctx.sources.length - 1);
      if (others === 96) expect(b.offset).toBe(a.offset);
      else expectSamePhase(b.offset, a.offset + b.startedAt - a.startedAt, 2);
    }
  });

  it('crossfades when an id is rebound to another clip', async () => {
    const { ctx, bring } = rig();
    await bring(machine('a', { clip: 'one' }));
    ctx.advance(0.1);
    await bring(machine('a', { clip: 'two' }));
    expect(ctx.sources).toHaveLength(2);
    expect(nth(ctx.sources, 0).stopAt).toBeLessThan(1);
    expect(nth(ctx.sources, 1).stopAt).toBe(Infinity);
  });

  it('stays bounded under churn and disconnects everything after stop', async () => {
    const { ctx, stage, bring } = rig();
    for (let tick = 0; tick < 60; tick++) {
      await bring(...Array.from({ length: 10 }, (_, i) => machine(`m${(tick * 8 + i) % 50}`)));
      const playing = ctx.sources.filter((s) => !s.ended);
      expect(playing.length).toBeLessThanOrEqual(24);
      expect(playing.filter((s) => s.stopAt >= 1e9).length).toBeLessThanOrEqual(8);
      ctx.advance(0.05);
    }
    expect(ctx.sources.length).toBeGreaterThan(24);
    expect(ctx.gains.length).toBeLessThanOrEqual(24);
    stage.stop();
    ctx.advance(1);
    expect(ctx.sources.every((s) => s.ended && s.outputs.size === 0)).toBe(true);
    expect(ctx.pans.every((p) => p.outputs.size === 0)).toBe(true);
  });

  it('reclaims strips when the ended event is lost', async () => {
    const { ctx, stage, bring } = rig();
    ctx.loseEnded = true;
    await bring(machine('a'));
    stage.update([]);
    ctx.advance(0.5);
    await bring(machine('b'));
    expect(ctx.sources).toHaveLength(2);
    expect(ctx.gains).toHaveLength(1);
  });

  it('backs off after null, rejection and synchronous throw', async () => {
    const outcomes: Array<() => Promise<AudioBuffer | null>> = [
      async () => null,
      () => Promise.reject(new Error('decode')),
      () => {
        throw new Error('sync');
      },
      async () => makeBuffer(),
    ];
    let call = 0;
    const { ctx, resolve, bring } = rig(() => nth(outcomes, call++)());
    for (let i = 1; i <= 4; i++) {
      await bring(machine('a'));
      await bring(machine('a'));
      expect(resolve).toHaveBeenCalledTimes(i);
      ctx.advance(2.1);
    }
    expect(ctx.sources).toHaveLength(1);
  });

  // A near voice goes above unity, up to the ceiling of AUDIO_PLAN §14.1.
  it('skips non-finite and duplicate entries and clamps ranges', async () => {
    const { ctx, resolve, bring } = rig();
    await bring(
      machine('bad', { gain: NaN }),
      machine('worse', { rate: Infinity }),
      machine('ok', { pan: 9, gain: 90, cutoff: 1e9, rate: 99 }),
      machine('ok', { clip: 'duplicate' }),
    );
    expect(resolve.mock.calls.map((c) => c[0])).toEqual(['ok.wav']);
    expect(nth(ctx.pans, 0).pan.at(1)).toBe(1);
    expect(nth(ctx.gains, 0).gain.at(2)).toBeCloseTo(6, 6);
    expect(nth(ctx.filters, 0).frequency.at(1)).toBe(20000);
    expect(nth(ctx.sources, 0).playbackRate.at(1)).toBe(4);
  });

  it('disposes once with a fade, or immediately on a closed context', async () => {
    const live = rig();
    await live.bring(machine('a'));
    live.stage.dispose();
    live.stage.dispose();
    live.stage.update([machine('a')]);
    const source = nth(live.ctx.sources, 0);
    expect(source.stops).toBe(1);
    expect(nth(live.ctx.pans, 0).outputs.size).toBe(1);
    live.ctx.advance(0.5);
    expect(source.outputs.size).toBe(0);
    expect(nth(live.ctx.pans, 0).outputs.size).toBe(0);
    expect(live.ctx.sources).toHaveLength(1);

    const closed = rig();
    await closed.bring(machine('a'));
    closed.ctx.state = 'closed';
    closed.stage.dispose();
    expect(nth(closed.ctx.pans, 0).outputs.size).toBe(0);
  });
});
