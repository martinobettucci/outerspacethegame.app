/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
/**
 * Supervised loop for a long-running local job consumer.
 *
 * The module owns ordering only: when to drain, when to wait, when to give up
 * and when to close. Signals, timers, storage and logging are injected.
 */

/** Every event the consumer can report. The codes are stable and safe to log. */
export type CanonicalEvent =
  | 'consumer.subscription_failed'
  | 'consumer.drain_failed'
  | 'consumer.drain_invalid_count'
  | 'consumer.failure_limit_reached'
  | 'consumer.sleep_failed'
  | 'consumer.close_failed'
  | 'consumer.unsubscribe_failed';

/** Numeric context only, so that no error text can reach the logs. */
export interface ConsumerMetrics {
  readonly consecutiveFailures: number;
}

export type ConsumerStopReason =
  /** A stop was requested. This wins over a failure that happens meanwhile. */
  | 'stopped'
  /** `maxConsecutiveFailures` drains failed in a row. */
  | 'failure_limit'
  /** Waiting is broken, so continuing would spin. */
  | 'sleep_failed'
  /** No stop listener could be registered, so nothing was drained. */
  | 'subscription_failed';

export interface ConsumerResult {
  readonly reason: ConsumerStopReason;
  /** False when `close()` failed. */
  readonly closed: boolean;
}

export interface ConsumerOptions {
  /**
   * Registers the stop listener and returns its removal function. Called once,
   * before the first drain. The listener may be called any number of times,
   * including synchronously during registration. It stays registered until
   * `close()` has settled.
   */
  onStop(listener: () => void): () => void;
  /**
   * Waits for `ms` milliseconds. Must settle promptly once `signal` aborts,
   * by resolving or by rejecting, and must then release its timer.
   */
  sleep(ms: number, signal: AbortSignal): Promise<void>;
  /**
   * Processes one bounded batch and returns the number of jobs handled. A
   * positive count triggers another drain at once; zero means the queue is
   * empty. Must perform real I/O, so that stop signals can be delivered
   * between two batches.
   */
  drain(signal: AbortSignal): Promise<number>;
  /** Releases resources. Called once, never while a drain is in flight. */
  close(): Promise<void>;
  /** Synchronous log sink. An exception thrown here is ignored. */
  warn(code: CanonicalEvent, metrics?: ConsumerMetrics): void;
  /** Consecutive failed drains that end the loop. Integer, at least 1. */
  readonly maxConsecutiveFailures: number;
  /** Wait after an empty drain, and first retry delay. Integer, at least 1. */
  readonly idleDelayMs: number;
  /**
   * Upper bound of the retry delay. Integer, at least `idleDelayMs`.
   * Defaults to 30 seconds, or to `idleDelayMs` when that is longer.
   */
  readonly maxBackoffMs?: number;
}

const DEFAULT_MAX_BACKOFF_MS = 30_000;

/** Common timer implementations fire almost immediately beyond this value. */
const MAX_TIMER_DELAY_MS = 2_147_483_647;

function assertInteger(name: string, value: number, min: number, max: number): void {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} must be an integer between ${min} and ${max}`);
  }
}

/**
 * Runs the consumer until a stop is requested or it can no longer make
 * progress, then closes it.
 *
 * Rejects only with a `RangeError` for invalid settings. In that case nothing
 * was called, and the caller still owns its resources. Every runtime failure is
 * reported through `warn` and the returned reason.
 */
export async function runConsumer(options: ConsumerOptions): Promise<ConsumerResult> {
  const { maxConsecutiveFailures, idleDelayMs } = options;
  const maxBackoffMs = options.maxBackoffMs ?? Math.max(idleDelayMs, DEFAULT_MAX_BACKOFF_MS);
  assertInteger('maxConsecutiveFailures', maxConsecutiveFailures, 1, Number.MAX_SAFE_INTEGER);
  assertInteger('idleDelayMs', idleDelayMs, 1, MAX_TIMER_DELAY_MS);
  assertInteger('maxBackoffMs', maxBackoffMs, idleDelayMs, MAX_TIMER_DELAY_MS);

  const stop = new AbortController();
  // A function, because TypeScript would keep a narrowed `aborted` across awaits.
  const stopRequested = (): boolean => stop.signal.aborted;

  // The `catch` clauses below bind no error on purpose: a database error can
  // carry SQL, parameters or credentials.

  const report = (code: CanonicalEvent, metrics?: ConsumerMetrics): void => {
    try {
      options.warn(code, metrics);
    } catch {
      // A broken log sink must not prevent an orderly shutdown.
    }
  };

  /** Returns the number of jobs handled, or the code of the failure. */
  const attemptDrain = async (): Promise<number | CanonicalEvent> => {
    try {
      const count = await options.drain(stop.signal);
      return Number.isSafeInteger(count) && count >= 0 ? count : 'consumer.drain_invalid_count';
    } catch {
      return 'consumer.drain_failed';
    }
  };

  /** Returns false when the wait failed for a reason other than a stop. */
  const pause = async (ms: number): Promise<boolean> => {
    if (stopRequested()) return true;
    try {
      await options.sleep(ms, stop.signal);
      return true;
    } catch {
      return stopRequested();
    }
  };

  const consume = async (): Promise<ConsumerStopReason> => {
    let consecutiveFailures = 0;

    while (!stopRequested()) {
      const outcome = await attemptDrain();
      let delayMs = idleDelayMs;

      if (typeof outcome === 'number') {
        consecutiveFailures = 0;
        // There may be more work: stay awake until a drain finds nothing.
        if (outcome > 0) continue;
      } else {
        consecutiveFailures += 1;
        report(outcome, { consecutiveFailures });
        if (stopRequested()) return 'stopped';
        if (consecutiveFailures >= maxConsecutiveFailures) {
          report('consumer.failure_limit_reached', { consecutiveFailures });
          return 'failure_limit';
        }
        delayMs = Math.min(maxBackoffMs, idleDelayMs * 2 ** (consecutiveFailures - 1));
      }

      if (!(await pause(delayMs))) {
        report('consumer.sleep_failed');
        return 'sleep_failed';
      }
    }

    return 'stopped';
  };

  const close = async (): Promise<boolean> => {
    try {
      await options.close();
      return true;
    } catch {
      report('consumer.close_failed');
      return false;
    }
  };

  let unsubscribe: (() => void) | undefined;
  try {
    unsubscribe = options.onStop(() => stop.abort());
  } catch {
    report('consumer.subscription_failed');
  }

  const reason: ConsumerStopReason = unsubscribe === undefined ? 'subscription_failed' : await consume();
  const closed = await close();

  // Removed last: without a listener, a repeated signal during `close()` would
  // fall back to the default action of the host and kill the process.
  if (unsubscribe !== undefined) {
    try {
      unsubscribe();
    } catch {
      report('consumer.unsubscribe_failed');
    }
  }

  return { reason, closed };
}
