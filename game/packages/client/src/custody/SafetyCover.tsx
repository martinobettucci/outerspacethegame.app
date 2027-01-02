/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent, MouseEvent } from 'react';
import {
  CLOSED_COVER,
  advanceCover,
  canDismissCover,
  reconcileCover,
  type CoverEvent,
  type CoverGate,
  type CoverState,
} from './coverLatch';
import './SafetyCover.css';

export interface SafetyCoverProps {
  /** Visible name of the target, e.g. the colony. */
  name: string;
  /** Label of the cover, e.g. "Lift cover" / "Lever le capot". */
  armLabel: string;
  /** Label of the switch, e.g. "Hibernate" / "Hiberner". */
  confirmLabel: string;
  cancelLabel: string;
  /** Stable key of the target. Any change closes the cover. Never displayed. */
  identity: string;
  disabled: boolean;
  /** Raise it from `onConfirm`; lowering it releases the latch. */
  pending: boolean;
  onConfirm: () => void;
  /** Removes motion, in addition to the system preference. */
  reduced: boolean;
}

type Lamp = 'off' | 'standby' | 'armed' | 'busy';

function lampFor(cover: CoverState, gate: CoverGate): Lamp {
  if (gate.pending || cover.phase === 'latched') return 'busy';
  if (cover.phase === 'open') return 'armed';
  return gate.disabled ? 'off' : 'standby';
}

/**
 * Guarded confirmation: lift the cover, then press the switch beneath it.
 *
 * Buttons use `aria-disabled` rather than `disabled`: disabling a focused
 * button drops keyboard focus to the document. The state machine is what
 * refuses unavailable actions.
 */
export function SafetyCover({
  name,
  armLabel,
  confirmLabel,
  cancelLabel,
  identity,
  disabled,
  pending,
  onConfirm,
  reduced,
}: SafetyCoverProps) {
  const id = useId();
  const nameId = `${id}-name`;
  const confirmId = `${id}-confirm`;

  const armRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  // The ref is authoritative, so two events handled before React renders
  // cannot both confirm. The state only mirrors it for rendering.
  const machine = useRef<CoverState>(CLOSED_COVER);
  const [state, setState] = useState<CoverState>(CLOSED_COVER);

  const send = useCallback((event: CoverEvent): boolean => {
    const step = advanceCover(machine.current, event);
    machine.current = step.state;
    setState(step.state);
    return step.confirmed;
  }, []);

  const gate: CoverGate = { identity, disabled, pending };
  const cover = reconcileCover(state, gate);
  const isClosed = cover.phase === 'closed';
  const isOpen = cover.phase === 'open';
  const canDismiss = canDismissCover(cover);
  const canLift = isOpen || (isClosed && !disabled && !pending);
  const awaitsReveal = cover.phase === 'open' && cover.revealedAt === null;

  useLayoutEffect(() => {
    send({ type: 'sync', gate: { identity, disabled, pending } });
  }, [send, identity, disabled, pending]);

  // The cover can close by itself while focus is beneath it. Focus elsewhere
  // in the page is never taken.
  useLayoutEffect(() => {
    if (!isClosed) return;
    const arm = armRef.current;
    const active = arm?.ownerDocument.activeElement ?? null;
    if (active !== null && (active === confirmRef.current || active === cancelRef.current)) {
      arm?.focus({ preventScroll: true });
    }
  }, [isClosed]);

  // Dated at commit rather than at the click, so clicks queued during a slow
  // render still fall inside the settle window.
  useEffect(() => {
    if (awaitsReveal) send({ type: 'reveal', at: performance.now() });
  }, [send, awaitsReveal]);

  const dismissToCover = () => {
    armRef.current?.focus({ preventScroll: true });
    send({ type: 'dismiss' });
  };

  const handleArm = (event: MouseEvent<HTMLButtonElement>) => {
    // Voice control and screen readers may click without focusing, and Escape
    // needs focus inside the control.
    event.currentTarget.focus({ preventScroll: true });
    send({ type: 'lift', gate, clicks: event.detail, at: event.timeStamp });
  };

  const handleConfirm = (event: MouseEvent<HTMLButtonElement>) => {
    const confirmed = send({
      type: 'confirm',
      gate,
      clicks: event.detail,
      at: event.timeStamp,
    });
    if (!confirmed) return;
    try {
      onConfirm();
    } catch (error) {
      send({ type: 'fault' });
      throw error;
    }
  };

  const handleCancel = () => {
    if (canDismiss) dismissToCover();
  };

  const handleConfirmKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    // Enter clicks on keydown and repeats; Space clicks once, on keyup.
    if (event.key === 'Enter' || (event.key === ' ' && !event.repeat)) {
      send({ type: 'press', at: event.timeStamp, repeat: event.repeat });
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' && event.repeat) {
      event.preventDefault();
      return;
    }
    if (event.key !== 'Escape') return;
    // Repeats are swallowed too: holding Escape must not close the cover and
    // then the dialog around it.
    if (!canDismiss && !event.repeat) return;
    event.preventDefault();
    event.stopPropagation();
    if (canDismiss) dismissToCover();
  };

  const handleMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    // Safari does not focus clicked buttons and blurs the active one, which
    // would read as leaving the control. Focus is set explicitly instead.
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (button !== null) {
      event.preventDefault();
      if (button.tabIndex >= 0) button.focus({ preventScroll: true });
    } else if (!isClosed) {
      event.preventDefault();
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      send({ type: 'dismiss' });
    }
  };

  const deckTabIndex = isClosed ? -1 : 0;

  return (
    <div
      className="safe-hinge"
      role="group"
      aria-labelledby={nameId}
      aria-busy={pending}
      data-phase={cover.phase}
      data-lamp={lampFor(cover, gate)}
      data-reduced={reduced}
      onKeyDown={handleKeyDown}
      onMouseDown={handleMouseDown}
      onBlur={handleBlur}
    >
      <span className="safe-hinge__screw" data-corner="tl" aria-hidden="true" />
      <span className="safe-hinge__screw" data-corner="tr" aria-hidden="true" />
      <span className="safe-hinge__screw" data-corner="bl" aria-hidden="true" />
      <span className="safe-hinge__screw" data-corner="br" aria-hidden="true" />

      <div className="safe-hinge__header">
        <span className="safe-hinge__lamp" aria-hidden="true" />
        <span className="safe-hinge__name" id={nameId}>
          {name}
        </span>
      </div>

      <div className="safe-hinge__bay">
        <button
          ref={armRef}
          type="button"
          className="safe-hinge__lid"
          aria-expanded={!isClosed}
          aria-controls={confirmId}
          aria-describedby={nameId}
          aria-disabled={!canLift}
          onClick={handleArm}
        >
          <span className="safe-hinge__placard">{armLabel}</span>
        </button>

        <span className="safe-hinge__pin" aria-hidden="true" />

        <div className="safe-hinge__well">
          <button
            ref={confirmRef}
            id={confirmId}
            type="button"
            className="safe-hinge__switch"
            tabIndex={deckTabIndex}
            aria-describedby={nameId}
            aria-disabled={!isOpen}
            onPointerDown={(event) => {
              send({ type: 'press', at: event.timeStamp, repeat: false });
            }}
            onKeyDown={handleConfirmKeyDown}
            onClick={handleConfirm}
          >
            <span className="safe-hinge__grip" aria-hidden="true" />
            <span className="safe-hinge__legend">{confirmLabel}</span>
          </button>
        </div>
      </div>

      <button
        ref={cancelRef}
        type="button"
        className="safe-hinge__cancel"
        tabIndex={deckTabIndex}
        aria-disabled={!canDismiss}
        onClick={handleCancel}
      >
        {cancelLabel}
      </button>
    </div>
  );
}
