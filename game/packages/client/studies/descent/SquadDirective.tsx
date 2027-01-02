/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import { useId, type ReactElement, type ReactNode } from 'react';
import './SquadDirective.css';

/** Display order of the bank, which is also the arrow-key order. */
export const SQUAD_OBJECTIVES = ['secure', 'jam', 'evacuate'] as const;

export type SquadObjective = (typeof SQUAD_OBJECTIVES)[number];
export type SquadDirectiveLang = 'en' | 'fr';

export interface SquadDirectiveProps {
  readonly lang: SquadDirectiveLang;
  readonly objective: SquadObjective;
  readonly onChoose: (objective: SquadObjective) => void;
  readonly veteran: boolean;
  readonly onVeteran: (next: boolean) => void;
}

export interface SquadDirectiveCopy {
  /** Accessible name of the whole instrument; not displayed. */
  readonly panel: string;
  /** Engraved caption, and accessible name of the radio group. */
  readonly bank: string;
  readonly objectives: Readonly<Record<SquadObjective, string>>;
  readonly veteran: string;
  readonly veteranNote: string;
}

export const squadDirectiveCopy: Readonly<Record<SquadDirectiveLang, SquadDirectiveCopy>> = {
  en: {
    panel: 'Squad directive',
    bank: 'Training study: objective',
    objectives: {
      secure: 'Secure the perimeter',
      jam: 'Disable the relay',
      evacuate: 'Shelter the residents',
    },
    veteran: 'Veteran joins squad',
    veteranNote: 'Optional · experienced hero',
  },
  fr: {
    panel: 'Consigne de l’escouade',
    bank: 'Étude d’entraînement : objectif',
    objectives: {
      secure: 'Sécuriser le périmètre',
      jam: 'Neutraliser le relais',
      evacuate: 'Abriter les habitants',
    },
    veteran: 'Vétéran dans l’escouade',
    veteranNote: 'Facultatif · héros aguerri',
  },
};

/* Stencil shapes on a 32-unit grid. The breaks between parts are the stencil bridges. */
const OBJECTIVE_INSIGNIA: Readonly<Record<SquadObjective, ReactNode>> = {
  // Split shield around a held position.
  secure: (
    <>
      <path d="M15 4 5 7v9c0 6 4 10 10 13v-4.4C11.4 22.6 9 20 9 16v-6l6-1.8Z" />
      <path d="M17 4l10 3v9c0 6-4 10-10 13v-4.4c3.6-2 6-4.6 6-8.6v-6l-6-1.8Z" />
      <path d="M16 12l4 4-4 4-4-4Z" />
    </>
  ),
  // Transmitting mast, struck through.
  jam: (
    <>
      <circle cx="16" cy="9" r="2.6" />
      <path d="M15.2 14h-.6L10 28h3.4l1.8-7Z" />
      <path d="M16.8 14h.6L22 28h-3.4l-1.8-7Z" />
      <path className="sd-stroke" d="M10.5 4.5a7.1 7.1 0 0 0 0 9" />
      <path className="sd-stroke" d="M21.5 4.5a7.1 7.1 0 0 1 0 9" />
      <path className="sd-cut" d="M5 27 27 5" />
      <path className="sd-stroke" d="M5 27 27 5" />
    </>
  ),
  // Two residents under one roof.
  evacuate: (
    <>
      <path d="M15 4 3 13v4l12-8.8Z" />
      <path d="M17 4l12 9v4L17 8.2Z" />
      <circle cx="11.25" cy="17" r="2.3" />
      <path d="M7.5 28v-3.4c0-2.6 1.5-4 3.75-4s3.75 1.4 3.75 4V28Z" />
      <circle cx="20.75" cy="17" r="2.3" />
      <path d="M17 28v-3.4c0-2.6 1.5-4 3.75-4s3.75 1.4 3.75 4V28Z" />
    </>
  ),
};

/* Service star above two split chevrons. */
const VETERAN_INSIGNIA: ReactNode = (
  <>
    <path d="M16 3 17.41 7.06 21.71 7.15 18.28 9.74 19.53 13.85 16 11.4 12.47 13.85 13.72 9.74 10.29 7.15 14.59 7.06Z" />
    <path d="M15 16.5 6 21v3.6l9-4.5Z" />
    <path d="M17 16.5l9 4.5v3.6l-9-4.5Z" />
    <path d="M15 22.5 6 27v3.6l9-4.5Z" />
    <path d="M17 22.5l9 4.5v3.6l-9-4.5Z" />
  </>
);

function Insignia({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <span className="sd-glass" aria-hidden="true">
      <svg className="sd-insignia" viewBox="0 0 32 32" focusable="false">
        {children}
      </svg>
    </span>
  );
}

export interface SquadDirectiveViewProps extends SquadDirectiveProps {
  /** Unique per instance: it names the radio group and prefixes element ids. */
  readonly baseId: string;
}

/**
 * Hook-free rendering of the instrument, separate so that its wiring can be
 * tested without a DOM. Application code should use `SquadDirective`.
 *
 * The controls are native inputs: the browser supplies the single tab stop,
 * wrapping arrow keys, Space and the selected-state announcements.
 */
export function SquadDirectiveView({
  baseId,
  lang,
  objective,
  onChoose,
  veteran,
  onVeteran,
}: SquadDirectiveViewProps): ReactElement {
  const copy = squadDirectiveCopy[lang];
  const bankId = `${baseId}-bank`;
  const veteranId = `${baseId}-veteran`;
  const noteId = `${baseId}-veteran-note`;

  return (
    <div className="squad-directive" role="group" aria-label={copy.panel} lang={lang}>
      <div className="sd-panel">
        <p className="sd-caption" id={bankId}>
          {copy.bank}
        </p>

        <div className="sd-bank" role="radiogroup" aria-labelledby={bankId}>
          {SQUAD_OBJECTIVES.map((option) => (
            <label className="sd-key" key={option}>
              <input
                className="sd-input"
                type="radio"
                name={`${baseId}-objective`}
                value={option}
                checked={option === objective}
                onChange={() => onChoose(option)}
              />
              <span className="sd-face">
                <Insignia>{OBJECTIVE_INSIGNIA[option]}</Insignia>
                <span className="sd-label">{copy.objectives[option]}</span>
                <span className="sd-lamp" aria-hidden="true" />
              </span>
            </label>
          ))}
        </div>

        <label className="sd-toggle">
          <input
            className="sd-input"
            type="checkbox"
            role="switch"
            aria-labelledby={veteranId}
            aria-describedby={noteId}
            checked={veteran}
            onChange={() => onVeteran(!veteran)}
          />
          <span className="sd-escort">
            <Insignia>{VETERAN_INSIGNIA}</Insignia>
            <span className="sd-text">
              <span className="sd-label" id={veteranId}>
                {copy.veteran}
              </span>
              <span className="sd-note" id={noteId}>
                {copy.veteranNote}
              </span>
            </span>
            <span className="sd-slot" aria-hidden="true">
              <span className="sd-lever" />
            </span>
          </span>
        </label>
      </div>
    </div>
  );
}

/** Controlled objective bank and optional veteran switch for a training study. */
export function SquadDirective(props: SquadDirectiveProps): ReactElement {
  return <SquadDirectiveView {...props} baseId={useId()} />;
}
