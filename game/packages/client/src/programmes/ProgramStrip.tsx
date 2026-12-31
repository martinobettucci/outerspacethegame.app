/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
import { useEffect, useId, useRef, useState } from 'react';
import type { FocusEvent, ReactNode, Ref } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Circle,
  ListChecks,
  Lock,
  Pencil,
  Play,
  Square,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import './programme.css';

export type ProgramStripProps = {
  name: string;
  locale: 'fr' | 'en';
  state: 'off' | 'ready' | 'active' | 'blocked' | 'stopped';
  /** Zero based index of the current leg. A value equal to steps.length means every leg is complete. */
  leg: number;
  steps: readonly { name: string; description: string }[];
  /** Display text already formatted by the host. */
  deadline: string | null;
  reason: string | null;
  onEdit: () => void;
  /** A signed tape is immutable. A blocked captain can resume the same step. */
  onResume?: () => void;
  signed?: boolean;
  onStop: () => void;
  onReview: () => void;
  busy: boolean;
  /** Optional artwork for the 260 by 78 slot at the top of the strip. */
  picture?: ReactNode;
};

type Locale = ProgramStripProps['locale'];
type ProgramState = ProgramStripProps['state'];

export type LegMark = 'done' | 'running' | 'blocked' | 'halted' | 'next' | 'pending';

interface Copy {
  readonly caption: string;
  readonly unnamed: string;
  readonly unnamedLeg: string;
  readonly noLegs: string;
  readonly state: Readonly<Record<ProgramState, string>>;
  readonly mark: Readonly<Record<LegMark, string>>;
  readonly position: (current: number, total: number) => string;
  readonly loaded: (total: number) => string;
  readonly complete: (total: number) => string;
  readonly deadline: string;
  readonly noDeadline: string;
  readonly reason: string;
  readonly noReason: string;
  readonly details: string;
  readonly legList: string;
  readonly edit: string;
  readonly review: string;
  readonly stop: string;
  readonly stopQuestion: string;
  readonly keep: string;
  readonly confirm: string;
  readonly busy: string;
  readonly stopIdle: string;
  readonly stopHint: string;
}

const COPY: Readonly<Record<Locale, Copy>> = {
  en: {
    caption: 'Programme',
    unnamed: 'Unnamed programme',
    unnamedLeg: 'Unnamed leg',
    noLegs: 'No leg loaded',
    state: {
      off: 'Off',
      ready: 'Ready',
      active: 'Running',
      blocked: 'Blocked',
      stopped: 'Stopped',
    },
    mark: {
      done: 'Done',
      running: 'Running',
      blocked: 'Blocked',
      halted: 'Stopped',
      next: 'Next',
      pending: 'Pending',
    },
    position: (current, total) => `Leg ${current} of ${total}`,
    loaded: (total) => (total === 1 ? '1 leg loaded' : `${total} legs loaded`),
    complete: (total) => (total === 1 ? '1 leg complete' : `All ${total} legs complete`),
    deadline: 'Deadline',
    noDeadline: 'No deadline',
    reason: 'Reason',
    noReason: 'No reason supplied',
    details: 'Programme details',
    legList: 'Programme legs',
    edit: 'Edit',
    review: 'Review',
    stop: 'Stop',
    stopQuestion: 'Stop the programme now?',
    keep: 'Keep programme',
    confirm: 'Confirm stop',
    busy: 'Order in transmission',
    stopIdle: 'No running programme to stop',
    stopHint: 'Stop asks for confirmation',
  },
  fr: {
    caption: 'Programme',
    unnamed: 'Programme sans nom',
    unnamedLeg: 'Étape sans nom',
    noLegs: 'Aucune étape chargée',
    state: {
      off: 'Éteint',
      ready: 'Prêt',
      active: 'En cours',
      blocked: 'Bloqué',
      stopped: 'Arrêté',
    },
    mark: {
      done: 'Terminée',
      running: 'En cours',
      blocked: 'Bloquée',
      halted: 'Arrêtée',
      next: 'À suivre',
      pending: 'En attente',
    },
    position: (current, total) => `Étape ${current} sur ${total}`,
    loaded: (total) => (total < 2 ? `${total} étape chargée` : `${total} étapes chargées`),
    complete: (total) => (total < 2 ? `${total} étape terminée` : `${total} étapes terminées`),
    deadline: 'Échéance',
    noDeadline: 'Sans échéance',
    reason: 'Motif',
    noReason: 'Aucun motif transmis',
    details: 'Détail du programme',
    legList: 'Étapes du programme',
    edit: 'Modifier',
    review: 'Vérifier',
    stop: 'Arrêter',
    stopQuestion: 'Arrêter le programme maintenant\u00a0?',
    keep: 'Garder le programme',
    confirm: 'Confirmer l’arrêt',
    busy: 'Ordre en cours de transmission',
    stopIdle: 'Aucun programme à arrêter',
    stopHint: 'L’arrêt demande une confirmation',
  },
};

const MARK_ICON: Readonly<Record<LegMark, LucideIcon>> = {
  done: Check,
  running: Play,
  blocked: Lock,
  halted: Square,
  next: ChevronRight,
  pending: Circle,
};

const CURRENT_MARK: Readonly<Record<ProgramState, LegMark>> = {
  off: 'pending',
  ready: 'next',
  active: 'running',
  blocked: 'blocked',
  stopped: 'halted',
};

const TAPE_FRAMES = 5;
const PUNCH_BITS = 6;

/** Clamps the host value to an integer from 0 to total. Non finite values read as 0. */
export function resolveCursor(leg: number, total: number): number {
  if (!Number.isFinite(leg) || total <= 0) return 0;
  return Math.min(Math.max(Math.trunc(leg), 0), total);
}

/** Expects a cursor already resolved by resolveCursor. */
export function legMark(index: number, cursor: number, state: ProgramState): LegMark {
  if (index < cursor) return 'done';
  if (index > cursor) return 'pending';
  return CURRENT_MARK[state];
}

/** Leg indexes visible on the tape, centred on the cursor when both ends allow it. */
export function tapeWindow(total: number, cursor: number, size: number = TAPE_FRAMES): number[] {
  const length = Math.max(0, Math.min(size, total));
  const focus = Math.min(cursor, total - 1);
  const start = Math.max(0, Math.min(focus - Math.floor(size / 2), total - size));
  return Array.from({ length }, (_, offset) => start + offset);
}

/** Low six bits of the leg number, most significant bit first. */
export function punchRow(legNumber: number): boolean[] {
  return Array.from(
    { length: PUNCH_BITS },
    (_, position) => ((legNumber >> (PUNCH_BITS - 1 - position)) & 1) === 1,
  );
}

export function canStop(state: ProgramState): boolean {
  return state === 'active' || state === 'blocked';
}

/** A stop request belongs to one named programme and lapses when that programme can no longer stop. */
export function confirmationHolds(target: string | null, name: string, state: ProgramState): boolean {
  return target !== null && target === name && canStop(state);
}

interface EscapeEvent {
  readonly key: string;
  preventDefault(): void;
  stopPropagation(): void;
}

/** Consumes Escape only while a confirmation is open, so host shortcuts keep working otherwise. */
export function handleEscape(event: EscapeEvent, open: boolean, cancel: () => void): void {
  if (!open || event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  cancel();
}

interface RepeatEvent {
  readonly key: string;
  readonly repeat: boolean;
  preventDefault(): void;
}

/** A held Enter key must not travel from one key to the next after focus moves. */
export function swallowHeldEnter(event: RepeatEvent): void {
  if (event.repeat && event.key === 'Enter') event.preventDefault();
}

function cleanText(value: string | null): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed === '' ? null : trimmed;
}

function positionText(copy: Copy, state: ProgramState, cursor: number, total: number): string {
  if (total === 0) return copy.noLegs;
  if (cursor === total) return copy.complete(total);
  if (state === 'off') return copy.loaded(total);
  return copy.position(cursor + 1, total);
}

export type ActionKeyProps = {
  label: string;
  icon: LucideIcon;
  tone: 'amber' | 'red';
  /** Keeps the key focusable while it ignores presses. */
  inert: boolean;
  onPress: () => void;
  describedBy?: string | undefined;
  buttonRef?: Ref<HTMLButtonElement> | undefined;
};

export function ActionKey({
  label,
  icon: Icon,
  tone,
  inert,
  onPress,
  describedBy,
  buttonRef,
}: ActionKeyProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className="tape-pilot__key"
      data-tone={tone}
      aria-disabled={inert ? true : undefined}
      aria-describedby={describedBy}
      onClick={inert ? undefined : onPress}
      onKeyDown={swallowHeldEnter}
    >
      <Icon aria-hidden="true" size={12} strokeWidth={2.5} />
      <span>{label}</span>
    </button>
  );
}

export type StopConfirmProps = {
  locale: Locale;
  busy: boolean;
  questionId: string;
  keepRef?: Ref<HTMLButtonElement> | undefined;
  onKeep: () => void;
  onConfirm: () => void;
  onFocusWithin: (inside: boolean) => void;
};

export function StopConfirm({
  locale,
  busy,
  questionId,
  keepRef,
  onKeep,
  onConfirm,
  onFocusWithin,
}: StopConfirmProps) {
  const copy = COPY[locale];
  return (
    <div
      className="tape-pilot__confirm"
      role="group"
      aria-labelledby={questionId}
      onFocus={() => onFocusWithin(true)}
      onBlur={(event: FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onFocusWithin(false);
      }}
    >
      <p id={questionId} className="tape-pilot__question">
        {copy.stopQuestion}
      </p>
      <div className="tape-pilot__keys">
        <ActionKey
          buttonRef={keepRef}
          label={copy.keep}
          icon={X}
          tone="amber"
          inert={false}
          onPress={onKeep}
        />
        <ActionKey label={copy.confirm} icon={Square} tone="red" inert={busy} onPress={onConfirm} />
      </div>
    </div>
  );
}

interface TapeProps {
  readonly state: ProgramState;
  readonly cursor: number;
  readonly total: number;
}

/** Visual duplicate of the leg status text, hidden from assistive technology. */
function Tape({ state, cursor, total }: TapeProps) {
  return (
    <div className="tape-pilot__deck" aria-hidden="true">
      {/* The key restarts the short feed animation when the programme changes leg. */}
      <span key={`upper-${cursor}`} className="tape-pilot__sprockets" />
      <div className="tape-pilot__frames">
        {tapeWindow(total, cursor).map((index) => (
          <span key={index} className="tape-pilot__frame" data-mark={legMark(index, cursor, state)}>
            <span className="tape-pilot__number">{index + 1}</span>
            <span className="tape-pilot__punches">
              {punchRow(index + 1).map((punched, position) => (
                <span key={position} className="tape-pilot__punch" data-punched={punched ? 'yes' : 'no'} />
              ))}
            </span>
          </span>
        ))}
      </div>
      <span key={`lower-${cursor}`} className="tape-pilot__sprockets" />
    </div>
  );
}

export function ProgramStrip(props: ProgramStripProps) {
  const { name, locale, state, leg, steps, deadline, reason, onEdit, onStop, onReview, busy, picture } =
    props;

  const copy = COPY[locale];
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const detailsId = `${baseId}-details`;
  const hintId = `${baseId}-hint`;
  const questionId = `${baseId}-question`;

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [stopTarget, setStopTarget] = useState<string | null>(null);
  const stopRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  const confirming = confirmationHolds(stopTarget, name, state);
  // Dropping a lapsed request here prevents a later poll from reopening it.
  if (stopTarget !== null && !confirming) setStopTarget(null);

  // Focus moves only when the confirmation opens or closes. Other prop updates never reach it.
  useEffect(() => {
    if (confirming) {
      keepRef.current?.focus();
      return;
    }
    if (returnFocus.current) {
      returnFocus.current = false;
      stopRef.current?.focus();
    }
  }, [confirming]);

  const closeConfirmation = () => {
    returnFocus.current = true;
    setStopTarget(null);
  };

  const requestStop = () => {
    if (confirming) {
      keepRef.current?.focus();
      return;
    }
    setStopTarget(name);
  };

  const confirmStop = () => {
    closeConfirmation();
    onStop();
  };

  const total = steps.length;
  const cursor = resolveCursor(leg, total);
  const currentStep = state === 'off' ? undefined : steps[cursor];
  const reasonText = cleanText(reason) ?? (state === 'blocked' ? copy.noReason : null);
  const stoppable = canStop(state);
  const hasPicture = picture !== undefined && picture !== null && typeof picture !== 'boolean';

  let hint = copy.stopHint;
  if (busy) hint = copy.busy;
  else if (!stoppable) hint = copy.stopIdle;

  return (
    <section
      className="tape-pilot"
      lang={locale}
      data-state={state}
      aria-labelledby={titleId}
      onKeyDownCapture={(event) => handleEscape(event, confirming, closeConfirmation)}
    >
      {hasPicture ? <div className="tape-pilot__picture">{picture}</div> : null}

      <header className="tape-pilot__header">
        <span className="tape-pilot__rocker" aria-hidden="true">
          <span className="tape-pilot__rocker-on">I</span>
          <span className="tape-pilot__rocker-off">O</span>
        </span>
        <div className="tape-pilot__plate">
          <p className="tape-pilot__caption">{copy.caption}</p>
          <h3 id={titleId} className="tape-pilot__title">
            {cleanText(name) ?? copy.unnamed}
          </h3>
        </div>
      </header>

      <Tape state={state} cursor={cursor} total={total} />

      <div className="tape-pilot__glass">
        <div className="tape-pilot__readout" role="status" aria-atomic="true">
          <p className="tape-pilot__state">
            <strong>{copy.state[state]}</strong> <span>{positionText(copy, state, cursor, total)}</span>
          </p>
          {currentStep ? (
            <p className="tape-pilot__leg">{cleanText(currentStep.name) ?? copy.unnamedLeg}</p>
          ) : null}
          {reasonText !== null ? (
            <p className="tape-pilot__reason">
              <span className="tape-pilot__label">{copy.reason}</span> <span>{reasonText}</span>
            </p>
          ) : null}
        </div>
        <dl className="tape-pilot__deadline">
          <dt className="tape-pilot__label">{copy.deadline}</dt>
          <dd>{cleanText(deadline) ?? copy.noDeadline}</dd>
        </dl>
      </div>

      <button
        type="button"
        className="tape-pilot__disclosure"
        aria-expanded={detailsOpen}
        aria-controls={detailsId}
        onClick={() => setDetailsOpen((open) => !open)}
      >
        <span>{copy.details}</span>
        <ChevronDown aria-hidden="true" size={14} />
      </button>
      <div
        id={detailsId}
        className="tape-pilot__details"
        role="region"
        aria-label={copy.legList}
        tabIndex={0}
        hidden={!detailsOpen}
      >
        {total === 0 ? (
          <p className="tape-pilot__empty">{copy.noLegs}</p>
        ) : (
          <ol className="tape-pilot__list">
            {steps.map((step, index) => {
              const mark = legMark(index, cursor, state);
              const MarkIcon = MARK_ICON[mark];
              const description = cleanText(step.description);
              return (
                <li
                  key={index}
                  className="tape-pilot__item"
                  data-mark={mark}
                  aria-current={index === cursor && state !== 'off' ? 'step' : undefined}
                >
                  <p className="tape-pilot__item-head">
                    <span className="tape-pilot__item-name">
                      {index + 1}. {cleanText(step.name) ?? copy.unnamedLeg}
                    </span>{' '}
                    <span className="tape-pilot__item-mark">
                      <MarkIcon aria-hidden="true" size={11} /> {copy.mark[mark]}
                    </span>
                  </p>
                  {description !== null ? <p className="tape-pilot__item-text">{description}</p> : null}
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <div className="tape-pilot__keys">
        {(!props.signed || props.onResume) && (
          <ActionKey
            label={props.onResume ? (locale === 'fr' ? 'Reprendre' : 'Resume') : copy.edit}
            icon={props.onResume ? Play : Pencil}
            tone="amber"
            inert={busy}
            onPress={props.onResume ?? onEdit}
            describedBy={busy ? hintId : undefined}
          />
        )}
        <ActionKey
          label={copy.review}
          icon={ListChecks}
          tone="amber"
          inert={busy}
          onPress={onReview}
          describedBy={busy ? hintId : undefined}
        />
        <ActionKey
          buttonRef={stopRef}
          label={copy.stop}
          icon={Square}
          tone="red"
          inert={busy || !stoppable}
          onPress={requestStop}
          describedBy={hintId}
        />
      </div>
      <p id={hintId} className="tape-pilot__hint">
        {hint}
      </p>
      <p className="tape-pilot__sr" role="status">
        {busy ? copy.busy : ''}
      </p>

      {confirming ? (
        <StopConfirm
          locale={locale}
          busy={busy}
          questionId={questionId}
          keepRef={keepRef}
          onKeep={closeConfirmation}
          onConfirm={confirmStop}
          onFocusWithin={(inside) => {
            returnFocus.current = inside;
          }}
        />
      ) : null}
    </section>
  );
}
