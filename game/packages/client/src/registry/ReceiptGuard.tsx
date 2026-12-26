/** @spec docs/BACKLOG.md#O5-20 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DESIGN_GUIDE.md §16 | docs/DESIGN_SYSTEM.md §§1.5 bis, 6.14 | docs/DESIGN_SYSTEM_APP.md §14.126 | docs/MANUAL_PLAN.md §10.108 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactElement } from 'react';
import {
  elapsedFraction,
  formatClosing,
  formatCredits,
  formatRemaining,
  initialGuard,
  isArmable,
  isMinimumClass,
  isPlanetCount,
  observe,
  phaseOf,
  remainingMinutes,
  requestConfirm,
  setLever,
} from './docketClock';
import type { DocketReading, GuardLocale, GuardPhase } from './docketClock';
import { reductionNote } from './CharterDesk';
import './receipt-guard.css';

export interface ReceiptGuardProps extends DocketReading {
  locale: GuardLocale;
  /** Called at most once per docket while the component stays mounted. */
  onConfirm: (id: string) => void;
  /** Always available, including while busy or after the receipt closed. */
  onCancel: (id: string) => void;
}

interface Copy {
  title: string;
  fiction: string;
  docket: string;
  planets: string;
  minimum: string;
  minimumClass: string;
  noMinimum: string;
  total: string;
  credits: string;
  closes: string;
  elapsed: string;
  percent: string;
  arm: string;
  armedLamp: string;
  safeLamp: string;
  confirm: string;
  cancel: string;
  close: string;
  status: Record<GuardPhase, string>;
}

const COPY: Record<GuardLocale, Copy> = {
  fr: {
    title: 'Vérifier avant d’acheter',
    fiction: 'Simulation locale en euros. Aucun paiement réel.',
    docket: 'Reçu émis',
    planets: 'Planètes',
    minimum: 'Minimum',
    minimumClass: 'Classe',
    noMinimum: 'Aucun',
    total: 'Total',
    credits: 'EUR simulés',
    closes: 'Ferme à',
    elapsed: 'Temps écoulé',
    percent: '\u00a0%',
    arm: 'Armer l’achat',
    armedLamp: 'Armé',
    safeLamp: 'Sûr',
    confirm: 'Confirmer l’achat fictif',
    cancel: 'Renoncer',
    close: 'Fermer',
    status: {
      safe: 'Relisez le reçu, puis armez l’interrupteur pour pouvoir confirmer.',
      revised: 'Le reçu a changé. Relisez-le, puis armez de nouveau.',
      armed: 'Armé. Rien n’est acheté avant votre confirmation.',
      busy: 'Une opération est en cours. Patientez avant d’armer.',
      sending: 'Demande transmise, réponse en attente.',
      sent: 'Demande transmise. Ce reçu ne peut pas servir deux fois.',
      expired: 'Délai dépassé. Ce reçu est fermé.',
      malformed: 'Reçu illisible, achat bloqué. Demandez un nouveau reçu.',
    },
  },
  en: {
    title: 'Check before buying',
    fiction: 'Local simulation in euros. No real payment.',
    docket: 'Receipt issued',
    planets: 'Planets',
    minimum: 'Minimum',
    minimumClass: 'Class',
    noMinimum: 'None',
    total: 'Total',
    credits: 'EUR simulated',
    closes: 'Closes at',
    elapsed: 'Time elapsed',
    percent: '%',
    arm: 'Arm the purchase',
    armedLamp: 'Armed',
    safeLamp: 'Safe',
    confirm: 'Confirm fictional purchase',
    cancel: 'Cancel',
    close: 'Close',
    status: {
      safe: 'Read the receipt, then arm the switch to be able to confirm.',
      revised: 'The receipt has changed. Read it, then arm again.',
      armed: 'Armed. Nothing is bought until you confirm.',
      busy: 'An operation is in progress. Wait before arming.',
      sending: 'Request sent, waiting for a reply.',
      sent: 'Request sent. This receipt cannot be used twice.',
      expired: 'Time is up. This receipt is closed.',
      malformed: 'Unreadable receipt, purchase blocked. Request a new one.',
    },
  },
};

const UNREADABLE = '—';

/** A held Enter key repeats clicks on native buttons; one press is one action. */
function ignoreHeldEnter(event: KeyboardEvent<HTMLButtonElement>): void {
  if (event.repeat && event.key === 'Enter') event.preventDefault();
}

export function ReceiptGuard({
  locale,
  onConfirm,
  onCancel,
  ...reading
}: ReceiptGuardProps): ReactElement {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const fictionId = `${baseId}-fiction`;
  const armId = `${baseId}-arm`;
  const statusId = `${baseId}-status`;
  const loweredId = `${baseId}-lowered`;

  // Reconciled while rendering, not in an effect: changed terms must never be
  // painted, even for one frame, beside a lever raised for the previous ones.
  const [stored, setStored] = useState(() => initialGuard(reading));
  const state = observe(stored, reading);
  if (state !== stored) setStored(state);

  // Two clicks dispatched in one batch see the same state; this ref does not wait.
  const emitted = useRef<Set<string> | null>(null);

  const copy = COPY[locale];
  const phase = phaseOf(state, reading);
  const armable = isArmable(phase);
  const lowered = reductionNote(reading.depositPercent, locale);
  const settled = reading.busy || phase === 'sent';

  const { createdMs, expiresMs, docket } = reading;
  const fraction = elapsedFraction(createdMs, expiresMs, state.observedMs);
  const minutes = remainingMinutes(createdMs, expiresMs, state.observedMs);
  const closing = formatClosing(locale, expiresMs);
  const credits = formatCredits(locale, reading.totalCents);

  let minimumText = UNREADABLE;
  if (reading.minimum === null) minimumText = copy.noMinimum;
  else if (isMinimumClass(reading.minimum)) {
    minimumText = `${copy.minimumClass}\u00a0${reading.minimum}`;
  }

  function handleLever(): void {
    setStored(setLever(state, reading, !state.armed));
  }

  function handleConfirm(): void {
    const outcome = requestConfirm(state, reading);
    if (outcome.docket === null) return;
    const already = (emitted.current ??= new Set<string>());
    if (already.has(outcome.docket)) return;
    already.add(outcome.docket);
    setStored(outcome.state);
    onConfirm(outcome.docket);
  }

  function handleCancel(): void {
    setStored(setLever(state, reading, false));
    onCancel(docket);
  }

  const faderStyle = { '--deed-elapsed': String(fraction) } as CSSProperties;

  return (
    <section
      className="deed-guard"
      lang={locale}
      aria-labelledby={titleId}
      data-phase={phase}
      data-armed={state.armed}
    >
      <div className="deed-guard__plate">
        <header className="deed-guard__head">
          <h2 className="deed-guard__title" id={titleId}>
            {copy.title}
          </h2>
          <p className="deed-guard__fiction" id={fictionId}>
            {copy.fiction}
          </p>
        </header>

        <div className="deed-guard__aperture">
          <dl className="deed-guard__receipt">
            <div className="deed-guard__line">
              <dt>{copy.docket}</dt>
              <dd className="deed-guard__docket">{docket || UNREADABLE}</dd>
            </div>
            <div className="deed-guard__line">
              <dt>{copy.planets}</dt>
              <dd>{isPlanetCount(reading.count) ? reading.count : UNREADABLE}</dd>
            </div>
            <div className="deed-guard__line">
              <dt>{copy.minimum}</dt>
              <dd>{minimumText}</dd>
            </div>
            <div className="deed-guard__line deed-guard__line--total">
              <dt>{copy.total}</dt>
              <dd>
                {credits === null ? (
                  UNREADABLE
                ) : (
                  <>
                    <strong>{credits}</strong> {copy.credits}
                  </>
                )}
              </dd>
            </div>
          </dl>
        </div>

        <div className="deed-guard__timing">
          <p className="deed-guard__closing">
            <span className="deed-guard__caption">{copy.closes}</span>{' '}
            {closing === null ? (
              <span className="deed-guard__time">{UNREADABLE}</span>
            ) : (
              <time dateTime={closing.iso}>
                <span className="deed-guard__time">{closing.time}</span>{' '}
                <span className="deed-guard__date">{closing.date}</span>
              </time>
            )}
          </p>
          <div className="deed-guard__fader" style={faderStyle} aria-hidden="true">
            <span className="deed-guard__ticks" />
            <span className="deed-guard__slot">
              <span className="deed-guard__strip" />
            </span>
            <span className="deed-guard__cap" />
          </div>
          <p className="deed-guard__elapsed">
            <span>
              {copy.elapsed}{' '}
              {minutes === null ? UNREADABLE : `${Math.floor(fraction * 100)}${copy.percent}`}
            </span>{' '}
            <span>{formatRemaining(locale, minutes)}</span>
          </p>
        </div>

        {/* aria-disabled rather than disabled: a control that closes while
            focused must not throw keyboard focus back to the document. */}
        <div className="deed-guard__arming">
          {lowered === null ? null : (
            <p className="deed-guard__lowered" id={loweredId}>
              {lowered}
            </p>
          )}
          <button
            type="button"
            role="switch"
            className="deed-guard__switch"
            aria-checked={state.armed}
            aria-disabled={!armable}
            aria-labelledby={armId}
            aria-describedby={lowered === null ? statusId : `${loweredId} ${statusId}`}
            onKeyDown={ignoreHeldEnter}
            onClick={handleLever}
          >
            <span className="deed-guard__toggle" aria-hidden="true">
              <span className="deed-guard__bushing" />
              <span className="deed-guard__shadow" />
              <span className="deed-guard__lever">
                <span className="deed-guard__tip" />
              </span>
            </span>
            <span className="deed-guard__legend">
              <span className="deed-guard__arm" id={armId}>
                {copy.arm}
              </span>
              <span className="deed-guard__telltale deed-guard__telltale--armed" aria-hidden="true">
                <span className="deed-guard__lamp" />
                {copy.armedLamp}
              </span>
              <span className="deed-guard__telltale deed-guard__telltale--safe" aria-hidden="true">
                <span className="deed-guard__lamp" />
                {copy.safeLamp}
              </span>
            </span>
          </button>
        </div>

        <div className="deed-guard__decision">
          <p className="deed-guard__status" id={statusId} role="status">
            {copy.status[phase]}
          </p>
          <div className="deed-guard__actions">
            <button
              type="button"
              className="deed-guard__button deed-guard__button--confirm"
              aria-disabled={phase !== 'armed'}
              aria-describedby={`${statusId} ${fictionId}`}
              onKeyDown={ignoreHeldEnter}
              onClick={handleConfirm}
            >
              {copy.confirm}
            </button>
            <button
              type="button"
              className="deed-guard__button deed-guard__button--cancel"
              onKeyDown={ignoreHeldEnter}
              onClick={handleCancel}
            >
              {settled ? copy.close : copy.cancel}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
