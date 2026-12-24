/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { useId, useState } from 'react';

export interface OfferSlipData {
  kind: 'call' | 'put';
  base: string;
  quote: string;
  /** Base quantity, in thousandths of a tonne. */
  mT: number;
  /** Quote quantity, in thousandths of a tonne. */
  quoteMt: number;
  /** Tonnes of quote per tonne of base, in millionths. */
  strike: number;
  premium: { resource: string; mT: number };
  /** ISO 8601 instant carrying an explicit zone (`Z` or `+hh:mm`). */
  expiresAt: string;
  listed: boolean;
  resale: boolean;
  pending: boolean;
  writer: boolean;
  holder: boolean;
  revision: number;
}

export type OfferStep =
  | { action: 'cancel' }
  | { action: 'resell'; premiumMt: number }
  | { action: 'buy' | 'exercise'; depot: string };

export type OfferLang = 'en' | 'fr';
export type OfferAction = OfferStep['action'];
type DepotAction = 'buy' | 'exercise';

export interface OfferSlipProps {
  lang: OfferLang;
  entry: OfferSlipData;
  named: (resource: string) => string;
  depots: readonly { id: string; label: string }[];
  nowMs: number;
  canTrade: boolean;
  busy: boolean;
  onReview: (request: OfferStep) => void;
}

/* ------------------------------------------------------------------ */
/* Time                                                                */
/* ------------------------------------------------------------------ */

const ZONED_INSTANT =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

const MINUTE_MS = 60_000;

/**
 * Reads the deadline, or returns null. A date without a zone is refused: it
 * would mean a different instant on the server and in each browser.
 */
export function readDeadline(expiresAt: string): number | null {
  if (!ZONED_INSTANT.test(expiresAt)) return null;
  const instant = Date.parse(expiresAt);
  return Number.isNaN(instant) ? null : instant;
}

/** Formatted by hand, in UTC, so that server and browser markup agree. */
function formatInstant(instant: number, months: readonly string[]): string {
  const date = new Date(instant);
  const two = (value: number) => String(value).padStart(2, '0');
  const month = months[date.getUTCMonth()] ?? two(date.getUTCMonth() + 1);
  const time = `${two(date.getUTCHours())}:${two(date.getUTCMinutes())}`;
  return `${date.getUTCDate()} ${month} ${date.getUTCFullYear()}, ${time} UTC`;
}

function formatRemaining(ms: number, dayUnit: string): string | null {
  const minutes = Math.floor(ms / MINUTE_MS);
  if (minutes < 1) return null;
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return `${days}\u00a0${dayUnit} ${hours}\u00a0h`;
  if (hours > 0) return `${hours}\u00a0h ${minutes % 60}\u00a0min`;
  return `${minutes}\u00a0min`;
}

/* ------------------------------------------------------------------ */
/* Quantities                                                          */
/* ------------------------------------------------------------------ */

const MT_DECIMALS = 3;
const STRIKE_DECIMALS = 6;
const MAX_PREMIUM_MT = 1_000_000_000;
const MAX_PREMIUM_DIGITS = String(MAX_PREMIUM_MT).length;

/**
 * Writes a scaled integer as tonnes by moving the decimal mark in its digits;
 * no division takes place, so nothing is rounded.
 */
function formatTonnes(value: number, decimals: number, lang: OfferLang): string {
  if (!Number.isSafeInteger(value) || value < 0) return '—';
  const digits = String(value).padStart(decimals + 1, '0');
  const cut = digits.length - decimals;
  const whole = digits
    .slice(0, cut)
    .replace(/\B(?=(?:\d{3})+$)/g, lang === 'fr' ? '\u202f' : ',');
  const fraction = digits.slice(cut).replace(/0+$/, '');
  const mark = lang === 'fr' ? ',' : '.';
  const one = 10 ** decimals;
  // French keeps the singular below two; English uses it for exactly one.
  const singular = lang === 'fr' ? value < 2 * one : value === one;
  const number = fraction === '' ? whole : `${whole}${mark}${fraction}`;
  return `${number}\u00a0${singular ? 'tonne' : 'tonnes'}`;
}

export type PremiumFault = 'empty' | 'format' | 'precision' | 'low' | 'high';
export type PremiumReading =
  | { ok: true; mT: number }
  | { ok: false; fault: PremiumFault };

/**
 * Reads a premium typed in tonnes as a whole number of mT.
 *
 * English accepts the point only, because "1,000" would otherwise be read as
 * one tonne. French accepts the comma, and the point of numeric keypads.
 */
export function readPremium(text: string, lang: OfferLang): PremiumReading {
  const typed = text.trim();
  if (typed === '') return { ok: false, fault: 'empty' };

  const pattern = lang === 'fr' ? /^(\d+)(?:[.,](\d+))?$/ : /^(\d+)(?:\.(\d+))?$/;
  const match = pattern.exec(typed);
  const whole = match?.[1];
  if (whole === undefined) return { ok: false, fault: 'format' };

  const fraction = match?.[2] ?? '';
  if (fraction.length > MT_DECIMALS) return { ok: false, fault: 'precision' };

  const digits = `${whole}${fraction.padEnd(MT_DECIMALS, '0')}`.replace(/^0+/, '');
  if (digits === '') return { ok: false, fault: 'low' };
  if (digits.length > MAX_PREMIUM_DIGITS) return { ok: false, fault: 'high' };

  // Ten integer digits at most: the conversion is exact.
  const mT = Number(digits);
  return mT > MAX_PREMIUM_MT ? { ok: false, fault: 'high' } : { ok: true, mT };
}

/* ------------------------------------------------------------------ */
/* Rules                                                               */
/* ------------------------------------------------------------------ */

type OfferState = 'pending' | 'unreadable' | 'expired' | 'resale' | 'listed' | 'unlisted';

function stateOf(entry: OfferSlipData, nowMs: number): OfferState {
  if (entry.pending) return 'pending';
  const deadline = readDeadline(entry.expiresAt);
  if (deadline === null) return 'unreadable';
  // Written this way round so that an unusable clock closes the offer.
  if (!(nowMs < deadline)) return 'expired';
  if (!entry.listed) return 'unlisted';
  return entry.resale ? 'resale' : 'listed';
}

/** Steps open to the viewer, in display order. */
export function openSteps(
  entry: OfferSlipData,
  nowMs: number,
  canTrade: boolean,
): readonly OfferAction[] {
  const state = stateOf(entry, nowMs);
  if (state === 'pending' || state === 'unreadable' || state === 'expired') return [];

  const steps: OfferAction[] = [];
  if (canTrade && entry.listed && !entry.writer && !entry.holder) steps.push('buy');
  // A primary listing has not been sold yet, so it carries no right to use.
  if (entry.holder && state !== 'listed') steps.push('exercise');
  if (canTrade && entry.holder && state === 'unlisted') steps.push('resell');
  if ((state === 'listed' && entry.writer) || (state === 'resale' && entry.holder)) {
    steps.push('cancel');
  }
  return steps;
}

/* ------------------------------------------------------------------ */
/* Draft                                                               */
/* ------------------------------------------------------------------ */

/** What the viewer has entered, tied to the revision they were reading. */
export interface OfferDraft {
  revision: number;
  depot: Readonly<Record<DepotAction, string>>;
  premium: string;
  /** Step last refused for an incomplete entry; its error is on display. */
  refused: DepotAction | 'resell' | null;
}

export function emptyDraft(revision: number): OfferDraft {
  return { revision, depot: { buy: '', exercise: '' }, premium: '', refused: null };
}

function hasInput(draft: OfferDraft): boolean {
  return draft.depot.buy !== '' || draft.depot.exercise !== '' || draft.premium !== '';
}

/* ------------------------------------------------------------------ */
/* Copy                                                                */
/* ------------------------------------------------------------------ */

const EN = {
  plate: 'Supply agreement',
  revision: (value: number) => `Rev. ${value}`,
  title: { call: 'Right to buy', put: 'Right to deliver' },
  terms: {
    call: (base: string, quote: string) =>
      `The holder may buy ${base}, paying in ${quote}, until the deadline.`,
    put: (base: string, quote: string) =>
      `The holder may deliver ${base} against ${quote}, until the deadline.`,
  },
  gives: 'Holder gives',
  receives: 'Holder receives',
  rate: 'Fixed rate',
  rateValue: (amount: string, quote: string, base: string) =>
    `${amount} of ${quote} per tonne of ${base}`,
  premium: 'Premium',
  amountOf: (amount: string, resource: string) => `${amount} of ${resource}`,
  deadline: 'Deadline',
  deadlineUnreadable: 'Unreadable date',
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  dayUnit: 'd',
  remaining: (span: string) => `${span} left`,
  lastMinute: 'Less than a minute left',
  position: 'Your position',
  positions: {
    writer: 'Writer',
    holder: 'Holder',
    both: 'Writer and holder',
    none: 'Not a party',
  },
  state: {
    pending: 'Pending: no step is available for now.',
    unreadable: 'The deadline cannot be read: no step is available.',
    expired: 'Expired: no step is available any more.',
    resale: 'Right listed for resale.',
    listed: 'Agreement listed for sale.',
    unlisted: 'Not listed.',
  },
  suspended: 'Trading is suspended on this planet: no purchase or resale.',
  busy: 'Request in progress.',
  cleared: 'The agreement has changed: enter your choices again.',
  noStep: 'No step is open to you on this agreement.',
  depot: { buy: 'Depot for the purchase', exercise: 'Depot for the exercise' },
  chooseDepot: 'Choose a depot',
  depotMissing: 'Choose a depot to continue.',
  noDepot: {
    buy: 'You need a depot to review this purchase; none is available.',
    exercise: 'You need a depot to review the exercise; none is available.',
  },
  newPremium: (resource: string) => `New premium in tonnes of ${resource}`,
  wholeOnly: 'The right is resold whole. From 0.001 to 1,000,000 tonnes.',
  reading: (amount: string) => `Premium entered: ${amount}`,
  faults: {
    empty: 'Enter the premium you are asking for.',
    format: 'Use digits only, with a point for decimals: 12.5',
    precision: 'Use three decimals at most.',
    low: 'The minimum is 0.001 tonnes.',
    high: 'The maximum is 1,000,000 tonnes.',
  },
  review: {
    buy: 'Review purchase',
    exercise: 'Review exercise',
    resell: 'Review resale',
    withdrawListing: 'Review offer cancellation',
    withdrawResale: 'Review resale withdrawal',
  },
};

type Copy = typeof EN;

const FR: Copy = {
  plate: 'Accord de fourniture',
  revision: (value) => `Rév. ${value}`,
  title: { call: 'Droit d’achat', put: 'Droit de livraison' },
  terms: {
    call: (base, quote) =>
      `Jusqu’à l’échéance, le porteur peut acheter\u00a0: ${base}, contre\u00a0: ${quote}.`,
    put: (base, quote) =>
      `Jusqu’à l’échéance, le porteur peut livrer\u00a0: ${base}, contre\u00a0: ${quote}.`,
  },
  gives: 'Le porteur donne',
  receives: 'Le porteur reçoit',
  rate: 'Taux fixé',
  rateValue: (amount, quote, base) => `${amount} (${quote}) pour 1\u00a0tonne (${base})`,
  premium: 'Prime',
  amountOf: (amount, resource) => `${amount} (${resource})`,
  deadline: 'Échéance',
  deadlineUnreadable: 'Date illisible',
  months: [
    'janv.',
    'févr.',
    'mars',
    'avr.',
    'mai',
    'juin',
    'juil.',
    'août',
    'sept.',
    'oct.',
    'nov.',
    'déc.',
  ],
  dayUnit: 'j',
  remaining: (span) => `Reste ${span}`,
  lastMinute: 'Reste moins d’une minute',
  position: 'Votre position',
  positions: {
    writer: 'Émetteur',
    holder: 'Porteur',
    both: 'Émetteur et porteur',
    none: 'Hors de l’accord',
  },
  state: {
    pending: 'En attente\u00a0: aucune action possible pour le moment.',
    unreadable: 'Échéance illisible\u00a0: aucune action possible.',
    expired: 'Expiré\u00a0: plus aucune action possible.',
    resale: 'Droit proposé à la revente.',
    listed: 'Accord proposé à la vente.',
    unlisted: 'Non proposé à la vente.',
  },
  suspended: 'Commerce suspendu sur cette planète\u00a0: ni achat ni revente.',
  busy: 'Demande en cours.',
  cleared: 'L’accord a changé\u00a0: refaites votre saisie.',
  noStep: 'Aucune action ne vous est ouverte sur cet accord.',
  depot: { buy: 'Dépôt pour l’achat', exercise: 'Dépôt pour l’exercice du droit' },
  chooseDepot: 'Choisir un dépôt',
  depotMissing: 'Choisissez un dépôt pour continuer.',
  noDepot: {
    buy: 'Il faut un dépôt pour vérifier cet achat\u00a0; aucun n’est disponible.',
    exercise: 'Il faut un dépôt pour vérifier l’exercice du droit\u00a0; aucun n’est disponible.',
  },
  newPremium: (resource) => `Nouvelle prime en tonnes (${resource})`,
  wholeOnly: 'Le droit est revendu en entier. De 0,001 à 1\u202f000\u202f000 tonnes.',
  reading: (amount) => `Prime saisie\u00a0: ${amount}`,
  faults: {
    empty: 'Saisissez la prime demandée.',
    format: 'Chiffres uniquement, avec une virgule pour les décimales\u00a0: 12,5',
    precision: 'Trois décimales au maximum.',
    low: 'Le minimum est de 0,001 tonne.',
    high: 'Le maximum est de 1\u202f000\u202f000 tonnes.',
  },
  review: {
    buy: 'Vérifier l’achat',
    exercise: 'Vérifier l’exercice du droit',
    resell: 'Vérifier la revente',
    withdrawListing: 'Vérifier l’annulation de l’offre',
    withdrawResale: 'Vérifier le retrait de la revente',
  },
};

const COPY: Readonly<Record<OfferLang, Copy>> = { en: EN, fr: FR };

function positionOf(entry: OfferSlipData): keyof Copy['positions'] {
  if (entry.writer) return entry.holder ? 'both' : 'writer';
  return entry.holder ? 'holder' : 'none';
}

/* ------------------------------------------------------------------ */
/* Steps                                                               */
/* ------------------------------------------------------------------ */

interface StepProps {
  uid: string;
  titleId: string;
  copy: Copy;
  draft: OfferDraft;
  busy: boolean;
  onDraft: (next: OfferDraft) => void;
  onReview: (request: OfferStep) => void;
}

function DepotStep({
  action,
  depots,
  uid,
  titleId,
  copy,
  draft,
  busy,
  onDraft,
  onReview,
}: StepProps & { action: DepotAction; depots: OfferSlipProps['depots'] }) {
  if (depots.length === 0) {
    return <p className="offer-slip__note">{copy.noDepot[action]}</p>;
  }

  const fieldId = `${uid}-${action}`;
  const errorId = `${fieldId}-error`;
  // A depot that has left the list no longer counts as chosen.
  const chosen = depots.find((depot) => depot.id === draft.depot[action])?.id ?? '';
  const refused = draft.refused === action && chosen === '';

  return (
    <form
      className="offer-slip__step"
      data-step={action}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        if (chosen === '') {
          onDraft({ ...draft, refused: action });
          event.currentTarget.querySelector<HTMLElement>('select')?.focus();
          return;
        }
        onReview({ action, depot: chosen });
      }}
    >
      <label className="offer-slip__label" htmlFor={fieldId}>
        {copy.depot[action]}
      </label>
      <select
        id={fieldId}
        className="offer-slip__field"
        value={chosen}
        disabled={busy}
        required
        aria-invalid={refused}
        aria-describedby={refused ? errorId : undefined}
        onChange={(event) =>
          onDraft({
            ...draft,
            depot: { ...draft.depot, [action]: event.currentTarget.value },
            refused: null,
          })
        }
      >
        <option value="">{copy.chooseDepot}</option>
        {depots.map((depot) => (
          <option key={depot.id} value={depot.id}>
            {depot.label}
          </option>
        ))}
      </select>
      {refused ? (
        <p id={errorId} className="offer-slip__error" role="alert">
          {copy.depotMissing}
        </p>
      ) : null}
      <button
        type="submit"
        className="offer-slip__key offer-slip__key--main"
        aria-disabled={busy}
        aria-describedby={titleId}
      >
        {copy.review[action]}
      </button>
    </form>
  );
}

function ResaleStep({
  lang,
  resource,
  uid,
  titleId,
  copy,
  draft,
  busy,
  onDraft,
  onReview,
}: StepProps & { lang: OfferLang; resource: string }) {
  const fieldId = `${uid}-resell`;
  const hintId = `${fieldId}-hint`;
  const answerId = `${fieldId}-answer`;
  const reading = readPremium(draft.premium, lang);
  const fault = !reading.ok && draft.refused === 'resell' ? reading.fault : null;
  const answered = reading.ok || fault !== null;

  return (
    <form
      className="offer-slip__step"
      data-step="resell"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        if (!reading.ok) {
          onDraft({ ...draft, refused: 'resell' });
          event.currentTarget.querySelector<HTMLElement>('input')?.focus();
          return;
        }
        onReview({ action: 'resell', premiumMt: reading.mT });
      }}
    >
      <label className="offer-slip__label" htmlFor={fieldId}>
        {copy.newPremium(resource)}
      </label>
      <input
        id={fieldId}
        className="offer-slip__field offer-slip__field--number"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        value={draft.premium}
        // Read-only rather than disabled: Enter must not cost the field its focus.
        readOnly={busy}
        required
        aria-invalid={fault !== null}
        aria-describedby={answered ? `${hintId} ${answerId}` : hintId}
        onChange={(event) =>
          onDraft({ ...draft, premium: event.currentTarget.value, refused: null })
        }
      />
      <p id={hintId} className="offer-slip__note">
        {copy.wholeOnly}
      </p>
      {reading.ok ? (
        <p id={answerId} className="offer-slip__reading">
          {copy.reading(copy.amountOf(formatTonnes(reading.mT, MT_DECIMALS, lang), resource))}
        </p>
      ) : null}
      {fault !== null ? (
        <p id={answerId} className="offer-slip__error" role="alert">
          {copy.faults[fault]}
        </p>
      ) : null}
      <button
        type="submit"
        className="offer-slip__key"
        aria-disabled={busy}
        aria-describedby={titleId}
      >
        {copy.review.resell}
      </button>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Slip                                                                */
/* ------------------------------------------------------------------ */

export interface OfferSlipPanelProps extends OfferSlipProps {
  uid: string;
  draft: OfferDraft;
  onDraft: (next: OfferDraft) => void;
}

/** The slip without its state: every hook lives in `OfferSlip`. */
export function OfferSlipPanel({
  lang,
  entry,
  named,
  depots,
  nowMs,
  canTrade,
  busy,
  onReview,
  uid,
  draft: stored,
  onDraft,
}: OfferSlipPanelProps) {
  const copy = COPY[lang];
  const titleId = `${uid}-title`;
  const state = stateOf(entry, nowMs);
  const steps = openSteps(entry, nowMs, canTrade);
  const closed = state === 'pending' || state === 'unreadable' || state === 'expired';

  // Choices made against an earlier revision are dropped, never carried over.
  const outdated = stored.revision !== entry.revision;
  const draft = outdated ? emptyDraft(entry.revision) : stored;

  const base = named(entry.base);
  const quote = named(entry.quote);
  const premiumResource = named(entry.premium.resource);
  const baseLeg = { name: base, mT: entry.mT };
  const quoteLeg = { name: quote, mT: entry.quoteMt };
  const given = entry.kind === 'call' ? quoteLeg : baseLeg;
  const received = entry.kind === 'call' ? baseLeg : quoteLeg;

  const deadline = readDeadline(entry.expiresAt);
  const remaining =
    deadline !== null && nowMs < deadline
      ? formatRemaining(deadline - nowMs, copy.dayUnit)
      : null;

  const notices = [copy.state[state]];
  if (!canTrade && !closed) notices.push(copy.suspended);
  if (busy) notices.push(copy.busy);
  if (outdated && hasInput(stored) && !closed) notices.push(copy.cleared);

  const shared: StepProps = { uid, titleId, copy, draft, busy, onDraft, onReview };

  return (
    <article
      className="offer-slip"
      lang={lang}
      data-state={state}
      aria-labelledby={titleId}
      aria-busy={busy}
    >
      <div className="offer-slip__case">
        <header className="offer-slip__head">
          <p className="offer-slip__plate">
            <span>{copy.plate}</span>
            <span className="offer-slip__revision">{copy.revision(entry.revision)}</span>
          </p>
          <h3 id={titleId} className="offer-slip__title">
            {`${copy.title[entry.kind]} – ${base}`}
          </h3>
        </header>

        <div className="offer-slip__glass">
          <div className="offer-slip__status">
            <span className="offer-slip__lamp" aria-hidden="true" />
            <p role="status">{notices.join(' ')}</p>
          </div>

          <p className="offer-slip__terms">{copy.terms[entry.kind](base, quote)}</p>

          <dl className="offer-slip__legs">
            <div className="offer-slip__leg" data-flow="gives">
              <dt>{copy.gives}</dt>
              <dd>
                <span className="offer-slip__amount">
                  {formatTonnes(given.mT, MT_DECIMALS, lang)}
                </span>{' '}
                <span className="offer-slip__good">{given.name}</span>
              </dd>
            </div>
            <div className="offer-slip__leg" data-flow="receives">
              <dt>{copy.receives}</dt>
              <dd>
                <span className="offer-slip__amount">
                  {formatTonnes(received.mT, MT_DECIMALS, lang)}
                </span>{' '}
                <span className="offer-slip__good">{received.name}</span>
              </dd>
            </div>
          </dl>

          <dl className="offer-slip__rows">
            <div className="offer-slip__row" data-row="rate">
              <dt>{copy.rate}</dt>
              <dd>
                {copy.rateValue(formatTonnes(entry.strike, STRIKE_DECIMALS, lang), quote, base)}
              </dd>
            </div>
            <div className="offer-slip__row" data-row="premium">
              <dt>{copy.premium}</dt>
              <dd>
                {copy.amountOf(
                  formatTonnes(entry.premium.mT, MT_DECIMALS, lang),
                  premiumResource,
                )}
              </dd>
            </div>
            <div className="offer-slip__row" data-row="deadline">
              <dt>{copy.deadline}</dt>
              <dd>
                {deadline === null ? (
                  copy.deadlineUnreadable
                ) : (
                  <time dateTime={new Date(deadline).toISOString()}>
                    {formatInstant(deadline, copy.months)}
                  </time>
                )}
                {deadline !== null && nowMs < deadline ? (
                  <span className="offer-slip__remaining">
                    {remaining === null ? copy.lastMinute : copy.remaining(remaining)}
                  </span>
                ) : null}
              </dd>
            </div>
            <div className="offer-slip__row" data-row="position">
              <dt>{copy.position}</dt>
              <dd>{copy.positions[positionOf(entry)]}</dd>
            </div>
          </dl>
        </div>

        {closed ? null : (
          <div className="offer-slip__steps">
            {steps.length === 0 ? <p className="offer-slip__note">{copy.noStep}</p> : null}
            {steps.includes('buy') ? (
              <DepotStep {...shared} action="buy" depots={depots} />
            ) : null}
            {steps.includes('exercise') ? (
              <DepotStep {...shared} action="exercise" depots={depots} />
            ) : null}
            {steps.includes('resell') ? (
              <ResaleStep {...shared} lang={lang} resource={premiumResource} />
            ) : null}
            {steps.includes('cancel') ? (
              <div className="offer-slip__step" data-step="cancel">
                <button
                  type="button"
                  className="offer-slip__key"
                  aria-disabled={busy}
                  aria-describedby={titleId}
                  onClick={() => {
                    if (!busy) onReview({ action: 'cancel' });
                  }}
                >
                  {state === 'resale' ? copy.review.withdrawResale : copy.review.withdrawListing}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </article>
  );
}

/**
 * One supply agreement offer. Mount it with a `key` that identifies the offer,
 * so that choices never move from one offer to another.
 */
export function OfferSlip(props: OfferSlipProps) {
  const uid = useId();
  const [draft, setDraft] = useState(() => emptyDraft(props.entry.revision));
  return <OfferSlipPanel {...props} uid={uid} draft={draft} onDraft={setDraft} />;
}
