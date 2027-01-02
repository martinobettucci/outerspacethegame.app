/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import {
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import './ApproachSelector.css';

export type ApproachLang = 'en' | 'fr';
export type ApproachPhase = 'orbit' | 'hover' | 'descent' | 'surface';

export interface ApproachSelectorProps {
  lang: ApproachLang;
  phase: ApproachPhase;
  onSelect: (phase: ApproachPhase) => void;
}

/** Detents from left to right. A phase's index is its position on the slot. */
export const APPROACH_PHASES: readonly ApproachPhase[] = ['orbit', 'hover', 'descent', 'surface'];

const LAST_DETENT = APPROACH_PHASES.length - 1;

/** Pointer travel, in CSS pixels, below which a press is a click and not a drag. */
const DRAG_SLACK_PX = 4;

/** Engraved scale of the instrument: illustrative values, not simulation state. */
const ALTITUDES: Record<ApproachPhase, { value: number; unit: 'km' | 'm' }> = {
  orbit: { value: 400, unit: 'km' },
  hover: { value: 1.5, unit: 'km' },
  descent: { value: 120, unit: 'm' },
  surface: { value: 0, unit: 'm' },
};

interface ApproachCopy {
  numberLocale: string;
  control: string;
  altitude: string;
  /** `name` is engraved on the plate, `field` is announced by screen readers. */
  phases: Record<ApproachPhase, { name: string; field: string }>;
}

const COPY: Record<ApproachLang, ApproachCopy> = {
  en: {
    numberLocale: 'en-GB',
    control: 'Demonstration view',
    altitude: 'altitude',
    phases: {
      orbit: { name: 'Orbit', field: 'Orbital interception' },
      hover: { name: 'Flyover', field: 'Low flyover' },
      descent: { name: 'Descent', field: 'Forced landing' },
      surface: { name: 'Ground', field: 'Ground operation' },
    },
  },
  fr: {
    numberLocale: 'fr-FR',
    control: 'Vue de la démonstration',
    altitude: 'altitude',
    phases: {
      orbit: { name: 'Orbite', field: 'Interception orbitale' },
      hover: { name: 'Survol', field: 'Survol à basse altitude' },
      descent: { name: 'Descente', field: 'Atterrissage forcé' },
      surface: { name: 'Sol', field: 'Opération au sol' },
    },
  },
};

export function altitudeLabel(lang: ApproachLang, phase: ApproachPhase): string {
  const { value, unit } = ALTITUDES[phase];
  return `${new Intl.NumberFormat(COPY[lang].numberLocale).format(value)}\u00a0${unit}`;
}

export function phaseValueText(lang: ApproachLang, phase: ApproachPhase): string {
  const copy = COPY[lang];
  return `${copy.phases[phase].field}, ${copy.altitude} ${altitudeLabel(lang, phase)}`;
}

/*
 * Lever geometry. Positions are expressed in detents: 0 is the centre of the
 * first column, 3 the centre of the last, and fractions lie in between.
 */

export interface LeverRail {
  left: number;
  width: number;
}

export interface LeverDrag {
  pointerId: number;
  startX: number;
  /** Distance kept between the pointer and the lever, so a grip never jumps. */
  gripOffset: number;
  position: number;
  /** True once the pointer has moved far enough to be a drag. */
  travelled: boolean;
}

function clampPosition(position: number): number {
  return Math.min(LAST_DETENT, Math.max(0, position));
}

function pointerPosition(clientX: number, rail: LeverRail): number {
  return ((clientX - rail.left) / rail.width) * APPROACH_PHASES.length - 0.5;
}

export function phaseNearest(position: number): ApproachPhase {
  return APPROACH_PHASES[Math.round(clampPosition(position))] ?? 'orbit';
}

/** Horizontal centre of the lever, as a CSS percentage of the rail. */
export function leverOffset(position: number): string {
  return `${((position + 0.5) * 100) / APPROACH_PHASES.length}%`;
}

/**
 * Starts a press. `heldAt` is the lever position when the handpiece itself is
 * gripped, or null when the press lands elsewhere and calls the lever to it.
 */
export function pressLever(
  pointerId: number,
  clientX: number,
  rail: LeverRail,
  heldAt: number | null,
): LeverDrag {
  const pointer = pointerPosition(clientX, rail);
  return {
    pointerId,
    startX: clientX,
    gripOffset: heldAt === null ? 0 : heldAt - pointer,
    position: heldAt ?? Math.round(clampPosition(pointer)),
    travelled: false,
  };
}

export function moveLever(drag: LeverDrag, clientX: number, rail: LeverRail): LeverDrag {
  if (!drag.travelled && Math.abs(clientX - drag.startX) < DRAG_SLACK_PX) return drag;
  return {
    ...drag,
    position: clampPosition(pointerPosition(clientX, rail) + drag.gripOffset),
    travelled: true,
  };
}

export function releaseLever(drag: LeverDrag, clientX: number, rail: LeverRail): ApproachPhase {
  return phaseNearest(moveLever(drag, clientX, rail).position);
}

/**
 * Four-detent playback selector for the tactical demonstration. It only reports
 * the chosen view through `onSelect`; the parent owns `phase`.
 *
 * A native range input carries focus, keyboard and assistive technology. The
 * machined lever is decorative and adds pointer dragging, committed on release.
 */
export function ApproachSelector({ lang, phase, onSelect }: ApproachSelectorProps) {
  const copy = COPY[lang];
  const phaseIndex = APPROACH_PHASES.indexOf(phase);

  const controlRef = useRef<HTMLInputElement>(null);
  const handpieceRef = useRef<HTMLSpanElement>(null);
  // The ref is read by handlers that may run before the next render.
  const dragRef = useRef<LeverDrag | null>(null);
  const [drag, setDrag] = useState<LeverDrag | null>(null);

  const position = drag?.position ?? phaseIndex;
  const aimed = drag === null ? null : phaseNearest(drag.position);

  function trackDrag(next: LeverDrag | null): void {
    dragRef.current = next;
    setDrag(next);
  }

  function select(next: ApproachPhase): void {
    if (next !== phase) onSelect(next);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>): void {
    if (dragRef.current !== null || !event.isPrimary || event.button !== 0) return;
    const onHandpiece =
      event.target instanceof Node && handpieceRef.current?.contains(event.target) === true;
    const rail = event.currentTarget;
    rail.setPointerCapture(event.pointerId);
    controlRef.current?.focus({ preventScroll: true });
    trackDrag(
      pressLever(
        event.pointerId,
        event.clientX,
        rail.getBoundingClientRect(),
        onHandpiece ? phaseIndex : null,
      ),
    );
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>): void {
    const current = dragRef.current;
    if (current === null || current.pointerId !== event.pointerId) return;
    trackDrag(moveLever(current, event.clientX, event.currentTarget.getBoundingClientRect()));
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>): void {
    const current = dragRef.current;
    if (current === null || current.pointerId !== event.pointerId) return;
    const next = releaseLever(
      current,
      event.clientX,
      event.currentTarget.getBoundingClientRect(),
    );
    trackDrag(null);
    select(next);
  }

  /** Also covers pointercancel, for instance when a touch turns into a scroll. */
  function handleLostPointerCapture(event: PointerEvent<HTMLDivElement>): void {
    if (dragRef.current?.pointerId === event.pointerId) trackDrag(null);
  }

  /** Keeps the focus given to the control on pointer down. */
  function handleMouseDown(event: MouseEvent<HTMLDivElement>): void {
    event.preventDefault();
  }

  /** Arrows, Page keys, Home and End are native; Escape lets go of a drag. */
  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key !== 'Escape' || dragRef.current === null) return;
    event.preventDefault();
    event.stopPropagation();
    trackDrag(null);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    trackDrag(null);
    select(phaseNearest(Number(event.currentTarget.value)));
  }

  return (
    <div className="approach-selector" lang={lang}>
      <div className="approach-selector__plate">
        <div
          className="approach-selector__rail"
          data-held={drag?.travelled ? 'true' : undefined}
          style={{ '--approach-lever': leverOffset(position) } as CSSProperties}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onLostPointerCapture={handleLostPointerCapture}
          onMouseDown={handleMouseDown}
        >
          <span className="approach-selector__glass" aria-hidden="true" />
          <div className="approach-selector__track">
            <input
              ref={controlRef}
              className="approach-selector__control"
              type="range"
              min={0}
              max={LAST_DETENT}
              step={1}
              value={phaseIndex}
              aria-label={copy.control}
              aria-valuetext={phaseValueText(lang, phase)}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
            />
            <span className="approach-selector__slot" aria-hidden="true" />
            <span className="approach-selector__glow" aria-hidden="true" />
            <span ref={handpieceRef} className="approach-selector__handpiece" aria-hidden="true">
              <span className="approach-selector__grip" />
            </span>
          </div>
          {APPROACH_PHASES.map((detent, index) => (
            <span
              key={detent}
              className="approach-selector__detent"
              data-state={detent === phase ? 'selected' : detent === aimed ? 'aimed' : 'idle'}
              style={{ '--approach-column': index + 1 } as CSSProperties}
              aria-hidden="true"
            >
              <span className="approach-selector__altitude">
                <span className="approach-selector__led" />
                <span>{altitudeLabel(lang, detent)}</span>
              </span>
              <span className="approach-selector__name">{copy.phases[detent].name}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
