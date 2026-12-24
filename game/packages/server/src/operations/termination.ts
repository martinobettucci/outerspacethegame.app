/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
/**
 * Cooperative shutdown for a dedicated Node process.
 *
 * Importing this module registers nothing. It never exits the process and never
 * sends a signal: the process ends by itself once the consumer has released
 * its own resources (servers, timers, sockets).
 */

export type TerminationSignal = 'SIGINT' | 'SIGTERM';

/** Receives the first signal only. The returned promise represents the drain. */
export type StopListener = (signal: TerminationSignal) => void | Promise<void>;

/** The part of `process` this module needs; any `EventEmitter` satisfies it. */
export interface TerminationSource {
  on(signal: TerminationSignal, handler: () => void): unknown;
  off(signal: TerminationSignal, handler: () => void): unknown;
}

export interface TerminationOptions {
  /** Where signals come from. Defaults to `process`, resolved on call. */
  readonly source?: TerminationSource;
  /** Synchronous reporter for a failed stop. Defaults to `console.error`. */
  readonly onError?: (error: unknown, signal: TerminationSignal) => void;
}

/** Above this delay, Node silently replaces the timeout with 1 ms. */
const MAX_DELAY_MS = 2 ** 31 - 1;

function logStopFailure(_error: unknown, signal: TerminationSignal): void {
  console.error(JSON.stringify({ level: 'error', msg: 'stop_failed', signal }));
}

/**
 * Calls `listener` once, on the first SIGINT or SIGTERM. Later signals are
 * absorbed while the drain is pending. This attachment's handlers are removed
 * when the drain settles, including on failure, so that a process whose stop
 * failed still responds to the next signal with Node's default behaviour.
 *
 * The returned function detaches immediately and can be called repeatedly. It
 * does not cancel a drain that has already started.
 */
export function attachTermination(listener: StopListener, options: TerminationOptions = {}): () => void {
  const source: TerminationSource = options.source ?? process;
  const onError = options.onError ?? logStopFailure;
  let attached = true;
  let closing = false;

  // Fresh closures per attachment: removing them cannot affect another owner,
  // even if the same consumer listener is attached twice.
  const onInterrupt = (): void => requestStop('SIGINT');
  const onTerminate = (): void => requestStop('SIGTERM');

  function detach(): void {
    if (!attached) return;
    attached = false;
    source.off('SIGINT', onInterrupt);
    source.off('SIGTERM', onTerminate);
  }

  function requestStop(signal: TerminationSignal): void {
    // An EventEmitter snapshots its handlers when emitting, so a handler can
    // still be called after being removed earlier in the same emission.
    if (!attached || closing) return;
    closing = true;
    void drain(signal);
  }

  // Must never reject: nothing awaits it, and an unhandled rejection would
  // crash the process in the middle of its shutdown.
  async function drain(signal: TerminationSignal): Promise<void> {
    try {
      await listener(signal);
    } catch (error) {
      reportFailure(error, signal);
    } finally {
      detach();
    }
  }

  function reportFailure(error: unknown, signal: TerminationSignal): void {
    try {
      onError(error, signal);
    } catch (reporterError) {
      logStopFailure(error, signal);
      logStopFailure(reporterError, signal);
    }
  }

  source.on('SIGINT', onInterrupt);
  source.on('SIGTERM', onTerminate);

  return detach;
}

/**
 * Resolves after `ms` milliseconds or as soon as `abortSignal` aborts,
 * whichever comes first. Abortion is an expected outcome here, not an error:
 * check `abortSignal.aborted` after awaiting to tell the two apart.
 *
 * Negative delays count as zero, so a late loop can pass `deadline - now`.
 * Rejects with a `RangeError` if `ms` is NaN or exceeds 2 147 483 647.
 */
export function sleepUntil(ms: number, abortSignal: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (Number.isNaN(ms) || ms > MAX_DELAY_MS) {
      reject(new RangeError(`Sleep delay must be at most ${MAX_DELAY_MS} ms, received ${ms}`));
      return;
    }
    // An already aborted signal never emits "abort" again.
    if (abortSignal.aborted) {
      resolve();
      return;
    }

    const finish = (): void => {
      clearTimeout(timer);
      abortSignal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, Math.max(0, ms));
    abortSignal.addEventListener('abort', finish, { once: true });
  });
}
