/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
import type { ReactElement } from 'react';

export type SiteConditionPhase = 'fire' | 'ruins' | 'damage' | 'repair' | 'awaiting';
export type SiteConditionLang = 'fr' | 'en';

export interface SiteConditionBarProps {
  readonly site: string;
  readonly building: string;
  readonly level: number;
  /** Operating state, already localized by the host. Independent of `phase`. */
  readonly operation: string;
  readonly hp: number;
  readonly maxHp: number;
  readonly phase: SiteConditionPhase;
  readonly abandoned: boolean;
  readonly lang: SiteConditionLang;
}

interface Strings {
  readonly header: string;
  readonly phases: Readonly<Record<SiteConditionPhase, string>>;
  readonly conditionLabel: string;
  readonly operationLabel: string;
  readonly unknownOperation: string;
  readonly abandoned: string;
  readonly level: string;
  readonly levelShort: string;
  /** Between the short word and the figure: « Lv 3 », « N3 ». */
  readonly levelGap: string;
  readonly hpLabel: string;
  readonly hpUnit: string;
  readonly outOf: string;
  readonly unknownNumber: string;
  readonly groupSeparator: string;
  readonly decimalSeparator: string;
}

const NBSP = '\u00a0';
const NARROW_NBSP = '\u202f';

const STRINGS: Readonly<Record<SiteConditionLang, Strings>> = {
  en: {
    header: 'Site condition',
    phases: {
      fire: 'Fire',
      ruins: 'Ruins',
      damage: 'Damage',
      repair: 'Repair',
      awaiting: 'Awaiting',
    },
    conditionLabel: 'Condition: ',
    operationLabel: 'Operation: ',
    unknownOperation: 'Unknown',
    abandoned: 'Abandoned',
    level: 'level',
    levelShort: 'Lv',
    levelGap: '\u00a0',
    hpLabel: 'Hit points: ',
    hpUnit: 'HP',
    outOf: ' of ',
    unknownNumber: 'unknown',
    groupSeparator: ',',
    decimalSeparator: '.',
  },
  fr: {
    header: 'État du site',
    phases: {
      fire: 'Incendie',
      ruins: 'Ruines',
      damage: 'Dégâts',
      repair: 'Réparation',
      awaiting: 'En attente',
    },
    conditionLabel: `Condition${NBSP}: `,
    operationLabel: `Activité${NBSP}: `,
    unknownOperation: 'Inconnue',
    abandoned: 'À l’abandon',
    level: 'niveau',
    levelShort: 'N',
    levelGap: '',
    hpLabel: `Points de vie${NBSP}: `,
    hpUnit: 'PV',
    outOf: ' sur ',
    unknownNumber: 'inconnu',
    groupSeparator: NARROW_NBSP,
    decimalSeparator: ',',
  },
};

/**
 * Formats without rounding or clamping. Intl is avoided on purpose: its
 * separators depend on the runtime's ICU data, so server and browser output
 * could differ and break hydration.
 */
function formatExact(value: number, strings: Strings): string {
  if (!Number.isFinite(value)) return strings.unknownNumber;

  // BigInt keeps large integers out of exponent notation.
  const plain = Number.isInteger(value) ? BigInt(value).toString() : String(value);
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(plain);
  // Only tiny fractions such as 1e-7 reach this branch.
  if (match === null) return plain.replace('.', strings.decimalSeparator);

  const [, sign = '', whole = '', fraction] = match;
  const grouped = whole.replace(/\B(?=(?:\d{3})+$)/g, strings.groupSeparator);
  return fraction === undefined
    ? `${sign}${grouped}`
    : `${sign}${grouped}${strings.decimalSeparator}${fraction}`;
}

const SEGMENT_COUNT = 12;

type SegmentState = 'intact' | 'cracked' | 'lost' | 'unknown';

function uniformRail(state: SegmentState): readonly SegmentState[] {
  return Array.from({ length: SEGMENT_COUNT }, () => state);
}

/**
 * A partly depleted segment is "cracked", so the rail never looks full below
 * maximum HP and never looks empty while any HP remains.
 */
function railSegments(hp: number, maxHp: number): readonly SegmentState[] {
  if (!Number.isFinite(hp) || !Number.isFinite(maxHp) || maxHp <= 0) {
    return uniformRail('unknown');
  }
  if (hp <= 0) return uniformRail('lost');
  if (hp >= maxHp) return uniformRail('intact');

  // Multiply first: exact segment boundaries stay exact for integer HP.
  const scaled = (hp * SEGMENT_COUNT) / maxHp;
  // The clamp and the zero check cover ratios that round to 1 or to 0.
  const intactCount = Math.min(Math.floor(scaled), SEGMENT_COUNT - 1);
  const hasCracked = intactCount === 0 || scaled > intactCount;

  return Array.from({ length: SEGMENT_COUNT }, (_, index): SegmentState => {
    if (index < intactCount) return 'intact';
    return hasCracked && index === intactCount ? 'cracked' : 'lost';
  });
}

/** Noninteractive incident caption. Requires SiteConditionBar.css. */
export function SiteConditionBar({
  site,
  building,
  level,
  operation,
  hp,
  maxHp,
  phase,
  abandoned,
  lang,
}: SiteConditionBarProps): ReactElement {
  const strings = STRINGS[lang];
  const operationText = operation.trim() === '' ? strings.unknownOperation : operation;

  return (
    <div className="scb" role="group" aria-label={strings.header} lang={lang} data-phase={phase}>
      <div className="scb__row">
        {/* States stay first in the DOM so they precede every number. */}
        <span className="scb__states">
          {/* The key replays the short scan when the phase changes. */}
          <span key={phase} className="scb__beacon" aria-hidden="true" />
          <span className="scb__tag scb__tag--phase">
            <span className="scb__sr">{strings.conditionLabel}</span>
            {strings.phases[phase]}
          </span>
          <span className="scb__tag scb__tag--operation">
            <span className="scb__sr">{strings.operationLabel}</span>
            {operationText}
          </span>
          {abandoned ? (
            <span className="scb__tag scb__tag--abandoned">{strings.abandoned}</span>
          ) : null}
        </span>
        <bdi className="scb__site">{site}</bdi>
      </div>

      <div className="scb__row">
        <span className="scb__building">
          <bdi>{building}</bdi>{' '}
          <span className="scb__level">
            <span aria-hidden="true">{strings.levelShort + strings.levelGap}</span>
            <span className="scb__sr">{strings.level + NBSP}</span>
            {formatExact(level, strings)}
          </span>
        </span>
        <span className="scb__hp">
          <span className="scb__sr">{strings.hpLabel}</span>
          <strong className="scb__current">{formatExact(hp, strings)}</strong>
          <span aria-hidden="true">{' / '}</span>
          <span className="scb__sr">{strings.outOf}</span>
          {formatExact(maxHp, strings)}
          <span aria-hidden="true">{`${NBSP}${strings.hpUnit}`}</span>
        </span>
      </div>

      {/* Redundant with the exact HP text above. */}
      <div className="scb__rail" aria-hidden="true">
        {railSegments(hp, maxHp).map((state, index) => (
          <span key={index} className="scb__segment" data-state={state} />
        ))}
      </div>
    </div>
  );
}
