/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O5-5b | docs/OPTIONAL_SERVICES.md §5.4 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.39 | docs/MANUAL_PLAN.md §10.18 */
import { pressCopy } from '../plans/designs';
import { useId, useState } from 'react';
import './firstManifest.css';

export type ManifestLang = 'en' | 'fr';

export interface ManifestEntry {
  readonly key: string;
  readonly label: string;
  /** Tons consumed by the research. */
  readonly research: number;
  /** Tons consumed when the building is placed. */
  readonly placement: number;
  /** Tons currently in the inventory. */
  readonly available: number;
}

export interface ManifestObjective {
  readonly printed?: boolean;
  readonly id: string;
  readonly label: string;
  /** URL of the building miniature. */
  readonly image: string;
  readonly entries: readonly ManifestEntry[];
}

export interface ManifestActionsProps {
  readonly lang: ManifestLang;
  readonly onResearch: () => void;
  readonly onFleet: () => void;
}

export interface FirstManifestProps extends ManifestActionsProps {
  readonly objectives: readonly ManifestObjective[];
}

/** Exact decimal quantity: `units / 10 ** scale`. */
export interface Decimal {
  readonly units: bigint;
  readonly scale: number;
}

type ManifestState = 'short' | 'ready' | 'unknown';

/** Decimal digits a double always preserves; anything beyond is binary noise. */
const SIGNIFICANT_DIGITS = 15;
const SHORTAGE_SCALE = 3;

const TEXT = {
  en: {
    heading: {
      short: 'Unload supplies for the first workshop',
      ready: 'Supplies ready for this workshop',
      unknown: 'No workshop available yet',
    },
    workshop: 'First workshop',
    noWorkshop: 'No workshop available',
    noEntries: 'No cargo listed for this workshop.',
    noObjectives: 'No workshop to supply for now.',
    table: 'Cargo manifest, in tons',
    cargo: 'Cargo (tons)',
    available: 'In stock',
    research: 'Research',
    placement: 'Placement',
    missing: 'Missing',
    notAvailable: 'n/a',
    researchButton: 'Technology DNA',
    fleetButton: 'Fleet',
  },
  fr: {
    heading: {
      short: 'Fret à décharger pour le premier atelier',
      ready: 'Ressources prêtes pour cet atelier',
      unknown: 'Aucun atelier disponible pour le moment',
    },
    workshop: 'Premier atelier',
    noWorkshop: 'Aucun atelier disponible',
    noEntries: 'Aucun fret indiqué pour cet atelier.',
    noObjectives: 'Aucun atelier à ravitailler pour l’instant.',
    table: 'Manifeste de fret, en tonnes',
    cargo: 'Fret (tonnes)',
    available: 'En stock',
    research: 'Recherche',
    placement: 'Pose',
    missing: 'Manquant',
    notAvailable: 'n.d.',
    researchButton: 'ADN technologique',
    fleetButton: 'Flotte',
  },
} as const;

/** Converts a number to an exact decimal, or `null` when it is not finite. */
export function toDecimal(value: number): Decimal | null {
  if (!Number.isFinite(value)) return null;
  const [mantissa = '0', exponent = '0'] = value.toPrecision(SIGNIFICANT_DIGITS).split('e');
  const [whole = '0', fraction = ''] = mantissa.split('.');
  const units = BigInt(whole + fraction);
  const scale = fraction.length - Number(exponent);
  return scale >= 0 ? { units, scale } : { units: units * 10n ** BigInt(-scale), scale: 0 };
}

function unitsAt(decimal: Decimal, scale: number): bigint {
  return decimal.units * 10n ** BigInt(scale - decimal.scale);
}

/**
 * max(0, research + placement - available), rounded up to a thousandth of a ton.
 * Returns `null` when any operand is not finite.
 */
export function outstandingCargo(
  entry: Pick<ManifestEntry, 'research' | 'placement' | 'available'>,
): Decimal | null {
  const research = toDecimal(entry.research);
  const placement = toDecimal(entry.placement);
  const available = toDecimal(entry.available);
  if (!research || !placement || !available) return null;

  const scale = Math.max(SHORTAGE_SCALE, research.scale, placement.scale, available.scale);
  const shortage = unitsAt(research, scale) + unitsAt(placement, scale) - unitsAt(available, scale);
  if (shortage <= 0n) return { units: 0n, scale: SHORTAGE_SCALE };

  const step = 10n ** BigInt(scale - SHORTAGE_SCALE);
  return { units: (shortage + step - 1n) / step, scale: SHORTAGE_SCALE };
}

/** Formats every significant decimal, independently of the runtime's ICU data. */
export function formatDecimal({ units, scale }: Decimal, lang: ManifestLang): string {
  const digits = (units < 0n ? -units : units).toString().padStart(scale + 1, '0');
  const split = digits.length - scale;
  const whole = digits.slice(0, split).replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'fr' ? '\u202f' : ',');
  const fraction = digits.slice(split).replace(/0+$/, '');
  const point = lang === 'fr' ? ',' : '.';
  return `${units < 0n ? '-' : ''}${whole}${fraction ? point + fraction : ''}`;
}

/** Resolves the selection, falling back to the first objective when it is stale. */
export function selectObjective(
  objectives: readonly ManifestObjective[],
  id: string | null,
): ManifestObjective | undefined {
  return objectives.find((objective) => objective.id === id) ?? objectives[0];
}

interface ManifestRow {
  readonly entry: ManifestEntry;
  readonly missing: Decimal | null;
}

const isSettled = ({ missing }: ManifestRow): boolean => missing?.units === 0n;

/** Pairs entries with their shortage, keeping unmet needs above the scroll fold. */
export function manifestRows(entries: readonly ManifestEntry[]): readonly ManifestRow[] {
  const rows = entries.map((entry) => ({ entry, missing: outstandingCargo(entry) }));
  return [...rows.filter((row) => !isSettled(row)), ...rows.filter(isSettled)];
}

function manifestState(rows: readonly ManifestRow[]): ManifestState {
  if (rows.some(({ missing }) => missing !== null && missing.units > 0n)) return 'short';
  return rows.length > 0 && rows.every(isSettled) ? 'ready' : 'unknown';
}

export function ManifestActions({ lang, onResearch, onFleet }: ManifestActionsProps) {
  const text = TEXT[lang];
  return (
    <div className="first-manifest__actions">
      <button
        type="button"
        className="first-manifest__button first-manifest__button--gold"
        onClick={() => onResearch()}
      >
        {text.researchButton}
      </button>
      <button
        type="button"
        className="first-manifest__button first-manifest__button--teal"
        onClick={() => onFleet()}
      >
        {text.fleetButton}
      </button>
    </div>
  );
}

interface ManifestTableProps {
  readonly lang: ManifestLang;
  readonly rows: readonly ManifestRow[];
}

function ManifestTable({ lang, rows }: ManifestTableProps) {
  const text = TEXT[lang];
  const format = (value: Decimal | null): string =>
    value ? formatDecimal(value, lang) : text.notAvailable;
  const hasSingleNeed = rows.filter((row) => !isSettled(row)).length === 1;

  return (
    <table className="first-manifest__table">
      <caption className="first-manifest__caption">{text.table}</caption>
      <thead>
        <tr>
          <th scope="col">{text.cargo}</th>
          <th scope="col">{text.available}</th>
          <th scope="col">{text.research}</th>
          <th scope="col">{text.placement}</th>
          <th scope="col">{text.missing}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const { entry, missing } = row;
          const need = isSettled(row) ? 'none' : hasSingleNeed ? 'only' : 'some';
          return (
            <tr key={entry.key} data-need={need}>
              <th scope="row">
                <span className="first-manifest__material" title={entry.label}>
                  {entry.label}
                </span>
              </th>
              <td>{format(toDecimal(entry.available))}</td>
              <td>{format(toDecimal(entry.research))}</td>
              <td>{format(toDecimal(entry.placement))}</td>
              <td className="first-manifest__missing">
                {missing ? `${format(missing)}\u00a0t` : text.notAvailable}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function FirstManifest({ lang, objectives, onResearch, onFleet }: FirstManifestProps) {
  const headingId = useId();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const text = TEXT[lang];
  const selected = selectObjective(objectives, selectedId);
  const rows = manifestRows(selected?.entries ?? []);
  const state = manifestState(rows);

  return (
    <section className="first-manifest" lang={lang} data-state={state} aria-labelledby={headingId}>
      <header className="first-manifest__header">
        <span className="first-manifest__led" aria-hidden="true" />
        <h2 id={headingId} className="first-manifest__heading">
          {selected?.printed ? pressCopy[lang].study : text.heading[state]}
        </h2>
        <ManifestActions lang={lang} onResearch={onResearch} onFleet={onFleet} />
      </header>

      <div className="first-manifest__workshop">
        <div className="first-manifest__miniature">
          {/* Decorative: the select right below names the building. */}
          {selected?.image ? <img key={selected.image} src={selected.image} alt="" /> : null}
        </div>
        <select
          className="first-manifest__select"
          aria-label={text.workshop}
          title={selected?.label}
          value={selected?.id ?? ''}
          disabled={!selected}
          onChange={(event) => setSelectedId(event.currentTarget.value)}
        >
          {selected ? (
            objectives.map((objective) => (
              <option key={objective.id} value={objective.id}>
                {objective.label}
              </option>
            ))
          ) : (
            <option value="">{text.noWorkshop}</option>
          )}
        </select>
      </div>

      <div className="first-manifest__screen">
        {rows.length > 0 ? (
          // Focusable so that the rows can be scrolled from the keyboard; the key
          // brings the scroll position back to the top for each workshop.
          <div
            key={selected?.id}
            className="first-manifest__scroll"
            role="region"
            aria-label={text.table}
            tabIndex={0}
          >
            <ManifestTable lang={lang} rows={rows} />
          </div>
        ) : (
          <p className="first-manifest__empty">{selected ? text.noEntries : text.noObjectives}</p>
        )}
      </div>
    </section>
  );
}
