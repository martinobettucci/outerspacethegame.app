/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  EMPTY_FILTER,
  GRADES,
  PHASES,
  buildRoll,
  filterRoll,
  formatMoment,
  formatSimulated,
  isFilterActive,
  resolveSelection,
  titleState,
  toGradeFilter,
  toPhaseFilter,
} from './slipRoll.js';
import type {
  Climate,
  Fault,
  Lang,
  Phase,
  RollEntry,
  RollFilter,
  RollItem,
  Slip,
  TitleState,
} from './slipRoll.js';
import './log-counter.css';

export type { Slip, SlipItem } from './slipRoll.js';

export interface SurveyArchiveProps {
  lang: 'en' | 'fr';
  rows: readonly Slip[];
  /** Whether the parent can append earlier records. */
  more: boolean;
  busy: boolean;
  /** Id of the selected slip, owned by the parent. */
  selected: string | null;
  onSelect: (id: string) => void;
  onMore: () => void;
}

/** Names shown on a row; the paper strip always lists every world. */
const ROW_NAMES = 5;

interface Copy {
  heading: string;
  simulation: string;
  filters: string;
  search: string;
  outcome: string;
  grade: string;
  allOutcomes: string;
  allGrades: string;
  clear: string;
  loaded: (total: number) => string;
  matching: (shown: number, total: number) => string;
  partialFilter: string;
  unreadable: (n: number) => string;
  repeated: (n: number) => string;
  empty: string;
  noMatch: string;
  loading: string;
  loadMore: string;
  end: string;
  hiddenSelection: (id: string) => string;
  pendingSelection: (id: string) => string;
  staleSelection: (id: string) => string;
  phase: Record<Phase, string>;
  unknownPhase: string;
  verdict: Record<Phase, string>;
  unknownVerdict: string;
  title: Record<TitleState, string>;
  climate: Record<Climate, string>;
  unknownClimate: string;
  worlds: (n: number) => string;
  unknownCount: string;
  floor: string;
  noFloor: string;
  unknownFloor: string;
  unknownAmount: string;
  undated: string;
  unnamed: string;
  noNames: string;
  others: (n: number) => string;
  incomplete: string;
  slip: string;
  opened: string;
  closed: string;
  count: string;
  amount: string;
  notRecorded: string;
  listed: string;
  notes: string;
  faults: Record<Fault, string>;
}

const COPY: Record<Lang, Copy> = {
  en: {
    heading: 'Survey archive',
    simulation: 'Fictional simulation. No real money.',
    filters: 'Filter records',
    search: 'World name or ID',
    outcome: 'Outcome',
    grade: 'World grade',
    allOutcomes: 'All',
    allGrades: 'All',
    clear: 'Clear filters',
    loaded: (total) => (total === 1 ? '1 record loaded' : `${total} records loaded`),
    matching: (shown, total) => `Showing ${shown} of ${total} loaded`,
    partialFilter: 'Filters only cover loaded records.',
    unreadable: (n) => (n === 1 ? '1 unreadable row left out.' : `${n} unreadable rows left out.`),
    repeated: (n) => (n === 1 ? '1 repeated row merged.' : `${n} repeated rows merged.`),
    empty: 'No surveys on record yet.',
    noMatch: 'No loaded record matches these filters.',
    loading: 'Reading the archive…',
    loadMore: 'Load earlier records',
    end: 'End of archive',
    hiddenSelection: (id) => `Selected slip ${id} is hidden by the filters.`,
    pendingSelection: (id) => `Selected slip ${id} is not among the records loaded so far.`,
    staleSelection: (id) => `Selected slip ${id} was not found in the archive.`,
    phase: { awarded: 'Awarded', expired: 'Expired', cancelled: 'Cancelled' },
    unknownPhase: 'Outcome unknown',
    verdict: {
      awarded: 'Awarded: title granted.',
      expired: 'Expired: no title granted.',
      cancelled: 'Cancelled: no title, no credit, no fee.',
    },
    unknownVerdict: 'Outcome unreadable: this record proves no title.',
    title: {
      held: 'Title held',
      lost: 'Right since lost',
      none: 'No title',
      unknown: 'Title status unknown',
    },
    climate: { temperate: 'Temperate', cold: 'Cold', hot: 'Hot', poison: 'Toxic' },
    unknownClimate: 'Climate unknown',
    worlds: (n) => (n === 1 ? '1 world' : `${n} worlds`),
    unknownCount: 'Count unknown',
    floor: 'Grade floor',
    noFloor: 'none',
    unknownFloor: 'unknown',
    unknownAmount: 'Amount unknown (simulation)',
    undated: 'Date unknown',
    unnamed: 'Unnamed world',
    noNames: 'World names not recorded',
    others: (n) => `+${n} more`,
    incomplete: 'Check record',
    slip: 'Slip',
    opened: 'Opened',
    closed: 'Closed',
    count: 'Count',
    amount: 'Simulated amount',
    notRecorded: 'Not recorded',
    listed: 'Worlds on this slip',
    notes: 'Record notes',
    faults: {
      opened: 'Opening time missing or unreadable.',
      closed: 'Closing time not recorded.',
      order: 'Closing time is earlier than opening time.',
      amount: 'Simulated amount missing or unreadable.',
      count: 'World count missing or unreadable.',
      floor: 'Grade floor missing or unreadable.',
      phase: 'Outcome missing or unreadable.',
      items: 'Some world details are missing, repeated or unreadable.',
      tally: 'The worlds listed do not match the count.',
      conflict: 'Copies of this slip disagree. The most complete one is shown.',
    },
  },
  fr: {
    heading: 'Archive des prospections',
    simulation: 'Simulation fictive. Aucun argent réel.',
    filters: 'Filtrer les relevés',
    search: 'Nom du monde ou ID',
    outcome: 'Issue',
    grade: 'Grade du monde',
    allOutcomes: 'Toutes',
    allGrades: 'Tous',
    clear: 'Effacer les filtres',
    loaded: (total) => (total <= 1 ? `${total} relevé chargé` : `${total} relevés chargés`),
    matching: (shown, total) =>
      `${shown} sur ${total} ${total <= 1 ? 'relevé chargé' : 'relevés chargés'}`,
    partialFilter: 'Les filtres ne portent que sur les relevés chargés.',
    unreadable: (n) => (n < 2 ? `${n} ligne illisible écartée.` : `${n} lignes illisibles écartées.`),
    repeated: (n) => (n < 2 ? `${n} ligne répétée fusionnée.` : `${n} lignes répétées fusionnées.`),
    empty: 'Aucune prospection enregistrée.',
    noMatch: 'Aucun relevé chargé ne correspond à ces filtres.',
    loading: 'Lecture de l’archive…',
    loadMore: 'Charger les relevés antérieurs',
    end: 'Fin de l’archive',
    hiddenSelection: (id) => `Le bordereau sélectionné ${id} est masqué par les filtres.`,
    pendingSelection: (id) =>
      `Le bordereau sélectionné ${id} ne figure pas dans les relevés déjà chargés.`,
    staleSelection: (id) => `Le bordereau sélectionné ${id} est introuvable dans l’archive.`,
    phase: { awarded: 'Attribué', expired: 'Expiré', cancelled: 'Annulé' },
    unknownPhase: 'Issue inconnue',
    verdict: {
      awarded: 'Attribué\u00a0: titre accordé.',
      expired: 'Expiré\u00a0: aucun titre accordé.',
      cancelled: 'Annulé\u00a0: ni titre, ni crédit, ni frais.',
    },
    unknownVerdict: 'Issue illisible\u00a0: ce relevé ne prouve aucun titre.',
    title: {
      held: 'Titre détenu',
      lost: 'Droit perdu depuis',
      none: 'Sans titre',
      unknown: 'État du titre inconnu',
    },
    climate: { temperate: 'Tempéré', cold: 'Froid', hot: 'Chaud', poison: 'Toxique' },
    unknownClimate: 'Climat inconnu',
    worlds: (n) => (n < 2 ? `${n} monde` : `${n} mondes`),
    unknownCount: 'Nombre inconnu',
    floor: 'Grade plancher',
    noFloor: 'aucun',
    unknownFloor: 'inconnu',
    unknownAmount: 'Montant inconnu (simulation)',
    undated: 'Date inconnue',
    unnamed: 'Monde sans nom',
    noNames: 'Noms des mondes non enregistrés',
    others: (n) => (n < 2 ? `+${n} autre` : `+${n} autres`),
    incomplete: 'Relevé à vérifier',
    slip: 'Bordereau',
    opened: 'Ouverture',
    closed: 'Clôture',
    count: 'Nombre',
    amount: 'Montant simulé',
    notRecorded: 'Non enregistrée',
    listed: 'Mondes de ce bordereau',
    notes: 'Remarques sur le relevé',
    faults: {
      opened: 'Heure d’ouverture absente ou illisible.',
      closed: 'Heure de clôture non enregistrée.',
      order: 'La clôture précède l’ouverture.',
      amount: 'Montant simulé absent ou illisible.',
      count: 'Nombre de mondes absent ou illisible.',
      floor: 'Grade plancher absent ou illisible.',
      phase: 'Issue absente ou illisible.',
      items: 'Certains détails de mondes sont absents, répétés ou illisibles.',
      tally: 'Les mondes listés ne correspondent pas au nombre annoncé.',
      conflict: 'Des copies de ce bordereau divergent. La plus complète est affichée.',
    },
  },
};

function phaseLabel(phase: Phase | null, copy: Copy): string {
  return phase === null ? copy.unknownPhase : copy.phase[phase];
}

function floorLabel(floor: RollEntry['floor'], copy: Copy): string {
  if (floor === null) return copy.unknownFloor;
  return floor === 'none' ? copy.noFloor : floor;
}

function countLabel(count: RollEntry['count'], copy: Copy): string {
  return count === null ? copy.unknownCount : copy.worlds(count);
}

function amountLabel(cents: number | null, lang: Lang, copy: Copy): string {
  return cents === null ? copy.unknownAmount : formatSimulated(cents, lang) + ' EUR';
}

interface MomentProps {
  ms: number | null;
  lang: Lang;
  fallback: string;
  precise?: boolean;
}

function Moment({ ms, lang, fallback, precise = false }: MomentProps): ReactElement {
  if (ms === null) return <span>{fallback}</span>;
  return <time dateTime={new Date(ms).toISOString()}>{formatMoment(ms, lang, { precise })}</time>;
}

interface StampProps {
  phase: Phase | null;
  copy: Copy;
}

function Stamp({ phase, copy }: StampProps): ReactElement {
  return (
    <span className={`log-counter-stamp log-counter-stamp--${phase ?? 'unknown'}`}>
      {phaseLabel(phase, copy)}
    </span>
  );
}

interface RowNamesProps {
  entry: RollEntry;
  copy: Copy;
}

/** Rendered inside a button, hence spans only. */
function RowNames({ entry, copy }: RowNamesProps): ReactElement {
  const { items, phase } = entry;
  if (items.length === 0) {
    const settledWithoutTitle = phase === 'expired' || phase === 'cancelled';
    return (
      <span className="log-counter-row-void">{settledWithoutTitle ? copy.title.none : copy.noNames}</span>
    );
  }
  const rest = items.length - ROW_NAMES;
  return (
    <span className="log-counter-names">
      {items.slice(0, ROW_NAMES).map((item) => {
        const state = titleState(phase, item);
        return (
          <span key={item.id} className={`log-counter-name log-counter-name--${state}`}>
            <span className="log-counter-sr">{copy.grade} </span>
            <span className="log-counter-grade">{item.grade ?? '?'}</span>{' '}
            <span className="log-counter-name-text">{item.name ?? copy.unnamed}</span>{' '}
            {state !== 'held' && <span className="log-counter-tag">{copy.title[state]}</span>}{' '}
          </span>
        );
      })}
      {rest > 0 && <span className="log-counter-row-void">{copy.others(rest)}</span>}
    </span>
  );
}

interface WorldLineProps {
  item: RollItem;
  phase: Phase | null;
  copy: Copy;
}

function WorldLine({ item, phase, copy }: WorldLineProps): ReactElement {
  const state = titleState(phase, item);
  return (
    <li className="log-counter-world">
      <span className="log-counter-world-name">{item.name ?? copy.unnamed}</span>{' '}
      <span className={`log-counter-title log-counter-title--${state}`}>{copy.title[state]}</span>{' '}
      <span className="log-counter-world-facts">
        {copy.grade} {item.grade ?? '?'} ·{' '}
        {item.climate === null ? copy.unknownClimate : copy.climate[item.climate]} ·{' '}
        <span className="log-counter-id">{item.id}</span>
      </span>
    </li>
  );
}

interface PaperProps {
  entry: RollEntry;
  lang: Lang;
  copy: Copy;
}

function Paper({ entry, lang, copy }: PaperProps): ReactElement {
  const headingId = useId();
  const { phase, items, faults } = entry;
  return (
    <div className="log-counter-feed" role="group" aria-labelledby={headingId}>
      <div className="log-counter-feed-clip">
        <div className="log-counter-paper">
          <div className="log-counter-paper-head">
            <h3 id={headingId} className="log-counter-paper-title">
              {copy.slip} <span className="log-counter-id">{entry.id}</span>
            </h3>
            <Stamp phase={phase} copy={copy} />
          </div>
          <p className="log-counter-verdict">
            {phase === null ? copy.unknownVerdict : copy.verdict[phase]}
          </p>
          <dl className="log-counter-facts">
            <div>
              <dt>{copy.opened}</dt>
              <dd>
                <Moment ms={entry.opened} lang={lang} fallback={copy.notRecorded} precise />
              </dd>
            </div>
            <div>
              <dt>{copy.closed}</dt>
              <dd>
                <Moment ms={entry.closed} lang={lang} fallback={copy.notRecorded} precise />
              </dd>
            </div>
            <div>
              <dt>{copy.count}</dt>
              <dd>{countLabel(entry.count, copy)}</dd>
            </div>
            <div>
              <dt>{copy.floor}</dt>
              <dd>{floorLabel(entry.floor, copy)}</dd>
            </div>
            <div>
              <dt>{copy.amount}</dt>
              <dd>{amountLabel(entry.totalCents, lang, copy)}</dd>
            </div>
          </dl>
          {items.length > 0 && (
            <>
              <h4 className="log-counter-paper-subtitle">{copy.listed}</h4>
              <ul className="log-counter-worlds">
                {items.map((item) => (
                  <WorldLine key={item.id} item={item} phase={phase} copy={copy} />
                ))}
              </ul>
            </>
          )}
          {faults.length > 0 && (
            <>
              <h4 className="log-counter-paper-subtitle">{copy.notes}</h4>
              <ul className="log-counter-faults">
                {faults.map((fault) => (
                  <li key={fault}>{copy.faults[fault]}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface SlipRowProps {
  entry: RollEntry;
  lang: Lang;
  copy: Copy;
  isSelected: boolean;
  onSelect: (id: string) => void;
}

function SlipRow({ entry, lang, copy, isSelected, onSelect }: SlipRowProps): ReactElement {
  return (
    <li className={`log-counter-entry${isSelected ? ' log-counter-entry--selected' : ''}`}>
      {/* aria-current, not aria-expanded: onSelect has no way to deselect. */}
      <button
        type="button"
        className="log-counter-row"
        aria-current={isSelected ? 'true' : undefined}
        onClick={() => {
          onSelect(entry.id);
        }}
      >
        <span className="log-counter-row-head">
          <span className="log-counter-date">
            <Moment ms={entry.opened} lang={lang} fallback={copy.undated} />
          </span>{' '}
          <Stamp phase={entry.phase} copy={copy} />
        </span>{' '}
        <RowNames entry={entry} copy={copy} />{' '}
        <span className="log-counter-row-facts">
          <span>{countLabel(entry.count, copy)}</span>{' '}
          <span>
            {copy.floor} {floorLabel(entry.floor, copy)}
          </span>{' '}
          <span className="log-counter-amount">{amountLabel(entry.totalCents, lang, copy)}</span>
        </span>{' '}
        <span className="log-counter-row-foot">
          <span className="log-counter-id">{entry.id}</span>{' '}
          {entry.faults.length > 0 && <span className="log-counter-tag">{copy.incomplete}</span>}
        </span>
      </button>
      {isSelected && <Paper entry={entry} lang={lang} copy={copy} />}
    </li>
  );
}

/**
 * Read-only archive of past surveys. The parent owns rows, paging and
 * selection; the drawer only owns its filters.
 */
export function SurveyArchive({
  lang,
  rows,
  more,
  busy,
  selected,
  onSelect,
  onMore,
}: SurveyArchiveProps): ReactElement {
  const copy = COPY[lang];
  const baseId = useId();
  const [filter, setFilter] = useState<RollFilter>(EMPTY_FILTER);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const endRef = useRef<HTMLParagraphElement>(null);
  const askedMore = useRef(false);

  const roll = useMemo(() => buildRoll(rows), [rows]);
  const visible = useMemo(() => filterRoll(roll.entries, filter), [roll, filter]);
  const selection = resolveSelection(selected, roll.entries, visible);
  const filtering = isFilterActive(filter);
  const total = roll.entries.length;

  // The "load earlier" button disappears with the last page. Keyboard users
  // would be thrown back to the top of the document, so land on the end mark.
  useEffect(() => {
    if (busy || !askedMore.current) return;
    askedMore.current = false;
    const active = document.activeElement;
    if (!more && (active === null || active === document.body)) endRef.current?.focus();
  }, [busy, more, rows]);

  const clearFilters = (): void => {
    setFilter(EMPTY_FILTER);
    // The pressed button is about to unmount; the status line stays.
    statusRef.current?.focus();
  };

  const requestMore = (): void => {
    if (busy) return;
    askedMore.current = true;
    onMore();
  };

  const headingId = `${baseId}-heading`;
  const searchId = `${baseId}-search`;
  const phaseId = `${baseId}-phase`;
  const gradeId = `${baseId}-grade`;

  return (
    <section className="log-counter-drawer" lang={lang} aria-labelledby={headingId}>
      <header className="log-counter-header">
        <h2 id={headingId} className="log-counter-heading">
          {copy.heading}
        </h2>
        <p className="log-counter-simulation">{copy.simulation}</p>
      </header>

      <div className="log-counter-filters" role="search" aria-label={copy.filters}>
        <div className="log-counter-field log-counter-field--wide">
          <label htmlFor={searchId}>{copy.search}</label>
          <input
            id={searchId}
            className="log-counter-control"
            type="search"
            autoComplete="off"
            spellCheck={false}
            value={filter.text}
            onChange={(event) => {
              const text = event.currentTarget.value;
              setFilter((previous) => ({ ...previous, text }));
            }}
          />
        </div>
        <div className="log-counter-field">
          <label htmlFor={phaseId}>{copy.outcome}</label>
          <select
            id={phaseId}
            className="log-counter-control"
            value={filter.phase}
            onChange={(event) => {
              const phase = toPhaseFilter(event.currentTarget.value);
              setFilter((previous) => ({ ...previous, phase }));
            }}
          >
            <option value="all">{copy.allOutcomes}</option>
            {PHASES.map((phase) => (
              <option key={phase} value={phase}>
                {copy.phase[phase]}
              </option>
            ))}
          </select>
        </div>
        <div className="log-counter-field">
          <label htmlFor={gradeId}>{copy.grade}</label>
          <select
            id={gradeId}
            className="log-counter-control"
            value={filter.grade}
            onChange={(event) => {
              const grade = toGradeFilter(event.currentTarget.value);
              setFilter((previous) => ({ ...previous, grade }));
            }}
          >
            <option value="all">{copy.allGrades}</option>
            {GRADES.map((grade) => (
              <option key={grade} value={grade}>
                {grade}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="log-counter-summary">
        <p ref={statusRef} className="log-counter-status" role="status" tabIndex={-1}>
          {filtering ? copy.matching(visible.length, total) : copy.loaded(total)}
        </p>
        {filtering && (
          <button type="button" className="log-counter-button" onClick={clearFilters}>
            {copy.clear}
          </button>
        )}
        {filtering && more && <p className="log-counter-hint">{copy.partialFilter}</p>}
        {roll.unreadable > 0 && <p className="log-counter-hint">{copy.unreadable(roll.unreadable)}</p>}
        {roll.repeated > 0 && <p className="log-counter-hint">{copy.repeated(roll.repeated)}</p>}
        {selection.kind === 'filtered' && (
          <p className="log-counter-notice">{copy.hiddenSelection(selection.id)}</p>
        )}
        {selection.kind === 'missing' && !(busy && total === 0) && (
          <p className="log-counter-notice">
            {more || busy ? copy.pendingSelection(selection.id) : copy.staleSelection(selection.id)}
          </p>
        )}
      </div>

      <div className="log-counter-screen">
        {visible.length > 0 ? (
          <ol className="log-counter-roll" aria-labelledby={headingId} aria-busy={busy}>
            {visible.map((entry) => (
              <SlipRow
                key={entry.id}
                entry={entry}
                lang={lang}
                copy={copy}
                isSelected={entry.id === selected}
                onSelect={onSelect}
              />
            ))}
          </ol>
        ) : (
          !(busy && total === 0) && (
            <p className="log-counter-empty">{total === 0 ? copy.empty : copy.noMatch}</p>
          )
        )}

        <div className="log-counter-tail">
          {more && (
            // aria-disabled keeps keyboard focus on the button while loading.
            <button
              type="button"
              className="log-counter-button log-counter-button--more"
              aria-disabled={busy}
              onClick={requestMore}
            >
              {busy ? copy.loading : copy.loadMore}
            </button>
          )}
          {!more && busy && <p className="log-counter-hint">{copy.loading}</p>}
          {!more && !busy && total > 0 && (
            <p ref={endRef} className="log-counter-hint" tabIndex={-1}>
              {copy.end}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
