/** @verifies docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
// @vitest-environment node
import { EventEmitter, getEventListeners } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attachTermination, sleepUntil, type StopListener } from '../../../src/operations/termination.js';

interface Deferred {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: (error: unknown) => void;
}

function deferred(): Deferred {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

/** Lets every pending microtask run. `setImmediate` is never faked here. */
function flush(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

function handlerCounts(source: EventEmitter): [interrupt: number, terminate: number] {
  return [source.listenerCount('SIGINT'), source.listenerCount('SIGTERM')];
}

function abortListenerCount(signal: AbortSignal): number {
  return getEventListeners(signal, 'abort').length;
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('module import', () => {
  it('registers no process handler', async () => {
    const before = handlerCounts(process);
    vi.resetModules();
    await import('../../../src/operations/termination.js');
    expect(handlerCounts(process)).toEqual(before);
  });
});

describe('attachTermination', () => {
  it.each(['SIGINT', 'SIGTERM'] as const)('forwards %s to the stop listener', async (signal) => {
    const source = new EventEmitter();
    const stop = vi.fn<StopListener>();
    attachTermination(stop, { source });

    source.emit(signal);

    expect(stop).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledWith(signal);
    await flush();
    expect(handlerCounts(source)).toEqual([0, 0]);
  });

  it('subscribes to SIGINT and SIGTERM only', () => {
    const source = new EventEmitter();
    attachTermination(vi.fn<StopListener>(), { source });
    expect(source.eventNames()).toEqual(['SIGINT', 'SIGTERM']);
    expect(handlerCounts(source)).toEqual([1, 1]);
  });

  it('uses process by default and restores it on disposal', () => {
    const [interrupt, terminate] = handlerCounts(process);
    const dispose = attachTermination(vi.fn<StopListener>());
    try {
      expect(handlerCounts(process)).toEqual([interrupt + 1, terminate + 1]);
    } finally {
      dispose();
    }
    expect(handlerCounts(process)).toEqual([interrupt, terminate]);
  });

  it('absorbs repeated and mixed signals while the drain is blocked', async () => {
    const source = new EventEmitter();
    const drain = deferred();
    const stop = vi.fn<StopListener>(() => drain.promise);
    attachTermination(stop, { source });

    source.emit('SIGTERM');
    source.emit('SIGINT');
    await flush();
    source.emit('SIGTERM');

    expect(stop).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledWith('SIGTERM');
    expect(handlerCounts(source)).toEqual([1, 1]);

    drain.resolve();
    await flush();
    expect(handlerCounts(source)).toEqual([0, 0]);

    source.emit('SIGINT');
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('ignores a signal re-emitted synchronously by the stop listener', async () => {
    const source = new EventEmitter();
    const stop = vi.fn<StopListener>(() => {
      source.emit('SIGINT');
    });
    attachTermination(stop, { source });

    source.emit('SIGINT');
    await flush();

    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('keeps handlers owned by others', async () => {
    const source = new EventEmitter();
    const foreign = vi.fn();
    source.on('SIGINT', foreign);
    source.on('SIGTERM', foreign);
    attachTermination(vi.fn<StopListener>(), { source });

    source.emit('SIGINT');
    await flush();

    expect(source.listeners('SIGINT')).toEqual([foreign]);
    expect(source.listeners('SIGTERM')).toEqual([foreign]);
    expect(foreign).toHaveBeenCalledTimes(1);
  });

  it('keeps two attachments of the same listener independent', () => {
    const source = new EventEmitter();
    const stop = vi.fn<StopListener>();
    const disposeFirst = attachTermination(stop, { source });
    attachTermination(stop, { source });

    disposeFirst();
    disposeFirst();
    expect(handlerCounts(source)).toEqual([1, 1]);

    source.emit('SIGTERM');
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('does not stop when disposed earlier in the same emission', () => {
    const source = new EventEmitter();
    const stop = vi.fn<StopListener>();
    source.on('SIGTERM', () => dispose());
    const dispose = attachTermination(stop, { source });

    source.emit('SIGTERM');

    expect(stop).not.toHaveBeenCalled();
    expect(handlerCounts(source)).toEqual([0, 1]);
  });

  it('detaches at once when disposed mid-drain, and still reports a later failure', async () => {
    const source = new EventEmitter();
    const drain = deferred();
    const onError = vi.fn();
    const failure = new Error('snapshot failed');
    const dispose = attachTermination(() => drain.promise, { source, onError });

    source.emit('SIGTERM');
    dispose();
    expect(handlerCounts(source)).toEqual([0, 0]);

    drain.reject(failure);
    await flush();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(failure, 'SIGTERM');
  });

  it.each<[string, (failure: Error) => StopListener]>([
    [
      'throws',
      (failure) => () => {
        throw failure;
      },
    ],
    ['rejects', (failure) => () => Promise.reject(failure)],
  ])('reports and detaches when the stop listener %s', async (_label, createStop) => {
    const source = new EventEmitter();
    const onError = vi.fn();
    const failure = new Error('stop failed');
    attachTermination(createStop(failure), { source, onError });

    expect(() => source.emit('SIGINT')).not.toThrow();
    await flush();

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(failure, 'SIGINT');
    expect(handlerCounts(source)).toEqual([0, 0]);
  });

  it('logs a failure when no reporter is given', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const source = new EventEmitter();
    const failure = new Error('stop failed');
    attachTermination(() => Promise.reject(failure), { source });

    source.emit('SIGINT');
    await flush();

    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('SIGINT'));
    expect(JSON.stringify(log.mock.calls)).not.toContain('stop failed');
  });

  it('logs both errors and detaches when the reporter itself throws', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const source = new EventEmitter();
    const failure = new Error('stop failed');
    const reporterFailure = new Error('reporter failed');
    attachTermination(() => Promise.reject(failure), {
      source,
      onError: () => {
        throw reporterFailure;
      },
    });

    source.emit('SIGTERM');
    await flush();

    expect(log).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('SIGTERM'));
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/reporter failed|stop failed/);
    expect(handlerCounts(source)).toEqual([0, 0]);
  });
});

describe('sleepUntil', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  it('resolves when the delay elapses, not before, and cleans up', async () => {
    const { signal } = new AbortController();
    const onSettled = vi.fn();
    void sleepUntil(100, signal).then(onSettled);

    vi.advanceTimersByTime(99);
    await flush();
    expect(onSettled).not.toHaveBeenCalled();
    expect(abortListenerCount(signal)).toBe(1);

    vi.advanceTimersByTime(1);
    await flush();
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(abortListenerCount(signal)).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('resolves on abort and clears its timer and listener', async () => {
    const controller = new AbortController();
    const sleep = sleepUntil(60_000, controller.signal);
    expect(vi.getTimerCount()).toBe(1);

    controller.abort(new Error('stopping'));

    await expect(sleep).resolves.toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
    expect(abortListenerCount(controller.signal)).toBe(0);
  });

  it('allocates nothing when the signal is already aborted', async () => {
    const signal = AbortSignal.abort();
    const sleep = sleepUntil(60_000, signal);

    expect(vi.getTimerCount()).toBe(0);
    expect(abortListenerCount(signal)).toBe(0);
    await expect(sleep).resolves.toBeUndefined();
  });

  it.each(['abort first', 'sleep first'])('survives abort and expiry in one tick: %s', async (order) => {
    const controller = new AbortController();
    const scheduleAbort = (): void => {
      setTimeout(() => controller.abort(), 100);
    };

    if (order === 'abort first') scheduleAbort();
    const sleep = sleepUntil(100, controller.signal);
    if (order === 'sleep first') scheduleAbort();

    vi.advanceTimersByTime(100);

    await expect(sleep).resolves.toBeUndefined();
    expect(controller.signal.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(abortListenerCount(controller.signal)).toBe(0);
  });

  it('leaves concurrent sleeps on the same signal untouched', async () => {
    const controller = new AbortController();
    const short = sleepUntil(10, controller.signal);
    const long = sleepUntil(1_000, controller.signal);

    vi.advanceTimersByTime(10);
    await short;
    expect(vi.getTimerCount()).toBe(1);
    expect(abortListenerCount(controller.signal)).toBe(1);

    controller.abort();
    await long;
    expect(vi.getTimerCount()).toBe(0);
    expect(abortListenerCount(controller.signal)).toBe(0);
  });

  it.each([0, -25, Number.NEGATIVE_INFINITY])('treats a delay of %d as zero', async (ms) => {
    const { signal } = new AbortController();
    const sleep = sleepUntil(ms, signal);
    // Node rounds a zero timeout up to 1 ms; the fake clock may not.
    vi.advanceTimersByTime(1);
    await expect(sleep).resolves.toBeUndefined();
    expect(abortListenerCount(signal)).toBe(0);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, 2 ** 31])('rejects a delay of %d', async (ms) => {
    const { signal } = new AbortController();
    await expect(sleepUntil(ms, signal)).rejects.toBeInstanceOf(RangeError);
    expect(vi.getTimerCount()).toBe(0);
    expect(abortListenerCount(signal)).toBe(0);
  });
});

describe('composition', () => {
  it('drains a simulation loop on SIGTERM without waiting for the next step', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const source = new EventEmitter();
    const controller = new AbortController();
    let steps = 0;

    const run = async (): Promise<void> => {
      while (!controller.signal.aborted) {
        steps += 1;
        await sleepUntil(50, controller.signal);
      }
    };
    const loop = run();
    attachTermination(
      async () => {
        controller.abort();
        await loop;
      },
      { source },
    );

    vi.advanceTimersByTime(50);
    await flush();
    expect(steps).toBe(2);

    source.emit('SIGTERM');
    await loop;
    await flush();

    expect(steps).toBe(2);
    expect(vi.getTimerCount()).toBe(0);
    expect(handlerCounts(source)).toEqual([0, 0]);
    expect(abortListenerCount(controller.signal)).toBe(0);
  });
});
