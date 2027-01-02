/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.49/14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { useEffect, useId, useState } from 'react';
import type { PointerEvent, ReactElement } from 'react';
import {
  CARTRIDGE_CELLS,
  REFERENCE_DAYS,
  assessSupplies,
  describeDays,
  formatCount,
  formatDays,
  formatMass,
  formatSourceTonnes,
  markSupply,
  massOf,
  rationGrams,
} from './supplyScale.js';
import type { SupplyAssessment, SupplyLang, SupplyMark, SupplyReading } from './supplyScale.js';
import { NEED_KEYS, PEOPLES, peopleNames, type Stores, type Watch } from '@atg/shared';
import { crewLines, foodsIn, supplyName, supplyNoun } from './crewReserves';
import { mealWords } from '../i18n/mealWords';
import './SupplyStrip.css';

export interface SupplyStripProps {
  readonly lang: SupplyLang;
  /** Stocks in metric tons; `oxygen: null` when the save never recorded it. */
  readonly stores: Stores;
  /** People aboard, whether or not a host feeds them now. */
  readonly crew: Watch;
  /** Share of a ration still used once the fittings are counted. */
  readonly saving?: number;
}

interface Copy {
  readonly title: string;
  readonly marks: Readonly<Record<Exclude<SupplyMark, 'none'>, string>>;
  /** Punctuation, including the no-break space French puts before it. */
  readonly colon: string;
  readonly semicolon: string;
  readonly detailsButton: string;
  readonly atCurrentUse: string;
  readonly noRecord: string;
  readonly limitMayBeSooner: string;
  readonly noDemand: string;
  readonly unpredictable: string;
  readonly perDay: string;
  /** What the ration of food is counted in. */
  readonly realMeals: string;
  readonly rations: string;
  readonly scale: (full: string, cell: string) => string;
  readonly caveat: string;
}

const COPY: Readonly<Record<SupplyLang, Copy>> = {
  en: {
    title: 'Supplies',
    marks: {
      unrecorded: 'No record',
      empty: 'Empty',
      'no-demand': 'No crew',
      limit: 'Limit',
      'known-limit': 'Known limit',
      tie: 'Tied limit',
      'known-tie': 'Known tie',
    },
    colon: ':',
    semicolon: ';',
    detailsButton: 'Supply calculation details',
    atCurrentUse: 'for this crew',
    noRecord: 'No usable record',
    limitMayBeSooner: 'the real limit may come sooner',
    noDemand: 'No crew: no ration demand.',
    unpredictable: 'duration cannot be predicted',
    perDay: 'day',
    realMeals: 'of real meals',
    rations: 'Rations per person per day',
    scale: (full, cell) => `A full cartridge is ${full} or more; each compartment is ${cell}.`,
    caveat:
      'Rounded down for the crew aboard. Shore supply, passengers or a crew change can alter actual endurance.',
  },
  fr: {
    title: 'Provisions',
    marks: {
      unrecorded: 'Non relevé',
      empty: 'Épuisé',
      'no-demand': 'Sans équipage',
      limit: 'Limite',
      'known-limit': 'Limite connue',
      tie: 'Limite ex æquo',
      'known-tie': 'Égalité connue',
    },
    colon: '\u00a0:',
    semicolon: '\u00a0;',
    detailsButton: 'Détail du calcul des provisions',
    atCurrentUse: 'pour cet équipage',
    noRecord: 'Sans relevé exploitable',
    limitMayBeSooner: 'la limite réelle peut être plus proche',
    noDemand: 'Aucun équipage\u00a0: aucun besoin en rations.',
    unpredictable: 'durée impossible à prévoir',
    perDay: 'jour',
    realMeals: 'de vrais repas',
    rations: 'Rations par personne et par jour',
    scale: (full, cell) =>
      `Une cartouche pleine représente ${full} ou plus\u00a0; chaque compartiment, ${cell}.`,
    caveat:
      'Estimations arrondies par défaut pour l’équipage à bord. Les escales, les passagers et la relève peuvent modifier l’autonomie réelle.',
  },
};

function describeOutlook({ outlook, unrecorded }: SupplyAssessment, stores: Stores, copy: Copy, lang: SupplyLang): string {
  if (!outlook) return copy.noDemand;
  const findings = crewLines(lang, outlook, stores).map(({ tone, text }) =>
    `${text}${tone === 'plain' && outlook.next ? `, ${describeDays(outlook.next.days, lang)}` : ''}.`);
  if (unrecorded.length > 0) {
    const missing = `${copy.noRecord}${copy.colon} ${unrecorded.map((key) => supplyNoun(lang, key)).join(', ')}`;
    findings.push(`${missing}${copy.semicolon} ${copy.limitMayBeSooner}.`);
  }
  return findings.join(' ');
}

function describeSupply(
  reading: SupplyReading,
  mark: SupplyMark,
  copy: Copy,
  lang: SupplyLang,
): string {
  const label = `${supplyName(lang, reading.key)}${copy.colon}`;
  if (reading.grams === null) return `${label} ${copy.marks.unrecorded}, ${copy.unpredictable}.`;
  const facts = [formatMass(reading.grams, lang)];
  if (reading.days !== null) {
    facts.push(`${describeDays(reading.days, lang)} ${copy.atCurrentUse}`);
  }
  if (mark !== 'none') facts.push(copy.marks[mark]);
  return `${label} ${facts.join(', ')}.`;
}

/** Source quantity to one gram, what the crew uses in a day, resulting duration. */
function describeSource(reading: SupplyReading, copy: Copy, lang: SupplyLang): string {
  if (reading.sourceTonnes === null || reading.grams === null) {
    return `${copy.noRecord}${copy.semicolon} ${copy.unpredictable}.`;
  }
  // Keep tiny readings visible. For ordinary loads discard binary
  // floating-point tails beyond the gram used by the calculation.
  const source = formatSourceTonnes(reading.grams >= 1 ? Math.floor(reading.grams) / 1e6 : reading.sourceTonnes, lang);
  if (reading.days === null || !reading.daily) return source;
  const need = formatMass(reading.daily, lang) + (reading.key === 'food' ? ` ${copy.realMeals}` : '');
  return `${source} · ${need}/${copy.perDay} → ${formatDays(reading.days, lang, 'detail')}`;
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
  assessment,
  copy,
  lang,
}: {
  readonly reading: SupplyReading;
  readonly assessment: SupplyAssessment;
  readonly copy: Copy;
  readonly lang: SupplyLang;
}): ReactElement {
  const mark = markSupply(reading, assessment);
  return (
    <li className="supply-strip__item">
      <span className="supply-strip__sr">{describeSupply(reading, mark, copy, lang)}</span>
      <span className="supply-strip__gauge" data-mark={mark} aria-hidden="true">
        <span className="supply-strip__label">{supplyName(lang, reading.key)}</span>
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
  stores,
  copy,
  lang,
}: {
  readonly assessment: SupplyAssessment;
  readonly summary: string;
  readonly stores: Stores;
  readonly copy: Copy;
  readonly lang: SupplyLang;
}): ReactElement {
  const { crew, readings } = assessment;
  const aboard = PEOPLES.filter((people) => crew[people] > 0);
  const rations = aboard.map((people) => {
    const needs = NEED_KEYS.filter((key) => rationGrams(people, key) > 0)
      .map((key) => `${key === 'food' ? mealWords[lang].realMeals.toLowerCase() : supplyNoun(lang, key)} ${formatMass(rationGrams(people, key), lang)}`);
    return `${peopleNames[lang][people]} × ${formatCount(crew[people], lang)}${copy.colon} ${needs.join(', ')}.`;
  });

  return (
    <>
      {/* Already announced by the strip itself. */}
      <p className="supply-strip__summary" aria-hidden="true">
        {summary}
      </p>
      <dl className="supply-strip__sources">
        {readings.map((reading) => (
          <div key={reading.key} className="supply-strip__source">
            <dt>{supplyName(lang, reading.key)}</dt>
            <dd>
              {describeSource(reading, copy, lang)}
              {reading.key === 'food' && foodsIn(stores).map(([food, tonnes]) => (
                <span key={food} className="supply-strip__ration">{supplyName(lang, food)} {massOf(tonnes, lang)}</span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      {rations.length > 0 && (
        <p>
          {copy.rations}
          {rations.map((line) => <span key={line} className="supply-strip__ration">{line}</span>)}
        </p>
      )}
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
 * Compact readout of the reserves this crew lives on: stock, duration, and the
 * first function that will be lost.
 *
 * Self-contained: it neither fetches nor stores anything, and it is not a live
 * region, so a ticking simulation does not flood screen readers.
 */
export function SupplyStrip({ lang, stores, crew, saving }: SupplyStripProps): ReactElement {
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
  const assessment = assessSupplies(stores, crew, saving);
  const summary = describeOutlook(assessment, stores, copy, lang);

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
        <ul className="supply-strip__list" role="list" data-count={assessment.readings.length}>
          {assessment.readings.map((reading) => (
            <Supply
              key={reading.key}
              reading={reading}
              assessment={assessment}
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
        <Details assessment={assessment} summary={summary} stores={stores} copy={copy} lang={lang} />
      </div>
    </section>
  );
}
