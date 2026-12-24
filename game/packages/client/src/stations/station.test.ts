/** @verifies docs/BACKLOG.md#O6-31 | docs/DAT.md §2/§14 | docs/DESIGN_SYSTEM_APP.md §5/§8 | CLAUDE.md §21/22 */
import { describe, expect, it, vi } from 'vitest';
import { createStation, StationLoadError, warmUp } from './station';

const Screen = () => null;

describe('createStation', () => {
  it('fetches once, then hands out the screen itself', async () => {
    const fetch = vi.fn(async () => Screen);
    const station = createStation('market', fetch);
    const waiting = station.view();
    expect(waiting).not.toBe(Screen);
    expect(station.view()).toBe(waiting);
    await Promise.all([station.load(), station.load()]);
    await station.load();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(station.view()).toBe(Screen);
  });

  it('names the station that failed, then asks again with a fresh component', async () => {
    const fetch = vi.fn(async () => Screen).mockRejectedValueOnce(new TypeError('offline'));
    const station = createStation('combat', fetch);
    const first = station.view();
    const error = await station.load().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StationLoadError);
    expect(error).toMatchObject({ station: 'combat' });
    expect(station.view()).not.toBe(first);
    await station.load();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(station.view()).toBe(Screen);
  });
});

describe('warmUp', () => {
  function bench(outcomes: readonly ('ok' | 'fail')[]) {
    const order: number[] = [];
    const idle: (() => void)[] = [];
    const stations = outcomes.map((outcome, i) => ({
      load: async () => {
        order.push(i);
        if (outcome === 'fail') throw new Error('offline');
      },
    }));
    const tick = async () => {
      idle.shift()?.();
      await new Promise((done) => setTimeout(done));
    };
    return { order, idle, stations, tick };
  }

  it('fetches one station per idle period and survives a failure', async () => {
    const { order, idle, stations, tick } = bench(['ok', 'fail', 'ok']);
    warmUp(stations, { idle: (run) => void idle.push(run), frugal: () => false });
    expect(order).toEqual([]);
    await tick();
    expect(order).toEqual([0]);
    await tick();
    await tick();
    expect(order).toEqual([0, 1, 2]);
    expect(idle).toHaveLength(0);
  });

  it('stops when the bridge closes', async () => {
    const { order, idle, stations, tick } = bench(['ok', 'ok']);
    const stop = warmUp(stations, { idle: (run) => void idle.push(run), frugal: () => false });
    await tick();
    stop();
    await tick();
    expect(order).toEqual([0]);
  });

  it('fetches nothing in advance when the player saves data', () => {
    const { idle, stations } = bench(['ok']);
    warmUp(stations, { idle: (run) => void idle.push(run), frugal: () => true });
    expect(idle).toHaveLength(0);
  });
});
