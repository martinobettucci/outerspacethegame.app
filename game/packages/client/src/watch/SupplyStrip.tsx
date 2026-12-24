/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { useEffect, useId, useState } from 'react';
import type { PointerEvent, ReactElement } from 'react';
import {
  CARTRIDGE_CELLS,
  RATION_GRAMS,
  REFERENCE_DAYS,
  assessSupplies,
  describeDays,
  formatCount,
  formatDays,
  formatMass,
  formatSourceTonnes,
  markSupply,
} from './supplyScale.js';
import type {
  SupplyAssessment,
  SupplyKey,
  SupplyLang,
  SupplyMark,
  SupplyOutlook,
  SupplyReading,
  SupplyStores,
} from './supplyScale.js';
import './SupplyStrip.css';

export interface SupplyStripProps {
  readonly lang: SupplyLang;
  /** Stocks in metric tons; `oxygen: null` when the save never recorded it. */
  readonly stores: SupplyStores;
  /** Number of people drawing rations. */
  readonly crew: number;
}

interface Copy {
  readonly title: string;
  readonly labels: Readonly<Record<SupplyKey, string>>;
  /** Names used inside sentences. */
  readonly names: Readonly<Record<SupplyKey, string>>;
  readonly marks: Readonly<Record<Exclude<SupplyMark, 'none'>, string>>;
  readonly and: string;
  /** Punctuation, including the no-break space French puts before it. */
  readonly colon: string;
  readonly semicolon: string;
  readonly detailsButton: string;
  readonly atCurrentUse: string;
  readonly first: string;
  readonly together: string;
  readonly depleted: string;
  readonly noRecord: string;
  readonly limitMayBeSooner: string;
  readonly noDemand: string;
  readonly unknownCrew: string;
  readonly unpredictable: string;
  readonly perDay: string;
  readonly rations: string;
  readonly crew: string;
  readonly scale: (full: string, cell: string) => string;
  readonly caveat: string;
}

const COPY: Readonly<Record<SupplyLang, Copy>> = {
  en: {
    title: 'Supplies',
    labels: { food: 'Food', water: 'Water', oxygen: 'Oxygen' },
    names: { food: 'food', water: 'water', oxygen: 'oxygen' },
    marks: {
      unrecorded: 'No record',
      empty: 'Empty',
      'unknown-crew': 'Crew ?',
      'no-demand': 'No crew',
      limit: 'Limit',
      'known-limit': 'Known limit',
      tie: 'Tied limit',
      'known-tie': 'Known tie',
    },
    and: 'and',
    colon: ':',
    semicolon: ';',
    detailsButton: 'Supply calculation details',
    atCurrentUse: 'at standard rations',
    first: 'First to run out',
    together: 'Run out together',
    depleted: 'Depleted',
    noRecord: 'No usable record',
    limitMayBeSooner: 'the real limit may come sooner',
    noDemand: 'No crew: no ration demand.',
    unknownCrew: 'Crew count unusable: durations cannot be predicted.',
    unpredictable: 'duration cannot be predicted',
    perDay: 'day',
    rations: 'Rations per person per day',
    crew: 'Crew',
    scale: (full, cell) => `A full cartridge is ${full} or more; each compartment is ${cell}.`,
    caveat:
      'Rounded down for the crew aboard. Shore supply, passengers or a crew change can alter actual endurance.',
  },
  fr: {
    title: 'Provisions',
    labels: { food: 'Vivres', water: 'Eau', oxygen: 'Oxygène' },
    names: { food: 'vivres', water: 'eau', oxygen: 'oxygène' },
    marks: {
      unrecorded: 'Non relevé',
      empty: 'Épuisé',
      'unknown-crew': 'Équipage\u00a0?',
      'no-demand': 'Sans équipage',
      limit: 'Limite',
      'known-limit': 'Limite connue',
      tie: 'Limite ex æquo',
      'known-tie': 'Égalité connue',
    },
    and: 'et',
    colon: '\u00a0:',
    semicolon: '\u00a0;',
    detailsButton: 'Détail du calcul des provisions',
    atCurrentUse: 'à la ration standard',
    first: 'Premier stock à s’épuiser',
    together: 'Stocks épuisés en même temps',
    depleted: 'Stock épuisé',
    noRecord: 'Sans relevé exploitable',
    limitMayBeSooner: 'la limite réelle peut être plus proche',
    noDemand: 'Aucun équipage\u00a0: aucun besoin en rations.',
    unknownCrew: 'Effectif inexploitable\u00a0: durées impossibles à prévoir.',
    unpredictable: 'durée impossible à prévoir',
    perDay: 'jour',
    rations: 'Rations par personne et par jour',
    crew: 'Équipage',
    scale: (full, cell) =>
      `Une cartouche pleine représente ${full} ou plus\u00a0; chaque compartiment, ${cell}.`,
    caveat:
      'Estimations arrondies par défaut pour l’équipage à bord. Les escales, les passagers et la relève peuvent modifier l’autonomie réelle.',
  },
};

function joinNames(keys: readonly SupplyKey[], copy: Copy): string {
  const names = keys.map((key) => copy.names[key]);
  const last = names.at(-1) ?? '';
  return names.length < 2 ? last : `${names.slice(0, -1).join(', ')} ${copy.and} ${last}`;
}

function describeOutlook(outlook: SupplyOutlook, copy: Copy, lang: SupplyLang): string {
  switch (outlook.kind) {
    case 'unknown-crew':
      return copy.unknownCrew;
    case 'no-demand':
      return copy.noDemand;
    case 'unknown-stores':
      return `${copy.noRecord}${copy.colon} ${copy.unpredictable}.`;
    case 'depleted':
    case 'limited': {
      const names = joinNames(outlook.keys, copy);
      const isDepleted = outlook.kind === 'depleted';
      const heading = isDepleted
        ? copy.depleted
        : outlook.keys.length > 1
          ? copy.together
          : copy.first;
      const duration = isDepleted
        ? ''
        : `, ${describeDays(outlook.days, lang)} ${copy.atCurrentUse}`;
      const finding = `${heading}${copy.colon} ${names}${duration}.`;
      if (outlook.unrecorded.length === 0) return finding;

      const missing = `${copy.noRecord}${copy.colon} ${joinNames(outlook.unrecorded, copy)}`;
      const warning = isDepleted ? '' : `${copy.semicolon} ${copy.limitMayBeSooner}`;
      return `${finding} ${missing}${warning}.`;
    }
  }
}

function describeSupply(
  reading: SupplyReading,
  mark: SupplyMark,
  copy: Copy,
  lang: SupplyLang,
): string {
  const label = `${copy.labels[reading.key]}${copy.colon}`;
  if (reading.grams === null) return `${label} ${copy.marks.unrecorded}, ${copy.unpredictable}.`;
  const facts = [formatMass(reading.grams, lang)];
  if (reading.days !== null) {
    facts.push(`${describeDays(reading.days, lang)} ${copy.atCurrentUse}`);
  }
  if (mark !== 'none') facts.push(copy.marks[mark]);
  return `${label} ${facts.join(', ')}.`;
}

/** The full derivation: source quantity to one gram, demand, resulting duration. */
function describeSource(
  reading: SupplyReading,
  crew: number | null,
  copy: Copy,
  lang: SupplyLang,
): string {
  if (reading.sourceTonnes === null) {
    return `${copy.noRecord}${copy.semicolon} ${copy.unpredictable}.`;
  }
  // Keep tiny readings visible. For ordinary loads discard binary
  // floating-point tails beyond the gram used by the calculation.
  const source = formatSourceTonnes(reading.grams !== null && reading.grams >= 1 ? Math.floor(reading.grams) / 1e6 : reading.sourceTonnes,lang);
  if (reading.days === null || crew === null) return source;
  const ration = `${formatMass(RATION_GRAMS[reading.key], lang)}/${copy.perDay}`;
  const duration = formatDays(reading.days, lang, 'detail');
  return `${source} ÷ (${formatCount(crew, lang)} × ${ration}) → ${duration}`;
}

const SEPARATORS = Array.from(
  { length: CARTRIDGE_CELLS - 1 },
  (_, index) => `${((index + 1) * 100) / CARTRIDGE_CELLS}%`,
);

const HATCHES = Array.from({ length: 12 }, (_, index) => index * 9);

/** Smallest fluid width, so that a scrap of stock never looks like none. */
const MINIMUM_FLUID_PERCENT = 1.5;

function fluidPercent(fill: number): number {
  return Math.max(MINIMUM_FLUID_PERCENT, Math.floor(fill * 10_000) / 100);
}

function Cartridge({ reading }: { readonly reading: SupplyReading }): ReactElement {
  const { fill, grams, key } = reading;
  const state =
    grams === null ? 'unknown' : grams === 0 ? 'empty' : fill === null ? 'idle' : 'filled';
  const percent = state === 'filled' && fill !== null ? fluidPercent(fill) : null;

  return (
    <span className="supply-strip__cartridge" data-state={state} data-supply={key}>
      <span className="supply-strip__cap" />
      <svg className="supply-strip__tube" width="100%" height="10" focusable="false">
        <rect className="supply-strip__glass" width="100%" height="10" />
        {percent !== null && (
          <rect className="supply-strip__fluid" width={`${percent}%`} height="10" />
        )}
        {percent !== null && percent < 100 && (
          <rect
            className="supply-strip__meniscus"
            x={`${percent}%`}
            y="1"
            width="1"
            height="8"
          />
        )}
        {state === 'unknown' &&
          HATCHES.map((x) => (
            <line
              key={x}
              className="supply-strip__hatch"
              x1={`${x}%`}
              y1="10"
              x2={`${x + 5}%`}
              y2="0"
            />
          ))}
        {state === 'idle' && (
          <line className="supply-strip__idle" x1="0" y1="5" x2="100%" y2="5" />
        )}
        <rect className="supply-strip__shade" y="7.5" width="100%" height="2.5" />
        <rect className="supply-strip__shine" y="1.5" width="100%" height="1.5" />
        {SEPARATORS.map((x) => (
          <rect
            key={x}
            className="supply-strip__separator"
            x={x}
            width="1"
            height="10"
          />
        ))}
      </svg>
      <span className="supply-strip__cap supply-strip__cap--terminal" />
    </span>
  );
}

function Supply({
  reading,
  outlook,
  copy,
  lang,
}: {
  readonly reading: SupplyReading;
  readonly outlook: SupplyOutlook;
  readonly copy: Copy;
  readonly lang: SupplyLang;
}): ReactElement {
  const mark = markSupply(reading, outlook);
  return (
    <li className="supply-strip__item">
      <span className="supply-strip__sr">{describeSupply(reading, mark, copy, lang)}</span>
      <span className="supply-strip__gauge" data-mark={mark} aria-hidden="true">
        <span className="supply-strip__label">{copy.labels[reading.key]}</span>
        <span className="supply-strip__days">
          {reading.days === null ? '—' : formatDays(reading.days, lang)}
        </span>
        <Cartridge reading={reading} />
        <span className="supply-strip__amount">
          {reading.grams === null ? '?' : formatMass(reading.grams, lang)}
        </span>
        <span className="supply-strip__mark">{mark === 'none' ? '' : copy.marks[mark]}</span>
      </span>
    </li>
  );
}

function Details({
  assessment,
  summary,
  copy,
  lang,
}: {
  readonly assessment: SupplyAssessment;
  readonly summary: string;
  readonly copy: Copy;
  readonly lang: SupplyLang;
}): ReactElement {
  const { crew, readings } = assessment;
  const rations = readings
    .map(({ key }) => `${copy.names[key]} ${formatMass(RATION_GRAMS[key], lang)}`)
    .join(', ');
  const headcount = crew === null ? '?' : formatCount(crew, lang);

  return (
    <>
      {/* Already announced by the strip itself. */}
      <p className="supply-strip__summary" aria-hidden="true">
        {summary}
      </p>
      <dl className="supply-strip__sources">
        {readings.map((reading) => (
          <div key={reading.key} className="supply-strip__source">
            <dt>{copy.labels[reading.key]}</dt>
            <dd>{describeSource(reading, crew, copy, lang)}</dd>
          </div>
        ))}
      </dl>
      <p>{`${copy.rations}${copy.colon} ${rations}. ${copy.crew}${copy.colon} ${headcount}.`}</p>
      <p>
        {copy.scale(
          describeDays(REFERENCE_DAYS, lang),
          describeDays(REFERENCE_DAYS / CARTRIDGE_CELLS, lang),
        )}
      </p>
      <p>{copy.caveat}</p>
    </>
  );
}

/**
 * Compact readout of food, water and oxygen: stock, duration at current
 * consumption, and which supply constrains the crew.
 *
 * Self-contained: it neither fetches nor stores anything, and it is not a live
 * region, so a ticking simulation does not flood screen readers.
 */
export function SupplyStrip({ lang, stores, crew }: SupplyStripProps): ReactElement {
  const detailsId = useId();
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || pinned;

  const close = (): void => {
    setHovered(false);
    setPinned(false);
  };

  // Hovering does not move focus, so Escape has to be heard document-wide.
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      setHovered(false);
      setPinned(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // A touch also emits pointerenter; the button alone serves touch input.
  const onPointerEnter = (event: PointerEvent<HTMLElement>): void => {
    if (event.pointerType !== 'touch') setHovered(true);
  };

  const copy = COPY[lang];
  const assessment = assessSupplies(stores, crew);
  const summary = describeOutlook(assessment.outlook, copy, lang);

  return (
    <section
      className="supply-strip"
      lang={lang}
      aria-label={copy.title}
      data-open={open}
      onPointerEnter={onPointerEnter}
      onPointerLeave={() => setHovered(false)}
    >
      <p className="supply-strip__sr">{summary}</p>
      <div className="supply-strip__panel">
        <ul className="supply-strip__list" role="list">
          {assessment.readings.map((reading) => (
            <Supply
              key={reading.key}
              reading={reading}
              outlook={assessment.outlook}
              copy={copy}
              lang={lang}
            />
          ))}
        </ul>
        <button
          type="button"
          className="supply-strip__button"
          aria-label={copy.detailsButton}
          aria-expanded={open}
          aria-controls={detailsId}
          onClick={() => (pinned ? close() : setPinned(true))}
        >
          <span aria-hidden="true">i</span>
        </button>
      </div>
      <div id={detailsId} className="supply-strip__details" hidden={!open}>
        <Details assessment={assessment} summary={summary} copy={copy} lang={lang} />
      </div>
    </section>
  );
}
