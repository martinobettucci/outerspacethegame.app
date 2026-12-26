/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/**
 * Reduced-motion signal: the player's local preference combined with the
 * operating system's `prefers-reduced-motion` setting.
 *
 * The local preference can only add a reduction. It can never cancel one that
 * the operating system asks for.
 *
 * Importing this module touches no global. See useReducedMotion for the React subscription.
 */

type MotionPreference = 'system' | 'reduce';

/** The subset of `MediaQueryList` that motion-aware code needs. */
export interface MotionSignal {
  /** `true` when motion must be reduced. Always computed from live state. */
  readonly matches: boolean;
  addEventListener(type: 'change', fn: () => void): void;
  removeEventListener(type: 'change', fn: () => void): void;
}

/**
 * One subscription. Removing and re-adding a function creates a new
 * registration, so it cannot receive an edge that predates its return.
 */
interface Registration {
  readonly notify: () => void;
  active: boolean;
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

let preference: MotionPreference = 'system';

/** `undefined`: not requested yet. `null`: requested, but unusable. */
let systemQuery: MediaQueryList | null | undefined;

/** Last effective value queued for listeners. Only meaningful while there are any. */
let announced = false;

let draining = false;

const registrations = new Map<() => void, Registration>();

/** Edges awaiting delivery, each with the registrations present when it occurred. */
const pendingEdges: (readonly Registration[])[] = [];

function getSystemQuery(): MediaQueryList | null {
  if (systemQuery !== undefined) return systemQuery;

  // Absence is not remembered: it is cheap to check again, and a module loaded
  // before the DOM exists must still work once it does.
  if (typeof globalThis.matchMedia !== 'function') return null;

  try {
    systemQuery = globalThis.matchMedia(REDUCED_MOTION_QUERY) ?? null;
  } catch {
    // Remembered, so that a render loop does not raise an exception per frame.
    systemQuery = null;
  }
  return systemQuery;
}

function isMotionReduced(): boolean {
  return preference === 'reduce' || (getSystemQuery()?.matches ?? false);
}

function reportListenerError(error: unknown): void {
  if (typeof globalThis.reportError === 'function') {
    globalThis.reportError(error);
  } else {
    console.error(error);
  }
}

function deliver(edge: readonly Registration[]): void {
  for (const registration of edge) {
    // An earlier listener may have removed this one since the edge occurred.
    if (!registration.active) continue;
    try {
      registration.notify();
    } catch (error) {
      reportListenerError(error);
    }
  }
}

/**
 * Queues an edge if the effective value changed, then delivers what is queued.
 *
 * A change made by a listener queues its own cycle instead of nesting. Every
 * edge keeps its cycle even if the value flips back in the meantime: a listener
 * may already have read the intermediate value and must be told to read again.
 */
function publishChange(): void {
  if (registrations.size === 0) return;

  const reduced = isMotionReduced();
  if (reduced !== announced) {
    announced = reduced;
    pendingEdges.push([...registrations.values()]);
  }

  if (draining) return;
  draining = true;
  try {
    for (let edge = pendingEdges.shift(); edge !== undefined; edge = pendingEdges.shift()) {
      deliver(edge);
    }
  } finally {
    draining = false;
  }
}

function attachToSystem(): void {
  try {
    getSystemQuery()?.addEventListener('change', publishChange);
  } catch {
    // Without system events, `matches` stays live and local changes still notify.
  }
}

function detachFromSystem(): void {
  try {
    systemQuery?.removeEventListener('change', publishChange);
  } catch {
    // Harmless: publishChange does nothing while there are no registrations.
  }
}

const signal: MotionSignal = Object.freeze({
  get matches(): boolean {
    return isMotionReduced();
  },

  addEventListener(type: 'change', fn: () => void): void {
    if (type !== 'change' || registrations.has(fn)) return;

    if (registrations.size === 0) {
      attachToSystem();
      // Changes that nobody was listening to are not edges for this listener.
      announced = isMotionReduced();
    }
    registrations.set(fn, { notify: fn, active: true });
  },

  removeEventListener(type: 'change', fn: () => void): void {
    if (type !== 'change') return;

    const registration = registrations.get(fn);
    if (registration === undefined) return;

    registration.active = false;
    registrations.delete(fn);
    if (registrations.size === 0) detachFromSystem();
  },
});

/**
 * Sets the player's local preference. `'system'` follows the operating system;
 * `'reduce'` always reduces motion.
 *
 * Listeners run synchronously, before this returns, if the effective value
 * changed. When called from a listener, they run after the current cycle.
 */
export function setMotion(value: MotionPreference): void {
  preference = value;
  publishChange();
}

/** Returns the shared signal. The same object is returned on every call. */
export function motionSignal(): MotionSignal {
  return signal;
}
