/** @verifies docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
import { describe, expect, it } from 'vitest';
import {
  runConsumer,
  type CanonicalEvent,
  type ConsumerMetrics,
  type ConsumerOptions,
} from '../../../src/operations/runConsumer.js';

const SECRET = 'postgres://admin:hunter2@db/jobs';

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(error: Error): void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

/** Lets every pending promise reaction run, without any timer. */
async function settle(): Promise<void> {
  for (let turn = 0; turn < 50; turn += 1) await Promise.resolve();
}

function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`Nothing recorded at index ${index}`);
  return item;
}

interface SleepCall {
  readonly ms: number;
  readonly signal: AbortSignal;
  readonly wait: Deferred<void>;
}

interface Warning {
  readonly code: CanonicalEvent;
  readonly metrics: ConsumerMetrics | undefined;
}

function createHarness(overrides: Partial<ConsumerOptions> = {}) {
  const trace: string[] = [];
  const listeners: (() => void)[] = [];
  const drains: Deferred<number>[] = [];
  const sleeps: SleepCall[] = [];
  const warnings: Warning[] = [];
  const concurrency = { active: 0, peak: 0 };

  const options: ConsumerOptions = {
    onStop(listener) {
      trace.push('subscribe');
      listeners.push(listener);
      return () => {
        trace.push('unsubscribe');
        listeners.splice(listeners.indexOf(listener), 1);
      };
    },
    sleep(ms, signal) {
      trace.push('sleep');
      const wait = deferred<void>();
      signal.addEventListener('abort', () => wait.reject(new Error('aborted')), { once: true });
      sleeps.push({ ms, signal, wait });
      return wait.promise;
    },
    drain() {
      trace.push('drain');
      concurrency.active += 1;
      concurrency.peak = Math.max(concurrency.peak, concurrency.active);
      const query = deferred<number>();
      drains.push(query);
      return query.promise.finally(() => {
        concurrency.active -= 1;
        trace.push('drained');
      });
    },
    async close() {
      trace.push('close');
    },
    warn(code, metrics) {
      warnings.push({ code, metrics });
    },
    maxConsecutiveFailures: 5,
    idleDelayMs: 100,
    maxBackoffMs: 250,
    ...overrides,
  };

  return {
    options,
    trace,
    listeners,
    drains,
    sleeps,
    warnings,
    concurrency,
    stop(): void {
      for (const listener of [...listeners]) listener();
    },
    count(entry: string): number {
      return trace.filter((item) => item === entry).length;
    },
    codes(): CanonicalEvent[] {
      return warnings.map((warning) => warning.code);
    },
  };
}

describe('subscription', () => {
  it('registers exactly one listener before the first drain', async () => {
    const h = createHarness();
    const run = runConsumer(h.options);
    await settle();

    expect(h.trace).toEqual(['subscribe', 'drain']);
    expect(h.listeners).toHaveLength(1);

    at(h.drains, 0).resolve(3);
    await settle();
    at(h.drains, 1).resolve(0);
    await settle();
    h.stop();
    await run;
    expect(h.count('subscribe')).toBe(1);
  });

  it('drains nothing when the stop is delivered during registration', async () => {
    const h = createHarness({
      onStop(listener) {
        listener();
        return () => undefined;
      },
    });

    await expect(runConsumer(h.options)).resolves.toEqual({ reason: 'stopped', closed: true });
    expect(h.trace).toEqual(['close']);
  });

  it('closes without draining when registration fails', async () => {
    const h = createHarness({
      onStop() {
        throw new Error(SECRET);
      },
    });

    await expect(runConsumer(h.options)).resolves.toEqual({
      reason: 'subscription_failed',
      closed: true,
    });
    expect(h.trace).toEqual(['close']);
    expect(h.codes()).toEqual(['consumer.subscription_failed']);
  });

  it('reports a failed removal without changing the result', async () => {
    const h = createHarness({
      onStop(listener) {
        listener();
        return () => {
          throw new Error(SECRET);
        };
      },
    });

    await expect(runConsumer(h.options)).resolves.toEqual({ reason: 'stopped', closed: true });
    expect(h.codes()).toEqual(['consumer.unsubscribe_failed']);
  });
});

describe('pacing', () => {
  it('drains a backlog without sleeping and without overlapping', async () => {
    const h = createHarness();
    const run = runConsumer(h.options);

    for (const [index, handled] of [50, 50, 7].entries()) {
      await settle();
      expect(h.drains).toHaveLength(index + 1);
      at(h.drains, index).resolve(handled);
    }
    await settle();
    expect(h.drains).toHaveLength(4);
    expect(h.sleeps).toHaveLength(0);

    at(h.drains, 3).resolve(0);
    await settle();
    expect(h.sleeps).toHaveLength(1);
    expect(h.concurrency.peak).toBe(1);

    h.stop();
    await run;
  });

  it('waits for the idle delay before querying an empty queue again', async () => {
    const h = createHarness();
    const run = runConsumer(h.options);
    await settle();
    at(h.drains, 0).resolve(0);
    await settle();

    expect(at(h.sleeps, 0).ms).toBe(100);
    expect(h.drains).toHaveLength(1);

    at(h.sleeps, 0).wait.resolve();
    await settle();
    expect(h.drains).toHaveLength(2);

    h.stop();
    at(h.drains, 1).resolve(0);
    await run;
    expect(h.sleeps).toHaveLength(1);
  });

  it('gives up instead of spinning when sleep is broken', async () => {
    const h = createHarness({
      sleep: () => Promise.reject(new Error(SECRET)),
    });
    const run = runConsumer(h.options);
    await settle();
    at(h.drains, 0).resolve(0);

    await expect(run).resolves.toEqual({ reason: 'sleep_failed', closed: true });
    expect(h.drains).toHaveLength(1);
    expect(h.codes()).toEqual(['consumer.sleep_failed']);
  });
});

describe('failures', () => {
  it('doubles the delay up to its bound, then starts over after a success', async () => {
    const h = createHarness();
    const run = runConsumer(h.options);
    await settle();

    for (const [index, expectedMs] of [100, 200, 250, 250].entries()) {
      at(h.drains, index).reject(new Error(SECRET));
      await settle();
      expect(at(h.sleeps, index).ms).toBe(expectedMs);
      expect(h.drains).toHaveLength(index + 1);
      at(h.sleeps, index).wait.resolve();
      await settle();
    }

    at(h.drains, 4).resolve(1);
    await settle();
    at(h.drains, 5).reject(new Error(SECRET));
    await settle();
    expect(at(h.sleeps, 4).ms).toBe(100);
    expect(h.warnings.map((warning) => warning.metrics?.consecutiveFailures)).toEqual([1, 2, 3, 4, 1]);

    h.stop();
    await expect(run).resolves.toEqual({ reason: 'stopped', closed: true });
  });

  it('stops at the failure limit and closes once', async () => {
    const h = createHarness({ maxConsecutiveFailures: 2 });
    const run = runConsumer(h.options);
    await settle();
    at(h.drains, 0).reject(new Error(SECRET));
    await settle();
    at(h.sleeps, 0).wait.resolve();
    await settle();
    at(h.drains, 1).reject(new Error(SECRET));

    await expect(run).resolves.toEqual({ reason: 'failure_limit', closed: true });
    expect(h.sleeps).toHaveLength(1);
    expect(h.count('close')).toBe(1);
    expect(h.warnings).toEqual([
      { code: 'consumer.drain_failed', metrics: { consecutiveFailures: 1 } },
      { code: 'consumer.drain_failed', metrics: { consecutiveFailures: 2 } },
      { code: 'consumer.failure_limit_reached', metrics: { consecutiveFailures: 2 } },
    ]);
  });

  it('treats a synchronous throw from drain as a failure', async () => {
    const h = createHarness({
      maxConsecutiveFailures: 1,
      drain() {
        throw new Error(SECRET);
      },
    });

    await expect(runConsumer(h.options)).resolves.toEqual({
      reason: 'failure_limit',
      closed: true,
    });
  });

  it.each([Number.NaN, -1, 1.5, Number.POSITIVE_INFINITY])(
    'treats a count of %s as a failure',
    async (count) => {
      const h = createHarness({ maxConsecutiveFailures: 1 });
      const run = runConsumer(h.options);
      await settle();
      at(h.drains, 0).resolve(count);

      await expect(run).resolves.toEqual({ reason: 'failure_limit', closed: true });
      expect(h.codes()).toEqual(['consumer.drain_invalid_count', 'consumer.failure_limit_reached']);
    },
  );
});

describe('shutdown', () => {
  it('wakes from an idle sleep that rejects on abort', async () => {
    const h = createHarness();
    const run = runConsumer(h.options);
    await settle();
    at(h.drains, 0).resolve(0);
    await settle();
    expect(at(h.sleeps, 0).signal.aborted).toBe(false);

    h.stop();

    await expect(run).resolves.toEqual({ reason: 'stopped', closed: true });
    expect(at(h.sleeps, 0).signal.aborted).toBe(true);
    expect(h.drains).toHaveLength(1);
    expect(h.warnings).toEqual([]);
  });

  it('wakes from an idle sleep that resolves on abort', async () => {
    const h = createHarness({
      sleep: (_ms, signal) =>
        new Promise<void>((resolve) => {
          signal.addEventListener('abort', () => resolve(), { once: true });
        }),
    });
    const run = runConsumer(h.options);
    await settle();
    at(h.drains, 0).resolve(0);
    await settle();
    h.stop();

    await expect(run).resolves.toEqual({ reason: 'stopped', closed: true });
    expect(h.drains).toHaveLength(1);
  });

  it('cancels a retry delay', async () => {
    const h = createHarness();
    const run = runConsumer(h.options);
    await settle();
    at(h.drains, 0).reject(new Error(SECRET));
    await settle();
    expect(h.sleeps).toHaveLength(1);

    h.stop();

    await expect(run).resolves.toEqual({ reason: 'stopped', closed: true });
    expect(h.drains).toHaveLength(1);
    expect(h.codes()).toEqual(['consumer.drain_failed']);
  });

  it('waits for the drain in flight, then closes without draining again', async () => {
    const h = createHarness();
    const run = runConsumer(h.options);
    await settle();
    h.stop();
    await settle();
    expect(h.trace).toEqual(['subscribe', 'drain']);

    at(h.drains, 0).resolve(50);

    await expect(run).resolves.toEqual({ reason: 'stopped', closed: true });
    expect(h.trace).toEqual(['subscribe', 'drain', 'drained', 'close', 'unsubscribe']);
  });

  it('reports a clean stop when the drain in flight fails, even at the limit', async () => {
    const h = createHarness({ maxConsecutiveFailures: 1 });
    const run = runConsumer(h.options);
    await settle();
    h.stop();
    at(h.drains, 0).reject(new Error(SECRET));

    await expect(run).resolves.toEqual({ reason: 'stopped', closed: true });
    expect(h.sleeps).toHaveLength(0);
    expect(h.codes()).toEqual(['consumer.drain_failed']);
  });

  it('does not start a sleep when the stop arrives while a failure is reported', async () => {
    const h = createHarness({
      warn(): void {
        h.stop();
      },
    });
    const run = runConsumer(h.options);
    await settle();
    at(h.drains, 0).reject(new Error(SECRET));

    await expect(run).resolves.toEqual({ reason: 'stopped', closed: true });
    expect(h.sleeps).toHaveLength(0);
  });

  it('ignores repeated signals and keeps listening until close has settled', async () => {
    const closing = deferred<void>();
    let closeCalls = 0;
    const h = createHarness({
      close() {
        closeCalls += 1;
        return closing.promise;
      },
    });
    const run = runConsumer(h.options);
    await settle();
    const listener = at(h.listeners, 0);
    h.stop();
    h.stop();
    at(h.drains, 0).resolve(0);
    await settle();

    expect(closeCalls).toBe(1);
    expect(h.listeners).toHaveLength(1);
    h.stop();
    await settle();
    closing.resolve();

    await expect(run).resolves.toEqual({ reason: 'stopped', closed: true });
    expect(h.listeners).toHaveLength(0);
    listener();
    await settle();
    expect(closeCalls).toBe(1);
    expect(h.drains).toHaveLength(1);
  });

  it('reports a failed close once and still removes the listener', async () => {
    let closeCalls = 0;
    const h = createHarness({
      close() {
        closeCalls += 1;
        return Promise.reject(new Error(SECRET));
      },
    });
    const run = runConsumer(h.options);
    await settle();
    h.stop();
    at(h.drains, 0).resolve(0);

    await expect(run).resolves.toEqual({ reason: 'stopped', closed: false });
    expect(closeCalls).toBe(1);
    expect(h.listeners).toHaveLength(0);
    expect(h.codes()).toEqual(['consumer.close_failed']);
  });
});

describe('reporting', () => {
  it('never passes error details to the log sink', async () => {
    const received: unknown[][] = [];
    const h = createHarness({
      maxConsecutiveFailures: 1,
      close: () => Promise.reject(new Error(SECRET)),
      warn: (...args) => {
        received.push(args);
      },
    });
    const run = runConsumer(h.options);
    await settle();
    at(h.drains, 0).reject(new Error(SECRET));
    await run;

    // Exact arguments: JSON alone would hide an Error, which serialises to {}.
    expect(received).toEqual([
      ['consumer.drain_failed', { consecutiveFailures: 1 }],
      ['consumer.failure_limit_reached', { consecutiveFailures: 1 }],
      ['consumer.close_failed', undefined],
    ]);
  });

  it('shuts down in order even when the log sink throws', async () => {
    const h = createHarness({
      maxConsecutiveFailures: 1,
      warn() {
        throw new Error('log sink unavailable');
      },
    });
    const run = runConsumer(h.options);
    await settle();
    at(h.drains, 0).reject(new Error(SECRET));

    await expect(run).resolves.toEqual({ reason: 'failure_limit', closed: true });
    expect(h.trace).toEqual(['subscribe', 'drain', 'drained', 'close', 'unsubscribe']);
  });
});

describe('settings', () => {
  const invalidSettings: Partial<ConsumerOptions>[] = [
    { maxConsecutiveFailures: 0 },
    { maxConsecutiveFailures: 1.5 },
    { idleDelayMs: 0 },
    { idleDelayMs: Number.NaN },
    { idleDelayMs: 2_147_483_648, maxBackoffMs: 2_147_483_648 },
    { maxBackoffMs: 99 },
    { maxBackoffMs: Number.POSITIVE_INFINITY },
  ];

  it.each(invalidSettings)('rejects %o before calling anything', async (settings) => {
    const h = createHarness(settings);

    await expect(runConsumer(h.options)).rejects.toBeInstanceOf(RangeError);
    expect(h.trace).toEqual([]);
  });
});
