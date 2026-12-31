/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { sentence, type Told } from '../i18n/notices';
import { Switch } from '../components/Hardware';
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, Package, Plus, RefreshCw, Route, Shield, X } from 'lucide-react';
import './convoy.css';

export type Location = { id: string; name: string; x: number; y: number };

export type ConvoyPlan =
  | { kind: 'patrol'; points: Location[]; days: number; engage: 'hold' | 'retaliate' | 'unknown' | 'all' }
  | { kind: 'escort'; leader: string; retaliate: boolean }
  | {
      kind: 'support';
      leader: string;
      resource: string;
      limit: number;
      floor: number;
      days: number;
    };

export type Language = 'en' | 'fr';
export type NamedRecord = { id: string; name: string; display?: string };
export type CargoRecord = NamedRecord & { amount: number };

export type ConvoyDeskProps = {
  language: Language;
  ship: Location;
  ports: readonly Location[];
  leaders: readonly NamedRecord[];
  cargo: readonly CargoRecord[];
  busy: boolean;
  error?: string;
  wingMode?: 'escort' | 'support';
  onReview: (order: ConvoyPlan) => void;
  onCancel: () => void;
};

type Mode = ConvoyPlan['kind'];
type Posture = Extract<ConvoyPlan, { kind: 'patrol' }>['engage'];

/** Numbers stay as typed text, and selections keep the record the player actually saw. */
export type Draft = {
  mode: Mode;
  points: Location[];
  patrolDays: string;
  engage: Posture;
  leader: NamedRecord | null;
  retaliate: boolean;
  resource: NamedRecord | null;
  limit: string;
  floor: string;
  supportDays: string;
};

export type LiveRecords = {
  ports: readonly Location[];
  leaders: readonly NamedRecord[];
  cargo: readonly CargoRecord[];
};

export type StaleCode = 'gone' | 'renamed' | 'moved' | 'changed';
export type ProblemCode = 'tooFew' | 'tooMany' | 'duplicate' | 'missing' | 'days' | 'limit' | 'floor';
export type IssueField =
  | 'points'
  | 'patrolDays'
  | 'leader'
  | 'resource'
  | 'limit'
  | 'floor'
  | 'supportDays';
export type Issue = { field: IssueField; code: StaleCode | ProblemCode; index?: number };
export type Composition = { ok: true; plan: ConvoyPlan } | { ok: false; issues: Issue[] };

export const MIN_POINTS = 2;
export const MAX_POINTS = 6;
export const MAX_DAYS = 365;

export const EMPTY_DRAFT: Draft = {
  mode: 'patrol',
  points: [],
  patrolDays: '1',
  engage: 'hold',
  leader: null,
  retaliate: false,
  resource: null,
  limit: '',
  floor: '0',
  supportDays: '1',
};

/* ---------- Pure logic ---------- */

export function legDistance(from: Location, to: Location): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

export function parseDays(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const days = Number(trimmed);
  return days >= 1 && days <= MAX_DAYS ? days : null;
}

/**
 * Nonnegative amount with at most three decimals. The comma is a decimal mark in
 * French only: reading an English "1,000" as 1 would silently change the order.
 */
export function parseDecimal(text: string, language: Language): number | null {
  const pattern = language === 'fr' ? /^\d{1,12}(?:[.,]\d{1,3})?$/ : /^\d{1,12}(?:\.\d{1,3})?$/;
  const trimmed = text.trim();
  return pattern.test(trimmed) ? Number(trimmed.replace(',', '.')) : null;
}

/** Whole thousandths, rounded down so stock is never overstated. */
function toThousandths(value: number): number {
  return Number.isFinite(value) ? Math.floor(value * 1000 + 1e-6) : 0;
}

/** What one transfer would move with the stock aboard now. */
export function transferNow(amount: number, limit: number, floor: number): number {
  const spare = toThousandths(amount) - toThousandths(floor);
  return Math.max(0, Math.min(toThousandths(limit), spare)) / 1000;
}

export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  if (from < 0 || to < 0 || from >= next.length || to >= next.length) return next;
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function recordStatus(
  saved: NamedRecord,
  current: NamedRecord | undefined,
): 'current' | 'gone' | 'renamed' {
  if (!current) return 'gone';
  return saved.name === current.name ? 'current' : 'renamed';
}

export function pointStatus(saved: Location, current: Location | undefined): 'current' | StaleCode {
  if (!current) return 'gone';
  const moved = saved.x !== current.x || saved.y !== current.y;
  const renamed = saved.name !== current.name;
  if (moved && renamed) return 'changed';
  if (moved) return 'moved';
  return renamed ? 'renamed' : 'current';
}

/** Removes records that can never be ordered, so the lists and the validation agree. */
export function usableRecords(ship: Location, records: LiveRecords): LiveRecords {
  return {
    ports: records.ports.filter((port) => Number.isFinite(port.x) && Number.isFinite(port.y)),
    leaders: records.leaders.filter((leader) => leader.id !== ship.id),
    cargo: records.cargo.filter((item) => toThousandths(item.amount) > 0),
  };
}

function byId<T extends { id: string }>(records: readonly T[], id: string): T | undefined {
  return records.find((record) => record.id === id);
}

function selectionIssue(
  field: 'leader' | 'resource',
  saved: NamedRecord | null,
  records: readonly NamedRecord[],
): Issue | null {
  if (!saved) return { field, code: 'missing' };
  const status = recordStatus(saved, byId(records, saved.id));
  return status === 'current' ? null : { field, code: status };
}

/** Builds the order to review, or lists every problem in reading order. */
export function composeOrder(draft: Draft, live: LiveRecords, language: Language): Composition {
  const issues: Issue[] = [];

  if (draft.mode === 'patrol') {
    const { points } = draft;
    if (points.length < MIN_POINTS) issues.push({ field: 'points', code: 'tooFew' });
    if (points.length > MAX_POINTS) issues.push({ field: 'points', code: 'tooMany' });
    if (new Set(points.map((point) => point.id)).size !== points.length) {
      issues.push({ field: 'points', code: 'duplicate' });
    }
    points.forEach((point, index) => {
      const status = pointStatus(point, byId(live.ports, point.id));
      if (status !== 'current') issues.push({ field: 'points', code: status, index });
    });
    const days = parseDays(draft.patrolDays);
    if (days === null) issues.push({ field: 'patrolDays', code: 'days' });
    if (days === null || issues.length > 0) return { ok: false, issues };
    return {
      ok: true,
      plan: {
        kind: 'patrol',
        points: points.map(({ id, name, x, y }) => ({ id, name, x, y })),
        days,
        engage: draft.engage,
      },
    };
  }

  const { leader, resource } = draft;
  const leaderIssue = selectionIssue('leader', leader, live.leaders);
  if (leaderIssue) issues.push(leaderIssue);

  if (draft.mode === 'escort') {
    if (!leader || issues.length > 0) return { ok: false, issues };
    return { ok: true, plan: { kind: 'escort', leader: leader.id, retaliate: draft.retaliate } };
  }

  const resourceIssue = selectionIssue('resource', resource, live.cargo);
  if (resourceIssue) issues.push(resourceIssue);
  const limit = parseDecimal(draft.limit, language);
  if (limit === null || limit <= 0) issues.push({ field: 'limit', code: 'limit' });
  const floor = parseDecimal(draft.floor, language);
  if (floor === null) issues.push({ field: 'floor', code: 'floor' });
  const days = parseDays(draft.supportDays);
  if (days === null) issues.push({ field: 'supportDays', code: 'days' });
  if (!leader || !resource || limit === null || floor === null || days === null || issues.length > 0) {
    return { ok: false, issues };
  }
  return {
    ok: true,
    plan: { kind: 'support', leader: leader.id, resource: resource.id, limit, floor, days },
  };
}

function isStale(code: Issue['code']): code is StaleCode {
  return code === 'gone' || code === 'renamed' || code === 'moved' || code === 'changed';
}

/* ---------- Copy ---------- */

const EN = {
  title: 'Convoy desk',
  ship: 'Ship',
  states: {
    ready: 'Ready to review',
    incomplete: 'Incomplete',
    changed: 'Records changed',
    busy: 'Working',
  },
  order: 'Order',
  modes: { patrol: 'Patrol', escort: 'Escort', support: 'Support' },
  modeNotes: {
    patrol: 'Visits two to six points in a loop.',
    escort: 'Pays for an independent intercept at the agreed interval.',
    support: 'Transfers compatible fuel up to the receiver’s free capacity.',
  },
  route: 'Route',
  approach: (name: string, distance: string) => `From the ship to ${name}: ${distance} units`,
  leg: (name: string, distance: string) => `Next, ${name}: ${distance} units`,
  returnLeg: (name: string, distance: string) => `Back to ${name}: ${distance} units`,
  legUnknown: 'Distance unavailable until the route is corrected',
  loop: (distance: string) => `Full loop: ${distance} units`,
  addPoint: 'Approved point',
  choosePoint: 'Choose a point',
  add: 'Add',
  routeFull: 'The route has the maximum of six points.',
  noPorts: 'No approved points are available.',
  allUsed: 'Every approved point is on the route.',
  moveUp: (name: string) => `Move ${name} earlier`,
  moveDown: (name: string) => `Move ${name} later`,
  remove: (name: string) => `Remove ${name}`,
  accept: 'Use current details',
  acceptFor: (name: string) => `Use current details for ${name}`,
  added: (name: string, place: number) => `${name} added as point ${place}.`,
  moved: (name: string, place: number, total: number) => `${name} is now point ${place} of ${total}.`,
  removed: (name: string) => `${name} removed.`,
  stay: 'Stay at each point (game days)',
  posture: 'Response to contacts',
  postures: {
    hold: 'Hold fire',
    retaliate: 'Return fire',
    unknown: 'Fire on unknowns',
    all: 'Fire on all',
  },
  postureNotes: {
    hold: 'Does not fire, even if attacked.',
    retaliate: 'Fires only after being attacked.',
    unknown: 'May fire first on unidentified contacts.',
    all: 'May fire first on every contact.',
  },
  leader: 'Lead ship',
  chooseLeader: 'Choose a lead ship',
  noLeaders: 'No eligible lead ship is available.',
  returnFire: 'Return fire if attacked',
  returnFireNote: 'When off, this ship holds fire.',
  resource: 'Active propellant',
  chooseResource: 'Choose fuel',
  noCargo: 'No usable fuel in the active tank.',
  stock: (name: string, amount: string) => `${name} (${amount} aboard)`,
  limit: 'Most per transfer (u)',
  floor: 'Keep aboard (u)',
  interval: 'Interval (game days)',
  supportTerms: (cargo: string, leader: string, limit: string, floor: string, days: number) =>
    `${cargo} for ${leader}: up to ${limit} ${days === 1 ? 'every game day' : `every ${days} game days`}. ` +
    `The offer never takes this ship below ${floor}.`,
  supportNow: (amount: string) => `The most available before flight is ${amount}.`,
  supportNone: 'With the stock aboard now, nothing would be transferred.',
  unavailable: (name: string) => `${name} (unavailable)`,
  stale: {
    gone: (name: string) => `${name} is no longer available.`,
    renamed: (name: string, now: string) => `${name} is now called ${now}.`,
    moved: (name: string) => `${name} has moved since you chose it.`,
    changed: (name: string, now: string) => `${name} is now called ${now} and has moved.`,
  },
  problems: {
    tooFew: 'Add at least two points.',
    tooMany: 'Keep six points at most.',
    duplicate: 'Use each point only once.',
    missing: 'Make a selection.',
    days: 'Enter a whole number from 1 to 365.',
    limit: 'Enter an amount above 0, with up to 3 decimals.',
    floor: 'Enter 0 or more, with up to 3 decimals.',
  },
  corrections: (count: number) =>
    count === 1 ? '1 correction needed above.' : `${count} corrections needed above.`,
  nextStep: 'Nothing is signed here. You confirm the order after the review.',
  cancel: 'Cancel',
  review: 'Prepare review',
};

type Copy = typeof EN;

const FR: Copy = {
  title: 'Pupitre de convoi',
  ship: 'Vaisseau',
  states: {
    ready: 'Prêt à relire',
    incomplete: 'Incomplet',
    changed: 'Données modifiées',
    busy: 'En cours',
  },
  order: 'Ordre',
  modes: { patrol: 'Patrouille', escort: 'Escorte', support: 'Soutien' },
  modeNotes: {
    patrol: 'Visite deux à six points en boucle.',
    escort: 'Reste avec un vaisseau de tête.',
    support: 'Transfère du carburant compatible dans la limite de la place disponible.',
  },
  route: 'Itinéraire',
  approach: (name, distance) => `Du vaisseau à ${name}\u00a0: ${distance} unités`,
  leg: (name, distance) => `Ensuite, ${name}\u00a0: ${distance} unités`,
  returnLeg: (name, distance) => `Retour à ${name}\u00a0: ${distance} unités`,
  legUnknown: 'Distance indisponible tant que l’itinéraire n’est pas corrigé',
  loop: (distance) => `Boucle complète\u00a0: ${distance} unités`,
  addPoint: 'Point autorisé',
  choosePoint: 'Choisir un point',
  add: 'Ajouter',
  routeFull: 'L’itinéraire compte déjà six points, le maximum.',
  noPorts: 'Aucun point autorisé n’est disponible.',
  allUsed: 'Tous les points autorisés sont dans l’itinéraire.',
  moveUp: (name) => `Avancer ${name} dans l’ordre`,
  moveDown: (name) => `Reculer ${name} dans l’ordre`,
  remove: (name) => `Retirer ${name}`,
  accept: 'Utiliser les données actuelles',
  acceptFor: (name) => `Utiliser les données actuelles pour ${name}`,
  added: (name, place) => `${name}\u00a0: ajouté en position ${place}.`,
  moved: (name, place, total) => `${name}\u00a0: position ${place} sur ${total}.`,
  removed: (name) => `${name}\u00a0: retiré.`,
  stay: 'Séjour à chaque point (jours de jeu)',
  posture: 'Réaction aux contacts',
  postures: {
    hold: 'Ne pas tirer',
    retaliate: 'Riposter',
    unknown: 'Tirer sur les inconnus',
    all: 'Tirer sur tous',
  },
  postureNotes: {
    hold: 'Ne tire pas, même en cas d’attaque.',
    retaliate: 'Tire seulement après avoir été attaqué.',
    unknown: 'Peut tirer en premier sur les contacts non identifiés.',
    all: 'Peut tirer en premier sur tous les contacts.',
  },
  leader: 'Vaisseau de tête',
  chooseLeader: 'Choisir un vaisseau de tête',
  noLeaders: 'Aucun vaisseau de tête admissible n’est disponible.',
  returnFire: 'Riposter en cas d’attaque',
  returnFireNote: 'Si cette option est désactivée, le vaisseau ne tire pas.',
  resource: 'Carburant actif',
  chooseResource: 'Choisir le carburant',
  noCargo: 'Le réservoir actif est vide.',
  stock: (name, amount) => `${name} (${amount} à bord)`,
  limit: 'Maximum par transfert (u)',
  floor: 'À garder à bord (u)',
  interval: 'Intervalle (jours de jeu)',
  supportTerms: (cargo, leader, limit, floor, days) =>
    `${cargo} pour ${leader}\u00a0: jusqu’à ${limit} ${days === 1 ? 'chaque jour de jeu' : `tous les ${days} jours de jeu`}. ` +
    `L’offre ne fait jamais descendre ce vaisseau sous ${floor}.`,
  supportNow: (amount) => `Avant le vol, le réservoir permet de céder au plus ${amount} u.`,
  supportNone: 'Avec le stock actuel, rien ne serait transféré.',
  unavailable: (name) => `${name} (indisponible)`,
  stale: {
    gone: (name) => `${name} n’est plus disponible.`,
    renamed: (name, now) => `${name} s’appelle désormais ${now}.`,
    moved: (name) => `${name} a changé de position depuis votre choix.`,
    changed: (name, now) => `${name} s’appelle désormais ${now} et a changé de position.`,
  },
  problems: {
    tooFew: 'Ajoutez au moins deux points.',
    tooMany: 'Gardez six points au plus.',
    duplicate: 'Utilisez chaque point une seule fois.',
    missing: 'Faites un choix.',
    days: 'Saisissez un nombre entier de 1 à 365.',
    limit: 'Saisissez une quantité supérieure à 0, avec 3 décimales au plus.',
    floor: 'Saisissez 0 ou plus, avec 3 décimales au plus.',
  },
  corrections: (count) =>
    count < 2 ? `${count} correction à faire ci-dessus.` : `${count} corrections à faire ci-dessus.`,
  nextStep: 'Rien n’est signé ici. Vous confirmez l’ordre après la relecture.',
  cancel: 'Annuler',
  review: 'Préparer la relecture',
};

/* ---------- Controls ---------- */

function Choices<T extends string>(props: {
  id: string;
  legend: string;
  value: T;
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  note: string;
  columns: 2 | 3;
  onChange: (value: T) => void;
}) {
  const noteId = `${props.id}-note`;
  return (
    <fieldset className="cd-group">
      <legend>{props.legend}</legend>
      <div className="cd-keys" data-columns={props.columns}>
        {props.options.map((option) => (
          <label key={option.value} className="cd-key">
            <input
              type="radio"
              name={props.id}
              value={option.value}
              checked={option.value === props.value}
              aria-describedby={option.value === props.value ? noteId : undefined}
              onChange={() => props.onChange(option.value)}
            />
            <span className="cd-key-face">
              {option.icon}
              {option.label}
            </span>
          </label>
        ))}
      </div>
      <p id={noteId} className="cd-note">
        {props.note}
      </p>
    </fieldset>
  );
}

function NumberField(props: {
  id: string;
  label: string;
  value: string;
  inputMode: 'numeric' | 'decimal';
  error: string | null;
  onChange: (value: string) => void;
}) {
  const errorId = `${props.id}-error`;
  return (
    <div className="cd-field">
      <label htmlFor={props.id}>{props.label}</label>
      <input
        id={props.id}
        type="text"
        inputMode={props.inputMode}
        autoComplete="off"
        value={props.value}
        aria-invalid={props.error !== null}
        aria-describedby={props.error ? errorId : undefined}
        onChange={(event) => props.onChange(event.currentTarget.value)}
      />
      {props.error && (
        <p id={errorId} className="cd-error">
          {props.error}
        </p>
      )}
    </div>
  );
}

function RecordSelect(props: {
  id: string;
  copy: Copy;
  label: string;
  placeholder: string;
  emptyText: string;
  saved: NamedRecord | null;
  options: readonly (NamedRecord & { text: string })[];
  problem: string | null;
  onSelect: (record: NamedRecord | null) => void;
}) {
  const { id, copy, saved, options, onSelect } = props;
  const current = saved ? byId(options, saved.id) : undefined;
  const status = saved ? recordStatus(saved, current) : 'current';
  const error =
    saved && status !== 'current' ? copy.stale[status](saved.name, current?.name ?? '') : props.problem;
  const errorId = `${id}-error`;
  const choose = (record: NamedRecord | undefined) =>
    onSelect(record ? { id: record.id, name: record.name } : null);
  return (
    <div className="cd-field">
      <label htmlFor={id}>{props.label}</label>
      <select
        id={id}
        value={saved?.id ?? ''}
        aria-invalid={error !== null}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => choose(byId(options, event.currentTarget.value))}
      >
        <option value="">{props.placeholder}</option>
        {saved && !current && (
          <option value={saved.id} disabled>
            {copy.unavailable(saved.name)}
          </option>
        )}
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.text}
          </option>
        ))}
      </select>
      {options.length === 0 && <p className="cd-note">{props.emptyText}</p>}
      {error && (
        <p id={errorId} className="cd-error">
          {error}
        </p>
      )}
      {current && status === 'renamed' && (
        <button type="button" className="cd-button cd-accept" onClick={() => choose(current)}>
          <RefreshCw size={14} aria-hidden="true" />
          {copy.accept}
        </button>
      )}
    </div>
  );
}

/* ---------- Desk ---------- */

type ConvoySpeech = Pick<Copy, 'added' | 'moved' | 'removed'>;

/** Exposed for tests and restored drafts. Applications should normally mount ConvoyDesk. */
export function ConvoyForm(props: ConvoyDeskProps & { initial: Draft }) {
  const { language, ship, busy, error, onReview, onCancel } = props;
  const copy = language === 'fr' ? FR : EN;
  const uid = useId();
  const at = (part: string) => `${uid}-${part}`;
  const [draft, setDraft] = useState<Draft>(props.initial);
  const [pick, setPick] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<Told<ConvoySpeech> | null>(null);
  const pendingFocus = useRef<string | null>(null);

  // Rows move, vanish and change buttons, so focus is placed once the new layout exists.
  useEffect(() => {
    const target = pendingFocus.current;
    if (target === null) return;
    pendingFocus.current = null;
    document.getElementById(target)?.focus();
  });

  const live = usableRecords(ship, props);
  const result = composeOrder(draft, live, language);
  const issues: readonly Issue[] = result.ok ? [] : result.issues;
  const hasStale = issues.some((issue) => isStale(issue.code));
  const state = busy ? 'busy' : result.ok ? 'ready' : hasStale ? 'changed' : 'incomplete';

  const locale = language === 'fr' ? 'fr-FR' : 'en-GB';
  const number = (value: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(value);
  const distance = (value: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);

  const patch = (change: Partial<Draft>) => setDraft((previous) => ({ ...previous, ...change }));
  /** Input problems wait for a review attempt. Changed records are explained by their own control. */
  const problem = (field: IssueField): string | null => {
    if (attempt === 0) return null;
    for (const { field: owner, code } of issues) {
      if (owner === field && !isStale(code)) return copy.problems[code];
    }
    return null;
  };

  const { points } = draft;
  const statuses = points.map((point) => pointStatus(point, byId(live.ports, point.id)));
  const routeCurrent = statuses.every((status) => status === 'current');
  const available = live.ports.filter((port) => !byId(points, port.id));
  const candidate = byId(available, pick);
  const first = points[0];
  const loopLength = points.reduce((total, point, index) => {
    const next = points[(index + 1) % points.length];
    return next ? total + legDistance(point, next) : total;
  }, 0);

  const addPoint = () => {
    if (!candidate || points.length >= MAX_POINTS) return;
    const { id, name, x, y } = candidate;
    patch({ points: [...points, { id, name, x, y }] });
    setPick('');
    setNotice({ key: 'added', args: [name, points.length + 1] });
    const canContinue = points.length + 1 < MAX_POINTS && available.length > 1;
    pendingFocus.current = at(canContinue ? 'add' : 'points');
  };

  const shiftPoint = (index: number, step: -1 | 1) => {
    const target = index + step;
    const point = points[index];
    if (!point || target < 0 || target >= points.length) return;
    patch({ points: moveItem(points, index, target) });
    setNotice({ key: 'moved', args: [point.name, target + 1, points.length] });
    pendingFocus.current = at(`${step < 0 ? 'up' : 'down'}-${target}`);
  };

  const removePoint = (index: number) => {
    const point = points[index];
    if (!point) return;
    patch({ points: points.filter((_, position) => position !== index) });
    setNotice({ key: 'removed', args: [point.name] });
    pendingFocus.current = at(
      points.length > 1 ? `remove-${Math.min(index, points.length - 2)}` : 'points',
    );
  };

  const acceptPoint = (index: number, current: Location) => {
    const { id, name, x, y } = current;
    patch({ points: points.map((point, position) => (position === index ? { id, name, x, y } : point)) });
    pendingFocus.current = at(`up-${index}`);
  };

  const review = () => {
    if (busy) return;
    if (result.ok) {
      // Keeps focus on a control that stays enabled if the parent now sets busy.
      document.getElementById(at('review'))?.focus();
      onReview(result.plan);
      return;
    }
    setAttempt((count) => count + 1);
    const issue = result.issues[0];
    if (!issue) return;
    pendingFocus.current =
      issue.index === undefined
        ? at(issue.field)
        : at(`${issue.code === 'gone' ? 'remove' : 'accept'}-${issue.index}`);
  };

  const modeOptions: readonly { value: Mode; label: string; icon: ReactNode }[] = [
    { value: 'patrol', label: copy.modes.patrol, icon: <Route size={16} aria-hidden="true" /> },
    { value: 'escort', label: copy.modes.escort, icon: <Shield size={16} aria-hidden="true" /> },
    { value: 'support', label: copy.modes.support, icon: <Package size={16} aria-hidden="true" /> },
  ];
  const postures: readonly Posture[] = ['hold', 'retaliate', 'unknown', 'all'];
  const pointsProblem = problem('points');

  const patrol = (
    <>
      <fieldset
        id={at('points')}
        className="cd-group"
        tabIndex={-1}
        aria-describedby={pointsProblem ? at('points-error') : undefined}
      >
        <legend>{copy.route}</legend>
        {first && statuses[0] === 'current' && (
          <p className="cd-leg">{copy.approach(first.name, distance(legDistance(ship, first)))}</p>
        )}
        {points.length > 0 && (
          <ol className="cd-route">
            {points.map((point, index) => {
              const status = statuses[index] ?? 'gone';
              const current = byId(live.ports, point.id);
              const last = index === points.length - 1;
              const next = points[last ? 0 : index + 1];
              const measured = status === 'current' && statuses[last ? 0 : index + 1] === 'current';
              const errorId = at(`point-${index}-error`);
              return (
                <li key={point.id} data-stale={status !== 'current'}>
                  <span className="cd-place" aria-hidden="true">
                    {index + 1}
                  </span>
                  <div className="cd-stop">
                    <strong>{point.name}</strong>
                    {next && points.length > 1 && (
                      <span className="cd-leg">
                        {measured
                          ? (last ? copy.returnLeg : copy.leg)(
                              next.name,
                              distance(legDistance(point, next)),
                            )
                          : copy.legUnknown}
                      </span>
                    )}
                  </div>
                  <div className="cd-tools">
                    <button
                      type="button"
                      id={at(`up-${index}`)}
                      className="cd-button cd-icon"
                      aria-label={copy.moveUp(point.name)}
                      aria-disabled={index === 0}
                      onClick={() => shiftPoint(index, -1)}
                    >
                      <ArrowUp size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      id={at(`down-${index}`)}
                      className="cd-button cd-icon"
                      aria-label={copy.moveDown(point.name)}
                      aria-disabled={last}
                      onClick={() => shiftPoint(index, 1)}
                    >
                      <ArrowDown size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      id={at(`remove-${index}`)}
                      className="cd-button cd-icon"
                      aria-label={copy.remove(point.name)}
                      aria-describedby={status === 'current' ? undefined : errorId}
                      onClick={() => removePoint(index)}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </div>
                  {status !== 'current' && (
                    <div className="cd-stale">
                      <p id={errorId} className="cd-error">
                        {copy.stale[status](point.name, current?.name ?? '')}
                      </p>
                      {current && (
                        <button
                          type="button"
                          id={at(`accept-${index}`)}
                          className="cd-button cd-accept"
                          aria-label={copy.acceptFor(point.name)}
                          aria-describedby={errorId}
                          onClick={() => acceptPoint(index, current)}
                        >
                          <RefreshCw size={14} aria-hidden="true" />
                          {copy.accept}
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {points.length > 1 && routeCurrent && <p className="cd-leg">{copy.loop(distance(loopLength))}</p>}
        {points.length >= MAX_POINTS ? (
          <p className="cd-note">{copy.routeFull}</p>
        ) : available.length === 0 ? (
          <p className="cd-note">{points.length > 0 ? copy.allUsed : copy.noPorts}</p>
        ) : (
          <div className="cd-field">
            <label htmlFor={at('add')}>{copy.addPoint}</label>
            <div className="cd-adder">
              <select
                id={at('add')}
                value={candidate?.id ?? ''}
                onChange={(event) => setPick(event.currentTarget.value)}
              >
                <option value="">{copy.choosePoint}</option>
                {available.map((port) => (
                  <option key={port.id} value={port.id}>
                    {port.name}
                  </option>
                ))}
              </select>
              <button type="button" className="cd-button" disabled={!candidate} onClick={addPoint}>
                <Plus size={16} aria-hidden="true" />
                {copy.add}
              </button>
            </div>
          </div>
        )}
        {pointsProblem && (
          <p id={at('points-error')} className="cd-error">
            {pointsProblem}
          </p>
        )}
      </fieldset>
      <NumberField
        id={at('patrolDays')}
        label={copy.stay}
        value={draft.patrolDays}
        inputMode="numeric"
        error={problem('patrolDays')}
        onChange={(patrolDays) => patch({ patrolDays })}
      />
      <Choices
        id={at('engage')}
        legend={copy.posture}
        value={draft.engage}
        options={postures.map((value) => ({ value, label: copy.postures[value] }))}
        note={copy.postureNotes[draft.engage]}
        columns={2}
        onChange={(engage) => patch({ engage })}
      />
    </>
  );

  const leaderSelect = (
    <RecordSelect
      id={at('leader')}
      copy={copy}
      label={copy.leader}
      placeholder={copy.chooseLeader}
      emptyText={copy.noLeaders}
      saved={draft.leader}
      options={live.leaders.map(({ id, name, display }) => ({ id, name, text: display ?? name }))}
      problem={problem('leader')}
      onSelect={(leader) => {
        patch({ leader });
        pendingFocus.current = at('leader');
      }}
    />
  );

  const escort = (
    <>
      {leaderSelect}
      <div className="cd-field">
        <label className="cd-switch">
          <Switch
            checked={draft.retaliate}
            aria-describedby={at('retaliate-note')}
            onChange={(event) => patch({ retaliate: event.currentTarget.checked })}
          />
          <span>{copy.returnFire}</span>
        </label>
        <p id={at('retaliate-note')} className="cd-note">
          {copy.returnFireNote}
        </p>
      </div>
    </>
  );

  const terms = result.ok && result.plan.kind === 'support' ? result.plan : null;
  const moving = terms
    ? transferNow(byId(live.cargo, terms.resource)?.amount ?? 0, terms.limit, terms.floor)
    : 0;
  const support = (
    <>
      {leaderSelect}
      <RecordSelect
        id={at('resource')}
        copy={copy}
        label={copy.resource}
        placeholder={copy.chooseResource}
        emptyText={copy.noCargo}
        saved={draft.resource}
        options={live.cargo.map(({ id, name, amount }) => ({
          id,
          name,
          text: copy.stock(name, number(toThousandths(amount) / 1000)),
        }))}
        problem={problem('resource')}
        onSelect={(resource) => {
          patch({ resource });
          pendingFocus.current = at('resource');
        }}
      />
      <div className="cd-pair">
        <NumberField
          id={at('limit')}
          label={copy.limit}
          value={draft.limit}
          inputMode="decimal"
          error={problem('limit')}
          onChange={(limit) => patch({ limit })}
        />
        <NumberField
          id={at('floor')}
          label={copy.floor}
          value={draft.floor}
          inputMode="decimal"
          error={problem('floor')}
          onChange={(floor) => patch({ floor })}
        />
      </div>
      <NumberField
        id={at('supportDays')}
        label={copy.interval}
        value={draft.supportDays}
        inputMode="numeric"
        error={problem('supportDays')}
        onChange={(supportDays) => patch({ supportDays })}
      />
      {terms && (
        <p className="cd-readback">
          {copy.supportTerms(
            draft.resource?.name ?? '',
            draft.leader?.name ?? '',
            number(terms.limit),
            number(terms.floor),
            terms.days,
          )}{' '}
          {moving > 0 ? copy.supportNow(number(moving)) : copy.supportNone}
        </p>
      )}
    </>
  );

  return (
    <section className="convoy-desk" lang={language} aria-labelledby={at('title')}>
      <form
        noValidate
        aria-busy={busy}
        onSubmit={(event) => {
          event.preventDefault();
          review();
        }}
      >
        <header className="cd-header">
          <h2 id={at('title')}>{copy.title}</h2>
          <p className="cd-state" data-state={state}>
            {copy.states[state]}
          </p>
          <p className="cd-ship">
            {copy.ship} <strong>{ship.name}</strong>
          </p>
        </header>
        <fieldset className="cd-controls" role="presentation" disabled={busy}>
          {!props.wingMode && (
            <Choices
              id={at('mode')}
              legend={copy.order}
              value={draft.mode}
              options={modeOptions}
              note={copy.modeNotes[draft.mode]}
              columns={3}
              onChange={(mode) => {
                patch({ mode });
                setAttempt(0);
              }}
            />
          )}
          {draft.mode === 'patrol' ? patrol : draft.mode === 'escort' ? escort : support}
        </fieldset>
        <footer className="cd-footer">
          {error && (
            <p role="alert" className="cd-error">
              {error}
            </p>
          )}
          {attempt > 0 && issues.length > 0 && (
            <p className="cd-error">{copy.corrections(issues.length)}</p>
          )}
          <p id={at('next')} className="cd-note">
            {copy.nextStep}
          </p>
          <div className="cd-actions">
            <button type="button" className="cd-button" onClick={() => onCancel()}>
              {copy.cancel}
            </button>
            <button
              type="submit"
              id={at('review')}
              className="cd-button cd-primary"
              aria-disabled={busy}
              aria-describedby={at('next')}
            >
              {copy.review}
            </button>
          </div>
          <p role="status" className="cd-hidden">
            {notice && sentence<ConvoySpeech>(copy, notice)}
          </p>
        </footer>
      </form>
    </section>
  );
}

/** A draft belongs to one ship: a different ship id starts a clean desk. */
export function ConvoyDesk(props: ConvoyDeskProps) {
  return (
    <ConvoyForm
      key={props.ship.id}
      {...props}
      initial={props.wingMode ? { ...EMPTY_DRAFT, mode: props.wingMode } : EMPTY_DRAFT}
    />
  );
}
