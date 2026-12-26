/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import { useId } from 'react';
import type { ReactElement } from 'react';
import './ThreatBands.css';

export type ThreatLang = 'en' | 'fr';
export type ThreatPhase = 'orbit' | 'hover' | 'descent' | 'surface';
export type ThreatWeapon =
  | 'fighters'
  | 'orbitalCannon'
  | 'turrets'
  | 'antiAirTank'
  | 'combinedTank'
  | 'groundTank';

/** `trial` is an engagement that exists only because the experimental range is on. */
export type ThreatReach = 'engages' | 'trial' | 'none';

export interface ThreatBandsProps {
  lang: ThreatLang;
  phase: ThreatPhase;
  trial: boolean;
}

interface ThreatRow {
  readonly weapon: ThreatWeapon;
  readonly phases: readonly ThreatPhase[];
  /** Phases added on top of `phases` while the experimental range is on. */
  readonly trialPhases?: readonly ThreatPhase[];
}

/** Column order: the approach, from farthest to landed. */
export const THREAT_PHASES: readonly ThreatPhase[] = ['orbit', 'hover', 'descent', 'surface'];

/** Row order is part of the design; the grid and the summary both follow it. */
export const THREAT_ROWS: readonly ThreatRow[] = [
  { weapon: 'fighters', phases: ['orbit', 'hover'] },
  { weapon: 'orbitalCannon', phases: ['hover'], trialPhases: ['orbit'] },
  { weapon: 'turrets', phases: ['hover'] },
  { weapon: 'antiAirTank', phases: ['hover', 'descent', 'surface'] },
  { weapon: 'combinedTank', phases: ['hover', 'descent', 'surface'] },
  { weapon: 'groundTank', phases: ['descent', 'surface'] },
];

interface ThreatCopy {
  readonly title: string;
  readonly corner: string;
  readonly phases: Readonly<Record<ThreatPhase, string>>;
  readonly weapons: Readonly<Record<ThreatWeapon, string>>;
  readonly reach: Readonly<Record<ThreatReach, string>>;
  readonly legend: Readonly<Record<ThreatReach, string>>;
  readonly experimental: string;
  /** Opens the summary; the list of weapons follows directly. */
  readonly summaryLead: Readonly<Record<ThreatPhase, string>>;
}

const COPY: Readonly<Record<ThreatLang, ThreatCopy>> = {
  en: {
    title: 'Threat envelope',
    corner: 'Defense',
    phases: { orbit: 'Orbit', hover: 'Hover', descent: 'Descent', surface: 'Surface' },
    weapons: {
      fighters: 'defending fighters',
      orbitalCannon: 'orbital cannon',
      turrets: 'light and heavy turrets',
      antiAirTank: 'anti-air tank',
      combinedTank: 'combined tank',
      groundTank: 'ground tank',
    },
    reach: {
      engages: 'can engage',
      trial: 'can engage, experimental range',
      none: 'cannot engage',
    },
    legend: { engages: 'engages', trial: 'experimental', none: 'cannot engage' },
    experimental: 'experimental',
    summaryLead: {
      orbit: 'Can engage in orbit: ',
      hover: 'Can engage in hover: ',
      descent: 'Can engage during descent: ',
      surface: 'Can engage on the surface: ',
    },
  },
  fr: {
    title: 'Enveloppe de menace',
    corner: 'Défense',
    phases: { orbit: 'Orbite', hover: 'Survol', descent: 'Descente', surface: 'Surface' },
    weapons: {
      fighters: 'chasseurs défenseurs',
      orbitalCannon: 'canon orbital',
      turrets: 'tourelles légères et lourdes',
      antiAirTank: 'char antiaérien',
      combinedTank: 'char combiné',
      groundTank: 'char terrestre',
    },
    reach: {
      engages: 'peut engager',
      trial: 'peut engager, portée expérimentale',
      none: 'ne peut pas engager',
    },
    legend: { engages: 'engage', trial: 'expérimental', none: 'n’engage pas' },
    experimental: 'expérimental',
    summaryLead: {
      orbit: 'Peuvent engager en orbite\u00a0: ',
      hover: 'Peuvent engager en survol\u00a0: ',
      descent: 'Peuvent engager en descente\u00a0: ',
      surface: 'Peuvent engager en surface\u00a0: ',
    },
  },
};

const LISTS: Readonly<Record<ThreatLang, Intl.ListFormat>> = {
  en: new Intl.ListFormat('en', { style: 'long', type: 'conjunction' }),
  fr: new Intl.ListFormat('fr', { style: 'long', type: 'conjunction' }),
};

export function threatReach(row: ThreatRow, phase: ThreatPhase, trial: boolean): ThreatReach {
  if (row.phases.includes(phase)) return 'engages';
  if (trial && row.trialPhases?.includes(phase)) return 'trial';
  return 'none';
}

/** Weapon types able to engage in `phase`, in row order. */
export function eligibleThreats(phase: ThreatPhase, trial: boolean): ThreatWeapon[] {
  return THREAT_ROWS.filter((row) => threatReach(row, phase, trial) !== 'none').map(
    (row) => row.weapon,
  );
}

export function threatSummary(lang: ThreatLang, phase: ThreatPhase, trial: boolean): string {
  const copy = COPY[lang];
  const names = THREAT_ROWS.flatMap((row) => {
    const reach = threatReach(row, phase, trial);
    if (reach === 'none') return [];
    const name = copy.weapons[row.weapon];
    return [reach === 'trial' ? `${name} (${copy.experimental})` : name];
  });
  return `${copy.summaryLead[phase]}${LISTS[lang].format(names)}.`;
}

function capitalize(text: string, lang: ThreatLang): string {
  return text.charAt(0).toLocaleUpperCase(lang) + text.slice(1);
}

/** Each state has its own silhouette, so the chart reads without color. */
const GLYPHS: Readonly<Record<ThreatReach, string>> = {
  engages: 'M3 1v10M9 3v6M15 1v10M21 3v6M27 1v10',
  trial: 'M3 3v6M15 1.5L19.5 6L15 10.5L10.5 6ZM27 3v6',
  none: 'M12.5 6h5',
};

function Glyph({ reach }: { reach: ThreatReach }): ReactElement {
  return (
    <svg
      className={`threat-bands__glyph threat-bands__glyph--${reach}`}
      viewBox="0 0 30 12"
      aria-hidden="true"
      focusable="false"
    >
      <path d={GLYPHS[reach]} fill="none" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

/**
 * Which defending weapon types can engage in each phase of an approach.
 * Presentation only: it holds no state and issues no orders.
 */
export function ThreatBands({ lang, phase, trial }: ThreatBandsProps): ReactElement {
  const id = useId();
  const captionId = `${id}-caption`;
  const summaryId = `${id}-summary`;
  const copy = COPY[lang];
  const legend: readonly ThreatReach[] = trial
    ? ['engages', 'trial', 'none']
    : ['engages', 'none'];

  return (
    <div className="threat-bands" lang={lang}>
      {/* Enlarged text can make the grid scroll sideways; the tab stop keeps it reachable by keyboard. */}
      <div className="threat-bands__glass" role="group" aria-labelledby={captionId} tabIndex={0}>
        <table className="threat-bands__chart" aria-describedby={summaryId}>
          <caption className="threat-bands__caption" id={captionId}>
            {copy.title}
          </caption>
          <thead>
            <tr>
              <th className="threat-bands__corner" scope="col">
                {copy.corner}
              </th>
              {THREAT_PHASES.map((column) => (
                <th
                  key={column}
                  className="threat-bands__phase"
                  scope="col"
                  data-phase={column}
                  aria-current={column === phase ? 'step' : undefined}
                >
                  {copy.phases[column]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {THREAT_ROWS.map((row) => (
              <tr key={row.weapon} data-weapon={row.weapon}>
                <th className="threat-bands__weapon" scope="row">
                  {capitalize(copy.weapons[row.weapon], lang)}
                  {trial && row.trialPhases ? (
                    <>
                      {' '}
                      <span className="threat-bands__tag">{copy.experimental}</span>
                    </>
                  ) : null}
                </th>
                {THREAT_PHASES.map((column) => {
                  const reach = threatReach(row, column, trial);
                  return (
                    <td
                      key={column}
                      className="threat-bands__cell"
                      data-phase={column}
                      data-reach={reach}
                      data-current={column === phase ? 'true' : undefined}
                    >
                      <Glyph reach={reach} />
                      <span className="threat-bands__sr">{copy.reach[reach]}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="threat-bands__summary" id={summaryId}>
        {threatSummary(lang, phase, trial)}
      </p>
      {/* Key to the drawn marks only: every cell already carries its state as text. */}
      <p className="threat-bands__legend" aria-hidden="true">
        {legend.map((reach) => (
          <span key={reach} className="threat-bands__key">
            <Glyph reach={reach} />
            {copy.legend[reach]}
          </span>
        ))}
      </p>
    </div>
  );
}
