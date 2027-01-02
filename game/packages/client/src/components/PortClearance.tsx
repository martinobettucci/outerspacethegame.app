/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { useId } from 'react';
import type { ReactElement } from 'react';
import './portClearance.css';

export type PortClearanceLang = 'fr' | 'en';
export type HullSize = 's' | 'm' | 'l';
export type PortRole = 'departure' | 'arrival';
export type PortState = 'ok' | 'full' | 'too-small';
export type SizeCounts = Readonly<Record<HullSize, number>>;

export interface PortClearanceProps {
  readonly lang: PortClearanceLang;
  /** World whose port is being read. Truncated on screen, complete in the DOM. */
  readonly destination: string;
  readonly hull: HullSize;
  /** Docks built, by dock size. */
  readonly total: SizeCounts;
  /**
   * Hulls in port, by hull size. This says nothing about which dock each hull
   * uses, so `total - occupied` is never computed or displayed.
   * For a departure, the current ship is already included.
   */
  readonly occupied: SizeCounts;
  readonly role: PortRole;
  /** Computed by the caller and displayed as is. */
  readonly state: PortState;
  /** Minimum port level on that world for this hull. */
  readonly minLevel: number;
}

const SIZES = ['s', 'm', 'l'] as const satisfies readonly HullSize[];

const SIZE_CODES: Readonly<Record<HullSize, string>> = { s: 'S', m: 'M', l: 'L' };

interface UnitForms {
  readonly one: string;
  readonly other: string;
}

interface Copy {
  readonly role: Readonly<Record<PortRole, string>>;
  readonly state: Readonly<Record<PortState, string>>;
  readonly verdict: Readonly<Record<PortRole, Readonly<Record<PortState, string>>>>;
  readonly roleNote: Readonly<Record<PortRole, string>>;
  readonly sizeName: Readonly<Record<HullSize, string>>;
  readonly dock: UnitForms;
  readonly hull: UnitForms;
  readonly requirement: (size: string, level: string) => string;
  readonly unnamedWorld: string;
  readonly details: string;
  readonly caption: string;
  readonly sizeHeading: string;
  readonly built: string;
  readonly inPort: string;
  readonly requiredSize: string;
  readonly countNote: string;
  readonly drawingNote: string;
}

// \u00a0 is the no-break space French typography requires before ":" and ";".
const COPY: Readonly<Record<PortClearanceLang, Copy>> = {
  fr: {
    role: { departure: 'Départ', arrival: 'Arrivée' },
    state: { ok: 'Peut accoster', full: 'Complet', 'too-small': 'Trop petit' },
    verdict: {
      departure: {
        ok: 'Retour possible à ce relevé\u00a0; cela peut changer.',
        full: 'Complet pour le retour à ce relevé\u00a0; cela peut changer.',
        'too-small': 'Quais trop petits pour le retour de cette coque.',
      },
      arrival: {
        ok: 'Accueil possible à ce relevé\u00a0; cela peut changer.',
        full: 'Complet pour l’arrivée à ce relevé\u00a0; cela peut changer.',
        'too-small': 'Quais trop petits pour accueillir cette coque.',
      },
    },
    roleNote: {
      departure: 'Ce vaisseau est compté parmi les coques au port. Il doit pouvoir y revenir.',
      arrival: 'Ce port est la destination de ce trajet.',
    },
    sizeName: { s: 'petit', m: 'moyen', l: 'grand' },
    dock: { one: 'quai', other: 'quais' },
    hull: { one: 'coque', other: 'coques' },
    requirement: (size, level) => `Coque ${size}\u00a0: port de niveau ${level} minimum.`,
    unnamedWorld: 'Monde sans nom',
    details: 'détails du port',
    caption: 'Quais construits et coques au port, par taille',
    sizeHeading: 'Taille',
    built: 'Construits',
    inPort: 'Au port',
    requiredSize: 'taille de cette coque',
    countNote:
      'Les coques sont comptées selon leur propre taille, pas selon le quai occupé\u00a0: la différence entre les deux lignes ne donne pas le nombre de quais libres.',
    drawingNote: 'Dessin vu de dessus\u00a0: tailles relatives, sans cote en mètres.',
  },
  en: {
    role: { departure: 'Departure', arrival: 'Arrival' },
    state: { ok: 'Can dock', full: 'Full', 'too-small': 'Too small' },
    verdict: {
      departure: {
        ok: 'Return possible as of this reading; this may change.',
        full: 'Full for the return as of this reading; this may change.',
        'too-small': 'Docks too small for this hull to return.',
      },
      arrival: {
        ok: 'Docking possible as of this reading; this may change.',
        full: 'Full for the arrival as of this reading; this may change.',
        'too-small': 'Docks too small to take this hull.',
      },
    },
    roleNote: {
      departure: 'This ship is counted among the hulls in port. It must be able to come back here.',
      arrival: 'This port is the destination of this leg.',
    },
    sizeName: { s: 'small', m: 'medium', l: 'large' },
    dock: { one: 'dock', other: 'docks' },
    hull: { one: 'hull', other: 'hulls' },
    requirement: (size, level) => `${size} hull: port level ${level} minimum.`,
    unnamedWorld: 'Unnamed world',
    details: 'port details',
    caption: 'Docks built and hulls in port, by size',
    sizeHeading: 'Size',
    built: 'Built',
    inPort: 'In port',
    requiredSize: 'size of this hull',
    countNote:
      'Hulls are counted by their own size, not by the dock they occupy: the difference between the two rows is not the number of free docks.',
    drawingNote: 'Drawing seen from above: relative sizes, no values in metres.',
  },
};

/** An invalid count is shown as unknown: replacing it with 0 would be a claim. */
function formatNumber(lang: PortClearanceLang, value: number): string {
  return Number.isSafeInteger(value) && value >= 0 ? new Intl.NumberFormat(lang).format(value) : '—';
}

/** French uses the singular for 0 and 1, English for 1 only. */
function formatCount(lang: PortClearanceLang, value: number, unit: UnitForms): string {
  const singular = value === 1 || (lang === 'fr' && value === 0);
  return `${formatNumber(lang, value)} ${singular ? unit.one : unit.other}`;
}

interface Bay {
  readonly x: number;
  readonly y: number;
  readonly length: number;
  readonly width: number;
}

// Plan view, in viewBox units. Every bay rests on the same rail (y = 38) and
// opens to the right, so length and width can be compared at a glance.
const BAYS: Readonly<Record<HullSize, Bay>> = {
  s: { x: 4, y: 24, length: 44, width: 14 },
  m: { x: 59, y: 17, length: 66, width: 21 },
  l: { x: 136, y: 8, length: 96, width: 30 },
};

const STRIPE = 4;

function wallPath({ x, y, length, width }: Bay): string {
  return `M${x + length} ${y}H${x}V${y + width}H${x + length}`;
}

function stripePath({ x, y, length, width }: Bay): string {
  const right = x + length;
  return Array.from({ length: Math.floor(width / STRIPE) }, (_, index) => {
    const top = y + index * STRIPE;
    return `M${right - STRIPE} ${top + STRIPE}L${right} ${top}`;
  }).join('');
}

function hullPath({ x, y, length, width }: Bay): string {
  const left = x + 4;
  const right = x + length - 7;
  const top = y + 2;
  const bottom = y + width - 2;
  const bevel = (bottom - top) / 2;
  return `M${left} ${top + bevel}L${left + bevel} ${top}H${right - 2}L${right} ${top + 2}V${bottom - 2}L${right - 2} ${bottom}H${left + bevel}Z`;
}

/** Double-headed arrows: length above the bay, width across its mouth. */
function clearancePath({ x, y, length, width }: Bay): string {
  const right = x + length;
  const bottom = y + width;
  const lineY = y - 4;
  const lineX = right + 5;
  return [
    `M${x} ${lineY}H${right}`,
    `M${x + 3} ${lineY - 2}L${x} ${lineY}L${x + 3} ${lineY + 2}`,
    `M${right - 3} ${lineY - 2}L${right} ${lineY}L${right - 3} ${lineY + 2}`,
    `M${lineX} ${y}V${bottom}`,
    `M${lineX - 2} ${y + 3}L${lineX} ${y}L${lineX + 2} ${y + 3}`,
    `M${lineX - 2} ${bottom - 3}L${lineX} ${bottom}L${lineX + 2} ${bottom - 3}`,
  ].join('');
}

interface DockRackProps {
  readonly hull: HullSize;
  readonly total: SizeCounts;
  readonly state: PortState;
}

/** Hidden from assistive technology: the table and the verdict carry the facts. */
function DockRack({ hull, total, state }: DockRackProps): ReactElement {
  const litBeacon = state === 'ok' ? 'blue' : 'orange';
  return (
    <svg
      className="port-clearance__rack"
      viewBox="0 0 240 44"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="port-clearance__rail" x="2" y="39.5" width="236" height="4" rx="1" />
      {SIZES.map((size) => {
        const bay = BAYS[size];
        const required = size === hull;
        const built = total[size] !== 0;
        return (
          <g key={size} data-bay={size} data-built={built} data-required={required}>
            <path className="port-clearance__stripes" d={stripePath(bay)} />
            <path className="port-clearance__walls" d={wallPath(bay)} />
            {required && (
              <>
                <path className="port-clearance__hull" d={hullPath(bay)} />
                <path className="port-clearance__arrows" d={clearancePath(bay)} />
              </>
            )}
            <text
              className="port-clearance__bay-code"
              x={bay.x + bay.length / 2}
              y={bay.y + bay.width / 2 + 2.8}
              textAnchor="middle"
            >
              {SIZE_CODES[size]}
            </text>
            {(['blue', 'orange'] as const).map((color, index) => (
              <circle
                key={color}
                className={`port-clearance__beacon port-clearance__beacon--${color}${
                  required && color === litBeacon ? ' port-clearance__beacon--lit' : ''
                }`}
                cx={bay.x + 4 + index * 5}
                cy="41.5"
                r="1.4"
              />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export function PortClearance({
  lang,
  destination,
  hull,
  total,
  occupied,
  role,
  state,
  minLevel,
}: PortClearanceProps): ReactElement {
  const id = useId();
  const roleId = `${id}-role`;
  const worldId = `${id}-world`;
  const verdictId = `${id}-verdict`;
  const copy = COPY[lang];
  const world = destination.trim() || copy.unnamedWorld;
  const litLamp = state === 'ok' ? 'blue' : 'orange';

  const rows = [
    { key: 'built', label: copy.built, counts: total, unit: copy.dock },
    { key: 'in-port', label: copy.inPort, counts: occupied, unit: copy.hull },
  ] as const;

  return (
    <section
      className="port-clearance"
      lang={lang}
      data-role={role}
      data-state={state}
      aria-labelledby={`${roleId} ${worldId}`}
      aria-describedby={verdictId}
    >
      <div className="port-clearance__frame">
        <div className="port-clearance__header">
          <span id={roleId} className="port-clearance__role">
            {copy.role[role]}
          </span>
          <details className="port-clearance__details">
            <summary className="port-clearance__world">
              <bdi id={worldId}>{world}</bdi>
              <span className="port-clearance__sr">, {copy.details}</span>
            </summary>
            {/* Focusable so that a long text can be scrolled from the keyboard. */}
            <div className="port-clearance__panel" role="region" aria-label={copy.details} tabIndex={0}>
              <p className="port-clearance__full-name">
                <bdi>{world}</bdi>
              </p>
              <p>{copy.roleNote[role]}</p>
              <p>{copy.countNote}</p>
              <p>{copy.drawingNote}</p>
            </div>
          </details>
          <span className="port-clearance__state">
            <span className="port-clearance__lamps" aria-hidden="true">
              {(['blue', 'orange'] as const).map((color) => (
                <span
                  key={color}
                  className={`port-clearance__lamp port-clearance__lamp--${color}${
                    color === litLamp ? ' port-clearance__lamp--lit' : ''
                  }`}
                />
              ))}
            </span>
            <span className="port-clearance__state-label">{copy.state[state]}</span>
          </span>
        </div>

        <DockRack hull={hull} total={total} state={state} />

        <table className="port-clearance__table">
          <caption className="port-clearance__sr">{copy.caption}</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="port-clearance__sr">{copy.sizeHeading}</span>
              </th>
              {SIZES.map((size) => (
                <th key={size} scope="col" data-required={size === hull}>
                  <span className="port-clearance__size">{SIZE_CODES[size]}</span>
                  <span className="port-clearance__sr">
                    {`, ${copy.sizeName[size]}${size === hull ? `, ${copy.requiredSize}` : ''}`}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, label, counts, unit }) => (
              <tr key={key} data-row={key}>
                <th scope="row">{label}</th>
                {SIZES.map((size) => (
                  <td key={size} data-required={size === hull}>
                    {formatCount(lang, counts[size], unit)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <p id={verdictId} className="port-clearance__verdict">
          <strong>{copy.requirement(SIZE_CODES[hull], formatNumber(lang, minLevel))}</strong>{' '}
          {copy.verdict[role][state]}
        </p>
      </div>
    </section>
  );
}
