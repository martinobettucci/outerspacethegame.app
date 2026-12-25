/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import './planReader.css';

export type PlanReaderLanguage = 'en' | 'fr';

export interface PlacementCost {
  label: string;
  tons: number;
}

/**
 * Reads one physical building plan at a surface lab.
 *
 * Mount with a `key` identifying the location: request results are remembered
 * per design for the lifetime of the instance, so an instance must not be
 * reused for another lab.
 */
export interface PlanReaderProps {
  language: PlanReaderLanguage;
  design: string;
  title: string;
  image: string;
  /** Physical plans held at this location, as reported by the game state. */
  stock: number;
  /** Localized explanation. When present, it blocks reading. */
  reason?: string;
  /** Full cost of placing one building, with localized material labels. */
  placement: readonly PlacementCost[];
  /** Must resolve only once the plan is consumed and the design is known. */
  onRead: (design: string) => Promise<void>;
}

/** Progress of the read request for one design. */
export type ReadRun = 'pending' | 'done' | 'failed';

/** Why reading is unavailable, regardless of any request. */
export type ReadGate = 'invalid' | 'blocked' | 'empty';

export type ReaderStatus = ReadRun | ReadGate | 'confirming' | 'ready';

type PlanFacts = Pick<PlanReaderProps, 'design' | 'title' | 'stock' | 'reason' | 'placement'>;

interface ReaderCopy {
  instrument: string;
  held: string;
  cost: string;
  note: string;
  review: string;
  use: string;
  cancel: string;
  question: (title: string) => string;
  consequence: (remaining: number) => string;
  status: Readonly<Record<Exclude<ReaderStatus, 'blocked'>, string>>;
}

export const planReaderCopy: Readonly<Record<PlanReaderLanguage, ReaderCopy>> = {
  en: {
    instrument: 'Plan reader',
    held: 'Plans held here',
    cost: 'Cost to place one building',
    note: 'Reading replaces the research bill. Place the building separately.',
    review: 'Review plan',
    use: 'Use one plan',
    cancel: 'Cancel',
    question: (title) => `Use one “${title}” plan?`,
    consequence: (remaining) =>
      `One plan is consumed (${remaining === 0 ? 'none' : remaining} left). ` +
      'This location knows the design permanently. ' +
      'Each building still costs the full amount shown above.',
    status: {
      ready: 'Ready to read.',
      confirming: 'Waiting for your confirmation.',
      pending: 'Reading the plan…',
      done: 'Design now known here, permanently.',
      failed: 'Reading not confirmed. Check the number of plans before trying again.',
      empty: 'No plan held here.',
      invalid: 'Plan data is incomplete. Reading is unavailable.',
    },
  },
  fr: {
    instrument: 'Lecteur de plans',
    held: 'Plans détenus ici',
    cost: 'Coût de pose d’un bâtiment',
    note: 'Le plan couvre la recherche. La construction reste à payer.',
    review: 'Examiner le plan',
    use: 'Utiliser un plan',
    cancel: 'Annuler',
    question: (title) => `Utiliser un plan «\u00a0${title}\u00a0»\u00a0?`,
    consequence: (remaining) =>
      `Un plan est consommé (reste\u00a0: ${remaining === 0 ? 'aucun' : remaining}). ` +
      'Ce lieu connaît définitivement le modèle. ' +
      'Chaque bâtiment coûte toujours la totalité du montant ci-dessus.',
    status: {
      ready: 'Prêt à lire.',
      confirming: 'En attente de votre confirmation.',
      pending: 'Lecture du plan…',
      done: 'Modèle désormais connu ici, définitivement.',
      failed: 'Lecture non confirmée. Vérifiez le nombre de plans avant de réessayer.',
      empty: 'Aucun plan détenu ici.',
      invalid: 'Données du plan incomplètes. Lecture indisponible.',
    },
  },
};

const UNKNOWN = '—';

const isStock = (value: number): boolean => Number.isSafeInteger(value) && value >= 0;
const isTons = (value: number): boolean => Number.isFinite(value) && value >= 0;
const isBlank = (value: string): boolean => value.trim() === '';

/** Decimals in the shortest exact notation of a number, so nothing is rounded. */
function decimalsOf(value: number): number {
  const [mantissa = '', exponent = '0'] = String(value).split('e');
  const written = mantissa.split('.')[1]?.length ?? 0;
  return Math.min(20, Math.max(0, written - Number(exponent)));
}

export function formatTons(tons: number, language: PlanReaderLanguage): string {
  if (!isTons(tons)) return UNKNOWN;
  const digits = decimalsOf(tons);
  const amount = new Intl.NumberFormat(language, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(tons);
  return `${amount}\u00a0T`;
}

/** Everything the player agrees to. Any difference voids the confirmation. */
export function snapshotKey({
  design,
  stock,
  placement,
}: Pick<PlanReaderProps, 'design' | 'stock' | 'placement'>): string {
  return JSON.stringify([
    design,
    String(stock),
    placement.map(({ label, tons }) => [label, String(tons)]),
  ]);
}

export function readGate(plan: PlanFacts): ReadGate | null {
  const complete =
    !isBlank(plan.design) &&
    !isBlank(plan.title) &&
    isStock(plan.stock) &&
    plan.placement.length > 0 &&
    plan.placement.every(({ label, tons }) => !isBlank(label) && isTons(tons));
  if (!complete) return 'invalid';
  if (!isBlank(plan.reason ?? '')) return 'blocked';
  return plan.stock === 0 ? 'empty' : null;
}

export function readerStatus(
  gate: ReadGate | null,
  run: ReadRun | undefined,
  confirmed: boolean,
): ReaderStatus {
  if (run === 'pending' || run === 'done') return run;
  if (gate !== null) return gate;
  if (confirmed) return 'confirming';
  return run ?? 'ready';
}

/**
 * Sends at most one request per design. The lock is taken synchronously, before
 * React renders again, and is released only on failure: a successful read is
 * permanent, so a second plan must never be spent on it.
 */
export async function readOnce(
  locks: Set<string>,
  design: string,
  onRead: (design: string) => Promise<void>,
  report: (design: string, run: ReadRun) => void,
): Promise<void> {
  if (locks.has(design)) return;
  locks.add(design);
  report(design, 'pending');
  try {
    await onRead(design);
  } catch {
    locks.delete(design);
    report(design, 'failed');
    return;
  }
  report(design, 'done');
}

export function PlanReader({
  language,
  design,
  title,
  image,
  stock,
  reason,
  placement,
  onRead,
}: PlanReaderProps) {
  const id = useId();
  const locks = useRef(new Set<string>());
  const reviewButton = useRef<HTMLButtonElement>(null);
  const confirmation = useRef<HTMLDivElement>(null);
  const confirmationHadFocus = useRef(false);
  const [runs, setRuns] = useState<ReadonlyMap<string, ReadRun>>(() => new Map());
  const [confirmedKey, setConfirmedKey] = useState<string | null>(null);

  const copy = planReaderCopy[language];
  const key = snapshotKey({ design, stock, placement });
  const gate = readGate({ design, title, stock, placement, reason: reason ?? '' });
  const status = readerStatus(gate, runs.get(design), confirmedKey === key);
  const confirming = status === 'confirming';
  const reviewable = status === 'ready' || status === 'failed';

  // Forget a voided confirmation for good, so that going back to the earlier
  // design or quantity does not bring it back.
  if (confirmedKey !== null && !confirming) setConfirmedKey(null);

  // Focus the confirmation text, not a button, so a held Enter key cannot
  // confirm. Return focus afterwards only if it was still in there.
  useEffect(() => {
    if (confirming) {
      confirmation.current?.focus();
    } else if (confirmationHadFocus.current) {
      confirmationHadFocus.current = false;
      reviewButton.current?.focus();
    }
  }, [confirming]);

  const cancel = () => setConfirmedKey(null);

  const review = () => {
    if (reviewable) setConfirmedKey(key);
  };

  const use = (event: MouseEvent<HTMLButtonElement>) => {
    // The second half of a double click on "Review plan" is not consent.
    if (!confirming || event.detail > 1) return;
    setConfirmedKey(null);
    void readOnce(locks.current, design, onRead, (readDesign, run) => {
      setRuns((previous) => new Map(previous).set(readDesign, run));
    });
  };

  const cancelOnEscape = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    cancel();
  };

  return (
    <section
      className="plan-reader"
      data-status={status}
      aria-labelledby={`${id}-title`}
      aria-busy={status === 'pending'}
    >
      <header className="plan-reader__header">
        <div className="plan-reader__thumbnail">
          {isBlank(image) ? null : <img src={image} alt="" width={64} height={64} decoding="async" />}
        </div>
        <div className="plan-reader__identity">
          <h3 className="plan-reader__title" id={`${id}-title`}>
            <span className="plan-reader__instrument">{copy.instrument}</span> <span>{title}</span>
          </h3>
          <p className="plan-reader__held">
            <span>{copy.held}</span> <strong>{isStock(stock) ? stock : UNKNOWN}</strong>
          </p>
        </div>
      </header>

      <p className="plan-reader__status" id={`${id}-status`} role="status">
        {status === 'blocked' ? reason : copy.status[status]}
      </p>

      <h4 className="plan-reader__cost-title">{copy.cost}</h4>
      <dl className="plan-reader__cost">
        {placement.map(({ label, tons }, index) => (
          <div key={`${index}:${label}`}>
            <dt>{label}</dt>
            <dd>{formatTons(tons, language)}</dd>
          </div>
        ))}
      </dl>
      <p className="plan-reader__note">{copy.note}</p>

      {confirming ? (
        <div
          ref={confirmation}
          className="plan-reader__confirmation"
          role="group"
          tabIndex={-1}
          aria-labelledby={`${id}-question`}
          aria-describedby={`${id}-consequence`}
          data-owns-escape="true"
          onKeyDown={cancelOnEscape}
          onFocus={() => {
            confirmationHadFocus.current = true;
          }}
          onBlur={() => {
            confirmationHadFocus.current = false;
          }}
        >
          <p className="plan-reader__question" id={`${id}-question`}>
            {copy.question(title)}
          </p>
          <p id={`${id}-consequence`}>{copy.consequence(stock - 1)}</p>
          <div className="plan-reader__actions">
            <button type="button" className="plan-reader__button plan-reader__button--use" onClick={use}>
              {copy.use}
            </button>
            <button type="button" className="plan-reader__button" onClick={cancel}>
              {copy.cancel}
            </button>
          </div>
        </div>
      ) : (
        <button
          ref={reviewButton}
          type="button"
          className="plan-reader__button"
          aria-disabled={!reviewable}
          aria-describedby={`${id}-status`}
          onClick={review}
        >
          {copy.review}
        </button>
      )}
    </section>
  );
}
