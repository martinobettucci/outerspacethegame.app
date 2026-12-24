/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

/** What caused the work: an HTTP request or a parent work item, never both. */
type Origin =
  | { readonly requestId: string; readonly parentId?: never }
  | { readonly parentId: string; readonly requestId?: never };

/**
 * Says that the database acknowledged the scheduling of `eventId`.
 * It does not say that the surrounding transaction committed.
 */
export type WorkQueued = Origin & {
  readonly tag: 'work.queued';
  readonly eventId: string;
};

/** Receives linkages. Should be synchronous and quick; its failures are discarded. */
export type LinkSink = (link: WorkQueued) => void;

/** Runs a callback inside one given request context and returns its result. */
export type RunIn = <T>(fn: () => T) => T;

interface Context {
  readonly origin: Origin;
  readonly sink: LinkSink;
}

// Each context is reachable only from the async work it covers: nothing is indexed here.
const storage = new AsyncLocalStorage<Context | undefined>();

const MAX_INT64 = '9223372036854775807';
const CANONICAL_POSITIVE = /^[1-9][0-9]{0,18}$/;

/** True for a canonical decimal string between 1 and 2^63 - 1. Never coerces. */
export function isWorkId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    CANONICAL_POSITIVE.test(value) &&
    // At equal length, lexicographic order is numeric order.
    (value.length < MAX_INT64.length || value <= MAX_INT64)
  );
}

/**
 * Creates a request context with a fresh UUIDv4 and returns its runner.
 * The runner may be called again to re-enter the same request where the
 * framework has lost the async context.
 */
export function openRequest(sink: LinkSink): RunIn {
  const context: Context = { origin: { requestId: randomUUID() }, sink };
  return (fn) => storage.run(context, fn);
}

/** Runs `fn` in its own new request context. Results and errors pass through unchanged. */
export function currentRequestId(): string | undefined {
  return storage.getStore()?.origin.requestId;
}

export function runRequest<T>(sink: LinkSink, fn: () => T): T {
  return openRequest(sink)(fn);
}

/**
 * Runs `fn` as the processing of work item `parentId`, isolated from any outer context.
 * If the ID is malformed, `fn` still runs, but silently.
 */
export function runWork<T>(parentId: unknown, sink: LinkSink, fn: () => T): T {
  const context: Context | undefined = isWorkId(parentId) ? { origin: { parentId }, sink } : undefined;
  return storage.run(context, fn);
}

/**
 * Call once the database has returned the ID of the scheduled work.
 * Does nothing outside a context or for a malformed ID, and never throws.
 */
export function noteQueued(eventId: unknown): void {
  const context = storage.getStore();
  if (context === undefined || !isWorkId(eventId)) return;

  const { origin, sink } = context;
  const link: WorkQueued = { tag: 'work.queued', ...origin, eventId };
  try {
    // The sink runs without a context, so it cannot recurse through noteQueued.
    storage.run(undefined, () => {
      const result: unknown = sink(link);
      // An async sink also satisfies LinkSink; its rejection must not reach the process.
      if (typeof result === 'object' && result !== null) {
        void Promise.resolve(result).catch(() => undefined);
      }
    });
  } catch {
    // Losing a linkage is acceptable; interrupting the game is not.
  }
}
