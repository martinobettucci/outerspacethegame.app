/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import type { ReactElement } from 'react';

import { formatHeldDuration } from './heldDuration.js';
import type { HeldLanguage } from './heldDuration.js';
import './SleepWork.css';

export type SleepWorkKey = 'people' | 'sites' | 'factory' | 'defence' | 'world' | 'other';

export interface SleepWorkGroup {
  readonly key: SleepWorkKey;
  /** Number of tasks on hold in this section. */
  readonly count: number;
  /** Real milliseconds remaining on the section's next task when time froze. */
  readonly nextMs: number;
}

export interface SleepWorkProps {
  readonly groups: readonly SleepWorkGroup[];
  readonly language: HeldLanguage;
  /** Game milliseconds that pass per real millisecond. */
  readonly scale: number;
  /** The player's in-game reduced-motion setting. */
  readonly reduced: boolean;
}

/** Panel order, shared by the lamps and the rows. */
const SECTION_ORDER: readonly SleepWorkKey[] = ['people', 'sites', 'factory', 'defence', 'world', 'other'];

interface StripTerms {
  readonly title: string;
  readonly note: string;
  readonly section: string;
  readonly tasks: string;
  readonly next: string;
  readonly total: string;
  readonly empty: string;
  readonly sections: Readonly<Record<SleepWorkKey, string>>;
}

const TERMS: Readonly<Record<HeldLanguage, StripTerms>> = {
  en: {
    title: 'Work on hold',
    note: 'Shortest game time left. Clock stopped.',
    section: 'Section',
    tasks: 'Tasks',
    next: 'Next',
    total: 'Total',
    empty: 'No work on hold',
    sections: {
      people: 'People',
      sites: 'Sites',
      factory: 'Factory',
      defence: 'Defence',
      world: 'World',
      other: 'Other',
    },
  },
  fr: {
    title: 'Travaux en veille',
    note: 'Plus court temps de jeu restant. Horloge arrêtée.',
    section: 'Secteur',
    tasks: 'Tâches',
    next: 'Prochaine',
    total: 'Total',
    empty: 'Aucun travail en veille',
    sections: {
      people: 'Population',
      sites: 'Chantiers',
      factory: 'Usine',
      defence: 'Défense',
      world: 'Monde',
      other: 'Autres',
    },
  },
};

const COUNT_FORMAT: Readonly<Record<HeldLanguage, Intl.NumberFormat>> = {
  en: new Intl.NumberFormat('en', { maximumFractionDigits: 0 }),
  fr: new Intl.NumberFormat('fr', { maximumFractionDigits: 0 }),
};

/** Line drawings on a 24 × 24 grid, stroked in the current text colour. */
const GLYPHS: Readonly<Record<SleepWorkKey, string>> = {
  // Two crew members, the second standing behind the first.
  people: 'M9 11a3 3 0 1 0 0-6a3 3 0 1 0 0 6M3 19v-2l3-3h6l3 3v2M16 5.5a2.6 2.6 0 0 1 0 5M17.5 14l3.5 3v2',
  // Lattice crane with a suspended load.
  sites: 'M3 21h18M7 21V4M11 21V4M7 4h13M7 8l4-4M7 12l4-4M7 16l4-4M7 20l4-4M18 4v7M15.5 11h5v4h-5z',
  // Saw-tooth roof and stack.
  factory: 'M3 21V11l5 3v-3l5 3v-3l5 3v7zM18 14V4h3v17h-3M6.5 17.5h2M11.5 17.5h2',
  // Twin-barrel turret under a tracking arc.
  defence: 'M4 21h16M6 21l2-5h8l2 5M8 16a4 4 0 0 1 8 0M13.2 12.2L18 5M15.3 13.8l5.2-6.3M4 9a9 9 0 0 1 6-6',
  // Planet crossed by its ring.
  world:
    'M12 18a6 6 0 1 0 0-12a6 6 0 1 0 0 12M6.6 14.6C3.4 16.6 1.8 18.3 2.4 19.2c1 1.5 6.6-1 12.1-4.8s9-7.9 8-9.4c-.6-.9-2.9-.4-6.2 1.1',
  // Strapped cargo crate.
  other: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10M8 5l8 4v4',
};

/**
 * Collects the groups into panel order, one entry per section with work.
 * Repeated keys are added together and keep their shortest remaining time.
 */
function collectSections(groups: readonly SleepWorkGroup[]): readonly SleepWorkGroup[] {
  return SECTION_ORDER.flatMap((key) => {
    let count = 0;
    let nextMs = Number.POSITIVE_INFINITY;

    for (const group of groups) {
      if (group.key !== key || !Number.isFinite(group.count) || group.count < 1) continue;
      count += Math.floor(group.count);
      // An unusable time must not hide a known one; Infinity reads as unknown.
      if (Number.isFinite(group.nextMs)) nextMs = Math.min(nextMs, group.nextMs);
    }

    return count > 0 ? [{ key, count, nextMs }] : [];
  });
}

function SectionGlyph({ section }: { readonly section: SleepWorkKey }): ReactElement {
  return (
    <svg className="sleep-work__glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={GLYPHS[section]} />
    </svg>
  );
}

function Duration({
  realMs,
  scale,
  language,
}: {
  readonly realMs: number;
  readonly scale: number;
  readonly language: HeldLanguage;
}): ReactElement {
  const { compact, spoken, dateTime } = formatHeldDuration(realMs, scale, language);
  const content = (
    <>
      <span aria-hidden="true">{compact}</span>
      <span className="sleep-work__spoken">{spoken}</span>
    </>
  );

  return dateTime === null ? (
    <span className="sleep-work__duration">{content}</span>
  ) : (
    <time className="sleep-work__duration" dateTime={dateTime}>
      {content}
    </time>
  );
}

/** Read-only strip listing the work held while a world's clock is stopped. */
export function SleepWork({ groups, language, scale, reduced }: SleepWorkProps): ReactElement {
  const terms = TERMS[language];
  const counts = COUNT_FORMAT[language];
  const sections = collectSections(groups);
  const lit = new Set(sections.map(({ key }) => key));
  const totalCount = sections.reduce((sum, { count }) => sum + count, 0);
  const shortestMs = sections.reduce(
    (shortest, { nextMs }) => Math.min(shortest, nextMs),
    Number.POSITIVE_INFINITY,
  );

  return (
    <div className="sleep-work" lang={language} data-motion={reduced ? 'off' : 'on'}>
      <table className="sleep-work__table">
        <caption className="sleep-work__caption">
          <span className="sleep-work__heading">
            <span className="sleep-work__title">{terms.title}</span>
            {/* The rows carry the same information in text. */}
            <span className="sleep-work__lamps" aria-hidden="true">
              {SECTION_ORDER.map((key) => (
                <span key={key} className="sleep-work__lamp" data-lit={lit.has(key)} />
              ))}
            </span>
          </span>{' '}
          <span className="sleep-work__note">{terms.note}</span>
        </caption>
        <colgroup>
          <col className="sleep-work__col-section" />
          <col className="sleep-work__col-tasks" />
          <col className="sleep-work__col-next" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">{terms.section}</th>
            <th scope="col" className="sleep-work__number">
              {terms.tasks}
            </th>
            <th scope="col" className="sleep-work__number">
              {terms.next}
            </th>
          </tr>
        </thead>
        <tbody>
          {sections.length === 0 ? (
            <tr>
              <td className="sleep-work__empty" colSpan={3}>
                {terms.empty}
              </td>
            </tr>
          ) : (
            sections.map(({ key, count, nextMs }) => (
              <tr key={key}>
                <th scope="row">
                  <span className="sleep-work__section">
                    <SectionGlyph section={key} />
                    <span className="sleep-work__label">{terms.sections[key]}</span>
                  </span>
                </th>
                <td className="sleep-work__number">
                  <span className="sleep-work__plate">{counts.format(count)}</span>
                </td>
                <td className="sleep-work__number">
                  <Duration realMs={nextMs} scale={scale} language={language} />
                </td>
              </tr>
            ))
          )}
        </tbody>
        {sections.length > 0 && (
          <tfoot>
            <tr>
              <th scope="row">{terms.total}</th>
              <td className="sleep-work__number">
                <span className="sleep-work__plate sleep-work__plate--total">
                  {counts.format(totalCount)}
                </span>
              </td>
              <td className="sleep-work__number">
                <Duration realMs={shortestMs} scale={scale} language={language} />
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
