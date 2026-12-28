/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
import { DueTime } from '../components/DueTime';
import { humanTime, wallDelay } from '../hooks/devClock';
import { pauseWords } from '../i18n/devClock';
/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DESIGN_SYSTEM.md | docs/DESIGN_SYSTEM_APP.md §14.121 | docs/MANUAL_PLAN.md §10.102 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { formatWatch } from '../i18n/displayUnits';
import type { makerShare } from '@atg/shared';
import { formerReceipt, makerField, makerLine, makerTerms } from './makerLabels';
import { ReleaseDestination, settleDestination, type DestinationInput } from './ReleaseDestination';
import { useState, useEffect, useId, useLayoutEffect, useReducer, useRef } from 'react';
import type { FocusEvent, ReactNode, Ref } from 'react';
import './custodyCounter.css';

/* ------------------------------------------------------------------ types */

export type Lang = 'fr' | 'en';
export type Phase = 'available' | 'packing' | 'sealed' | 'released' | 'lost' | 'cancelled' | 'blocked';
export type Action = 'pack' | 'release';
export type Drawer = 'all' | 'hand' | 'custody' | 'archive';
export type StaleReason = 'gone' | 'phase' | 'revision';
export type NoticeKind = StaleReason | 'search' | 'updated' | 'unchanged' | 'failed';

export interface Holding {
  id: string;
  label: string;
  kind: string;
  location: string;
  version: string;
  phase: Phase;
  note?: string;
  due?: number;
  since?: number;
  receipt?: string;
  restrictedUntil?: number;
  serial?: string;
  revisionLabel?: string;
  maker?: makerShare.MakerTerms;
  transfer?: Pick<DestinationInput, 'owner' | 'recipients' | 'unlockMs'>;
}

export interface Ticket {
  id: string;
  version: string;
  action: Action;
  recipientId?: string;
}

/** What the parent currently says: the only truth a review is checked against. */
export interface Desk {
  records: readonly Holding[];
  busy: boolean;
  /** Real-clock epoch ms supplied by the parent; the panel never ticks by itself. */
  now: number;
}

export interface CustodyCounterProps extends Desk {
  lang: Lang;
  onConfirm: (t: Ticket) => void;
  initial?: string;
  renderStage?: (h: Holding) => ReactNode;
}

interface Order {
  ticket: Ticket;
  label: string;
}

export interface CounterState {
  query: string;
  drawer: Drawer;
  limit: number;
  selected: { id: string; label: string } | null;
  review: Order | null;
  /** Last order sent: `sent` until busy rises, `busy` until it falls, then `settled`. */
  attempt: { order: Order; stage: 'sent' | 'busy' | 'settled' } | null;
  notice: { kind: NoticeKind; label: string } | null;
}

export type CounterEvent =
  | { type: 'filter'; query: string; drawer: Drawer }
  | { type: 'limit'; value: number }
  | { type: 'select'; id: string; label: string }
  | { type: 'open' | 'sync'; desk: Desk }
  | { type: 'back' | 'sent' | 'failed' };

/* ------------------------------------------------------------------- copy */

type Lines = readonly string[];
interface Copy
  extends Record<
    | 'office'
    | 'title'
    | 'sim'
    | 'simNote'
    | 'clock'
    | 'search'
    | 'searchHint'
    | 'drawersLabel'
    | 'list'
    | 'noData'
    | 'noDataHint'
    | 'noHits'
    | 'reset'
    | 'more'
    | 'fewer'
    | 'goTo'
    | 'idle'
    | 'readOnly'
    | 'outside'
    | 'unrecorded'
    | 'kind'
    | 'location'
    | 'record'
    | 'revision'
    | 'receipt'
    | 'destroyed'
    | 'since'
    | 'started'
    | 'due'
    | 'sealDue'
    | 'restricted'
    | 'note'
    | 'cautionLabel'
    | 'progress'
    | 'complete'
    | 'noTiming'
    | 'noOrder'
    | 'notYet'
    | 'archived'
    | 'stepOne'
    | 'stepTwo'
    | 'simOrder'
    | 'back'
    | 'sending'
    | 'pending'
    | 'busy',
    string
  > {
  drawers: Record<Drawer, string>;
  phases: Record<Phase, string>;
  caution: Record<Phase, Lines>;
  open: Record<Action, string>;
  heading: Record<Action, string>;
  confirm: Record<Action, string>;
  terms: Record<Action, Lines>;
  count: (n: number) => string;
  hours: (n: number) => string;
  left: (span: string) => string;
  notices: Record<NoticeKind, (label: string) => string>;
}

const EN: Copy = {
  office: 'Local record office',
  title: 'Custody counter',
  sim: 'Local simulation',
  simNote: 'Game records only',
  clock: 'Clock',
  search: 'Search records',
  searchHint: 'Name, place, receipt…',
  drawersLabel: 'Drawer',
  list: 'Records',
  drawers: { all: 'All', hand: 'On hand', custody: 'In custody', archive: 'Archive' },
  phases: {
    available: 'Available',
    packing: 'Packing',
    sealed: 'Sealed',
    released: 'Released',
    lost: 'Lost',
    cancelled: 'Cancelled',
    blocked: 'Blocked',
  },
  count: (n) => (n === 1 ? '1 record' : `${n} records`),
  noData: 'No records at this office.',
  noDataHint: 'Registered holdings will appear here.',
  noHits: 'No matching record.',
  reset: 'Clear search and drawer',
  more: 'Show more',
  fewer: 'Show fewer',
  goTo: 'Go to record',
  idle: 'Select a record to inspect it.',
  readOnly: 'Read-only',
  outside: 'Outside the current search',
  unrecorded: 'Not recorded',
  kind: 'Type',
  location: 'Physical location',
  record: 'Record',
  revision: 'Revision',
  receipt: 'Simulated receipt',
  destroyed: 'destroyed',
  since: 'State since',
  started: 'Packing started',
  due: 'Due',
  sealDue: 'Seal due',
  restricted: 'Restricted until',
  note: 'Note',
  cautionLabel: 'Caution',
  caution: {
    available: ['Not sealed. Ordinary use continues.'],
    packing: ['Damage interrupts packing.', 'A change of owner or a loss voids it.'],
    sealed: [
      'Unavailable for use or sale. The owner may release it now.',
      'Still on site, exposed to outside hazards.',
    ],
    released: ['Seal lifted. Kept as evidence.'],
    lost: ['Object lost. This record cannot bring it back.'],
    cancelled: ['Packing cancelled. Kept as evidence.'],
    blocked: ['Blocked. No order can be filed.'],
  },
  progress: 'Packing progress',
  hours: (n) => `${n} / 48 game hours`,
  left: (span) => `${span} left, real time`,
  complete: 'Time elapsed. Awaiting the seal.',
  noTiming: 'Timing not recorded.',
  noOrder: 'No order available.',
  notYet: 'Restricted. Packing is not open yet.',
  archived: 'Archive. Read-only.',
  stepOne: 'Step 1 of 2 · Simulated order',
  stepTwo: 'Step 2 of 2 · Terms',
  open: { pack: 'Review packing', release: 'Review release' },
  heading: { pack: 'Place under seal', release: 'Release' },
  confirm: { pack: 'Confirm packing', release: 'Confirm release' },
  terms: {
    pack: [
      'Packing takes 48 game hours.',
      'Damage interrupts it.',
      'A change of owner or a loss voids it.',
      'Use and sale stop at confirmation. Packing cannot be cancelled.',
      'It stays on site, exposed to outside hazards.',
    ],
    release: [
      'You recover your item in place. A different recipient must collect it in Claims at this port.',
      'The receipt closes on confirmation.',
    ],
  },
  simOrder: 'Simulated order. Nothing leaves the game.',
  back: 'Back',
  sending: 'Order sent…',
  pending: 'Simulated order sent. Awaiting reply.',
  busy: 'Counter busy. Please wait.',
  notices: {
    gone: (label) => `“${label}” is no longer on file. Choose a record.`,
    phase: (label) => `“${label}” has changed state. Terms withdrawn.`,
    revision: (label) => `“${label}” has been revised. Read it again.`,
    updated: (label) => `“${label}” has been updated.`,
    unchanged: (label) => `“${label}” is unchanged. You may try again.`,
    search: () => 'Search changed. Terms withdrawn.',
    failed: () => 'Order not sent. You may try again.',
  },
};

const FR: Copy = {
  office: 'Greffe local',
  title: 'Comptoir des scellés',
  sim: 'Simulation locale',
  simNote: 'Écritures de jeu uniquement',
  clock: 'Horloge',
  search: 'Rechercher un dossier',
  searchHint: 'Nom, lieu, reçu…',
  drawersLabel: 'Tiroir',
  list: 'Dossiers',
  drawers: { all: 'Tous', hand: 'En main', custody: 'Sous garde', archive: 'Archives' },
  phases: {
    available: 'Disponible',
    packing: 'En conditionnement',
    sealed: 'Sous scellés',
    released: 'Restitué',
    lost: 'Perdu',
    cancelled: 'Annulé',
    blocked: 'Bloqué',
  },
  count: (n) => (n < 2 ? `${n} dossier` : `${n} dossiers`),
  noData: 'Aucun dossier à ce greffe.',
  noDataHint: 'Les biens enregistrés paraîtront ici.',
  noHits: 'Aucun dossier ne correspond.',
  reset: 'Effacer la recherche et le tiroir',
  more: 'En afficher plus',
  fewer: 'En afficher moins',
  goTo: 'Aller au dossier',
  idle: 'Choisissez un dossier à examiner.',
  readOnly: 'Lecture seule',
  outside: 'Hors de la recherche en cours',
  unrecorded: 'Non consigné',
  kind: 'Type',
  location: 'Emplacement physique',
  record: 'Dossier',
  revision: 'Révision',
  receipt: 'Reçu simulé',
  destroyed: 'détruit',
  since: 'Statut depuis',
  started: 'Début du conditionnement',
  due: 'Échéance',
  sealDue: 'Pose des scellés prévue',
  restricted: 'Restriction jusqu’au',
  note: 'Note',
  cautionLabel: 'Attention',
  caution: {
    available: ['Aucun scellé. L’usage ordinaire continue.'],
    packing: [
      'Un dommage interrompt le conditionnement.',
      'Un changement de propriétaire ou une perte l’invalide.',
    ],
    sealed: [
      'Utilisation et vente suspendues. Le propriétaire peut lever les scellés.',
      'Toujours sur place, exposé aux dangers extérieurs.',
    ],
    released: ['Scellés levés. Conservé comme preuve.'],
    lost: ['Objet perdu. Ce dossier ne peut le rétablir.'],
    cancelled: ['Conditionnement annulé. Conservé comme preuve.'],
    blocked: ['Dossier bloqué. Aucun ordre recevable.'],
  },
  progress: 'Avancement du conditionnement',
  hours: (n) => `${n} / 48 heures de jeu`,
  left: (span) => `Encore ${span}, temps réel`,
  complete: 'Délai écoulé. Scellés en attente.',
  noTiming: 'Horaires non consignés.',
  noOrder: 'Aucun ordre possible.',
  notYet: 'Restriction en cours. Dépôt pas encore ouvert.',
  archived: 'Archives. Lecture seule.',
  stepOne: 'Étape 1 sur 2 · Ordre simulé',
  stepTwo: 'Étape 2 sur 2 · Conditions',
  open: { pack: 'Examiner la mise sous scellés', release: 'Examiner la restitution' },
  heading: { pack: 'Mise sous scellés', release: 'Restitution' },
  confirm: { pack: 'Confirmer la mise sous scellés', release: 'Confirmer la restitution' },
  terms: {
    pack: [
      'Le conditionnement dure 48 heures de jeu.',
      'Un dommage l’interrompt.',
      'Un changement de propriétaire ou une perte l’invalide.',
      'Utilisation et vente suspendues dès la signature. Aucun retour en arrière pendant le conditionnement.',
      'L’objet reste sur place, exposé aux dangers extérieurs.',
    ],
    release: [
      'Vous récupérez votre bien sur place. Un autre destinataire doit le retirer dans les colis de ce port.',
      'Le reçu est clos dès la confirmation.',
    ],
  },
  simOrder: 'Ordre simulé. Rien ne sort du jeu.',
  back: 'Retour',
  sending: 'Ordre transmis…',
  pending: 'Ordre simulé transmis. Réponse attendue.',
  busy: 'Comptoir occupé. Veuillez patienter.',
  notices: {
    gone: (label) => `«\u00a0${label}\u00a0» ne figure plus au registre. Choisissez un dossier.`,
    phase: (label) => `«\u00a0${label}\u00a0» a changé de statut. Conditions retirées.`,
    revision: (label) => `Dossier «\u00a0${label}\u00a0» révisé. Relisez-le.`,
    updated: (label) => `Dossier «\u00a0${label}\u00a0» mis à jour.`,
    unchanged: (label) => `Dossier «\u00a0${label}\u00a0» inchangé. Vous pouvez réessayer.`,
    search: () => 'Recherche modifiée. Conditions retirées.',
    failed: () => 'Ordre non transmis. Vous pouvez réessayer.',
  },
};

const COPY: Record<Lang, Copy> = { en: EN, fr: FR };

/* ----------------------------------------------------------- pure helpers */

export const PAGE = 8;
const PACKING_HOURS = 48;
const DRAWERS: readonly Drawer[] = ['all', 'hand', 'custody', 'archive'];

const RULES: Record<Phase, { drawer: Exclude<Drawer, 'all'>; action: Action | null }> = {
  available: { drawer: 'hand', action: 'pack' },
  blocked: { drawer: 'hand', action: null },
  packing: { drawer: 'custody', action: null },
  sealed: { drawer: 'custody', action: 'release' },
  released: { drawer: 'archive', action: null },
  lost: { drawer: 'archive', action: null },
  cancelled: { drawer: 'archive', action: null },
};

const useBridgeLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** True for a value Date can represent; rejects undefined, NaN and infinities. */
export const isTime = (value: number | undefined): value is number =>
  value !== undefined && Math.abs(value) <= 8.64e15;
export const isArchive = (phase: Phase): boolean => RULES[phase].drawer === 'archive';
export const inDrawer = (h: Holding, drawer: Drawer): boolean =>
  drawer === 'all' || RULES[h.phase].drawer === drawer;
const findHolding = (records: readonly Holding[], id: string): Holding | undefined =>
  records.find((h) => h.id === id);

/** The single order a record accepts. A restriction withholds packing only, and fails closed when unreadable. */
export function commandFor(h: Holding, now: number): Action | null {
  const { action } = RULES[h.phase];
  const restricted = h.restrictedUntil !== undefined && !(h.restrictedUntil <= humanTime(now));
  return action === 'pack' && restricted ? null : action;
}

export function packingProgress(h: Holding, now: number): { ratio: number; remaining: number } | null {
  const { since, due } = h;
  if (h.phase !== 'packing' || !isTime(since) || !isTime(due) || !isTime(now) || due <= since) return null;
  return {
    ratio: Math.min(1, Math.max(0, (now - since) / (due - since))),
    remaining: Math.max(0, due - now),
  };
}

export function formatSpan(ms: number, lang: Lang): string {
  const minutes = Math.max(0, Math.ceil(ms / 60_000));
  const units: [number, string][] = [
    [Math.floor(minutes / 1440), lang === 'fr' ? 'j' : 'd'],
    [Math.floor((minutes % 1440) / 60), 'h'],
    [minutes % 60, 'min'],
  ];
  const parts = units.filter(([value]) => value > 0).map(([value, unit]) => `${value}\u00a0${unit}`);
  return parts.length > 0 ? parts.join(' ') : '0\u00a0min';
}

const fold = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae');

/** Every word must match somewhere; accents and case are ignored, parent order is kept. */
export function filterHoldings(
  records: readonly Holding[],
  query: string,
  drawer: Drawer,
  lang: Lang,
): Holding[] {
  const words = fold(query)
    .split(/\s+/)
    .filter((word) => word !== '');
  return records.filter((h) => {
    const text = fold(
      [h.label, h.kind, h.location, h.id, h.receipt ?? '', h.note ?? '', COPY[lang].phases[h.phase]].join(
        '\n',
      ),
    );
    return inDrawer(h, drawer) && words.every((word) => text.includes(word));
  });
}

/** Why a ticket no longer matches the desk, or null while it is still exact. */
export function staleReason(ticket: Ticket, desk: Desk): StaleReason | null {
  const holding = findHolding(desk.records, ticket.id);
  if (!holding) return 'gone';
  if (commandFor(holding, desk.now) !== ticket.action) return 'phase';
  return holding.version === ticket.version ? null : 'revision';
}

export const INITIAL_STATE: CounterState = {
  query: '',
  drawer: 'all',
  limit: PAGE,
  selected: null,
  review: null,
  attempt: null,
  notice: null,
};
export const isPending = (state: CounterState): boolean =>
  state.attempt !== null && state.attempt.stage !== 'settled';
export const canSubmit = (state: CounterState, desk: Desk): boolean =>
  state.review !== null &&
  !desk.busy &&
  !isPending(state) &&
  staleReason(state.review.ticket, desk) === null;

/** Aligns local state with the desk. Returns the same reference when nothing changed. */
export function reconcile(state: CounterState, desk: Desk): CounterState {
  let { selected, review, attempt, notice } = state;
  if (attempt) {
    const { order, stage } = attempt;
    const reason = staleReason(order.ticket, desk);
    if (reason) {
      // The record moved on after our own order: an outcome, not a stale review.
      attempt = null;
      review = null;
      notice = { kind: reason === 'gone' ? 'gone' : 'updated', label: order.label };
    } else if (stage === 'sent' && desk.busy) {
      attempt = { order, stage: 'busy' };
    } else if (stage === 'busy' && !desk.busy) {
      attempt = { order, stage: 'settled' };
      notice = { kind: 'unchanged', label: order.label };
    }
  }
  const stale = review && staleReason(review.ticket, desk);
  if (review && stale) {
    notice = { kind: stale, label: review.label };
    review = null;
  }
  if (selected && !findHolding(desk.records, selected.id)) {
    notice = { kind: 'gone', label: selected.label };
    selected = null;
  }
  const same =
    selected === state.selected &&
    review === state.review &&
    attempt === state.attempt &&
    notice === state.notice;
  return same ? state : { ...state, selected, review, attempt, notice };
}

export function reduce(state: CounterState, event: CounterEvent): CounterState {
  switch (event.type) {
    case 'filter': {
      const withdrawn = state.review !== null && !isPending(state);
      const notice = withdrawn ? { kind: 'search' as const, label: '' } : state.notice;
      return { ...state, query: event.query, drawer: event.drawer, limit: PAGE, review: null, notice };
    }
    case 'limit':
      return { ...state, limit: event.value };
    case 'select': {
      const selected = { id: event.id, label: event.label };
      return {
        ...state,
        selected,
        review: null,
        notice: null,
        attempt: isPending(state) ? state.attempt : null,
      };
    }
    case 'open': {
      const { desk } = event;
      const holding = state.selected ? findHolding(desk.records, state.selected.id) : undefined;
      const action = holding ? commandFor(holding, desk.now) : null;
      if (!holding || !action || desk.busy || isPending(state)) return state;
      const review: Order = {
        ticket: { id: holding.id, version: holding.version, action },
        label: holding.label,
      };
      return { ...state, review, attempt: null, notice: null };
    }
    case 'back':
      return { ...state, review: null };
    case 'sent':
      return state.review
        ? { ...state, attempt: { order: state.review, stage: 'sent' }, notice: null }
        : state;
    case 'failed':
      return { ...state, attempt: null, notice: { kind: 'failed', label: '' } };
    case 'sync':
      return reconcile(state, event.desk);
  }
}

/** Sends at most one ticket. `gate` closes synchronously, before any render can disable the button. */
export function submitReview(
  gate: { current: boolean },
  state: CounterState,
  desk: Desk,
  onConfirm: (t: Ticket) => void,
  dispatch: (event: CounterEvent) => void,
): boolean {
  if (gate.current || !state.review || !canSubmit(state, desk)) return false;
  gate.current = true;
  dispatch({ type: 'sent' });
  try {
    onConfirm({ ...state.review.ticket });
  } catch (error) {
    gate.current = false;
    dispatch({ type: 'failed' });
    throw error;
  }
  return true;
}

export function messageFor(
  state: CounterState,
  busy: boolean,
  lang: Lang,
): { text: string; tone: 'info' | 'warn' } | null {
  const copy = COPY[lang];
  if (isPending(state)) return { text: copy.pending, tone: 'info' };
  if (!state.notice) return busy ? { text: copy.busy, tone: 'info' } : null;
  const { kind, label } = state.notice;
  return { text: copy.notices[kind](label), tone: kind === 'updated' ? 'info' : 'warn' };
}

/* ------------------------------------------------------------------ views */

const Lamp = ({ phase }: { phase: Phase | 'sim' }) => (
  <span className={`ccx-lamp ccx-lamp-${phase}`} aria-hidden="true" />
);

function Stamp({ at, lang }: { at: number | undefined; lang: Lang }) {
  if (!isTime(at)) return <span className="ccx-void">{COPY[lang].unrecorded}</span>;
  return <time dateTime={new Date(at).toISOString()}>{formatWatch(lang, at, false)}</time>;
}

function Field({ name, wide = false, children }: { name: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? 'ccx-field ccx-wide' : 'ccx-field'}>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

interface ViewProps {
  holding: Holding;
  lang: Lang;
  now: number;
}

function PackingGauge({ holding, lang, now }: ViewProps) {
  const copy = COPY[lang];
  const progress = packingProgress(holding, now);
  if (!progress) return <p className="ccx-gauge ccx-void">{copy.noTiming}</p>;
  const hours = Math.floor(progress.ratio * PACKING_HOURS);
  const wait = wallDelay(progress.remaining);
  const status = wait == null ? pauseWords[lang] : wait > 0 ? copy.left(formatSpan(wait, lang)) : copy.complete;
  return (
    <div className="ccx-gauge">
      <div
        className="ccx-track"
        role="progressbar"
        aria-label={copy.progress}
        aria-valuemin={0}
        aria-valuemax={PACKING_HOURS}
        aria-valuenow={hours}
        aria-valuetext={`${copy.hours(hours)}. ${status}`}
      >
        <span className="ccx-fill" style={{ width: `${progress.ratio * 100}%` }} />
      </div>
      <p className="ccx-reading">
        <span>{copy.hours(hours)}</span>
        <span>{status}</span>
      </p>
    </div>
  );
}

export interface RecordSheetProps extends ViewProps {
  headingId: string;
  outside?: boolean;
  headingRef?: Ref<HTMLHeadingElement>;
  children?: ReactNode;
}

/** Evidence for one record. Orders are passed as children so archives stay inert. */
export function RecordSheet({
  holding: h,
  lang,
  now,
  headingId,
  outside = false,
  headingRef,
  children,
}: RecordSheetProps) {
  const copy = COPY[lang];
  const packing = h.phase === 'packing';
  return (
    <article className="ccx-sheet" aria-labelledby={headingId}>
      <div className="ccx-glass">
        <p className="ccx-state">
          <Lamp phase={h.phase} />
          <span>{copy.phases[h.phase]}</span>
          {isArchive(h.phase) && <span className="ccx-tag">{copy.readOnly}</span>}
          {outside && <span className="ccx-tag">{copy.outside}</span>}
        </p>
        <h3 className="ccx-name" id={headingId} ref={headingRef} tabIndex={-1}>
          {h.label}
        </h3>
        {packing && <PackingGauge holding={h} lang={lang} now={now} />}
        <dl className="ccx-fields">
          <Field name={copy.kind}>{h.kind}</Field>
          <Field name={copy.location}>{h.location}</Field>
          <Field name={copy.record}>
            <code>{h.serial ?? h.id}</code>
          </Field>
          <Field name={copy.revision}>
            <code>{h.revisionLabel ?? h.version}</code>
          </Field>
          {(packing || h.since !== undefined) && (
            <Field name={packing ? copy.started : copy.since}>
              <Stamp at={h.since} lang={lang} />
            </Field>
          )}
          {(packing || h.due !== undefined) && (
            <Field name={packing ? copy.sealDue : copy.due}>
              {h.due == null ? <Stamp at={h.due} lang={lang} /> : <DueTime at={h.due} lang={lang} seconds={false} />}
            </Field>
          )}
          {h.restrictedUntil !== undefined && (
            <Field name={copy.restricted}>
              <Stamp at={h.restrictedUntil} lang={lang} />
            </Field>
          )}
          {h.maker && (
            <Field name={makerField[lang]} wide>
              {makerLine(h.maker, lang)}
            </Field>
          )}
          {h.receipt === undefined && h.phase === 'sealed' && (
            <Field name={copy.receipt} wide>
              <span className="ccx-void">{copy.unrecorded}</span>
            </Field>
          )}
          {h.receipt !== undefined && (
            <Field name={copy.receipt} wide>
              <code>{h.receipt}</code>
              {h.phase === 'released' && <span className="ccx-void"> · {copy.destroyed}</span>}
            </Field>
          )}
          {h.note !== undefined && h.note !== '' && (
            <Field name={copy.note} wide>
              {h.note}
            </Field>
          )}
        </dl>
      </div>
      <div className="ccx-caution">
        <h4>{copy.cautionLabel}</h4>
        <ul>
          {copy.caution[h.phase].map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      {children}
    </article>
  );
}

export interface CommandDockProps extends ViewProps {
  locked: boolean;
  onOpen: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
}

/** Step one: opens the terms and never submits. */
export function CommandDock({ holding, lang, now, locked, onOpen, buttonRef }: CommandDockProps) {
  const copy = COPY[lang];
  const action = commandFor(holding, now);
  if (!action) {
    const reason = isArchive(holding.phase)
      ? copy.archived
      : holding.phase === 'available'
        ? copy.notYet
        : copy.noOrder;
    return <p className="ccx-dock ccx-inert">{reason}</p>;
  }
  return (
    <div className="ccx-dock">
      <p className="ccx-step">{copy.stepOne}</p>
      <button
        type="button"
        className="ccx-button ccx-primary"
        ref={buttonRef}
        aria-disabled={locked}
        onClick={() => {
          if (!locked) onOpen();
        }}
      >
        {copy.open[action]}
      </button>
    </div>
  );
}

export interface ReviewSheetProps {
  holding: Holding;
  action: Action;
  lang: Lang;
  uid: string;
  locked: boolean;
  pending: boolean;
  onBack: () => void;
  onSubmit: (recipientId?: string) => void;
  now?: number;
  headingRef?: Ref<HTMLHeadingElement>;
}

/** Step two: names the subject, shows the terms, and holds the only submitting button. */
export function ReviewSheet({
  holding,
  action,
  lang,
  uid,
  locked,
  pending,
  onBack,
  onSubmit,
  headingRef,
  now = 0,
}: ReviewSheetProps) {
  const copy = COPY[lang];
  const terms =
    action === 'pack' && holding.maker
      ? [...makerTerms(holding.maker, lang), ...copy.terms.pack, formerReceipt[lang]]
      : copy.terms[action];
  const sheet = useRef<HTMLElement>(null);
  const [recipient, choose] = useState('');
  const target =
    holding.transfer && action === 'release'
      ? { ...holding.transfer, value: recipient, nowMs: humanTime(now) }
      : null;
  const destination = target ? settleDestination(target) : undefined;
  const prevent = locked || destination === '';
  useEffect(() => {
    if (recipient && destination === '') choose('');
  }, [recipient, destination]);
  // Native listener: it runs before a modal's own bubbling listener, wherever that one is attached.
  useEffect(() => {
    const node = sheet.current;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      onBack();
    };
    node?.addEventListener('keydown', onKeyDown);
    return () => node?.removeEventListener('keydown', onKeyDown);
  }, [onBack]);
  return (
    <section className="ccx-dock ccx-review" ref={sheet} aria-labelledby={`${uid}-review`}>
      <p className="ccx-step">{copy.stepTwo}</p>
      <h4 className="ccx-review-title" id={`${uid}-review`} ref={headingRef} tabIndex={-1}>
        {copy.heading[action]} <strong>{holding.label}</strong>
      </h4>
      <p className="ccx-review-place">
        {holding.location} · {copy.revision} <code>{holding.revisionLabel ?? holding.version}</code>
      </p>
      {target && <ReleaseDestination {...target} busy={locked} lang={lang} onChange={choose} />}
      <ul className="ccx-terms" id={`${uid}-terms`}>
        {terms.map((term) => (
          <li key={term}>{term}</li>
        ))}
      </ul>
      <p className="ccx-sim-order">
        <Lamp phase="sim" />
        {copy.simOrder}
      </p>
      <div className="ccx-actions">
        <button type="button" className="ccx-button" onClick={onBack}>
          {copy.back}
        </button>
        <button
          type="button"
          className="ccx-button ccx-primary"
          aria-disabled={prevent}
          aria-describedby={`${uid}-terms`}
          onClick={(event) => {
            event.currentTarget.focus(); // Safari does not focus clicked buttons.
            if (!prevent) onSubmit(destination);
          }}
        >
          {pending ? copy.sending : copy.confirm[action]}
        </button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ panel */

export function CustodyCounter({
  lang,
  records,
  busy,
  onConfirm,
  now,
  initial,
  renderStage,
}: CustodyCounterProps) {
  const copy = COPY[lang];
  const uid = useId();
  const desk: Desk = { records, busy, now };
  const [stored, dispatch] = useReducer(reduce, INITIAL_STATE, (state) => {
    const first = initial ? findHolding(records, initial) : renderStage ? records[0] : undefined;
    return first
      ? {
          ...state,
          selected: { id: first.id, label: first.label },
          limit: Math.max(PAGE, records.indexOf(first) + 1),
        }
      : state;
  });
  // Derived during render, so an outdated review is never painted; stored just below.
  const state = reconcile(stored, desk);
  const pending = isPending(state);
  const locked = busy || pending;

  const gate = useRef(false);
  const held = useRef(false);
  const returning = useRef(false);
  const hadReview = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const reviewRef = useRef<HTMLHeadingElement>(null);
  const commandRef = useRef<HTMLButtonElement>(null);

  useBridgeLayout(() => {
    if (state !== stored) dispatch({ type: 'sync', desk: { records, busy, now } });
    if (!pending) gate.current = false;
  });

  // Moves focus only when a review opens or closes, or when the focused control was removed.
  useBridgeLayout(() => {
    const opened = state.review !== null && !hadReview.current;
    const active = document.activeElement;
    const lost = held.current && (active === null || active === document.body);
    if (opened) reviewRef.current?.focus();
    else if (returning.current) (commandRef.current ?? headingRef.current ?? searchRef.current)?.focus();
    else if (lost) (headingRef.current ?? searchRef.current)?.focus();
    hadReview.current = state.review !== null;
    returning.current = false;
  });

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    // Without a next target, an element that is still active means the window itself lost focus.
    const left =
      next === null ? document.activeElement !== event.target : !event.currentTarget.contains(next);
    if (left) held.current = false;
  };
  const filter = (query: string, drawer: Drawer) => dispatch({ type: 'filter', query, drawer });
  const goBack = () => {
    returning.current = true;
    dispatch({ type: 'back' });
  };

  const hits = filterHoldings(records, state.query, state.drawer, lang);
  const holding = state.selected ? findHolding(records, state.selected.id) : undefined;
  const message = messageFor(state, busy, lang);
  const expanded = state.limit >= hits.length;

  return (
    <div
      className="ccx-root"
      lang={lang}
      onFocus={() => {
        held.current = true;
      }}
      onBlur={onBlur}
    >
      <section className="ccx-case" aria-labelledby={`${uid}-title`} aria-busy={locked}>
        <header className="ccx-plate">
          <div>
            <p className="ccx-office">{copy.office}</p>
            <h2 className="ccx-title" id={`${uid}-title`}>
              {copy.title}
            </h2>
          </div>
          <div className="ccx-legend">
            <p className="ccx-sim">
              <Lamp phase="sim" />
              <strong>{copy.sim}</strong>
              <span>{copy.simNote}</span>
            </p>
            <p className="ccx-clock">
              {copy.clock} <Stamp at={now} lang={lang} />
            </p>
          </div>
        </header>
        <div className="ccx-body">
          <div className="ccx-index">
            <label className="ccx-label" htmlFor={`${uid}-search`}>
              {copy.search}
            </label>
            <input
              className="ccx-search"
              id={`${uid}-search`}
              ref={searchRef}
              type="search"
              autoComplete="off"
              spellCheck={false}
              placeholder={copy.searchHint}
              value={state.query}
              onChange={(event) => filter(event.target.value, state.drawer)}
            />
            <div className="ccx-drawers" role="group" aria-label={copy.drawersLabel}>
              {DRAWERS.filter((drawer) => !renderStage || drawer !== 'archive').map((drawer) => (
                <button
                  key={drawer}
                  type="button"
                  className="ccx-drawer"
                  aria-pressed={state.drawer === drawer}
                  onClick={() => {
                    if (state.drawer !== drawer) filter(state.query, drawer);
                  }}
                >
                  <span>{copy.drawers[drawer]}</span>{' '}
                  <span className="ccx-tally">{records.filter((h) => inDrawer(h, drawer)).length}</span>
                </button>
              ))}
            </div>
            <p className="ccx-count" aria-live="polite">
              {copy.count(hits.length)}
            </p>
            {records.length === 0 && (
              <div className="ccx-empty">
                <p>{copy.noData}</p>
                <p className="ccx-void">{copy.noDataHint}</p>
              </div>
            )}
            {records.length > 0 && hits.length === 0 && (
              <div className="ccx-empty">
                <p>{copy.noHits}</p>
                <button
                  type="button"
                  className="ccx-button"
                  onClick={() => {
                    searchRef.current?.focus();
                    filter('', 'all');
                  }}
                >
                  {copy.reset}
                </button>
              </div>
            )}
            {hits.length > 0 && (
              <fieldset className="ccx-list">
                <legend className="ccx-hidden">{copy.list}</legend>
                <ul>
                  {hits.slice(0, state.limit).map((h) => (
                    <li key={h.id} className={isArchive(h.phase) ? 'ccx-row ccx-archived' : 'ccx-row'}>
                      <label className="ccx-key">
                        <input
                          className="ccx-pick"
                          type="radio"
                          name={`${uid}-record`}
                          checked={state.selected?.id === h.id}
                          onChange={() => dispatch({ type: 'select', id: h.id, label: h.label })}
                        />
                        <span className="ccx-face">
                          <Lamp phase={h.phase} />
                          <span className="ccx-row-text">
                            <strong>{h.label}</strong>{' '}
                            <span>
                              {h.kind} · {h.location}
                            </span>
                          </span>{' '}
                          <span className="ccx-row-state">{copy.phases[h.phase]}</span>
                        </span>
                      </label>
                      {state.selected?.id === h.id && (
                        <button
                          type="button"
                          className="ccx-button ccx-goto"
                          onClick={() => headingRef.current?.focus()}
                        >
                          {copy.goTo}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}
            {hits.length > PAGE && (
              <button
                type="button"
                className="ccx-button ccx-more"
                onClick={() => dispatch({ type: 'limit', value: expanded ? PAGE : state.limit + PAGE })}
              >
                {expanded ? copy.fewer : copy.more}
              </button>
            )}
          </div>
          <div className="ccx-pane">
            <div className="ccx-wire" role="status">
              {message && <p className={`ccx-message ccx-${message.tone}`}>{message.text}</p>}
            </div>
            {!holding && <p className="ccx-idle">{copy.idle}</p>}
            {holding && (
              <RecordSheet
                holding={holding}
                lang={lang}
                now={now}
                headingId={`${uid}-sheet`}
                headingRef={headingRef}
                outside={!hits.includes(holding)}
              >
                {!state.review && renderStage?.(holding)}
                {state.review ? (
                  <ReviewSheet
                    key={holding.version}
                    now={now}
                    holding={holding}
                    action={state.review.ticket.action}
                    lang={lang}
                    uid={uid}
                    headingRef={reviewRef}
                    locked={!canSubmit(state, desk)}
                    pending={pending}
                    onBack={goBack}
                    onSubmit={(recipientId) =>
                      submitReview(
                        gate,
                        state,
                        desk,
                        (ticket) => onConfirm(recipientId ? { ...ticket, recipientId } : ticket),
                        dispatch,
                      )
                    }
                  />
                ) : (
                  <CommandDock
                    holding={holding}
                    lang={lang}
                    now={now}
                    locked={locked}
                    buttonRef={commandRef}
                    onOpen={() => dispatch({ type: 'open', desk })}
                  />
                )}
              </RecordSheet>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
