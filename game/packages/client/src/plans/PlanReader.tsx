/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/DAT.md §14.79 | docs/MANUAL_PLAN.md §10.76 */
import { useId } from 'react';
import './planReader.css';

export type PlanReaderLanguage = 'en' | 'fr';

export interface PlacementCost {
  label: string;
  tons: number;
}

/** Shows one physical building plan. The unlock review is the only place that spends it. */
export interface PlanReaderProps {
  language: PlanReaderLanguage;
  design: string;
  title: string;
  image: string;
  /** Physical plans held at this location, as reported by the game state. */
  stock: number;
  /** The same plans with their levels, when they are known. */
  held?: string;
  /** Localized explanation. When present, it blocks reading. */
  reason?: string;
  /** What the plan carries and what reading it brings to this world. */
  facts?: readonly string[];
  /** Full cost of placing one building, with localized material labels. */
  placement: readonly PlacementCost[];
  /** The stock led to a file whose available action is the plan review. */
  stockKey?: boolean;
  /** Opens the unlock review. Nothing is spent by this call. */
  onReview: () => void;
}

export type ReadGate = 'invalid' | 'blocked' | 'empty';

type PlanFacts = Pick<PlanReaderProps, 'design' | 'title' | 'stock' | 'reason' | 'placement'>;

interface ReaderCopy {
  instrument: string;
  held: string;
  cost: string;
  note: string;
  review: string;
  status: Readonly<Record<'ready' | 'empty' | 'invalid', string>>;
}

export const planReaderCopy: Readonly<Record<PlanReaderLanguage, ReaderCopy>> = {
  en: {
    instrument: 'Plan reader',
    held: 'Plans held here',
    cost: 'Cost to place one building',
    note: 'Reading replaces the research bill. Place the building separately.',
    review: 'Review plan',
    status: {
      ready: 'Ready to read.',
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
    status: {
      ready: 'Prêt à lire.',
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

export function PlanReader({
  language,
  design,
  title,
  image,
  stock,
  held,
  reason,
  placement,
  facts = [],
  stockKey,
  onReview,
}: PlanReaderProps) {
  const id = useId();
  const copy = planReaderCopy[language];
  const gate = readGate({ design, title, stock, placement, reason: reason ?? '' });
  const status = gate ?? 'ready';

  return (
    <section
      className="plan-reader"
      data-status={status}
      aria-labelledby={`${id}-title`}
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
            <span>{copy.held}</span> <strong>{held ?? (isStock(stock) ? stock : UNKNOWN)}</strong>
          </p>
        </div>
      </header>

      <p className="plan-reader__status" id={`${id}-status`} role="status">
        {status === 'blocked' ? reason : copy.status[status]}
      </p>

      {facts.length > 0 && <ul className="plan-reader__facts">{facts.map((fact) => <li key={fact}>{fact}</li>)}</ul>}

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

      <button
        type="button"
        className="plan-reader__button"
        data-use-key={stockKey && gate === null || undefined}
        aria-disabled={gate !== null}
        aria-describedby={`${id}-status`}
        onClick={() => {
          if (!gate) onReview();
        }}
      >
        {copy.review}
      </button>
    </section>
  );
}
