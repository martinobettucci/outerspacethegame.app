/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
/**
 * The one reading of the motion decision: the player's choice, and the request
 * of the device (`prefers-reduced-motion`) while the player has not chosen.
 *
 * Scripts read this signal. Style sheets read the root attribute that
 * `motionChoice` writes from it. Nothing else asks the device.
 *
 * Importing this module touches no global. See useReducedMotion for the React subscription.
 */

export type MotionPreference = 'system' | 'full' | 'reduce';

/** Why pictures are held: the device asks for it, or the player chose it. */
export type MotionHoldReason = 'device' | 'choice';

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

/** Told of every change of the device or the choice, even without an edge. */
const watchers = new Set<() => void>();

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

/** The request of the device alone, whatever the player chose. */
export function deviceAsksLessMotion(): boolean {
  return getSystemQuery()?.matches ?? false;
}

/** The player's choice, `'system'` while nothing was chosen. */
export function motionPreference(): MotionPreference {
  return preference;
}

/** Why pictures are held now, or `null` when they move. */
export function motionHold(): MotionHoldReason | null {
  if (preference === 'reduce') return 'choice';
  return preference === 'system' && deviceAsksLessMotion() ? 'device' : null;
}

function isMotionReduced(): boolean {
  return motionHold() !== null;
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

function tellWatchers(): void {
  for (const notify of [...watchers]) {
    try {
      notify();
    } catch (error) {
      reportListenerError(error);
    }
  }
}

function systemChanged(): void {
  publishChange();
  tellWatchers();
}

const listening = () => registrations.size > 0 || watchers.size > 0;

function attachToSystem(): void {
  try {
    getSystemQuery()?.addEventListener('change', systemChanged);
  } catch {
    // Without system events, `matches` stays live and local changes still notify.
  }
}

function detachFromSystem(): void {
  try {
    systemQuery?.removeEventListener('change', systemChanged);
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
      if (!listening()) attachToSystem();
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
    if (!listening()) detachFromSystem();
  },
});

/**
 * Sets the player's choice. `'system'` follows the device; `'full'` and
 * `'reduce'` win over it.
 *
 * Listeners run synchronously, before this returns, if the effective value
 * changed. When called from a listener, they run after the current cycle.
 */
export function setMotion(value: MotionPreference): void {
  const changed = value !== preference;
  preference = value;
  publishChange();
  if (changed) tellWatchers();
}

/** Calls back on each change of the choice or of the device. Returns the release. */
export function subscribeMotion(notify: () => void): () => void {
  if (!listening()) attachToSystem();
  watchers.add(notify);
  return () => {
    if (watchers.delete(notify) && !listening()) detachFromSystem();
  };
}

/** Returns the shared signal. The same object is returned on every call. */
export function motionSignal(): MotionSignal {
  return signal;
}
