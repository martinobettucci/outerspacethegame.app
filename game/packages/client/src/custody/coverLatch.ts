/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/**
 * Pure state machine behind SafetyCover. No DOM, no clock, no React.
 *
 * Every timestamp must come from one monotonic clock. The component uses the
 * `performance` time origin, shared by `performance.now()` and
 * `Event.timeStamp`.
 */

/**
 * Minimum time between the cover being shown open and the start of a press
 * that may confirm. It absorbs the second half of a double click.
 */
export const COVER_SETTLE_MS = 450;

/** What the owner currently says about the target. */
export interface CoverGate {
  /** Stable key of the target. Any change closes the cover. */
  readonly identity: string;
  readonly disabled: boolean;
  readonly pending: boolean;
}

export type CoverState =
  | { readonly phase: 'closed' }
  | {
      readonly phase: 'open';
      /** Target for which the cover was lifted. */
      readonly identity: string;
      /** When the open cover was rendered; null until then. */
      readonly revealedAt: number | null;
      /** Start of the latest press on the confirm control, if any. */
      readonly pressedAt: number | null;
    }
  | {
      readonly phase: 'latched';
      readonly identity: string;
      /** True once the owner has reported `pending` for this confirmation. */
      readonly acknowledged: boolean;
    };

export type CoverPhase = CoverState['phase'];

interface Activation {
  readonly gate: CoverGate;
  /**
   * `MouseEvent.detail`: 0 for keyboard and assistive technology, 1 for a
   * single pointer click, 2 or more inside a multi-click chain.
   */
  readonly clicks: number;
  readonly at: number;
}

export type CoverEvent =
  /** Owner props changed. */
  | { readonly type: 'sync'; readonly gate: CoverGate }
  /** The cover itself was activated: opens it, or closes it once settled. */
  | ({ readonly type: 'lift' } & Activation)
  /** The open cover has been committed to the screen. */
  | { readonly type: 'reveal'; readonly at: number }
  /** A pointer or key went down on the confirm control. */
  | { readonly type: 'press'; readonly at: number; readonly repeat: boolean }
  /** The confirm control was activated. */
  | ({ readonly type: 'confirm' } & Activation)
  /** Escape, cancel, or focus leaving the control. */
  | { readonly type: 'dismiss' }
  /** The owner's callback threw synchronously. */
  | { readonly type: 'fault' };

export interface CoverStep {
  readonly state: CoverState;
  /** True for the single transition that must call `onConfirm`. */
  readonly confirmed: boolean;
}

export const CLOSED_COVER: CoverState = { phase: 'closed' };

type OpenCover = Extract<CoverState, { phase: 'open' }>;

const stay = (state: CoverState): CoverStep => ({ state, confirmed: false });

/** Fails closed: an unrevealed cover or a NaN timestamp is never settled. */
const isSettled = (cover: OpenCover, at: number): boolean =>
  cover.revealedAt !== null && at - cover.revealedAt >= COVER_SETTLE_MS;

/**
 * Applies the owner's props to a state. Returns the same reference when
 * nothing changes. The component also calls this while rendering, so a stale
 * cover is never painted, even for one frame.
 */
export function reconcileCover(state: CoverState, gate: CoverGate): CoverState {
  if (state.phase === 'closed') return state;
  if (state.identity !== gate.identity) return CLOSED_COVER;

  if (state.phase === 'open') {
    return gate.disabled || gate.pending ? CLOSED_COVER : state;
  }

  if (gate.pending) {
    return state.acknowledged ? state : { ...state, acknowledged: true };
  }
  return state.acknowledged || gate.disabled ? CLOSED_COVER : state;
}

/**
 * Whether Escape, cancel or leaving closes the cover. A latch the owner never
 * acknowledged stays dismissible, otherwise it could remain stuck forever.
 */
export function canDismissCover(state: CoverState): boolean {
  return state.phase === 'open' || (state.phase === 'latched' && !state.acknowledged);
}

function lift(current: CoverState, event: Activation): CoverStep {
  const state = reconcileCover(current, event.gate);
  if (event.clicks > 1) return stay(state);

  switch (state.phase) {
    case 'closed':
      if (event.gate.disabled || event.gate.pending) return stay(state);
      return stay({
        phase: 'open',
        identity: event.gate.identity,
        revealedAt: null,
        pressedAt: null,
      });
    case 'open':
      return stay(isSettled(state, event.at) ? CLOSED_COVER : state);
    case 'latched':
      return stay(state);
  }
}

function confirm(current: CoverState, event: Activation): CoverStep {
  const state = reconcileCover(current, event.gate);
  if (state.phase !== 'open') return stay(state);

  // Assistive technology may click without any preceding press (detail 0).
  // A pointer click without a press on this control is a click-through.
  const hasOrigin = state.pressedAt !== null || event.clicks === 0;
  const startedAt = state.pressedAt ?? event.at;

  if (event.clicks > 1 || !hasOrigin || !isSettled(state, startedAt)) {
    return stay({ ...state, pressedAt: null });
  }
  return {
    state: { phase: 'latched', identity: state.identity, acknowledged: false },
    confirmed: true,
  };
}

export function advanceCover(state: CoverState, event: CoverEvent): CoverStep {
  switch (event.type) {
    case 'sync':
      return stay(reconcileCover(state, event.gate));
    case 'lift':
      return lift(state, event);
    case 'reveal':
      return stay(
        state.phase === 'open' && state.revealedAt === null ? { ...state, revealedAt: event.at } : state,
      );
    case 'press':
      if (state.phase !== 'open') return stay(state);
      // An auto-repeated key dates from before any settle window, so the
      // click it may produce is rejected.
      return stay({
        ...state,
        pressedAt: event.repeat ? Number.NEGATIVE_INFINITY : event.at,
      });
    case 'confirm':
      return confirm(state, event);
    case 'dismiss':
      return stay(canDismissCover(state) ? CLOSED_COVER : state);
    case 'fault':
      return stay(CLOSED_COVER);
  }
}
