/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DESIGN_SYSTEM.md | docs/DESIGN_SYSTEM_APP.md §14.121 | docs/MANUAL_PLAN.md §10.102 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { pauseWords } from '../i18n/devClock';
import { DueTime } from '../components/DueTime';
import { clockSetting, humanTime, wallDelay } from '../hooks/devClock';
import { heldLabel } from '../i18n/storedLabels';
import { formatWatch } from '../i18n/displayUnits';
import type { makerShare } from '@atg/shared';
import { makerField, makerLine, namedLine, voidReceipt } from './makerLabels';
import { useId, useState } from 'react';
import './custodyArchive.css';

export type CustodyLanguage = 'en' | 'fr';

export type CustodyKind = 'world' | 'ship' | 'unit' | 'npc' | 'article' | 'card';

export type CustodyPhase = 'packing' | 'sealed' | 'released' | 'interrupted' | 'lost' | 'conquered';

export interface CustodyEvent {
  readonly revision: number;
  readonly phase: CustodyPhase;
  readonly atMs: number;
  readonly reason: string | null;
}

export interface CustodyEntry {
  readonly maker: makerShare.MakerTerms;
  /** The same owner exported this subject again: this receipt is void. */
  readonly superseded: boolean;
  readonly transferred?: boolean;
  readonly id: string;
  readonly kind: CustodyKind;
  readonly label: string;
  readonly phase: CustodyPhase;
  readonly revision: number;
  readonly orderedMs: number;
  /** Packing ends after 48 game hours. Once sealed, the holder reads the real dates. */
  readonly dueMs: number;
  readonly sealedMs: number | null;
  /** End of the seal: 60 real days after sealing. */
  readonly unlockMs: number | null;
  readonly endedMs: number | null;
  readonly reason: string | null;
  readonly events: readonly CustodyEvent[];
}

export interface CustodyHistory {
  /** Zero-based page index. */
  readonly page: number;
  readonly total: number;
  readonly entries: readonly CustodyEntry[];
  /** Receipts under seal, whoever holds them, that name this account as maker. */
  readonly namedIn: readonly { readonly shareBp: number; readonly claims: number }[];
}

export interface CustodyArchiveProps {
  readonly language: CustodyLanguage;
  readonly history: CustodyHistory;
  /** Page size used by the parent's query; capped at 24. */
  readonly limit: number;
  readonly busy: boolean;
  readonly onPage: (page: number) => void;
  /** Asks the parent to open its release dialog. Nothing is changed here. */
  readonly onRelease: (receiptId: string) => void;
  readonly nowMs: number;
}

const MAX_PAGE_SIZE = 24;
const DECREE_LENGTH = 8;
const MINUTE_MS = 60_000;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
/** Largest offset accepted by Date; beyond it toISOString() throws. */
const MAX_DATE_MS = 8.64e15;
const NBSP = '\u00a0';

const REASON_CODES = [
  'damage',
  'loss',
  'combat',
  'capture',
  'expired',
  'removed',
  'missing',
  'forbidden',
  'changed',
  'destruction',
  'conquest',
] as const;

type ReasonCode = (typeof REASON_CODES)[number];

interface Copy {
  readonly title: string;
  readonly rules: string;
  readonly clockNote: string;
  readonly pending: string;
  readonly loading: string;
  readonly empty: string;
  readonly emptyHint: string;
  readonly emptyPage: string;
  readonly range: (from: string, to: string, total: string) => string;
  readonly pager: string;
  readonly previous: string;
  readonly next: string;
  readonly page: (page: string, count: string) => string;
  readonly pageGone: string;
  readonly decree: string;
  readonly revision: (revision: string) => string;
  readonly unnamed: (kind: string) => string;
  readonly kinds: Readonly<Record<CustodyKind, string>>;
  readonly phases: Readonly<Record<CustodyPhase, string>>;
  readonly closed: Readonly<Record<Exclude<CustodyPhase, 'packing' | 'sealed'>, string>>;
  readonly sealDueIn: (duration: string) => string;
  readonly sealAwaited: string;
  readonly unlocksIn: (duration: string) => string;
  readonly controller: string;
  readonly unlockReached: string;
  readonly unlockUnknown: string;
  readonly ordered: string;
  readonly due: string;
  readonly sealed: string;
  readonly unlock: string;
  readonly ended: string;
  readonly notRecorded: string;
  readonly reason: string;
  readonly reasons: Readonly<Record<ReasonCode, string>>;
  readonly otherReason: string;
  readonly release: string;
  readonly chronology: string;
  readonly noEvents: string;
  readonly elapsed: (duration: string) => string;
  readonly scheduledSeal: string;
  readonly scheduledUnlock: string;
  readonly dayUnit: string;
}

const COPY: Readonly<Record<CustodyLanguage, Copy>> = {
  en: {
    title: 'Custody archive',
    rules:
      'Packing takes 48 game hours. The owner can recover a sealed item immediately. Other recipients must wait 60 real days. Worlds always stay with their controller.',
    clockNote: 'All dates are real dates, in UTC.',
    pending: 'Updating the file…',
    loading: 'Retrieving receipts…',
    empty: 'No receipts on file',
    emptyHint: 'A receipt is filed here for each transport order.',
    emptyPage: 'No receipts on this page',
    range: (from, to, total) => `Receipts ${from}–${to} of ${total}`,
    pager: 'Archive pages',
    previous: 'Previous',
    next: 'Next',
    page: (page, count) => `Page ${page} of ${count}`,
    pageGone: 'Past the last page',
    decree: 'Decree no.',
    revision: (revision) => `Rev. ${revision}`,
    unnamed: (kind) => `Unnamed ${kind.toLowerCase()}`,
    kinds: {
      world: 'World',
      ship: 'Ship',
      unit: 'Unit',
      npc: 'Character',
      article: 'Item',
      card: 'Card',
    },
    phases: {
      packing: 'Packing',
      sealed: 'Sealed',
      released: 'Released',
      interrupted: 'Interrupted',
      lost: 'Lost',
      conquered: 'Conquered',
    },
    closed: {
      released: 'Released from custody, receipt closed',
      interrupted: 'Custody interrupted, receipt closed',
      lost: 'Lost, receipt closed',
      conquered: 'Conquered, receipt closed',
    },
    sealDueIn: (duration) => `Seal due in ${duration}`,
    sealAwaited: 'Packing time elapsed, awaiting the seal',
    unlocksIn: (duration) => `Other recipients in ${duration}`,
    controller: 'Only the controller can restart a world.',
    unlockReached: 'Unlock date reached',
    unlockUnknown: 'Unlock date not recorded',
    ordered: 'Ordered',
    due: 'Packing due',
    sealed: 'Sealed',
    unlock: 'Other recipients',
    ended: 'Closed',
    notRecorded: 'Not recorded',
    reason: 'Reason:',
    reasons: {
      damage: 'Damage sustained',
      loss: 'Reported lost',
      combat: 'Engaged in combat',
      capture: 'Captured',
      expired: 'Time limit passed',
      removed: 'Withdrawn',
      missing: 'Could not be found',
      forbidden: 'Transport not permitted',
      changed: 'Altered since the order',
      destruction: 'Destroyed',
      conquest: 'Taken by conquest',
    },
    otherReason: 'Other reason on file',
    release: 'Release…',
    chronology: 'Chronology',
    noEvents: 'No stamps on this tape',
    elapsed: (duration) => `${duration} after the previous stamp`,
    scheduledSeal: 'Scheduled: seal',
    scheduledUnlock: 'Scheduled: unlock',
    dayUnit: 'd',
  },
  fr: {
    title: 'Archives de consigne',
    rules:
      'Le conditionnement dure 48 heures de jeu. Le propriétaire peut lever les scellés immédiatement. Les autres destinataires attendent 60 jours réels. Les planètes restent liées à leur gouverneur.',
    clockNote: 'Toutes les dates sont réelles, en UTC.',
    pending: 'Mise à jour du dossier…',
    loading: 'Recherche des reçus…',
    empty: 'Aucun reçu au dossier',
    emptyHint: 'Un reçu est classé ici pour chaque ordre de transport.',
    emptyPage: 'Aucun reçu sur cette page',
    range: (from, to, total) => `Reçus ${from} à ${to} sur ${total}`,
    pager: 'Pages des archives',
    previous: 'Précédent',
    next: 'Suivant',
    page: (page, count) => `Page ${page} sur ${count}`,
    pageGone: 'Après la dernière page',
    decree: 'Décret nº',
    revision: (revision) => `Rév. ${revision}`,
    unnamed: (kind) => `${kind} sans nom`,
    kinds: {
      world: 'Monde',
      ship: 'Vaisseau',
      unit: 'Unité',
      npc: 'Personnage',
      article: 'Article',
      card: 'Carte',
    },
    phases: {
      packing: 'Emballage',
      sealed: 'Scellé',
      released: 'Libéré',
      interrupted: 'Interrompu',
      lost: 'Perdu',
      conquered: 'Conquis',
    },
    closed: {
      released: 'Sorti de consigne, reçu clos',
      interrupted: 'Consigne interrompue, reçu clos',
      lost: 'Perdu, reçu clos',
      conquered: 'Conquis, reçu clos',
    },
    sealDueIn: (duration) => `Scellé prévu dans ${duration}`,
    sealAwaited: 'Délai d’emballage écoulé, scellé en attente',
    unlocksIn: (duration) => `Autres destinataires dans ${duration}`,
    controller: 'Seul le gouverneur peut réactiver une planète.',
    unlockReached: 'Date de déverrouillage atteinte',
    unlockUnknown: 'Date de déverrouillage non consignée',
    ordered: 'Ordonné',
    due: 'Fin d’emballage prévue',
    sealed: 'Scellé',
    unlock: 'Autres destinataires',
    ended: 'Clos',
    notRecorded: 'Non consigné',
    reason: `Motif${NBSP}:`,
    reasons: {
      damage: 'Dommages subis',
      loss: 'Perte déclarée',
      combat: 'Engagement au combat',
      capture: 'Prise par capture',
      expired: 'Délai dépassé',
      removed: 'Retrait',
      missing: 'Introuvable',
      forbidden: 'Transport non autorisé',
      changed: 'Modification depuis l’ordre',
      destruction: 'Détruit',
      conquest: 'Pris par conquête',
    },
    otherReason: 'Autre motif au dossier',
    release: 'Libérer…',
    chronology: 'Chronologie',
    noEvents: 'Aucun tampon sur cette bande',
    elapsed: (duration) => `${duration} après le tampon précédent`,
    scheduledSeal: `Prévu${NBSP}: scellé`,
    scheduledUnlock: `Prévu${NBSP}: déverrouillage`,
    dayUnit: 'j',
  },
};

const NUMBER_FORMATS: Readonly<Record<CustodyLanguage, Intl.NumberFormat>> = {
  en: new Intl.NumberFormat('en-GB'),
  fr: new Intl.NumberFormat('fr-FR'),
};

function isInstant(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && Math.abs(value) <= MAX_DATE_MS;
}

function toCount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function toPageSize(limit: number): number {
  const size = toCount(limit);
  return size === 0 ? MAX_PAGE_SIZE : Math.min(size, MAX_PAGE_SIZE);
}

/** Shows the two largest units at most, for example "41 d 3 h". */
function formatMinutes(totalMinutes: number, copy: Copy): string {
  const days = Math.floor(totalMinutes / MINUTES_PER_DAY);
  const hours = Math.floor((totalMinutes % MINUTES_PER_DAY) / MINUTES_PER_HOUR);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}${NBSP}${copy.dayUnit}`);
  if (hours > 0) parts.push(`${hours}${NBSP}h`);
  if (days === 0 && (minutes > 0 || hours === 0)) parts.push(`${minutes}${NBSP}min`);
  return parts.join(' ');
}

/** Rounds up, so a deadline still ahead never reads as zero. */
function formatRemaining(ms: number, copy: Copy): string {
  return formatMinutes(Math.ceil(ms / MINUTE_MS), copy);
}

function isReasonCode(value: string): value is ReasonCode {
  return (REASON_CODES as readonly string[]).includes(value);
}

/** Never returns the source code: unknown reasons get a generic wording. */
function describeReason(reason: string | null, copy: Copy): string | null {
  const code = reason?.trim().toLowerCase() ?? '';
  if (code === '') return null;
  return isReasonCode(code) ? copy.reasons[code] : copy.otherReason;
}

/** Guards against upstream labels that fall back to the private identifier. */
function displayLabel(entry: CustodyEntry, copy: Copy, lang: CustodyLanguage): string {
  const label = heldLabel(entry.kind, entry.label.trim(), lang);
  const leaksId = entry.id.length > DECREE_LENGTH && label.includes(entry.id);
  return label === '' || leaksId ? copy.unnamed(copy.kinds[entry.kind]) : label;
}

/** Describes only what the record states: a passed deadline is not a phase change. */
function describeState(entry: CustodyEntry, nowMs: number, copy: Copy, language: CustodyLanguage): string {
  switch (entry.phase) {
    case 'packing': {
      if (!isInstant(entry.dueMs) || entry.dueMs <= nowMs) return copy.sealAwaited;
      const wait = wallDelay(entry.dueMs - nowMs);
      return wait == null ? pauseWords[language] : copy.sealDueIn(formatRemaining(wait, copy));
    }
    case 'sealed':
      if (entry.kind === 'world') return copy.controller;
      if (!isInstant(entry.unlockMs)) return copy.unlockUnknown;
      return humanTime(nowMs) < entry.unlockMs
        ? copy.unlocksIn(formatRemaining(entry.unlockMs - humanTime(nowMs), copy))
        : copy.unlockReached;
    default:
      return copy.closed[entry.phase];
  }
}

function percentBetween(fromMs: number | null, toMs: number | null, nowMs: number): number | null {
  if (!isInstant(fromMs) || !isInstant(toMs) || toMs <= fromMs) return null;
  const ratio = (nowMs - fromMs) / (toMs - fromMs);
  return Math.round(Math.min(1, Math.max(0, ratio)) * 100);
}

function phaseProgress(entry: CustodyEntry, nowMs: number): number | null {
  if (entry.phase === 'packing') {
    return percentBetween(entry.orderedMs, entry.dueMs, nowMs);
  }
  if (entry.phase === 'sealed' && entry.kind !== 'world') {
    return percentBetween(entry.sealedMs, entry.unlockMs, humanTime(nowMs));
  }
  return null;
}

interface InstantProps {
  readonly packing?: boolean;
  readonly atMs: number | null;
  readonly language: CustodyLanguage;
}

function Instant({ atMs, language, packing }: InstantProps) {
  if (!isInstant(atMs)) return <span>{COPY[language].notRecorded}</span>;
  if (packing && clockSetting()) return <DueTime lang={language} at={atMs} seconds={false} />;
  return <time dateTime={new Date(atMs).toISOString()}>{formatWatch(language, atMs, false)}</time>;
}

interface DateCellProps extends InstantProps {
  readonly term: string;
}

function DateCell({ term, atMs, language, packing }: DateCellProps) {
  return (
    <div className="ca-dates__cell">
      <dt>{term}</dt>
      <dd>
        <Instant atMs={atMs} language={language} packing={packing} />
      </dd>
    </div>
  );
}

interface TapeProps {
  readonly entry: CustodyEntry;
  readonly language: CustodyLanguage;
}

function Tape({ entry, language }: TapeProps) {
  const copy = COPY[language];
  const events = [...entry.events].sort((a, b) => a.revision - b.revision || a.atMs - b.atMs);
  const scheduled =
    entry.phase === 'packing'
      ? { label: copy.scheduledSeal, atMs: entry.dueMs }
      : entry.phase === 'sealed' && entry.kind !== 'world' && entry.unlockMs !== null
        ? { label: copy.scheduledUnlock, atMs: entry.unlockMs }
        : null;

  return (
    <>
      <h4 className="ca-tape__title">{copy.chronology}</h4>
      {events.length === 0 && <p className="ca-tape__blank">{copy.noEvents}</p>}
      {(events.length > 0 || scheduled !== null) && (
        <ol className="ca-tape__list" role="list">
          {events.map((event, index) => {
            const previous = events[index - 1];
            const gapMinutes = previous ? Math.floor((event.atMs - previous.atMs) / MINUTE_MS) : 0;
            const reason = describeReason(event.reason, copy);
            return (
              <li
                key={`${event.revision}-${index}`}
                className={`ca-tape__event ca-tape__event--${event.phase}`}
              >
                <span className="ca-tape__phase">{copy.phases[event.phase]}</span>{' '}
                <span className="ca-tape__revision">
                  {copy.revision(NUMBER_FORMATS[language].format(event.revision))}
                </span>{' '}
                <span className="ca-tape__time">
                  <Instant atMs={event.atMs} language={language} />
                </span>
                {gapMinutes > 0 && (
                  <span className="ca-tape__note">{copy.elapsed(formatMinutes(gapMinutes, copy))}</span>
                )}
                {reason !== null && (
                  <span className="ca-tape__note ca-tape__note--reason">
                    {copy.reason} {reason}
                  </span>
                )}
              </li>
            );
          })}
          {scheduled !== null && (
            <li className="ca-tape__event ca-tape__event--scheduled">
              <span className="ca-tape__phase">{scheduled.label}</span>{' '}
              <span className="ca-tape__time">
                <Instant atMs={scheduled.atMs} language={language} packing={entry.phase === 'packing'} />
              </span>
            </li>
          )}
        </ol>
      )}
    </>
  );
}

interface ReceiptProps {
  readonly entry: CustodyEntry;
  readonly language: CustodyLanguage;
  readonly nowMs: number;
  readonly busy: boolean;
  readonly expanded: boolean;
  readonly tapeId: string;
  readonly pendingId: string;
  readonly onToggle: (receiptId: string) => void;
  readonly onRelease: (receiptId: string) => void;
}

function Receipt({
  entry,
  language,
  nowMs,
  busy,
  expanded,
  tapeId,
  pendingId,
  onToggle,
  onRelease,
}: ReceiptProps) {
  const copy = COPY[language];
  const label = displayLabel(entry, copy, language);
  const reason = describeReason(entry.reason, copy);
  const progress = phaseProgress(entry, nowMs);

  return (
    <li className={`ca-receipt ca-receipt--${entry.phase}`}>
      <h3 className="ca-receipt__heading">
        <button
          type="button"
          className="ca-toggle"
          aria-expanded={expanded}
          aria-controls={tapeId}
          onClick={() => onToggle(entry.id)}
        >
          <span className="ca-toggle__mark" aria-hidden="true" />
          <span className="ca-toggle__subject">
            <bdi className="ca-toggle__label">{label}</bdi>{' '}
            <span className="ca-toggle__kind">{copy.kinds[entry.kind]}</span>
          </span>{' '}
          <span className="ca-stamp">{copy.phases[entry.phase]}</span>
        </button>
      </h3>

      <div className="ca-receipt__body">
        <p className="ca-receipt__reference">
          <span>
            {copy.decree} {entry.id.slice(0, DECREE_LENGTH)}
          </span>{' '}
          <span>{copy.revision(NUMBER_FORMATS[language].format(entry.revision))}</span>
        </p>

        <div className="ca-receipt__state">
          <p>{describeState(entry, nowMs, copy, language)}</p>
          {entry.phase === 'released' && entry.transferred !== undefined && (
            <p>
              {language === 'fr'
                ? entry.transferred
                  ? 'Colis confié au port pour le visiteur.'
                  : 'Restitution au propriétaire sur place.'
                : entry.transferred
                  ? 'Delivered to the port for the visitor.'
                  : 'Returned to the owner in place.'}
            </p>
          )}
          {entry.superseded && <p>{voidReceipt[language]}</p>}
          {progress !== null && (
            <span className="ca-gauge" aria-hidden="true">
              <span className="ca-gauge__fill" style={{ width: `${progress}%` }} />
            </span>
          )}
          {reason !== null && (
            <p>
              {copy.reason} {reason}
            </p>
          )}
        </div>

        <dl className="ca-dates">
          <div className="ca-dates__cell ca-dates__cell--maker">
            <dt>{makerField[language]}</dt>
            <dd>{makerLine(entry.maker, language)}</dd>
          </div>
          <DateCell term={copy.ordered} atMs={entry.orderedMs} language={language} />
          <DateCell term={copy.due} atMs={entry.dueMs} language={language} packing={entry.phase === 'packing'} />
          {(entry.sealedMs !== null || entry.phase === 'sealed') && (
            <DateCell term={copy.sealed} atMs={entry.sealedMs} language={language} />
          )}
          {entry.kind !== 'world' && (entry.unlockMs !== null || entry.phase === 'sealed') && (
            <DateCell term={copy.unlock} atMs={entry.unlockMs} language={language} />
          )}
          {entry.endedMs !== null && (
            <DateCell term={copy.ended} atMs={entry.endedMs} language={language} />
          )}
        </dl>

        {entry.phase === 'sealed' && (
          <button
            type="button"
            className="ca-button ca-button--release"
            aria-haspopup="dialog"
            aria-disabled={busy}
            aria-describedby={busy ? pendingId : undefined}
            onClick={() => {
              if (!busy) onRelease(entry.id);
            }}
          >
            {copy.release}
            <span className="ca-visually-hidden">
              {' '}
              <bdi>{label}</bdi>
            </span>
          </button>
        )}
      </div>

      <div id={tapeId} className="ca-tape" hidden={!expanded}>
        <Tape entry={entry} language={language} />
      </div>
    </li>
  );
}

/**
 * Read-only file of transport receipts. The parent owns data, polling and the
 * release dialog; this component only owns which chronologies are open.
 *
 * Unavailable controls use aria-disabled instead of disabled, so that a poll or
 * a page boundary never takes keyboard focus away.
 */
export function CustodyArchive({
  language,
  history,
  limit,
  busy,
  onPage,
  onRelease,
  nowMs,
}: CustodyArchiveProps) {
  const baseId = useId();
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(() => new Set());

  // Once a first answer has arrived, an empty archive stays "empty" during
  // later polls instead of alternating with the loading message.
  const [settled, setSettled] = useState(!busy);
  if (!busy && !settled) setSettled(true);

  const copy = COPY[language];
  const formatCount = (value: number) => NUMBER_FORMATS[language].format(value);
  const titleId = `${baseId}-title`;
  const pendingId = `${baseId}-pending`;

  const pageSize = toPageSize(limit);
  const page = toCount(history.page);
  const entries = history.entries.slice(0, pageSize);
  const offset = page * pageSize;
  const total = Math.max(toCount(history.total), entries.length > 0 ? offset + entries.length : 0);
  const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1);

  const loading = busy && !settled && entries.length === 0;
  const previousDisabled = busy || page === 0;
  const nextDisabled = busy || page >= lastPage;

  let summary: string;
  if (loading) summary = copy.loading;
  else if (total === 0) summary = copy.empty;
  else if (entries.length === 0) summary = copy.emptyPage;
  else {
    summary = copy.range(
      formatCount(offset + 1),
      formatCount(offset + entries.length),
      formatCount(total),
    );
  }

  const toggle = (receiptId: string) => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (!next.delete(receiptId)) next.add(receiptId);
      return next;
    });
  };

  return (
    <section className="custody-archive" lang={language} aria-labelledby={titleId}>
      <div className="ca-board">
        <header className="ca-header">
          <div className="ca-header__text">
            <h2 id={titleId} className="ca-header__title">
              {copy.title}
            </h2>
            <p>{copy.rules}</p>
            <p>{copy.clockNote}</p>
          </div>
          <div className="ca-readout">
            <p className="ca-readout__summary" role="status">
              {summary}
            </p>
            {/* Not a live region: polling would announce it over and over. */}
            <p id={pendingId} className="ca-readout__pending">
              {busy && !loading && (
                <>
                  <span className="ca-readout__lamp" aria-hidden="true" />
                  {copy.pending}
                </>
              )}
            </p>
          </div>
        </header>

        {history.namedIn.map((row) => (
          <p key={row.shareBp} className="ca-named">
            {namedLine(row, language)}
          </p>
        ))}

        {entries.length > 0 ? (
          <ul className="ca-list" role="list" aria-busy={busy}>
            {entries.map((entry, index) => (
              <Receipt
                key={entry.id}
                entry={entry}
                language={language}
                nowMs={nowMs}
                busy={busy}
                expanded={expandedIds.has(entry.id)}
                tapeId={`${baseId}-tape-${index}`}
                pendingId={pendingId}
                onToggle={toggle}
                onRelease={onRelease}
              />
            ))}
          </ul>
        ) : (
          <div className="ca-blank" aria-busy={busy}>
            <p className="ca-blank__title">{summary}</p>
            {!loading && total === 0 && <p>{copy.emptyHint}</p>}
          </div>
        )}

        {total > 0 && (
          <nav className="ca-pager" aria-label={copy.pager}>
            <button
              type="button"
              className="ca-button"
              aria-disabled={previousDisabled}
              aria-describedby={busy ? pendingId : undefined}
              onClick={() => {
                // From beyond the end, go straight back to the last real page.
                if (!previousDisabled) onPage(Math.min(page - 1, lastPage));
              }}
            >
              {copy.previous}
            </button>
            <p className="ca-pager__position">
              {page > lastPage
                ? copy.pageGone
                : copy.page(formatCount(page + 1), formatCount(lastPage + 1))}
            </p>
            <button
              type="button"
              className="ca-button"
              aria-disabled={nextDisabled}
              aria-describedby={busy ? pendingId : undefined}
              onClick={() => {
                if (!nextDisabled) onPage(page + 1);
              }}
            >
              {copy.next}
            </button>
          </nav>
        )}
      </div>
    </section>
  );
}
