/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
import { Switch } from '../components/Hardware';
import type { FreightReading } from './gaugeReading';
import * as React from 'react';
import { ArrowRight, TriangleAlert, X } from 'lucide-react';
import './shuttle.css';

/* ------------------------------------------------------------------ */
/* Public shapes                                                       */
/* ------------------------------------------------------------------ */

export type RouteOrder = {
  origin: string;
  receiver: string;
  /** Whole game days, 1 to 365. */
  period: number;
  resource: string;
  tons: number;
  /** Stock left untouched on the loading world. */
  floor: number;
  back: null | { resource: string; tons: number; floor: number };
};

export type Language = 'en' | 'fr';
export type Port = { id: string; name: string; distance: number };
export type Good = { id: string; name: string; amount: number };

/** Everything outside the draft that an order is judged against. */
export type World = {
  home: { id: string; name: string };
  ports: readonly Port[];
  cargo: readonly Good[];
  free: number;
};

export type ShuttleEditorProps = World & {
  busy: boolean;
  error?: string;
  language: Language;
  sign: (order: RouteOrder) => void;
  close: () => void;
  reviewOnly?: boolean;
  onGauge?: (load: FreightReading | null) => void;
  forecast?: (order: RouteOrder) => React.ReactNode;
};

/* ------------------------------------------------------------------ */
/* Numbers                                                             */
/* ------------------------------------------------------------------ */

const LOCALES: Record<Language, string> = { en: 'en-GB', fr: 'fr-FR' };

/**
 * Quantities are compared in whole thousandths of a ton, so that 0.1 + 0.2
 * equals 0.3. Rounds down, never overstating what is available; an unusable
 * number counts as nothing.
 */
function thousandths(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.floor(value * 1000 + 1e-6) : 0;
}

export function formatTons(value: number, language: Language): string {
  const amount = new Intl.NumberFormat(LOCALES[language], { maximumFractionDigits: 3 });
  return `${amount.format(thousandths(value) / 1000)}\u00a0T`;
}

export function formatDistance(value: number, language: Language): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(LOCALES[language], { maximumFractionDigits: 2 }).format(value);
}

/**
 * Reads a typed quantity with up to three decimals. The comma is a decimal
 * mark in French only: in English "1,500" would silently become 1.5 t.
 */
export function parseAmount(text: string, language: Language): number | null {
  const accepted = language === 'fr' ? /^\d{1,9}(?:[.,]\d{1,3})?$/ : /^\d{1,9}(?:\.\d{1,3})?$/;
  const trimmed = text.trim();
  return accepted.test(trimmed) ? Number(trimmed.replace(',', '.')) : null;
}

export function parsePeriod(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const days = Number(trimmed);
  return days >= 1 && days <= 365 ? days : null;
}

/* ------------------------------------------------------------------ */
/* Draft and validation                                                */
/* ------------------------------------------------------------------ */

const FIELDS = [
  'receiver',
  'period',
  'resource',
  'tons',
  'floor',
  'backResource',
  'backTons',
  'backFloor',
] as const;

export type Field = (typeof FIELDS)[number];
export type Draft = Record<Field, string> & { back: boolean };

export type Problem =
  | 'noPort'
  | 'pickPort'
  | 'samePort'
  | 'unknownPort'
  | 'period'
  | 'noGood'
  | 'pickGood'
  | 'unknownGood'
  | 'amount'
  | 'zero'
  | 'holdFull'
  | 'overHold'
  | 'reserve';

export type Problems = Partial<Record<Field, Problem>>;
export type Assessment = { order: RouteOrder | null; problems: Problems };

function receiverProblem(id: string, world: World): Problem | undefined {
  if (id === '') {
    return world.ports.some((port) => port.id !== world.home.id) ? 'pickPort' : 'noPort';
  }
  if (id === world.home.id) return 'samePort';
  return world.ports.some((port) => port.id === id) ? undefined : 'unknownPort';
}

function goodProblem(id: string, world: World): Problem | undefined {
  if (id === '') return world.cargo.length > 0 ? 'pickGood' : 'noGood';
  return world.cargo.some((good) => good.id === id) ? undefined : 'unknownGood';
}

function loadProblem(tons: number | null, world: World): Problem | undefined {
  const room = thousandths(world.free);
  if (room === 0) return 'holdFull';
  if (tons === null) return 'amount';
  if (tons === 0) return 'zero';
  return thousandths(tons) > room ? 'overHold' : undefined;
}

/** Judges a draft. An order comes back only when nothing at all is wrong. */
export function assess(draft: Draft, world: World, language: Language): Assessment {
  const problems: Problems = {};
  const note = (field: Field, problem: Problem | undefined) => {
    if (problem) problems[field] = problem;
  };

  const period = parsePeriod(draft.period);
  const tons = parseAmount(draft.tons, language);
  const floor = parseAmount(draft.floor, language);
  note('receiver', receiverProblem(draft.receiver, world));
  note('period', period === null ? 'period' : undefined);
  note('resource', goodProblem(draft.resource, world));
  note('tons', loadProblem(tons, world));
  note('floor', floor === null ? 'reserve' : undefined);

  let back: RouteOrder['back'] = null;
  if (draft.back) {
    const backTons = parseAmount(draft.backTons, language);
    const backFloor = parseAmount(draft.backFloor, language);
    note('backResource', goodProblem(draft.backResource, world));
    note('backTons', loadProblem(backTons, world));
    note('backFloor', backFloor === null ? 'reserve' : undefined);
    if (backTons !== null && backFloor !== null) {
      back = { resource: draft.backResource, tons: backTons, floor: backFloor };
    }
  }

  if (
    period === null ||
    tons === null ||
    floor === null ||
    FIELDS.some((field) => problems[field] !== undefined)
  ) {
    return { order: null, problems };
  }
  return {
    order: {
      origin: world.home.id,
      receiver: draft.receiver,
      period,
      resource: draft.resource,
      tons,
      floor,
      back,
    },
    problems,
  };
}

export type Caution = 'short' | 'sameGood';

/** Doubts worth raising that do not make a standing order impossible. */
export function cautionsFor(order: RouteOrder, world: World): Caution[] {
  const cautions: Caution[] = [];
  const stock = world.cargo.find((good) => good.id === order.resource)?.amount ?? 0;
  if (thousandths(order.tons) + thousandths(order.floor) > thousandths(stock)) {
    cautions.push('short');
  }
  if (order.back?.resource === order.resource) cautions.push('sameGood');
  return cautions;
}

/* ------------------------------------------------------------------ */
/* Review state                                                        */
/* ------------------------------------------------------------------ */

/**
 * Condenses the outside facts one order rests on. A review holds only while
 * this stays the same; goods and worlds foreign to the order do not count.
 */
export function stampOf(order: RouteOrder, world: World): string {
  const port = world.ports.find((candidate) => candidate.id === order.receiver);
  const good = world.cargo.find((candidate) => candidate.id === order.resource);
  const returned = order.back
    ? world.cargo.find((candidate) => candidate.id === order.back?.resource)
    : undefined;
  return JSON.stringify([
    world.home.id,
    world.home.name,
    port ? [port.id, port.name, formatDistance(port.distance, 'en')] : null,
    good ? [good.id, good.name, thousandths(good.amount)] : null,
    returned ? [returned.id, returned.name] : null,
    thousandths(world.free),
  ]);
}

export type Review = { order: RouteOrder; stamp: string; sent: boolean };

export type EditorState = {
  draft: Draft;
  touched: Partial<Record<Field, true>>;
  review: Review | null;
  /** The last review was withdrawn because outside facts changed. */
  stale: boolean;
};

export type EditorAction =
  | { type: 'edit'; field: Field; value: string }
  | { type: 'back'; on: boolean }
  | { type: 'review'; world: World; language: Language }
  | { type: 'sync'; world: World }
  | { type: 'amend' }
  | { type: 'sent' };

export const INITIAL_STATE: EditorState = {
  draft: {
    receiver: '',
    period: '10',
    resource: '',
    tons: '',
    floor: '0',
    back: false,
    backResource: '',
    backTons: '',
    backFloor: '0',
  },
  touched: {},
  review: null,
  stale: false,
};

export function reduceEditor(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'edit':
      return {
        draft: { ...state.draft, [action.field]: action.value },
        touched: { ...state.touched, [action.field]: true },
        review: null,
        stale: false,
      };
    case 'back':
      return {
        ...state,
        draft: { ...state.draft, back: action.on },
        review: null,
        stale: false,
      };
    case 'review': {
      const { order } = assess(state.draft, action.world, action.language);
      if (!order) {
        const touched: EditorState['touched'] = {};
        for (const field of FIELDS) touched[field] = true;
        return { ...state, touched, review: null };
      }
      return {
        ...state,
        review: { order, stamp: stampOf(order, action.world), sent: false },
        stale: false,
      };
    }
    case 'sync':
      if (!state.review || state.review.stamp === stampOf(state.review.order, action.world)) {
        return state;
      }
      return { ...state, review: null, stale: true };
    case 'amend':
      return { ...state, review: null, stale: false };
    case 'sent':
      return state.review ? { ...state, review: { ...state.review, sent: true } } : state;
  }
}

/** Signed, and not refused: a second signature would duplicate the order. */
export function isInFlight(review: Review, busy: boolean, error?: string): boolean {
  return review.sent && (busy || !error);
}

/** The order that may be signed right now, or null. */
export function signableOrder(
  review: Review | null,
  world: World,
  busy: boolean,
  error?: string,
): RouteOrder | null {
  if (!review || busy || isInFlight(review, busy, error)) return null;
  return review.stamp === stampOf(review.order, world) ? review.order : null;
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

type Words = {
  title: string;
  close: string;
  from: string;
  to: string;
  choosePort: string;
  chooseGood: string;
  gone: string;
  departure: string;
  distance: string;
  period: string;
  periodHint: string;
  outbound: string;
  inbound: string;
  good: string;
  load: string;
  reserve: string;
  stock: (amount: string) => string;
  room: (amount: string) => string;
  reserveHint: (world: string) => string;
  destination: string;
  bringBack: string;
  bringBackHint: string;
  farStock: (world: string) => string;
  helpTitle: string;
  help: readonly string[];
  review: string;
  ready: string;
  fixMarked: string;
  onReturn: (message: string) => string;
  problems: Record<Problem, (room: string) => string>;
  stale: string;
  sending: string;
  sent: string;
  reviewTitle: string;
  route: string;
  routeText: (from: string, to: string) => string;
  cycle: string;
  every: (days: number) => string;
  reserveAt: (world: string) => string;
  empty: string;
  forecast: string;
  short: (stock: string, spare: string, tons: string) => string;
  sameGood: string;
  unsent: string;
  amend: string;
  sign: string;
};

const WORDS: Record<Language, Words> = {
  en: {
    title: 'Shuttle order',
    close: 'Close',
    from: 'From',
    to: 'To',
    choosePort: 'Choose a world',
    chooseGood: 'Choose a good',
    gone: 'No longer available',
    departure: 'departure world',
    distance: 'Distance',
    period: 'Cycle, days',
    periodHint: 'One run per cycle, 1 to 365 game days.',
    outbound: 'Outbound',
    inbound: 'Return',
    good: 'Good',
    load: 'Load, T',
    reserve: 'Reserve, T',
    stock: (amount) => `In stock: ${amount}`,
    room: (amount) => `Free hold: ${amount}`,
    reserveHint: (world) => `Stock kept on ${world}.`,
    destination: 'the destination',
    bringBack: 'Bring cargo back',
    bringBackHint: 'Unticked, the ship returns empty.',
    farStock: (world) => `Stock on ${world} is not shown here.`,
    helpTitle: 'How it works',
    help: [
      'Each cycle, the ship loads at the departure world and unloads at the destination.',
      'The reserve stays put: only stock above it is meant for loading.',
      'Return cargo uses the same hold, once the outbound load is off.',
      'If the stock, hold or destination changes after your review, you review again.',
    ],
    review: 'Review',
    ready: 'Ready to review.',
    fixMarked: 'Correct the marked fields.',
    onReturn: (message) => `Return: ${message}`,
    problems: {
      noPort: () => 'No destination is available.',
      pickPort: () => 'Choose a destination.',
      samePort: () => 'Choose a world other than the departure.',
      unknownPort: () => 'This world is no longer available.',
      period: () => 'Enter whole days, 1 to 365.',
      noGood: () => 'No goods are listed.',
      pickGood: () => 'Choose a good.',
      unknownGood: () => 'This good is no longer listed.',
      amount: () => 'Enter tons, such as 12.5 (3 decimals at most).',
      zero: () => 'Load more than 0 T.',
      holdFull: () => 'The hold has no free space.',
      overHold: (room) => `The hold has only ${room} free.`,
      reserve: () => 'Enter 0 or more tons (3 decimals at most).',
    },
    stale: 'Stock, hold or route changed. Review the order again.',
    sending: 'Sending the order…',
    sent: 'Order sent.',
    reviewTitle: 'Review the order',
    route: 'Route',
    routeText: (from, to) => `${from} to ${to}`,
    cycle: 'Cycle',
    every: (days) => (days === 1 ? 'Every day' : `Every ${days} days`),
    reserveAt: (world) => `Reserve on ${world}`,
    empty: 'Empty',
    forecast: 'Forecast',
    short: (stock, spare, tons) => `Stock is ${stock}: ${spare} above the reserve, for a load of ${tons}.`,
    sameGood: 'The same good travels both ways.',
    unsent: 'Nothing is sent until you sign.',
    amend: 'Amend',
    sign: 'Sign',
  },
  fr: {
    title: 'Ordre de navette',
    close: 'Fermer',
    from: 'Départ',
    to: 'Destination',
    choosePort: 'Choisir un monde',
    chooseGood: 'Choisir un fret',
    gone: 'Plus disponible',
    departure: 'monde de départ',
    distance: 'Distance',
    period: 'Cycle, jours',
    periodHint: 'Un trajet par cycle, de 1 à 365 jours de jeu.',
    outbound: 'Aller',
    inbound: 'Retour',
    good: 'Fret',
    load: 'Charge, T',
    reserve: 'Réserve, T',
    stock: (amount) => `En stock : ${amount}`,
    room: (amount) => `Soute libre : ${amount}`,
    reserveHint: (world) => `Stock gardé sur ${world}.`,
    destination: 'la destination',
    bringBack: 'Ramener du fret',
    bringBackHint: 'Sans cette option, le vaisseau revient à vide.',
    farStock: (world) => `Le stock sur ${world} n’est pas affiché ici.`,
    helpTitle: 'Fonctionnement',
    help: [
      'À chaque cycle, le vaisseau charge au monde de départ et décharge à destination.',
      'La réserve reste sur place : seul le stock au-dessus est destiné au chargement.',
      'Le fret de retour occupe la même soute, une fois la charge de l’aller livrée.',
      'Si le stock, la soute ou la destination change après la relecture, il faut relire l’ordre.',
    ],
    review: 'Relire',
    ready: 'Prêt pour la relecture.',
    fixMarked: 'Corrigez les champs signalés.',
    onReturn: (message) => `Retour : ${message}`,
    problems: {
      noPort: () => 'Aucune destination disponible.',
      pickPort: () => 'Choisissez une destination.',
      samePort: () => 'Choisissez un autre monde que celui de départ.',
      unknownPort: () => 'Ce monde n’est plus disponible.',
      period: () => 'Entrez un nombre entier de jours, de 1 à 365.',
      noGood: () => 'Aucun fret répertorié.',
      pickGood: () => 'Choisissez un fret.',
      unknownGood: () => 'Ce fret n’est plus répertorié.',
      amount: () => 'Entrez des tonnes, par exemple 12,5 (3 décimales au plus).',
      zero: () => 'Chargez plus de 0 T.',
      holdFull: () => 'La soute n’a plus de place libre.',
      overHold: (room) => `La soute n’a que ${room} de libre.`,
      reserve: () => 'Entrez 0 tonne ou plus (3 décimales au plus).',
    },
    stale: 'Le stock, la soute ou la route a changé. Relisez l’ordre.',
    sending: 'Envoi de l’ordre…',
    sent: 'Ordre envoyé.',
    reviewTitle: 'Relire l’ordre',
    route: 'Route',
    routeText: (from, to) => `${from} vers ${to}`,
    cycle: 'Cycle',
    every: (days) => (days === 1 ? 'Chaque jour' : `Tous les ${days} jours`),
    reserveAt: (world) => `Réserve sur ${world}`,
    empty: 'À vide',
    forecast: 'Prévision',
    short: (stock, spare, tons) =>
      `Stock de ${stock} : ${spare} au-dessus de la réserve, pour une charge de ${tons}.`,
    sameGood: 'Le même fret voyage dans les deux sens.',
    unsent: 'Rien n’est envoyé avant votre signature.',
    amend: 'Modifier',
    sign: 'Signer',
  },
};

function cautionText(caution: Caution, order: RouteOrder, world: World, language: Language): string {
  const words = WORDS[language];
  if (caution === 'sameGood') return words.sameGood;
  const stock = world.cargo.find((good) => good.id === order.resource)?.amount ?? 0;
  const spare = Math.max(0, thousandths(stock) - thousandths(order.floor)) / 1000;
  return words.short(
    formatTons(stock, language),
    formatTons(spare, language),
    formatTons(order.tons, language),
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function Cautions({ order, world, language }: { order: RouteOrder; world: World; language: Language }) {
  const cautions = cautionsFor(order, world);
  if (cautions.length === 0) return null;
  return (
    <ul className="haul-cautions">
      {cautions.map((caution) => (
        <li key={caution}>
          <TriangleAlert aria-hidden="true" size={14} />
          <span>{cautionText(caution, order, world, language)}</span>
        </li>
      ))}
    </ul>
  );
}

type EntryProps = {
  id: string;
  label: string;
  value: string;
  change: (value: string) => void;
  hint?: string | undefined;
  problem?: string | undefined;
};

function describedBy({ id, hint, problem }: EntryProps): string | undefined {
  const ids = [hint ? `${id}-hint` : '', problem ? `${id}-problem` : ''].filter(Boolean);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

function EntryNotes({ id, hint, problem }: EntryProps) {
  return (
    <>
      {hint ? (
        <p className="haul-hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      {problem ? (
        <p className="haul-problem" id={`${id}-problem`}>
          {problem}
        </p>
      ) : null}
    </>
  );
}

function NumberEntry(props: EntryProps & { whole?: boolean }) {
  return (
    <div className="haul-entry">
      <label htmlFor={props.id}>{props.label}</label>
      <input
        id={props.id}
        type="text"
        inputMode={props.whole ? 'numeric' : 'decimal'}
        autoComplete="off"
        maxLength={16}
        value={props.value}
        aria-invalid={props.problem ? true : undefined}
        aria-describedby={describedBy(props)}
        onChange={(event) => props.change(event.currentTarget.value)}
      />
      <EntryNotes {...props} />
    </div>
  );
}

type Choice = { id: string; text: string; disabled?: boolean };

function ChoiceEntry(
  props: EntryProps & {
    placeholder: string;
    gone: string;
    choices: readonly Choice[];
    selectRef?: React.Ref<HTMLSelectElement>;
  },
) {
  // Without its own option, a vanished choice would show as another one.
  const missing = props.value !== '' && !props.choices.some((choice) => choice.id === props.value);
  return (
    <div className="haul-entry">
      <label htmlFor={props.id}>{props.label}</label>
      <select
        id={props.id}
        ref={props.selectRef}
        value={props.value}
        aria-invalid={props.problem ? true : undefined}
        aria-describedby={describedBy(props)}
        onChange={(event) => props.change(event.currentTarget.value)}
      >
        <option value="">{props.placeholder}</option>
        {missing ? (
          <option value={props.value} disabled>
            {props.gone}
          </option>
        ) : null}
        {props.choices.map((choice) => (
          <option key={choice.id} value={choice.id} disabled={choice.disabled}>
            {choice.text}
          </option>
        ))}
      </select>
      <EntryNotes {...props} />
    </div>
  );
}

function Fact({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="haul-fact">
      <dt>{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export type ReviewSheetProps = {
  order: RouteOrder;
  world: World;
  language: Language;
  /** Signing is unavailable: the ship is busy or the order has gone. */
  locked: boolean;
  busy: boolean;
  sign: () => void;
  amend: () => void;
  forecast?: ((order: RouteOrder) => React.ReactNode) | undefined;
  headingRef?: React.Ref<HTMLHeadingElement>;
};

/** The exact order, in full, with the only control that can sign it. */
export function ReviewSheet({
  order,
  world,
  language,
  locked,
  busy,
  sign,
  amend,
  forecast,
  headingRef,
}: ReviewSheetProps) {
  const words = WORDS[language];
  const headingId = React.useId();
  const port = world.ports.find((candidate) => candidate.id === order.receiver);
  const receiver = port?.name ?? order.receiver;
  const goodName = (id: string) => world.cargo.find((good) => good.id === id)?.name ?? id;
  const outlook = forecast?.(order);

  return (
    <div className="haul-review" role="group" aria-labelledby={headingId}>
      <h4 id={headingId} ref={headingRef} tabIndex={-1}>
        {words.reviewTitle}
      </h4>
      <dl className="haul-film">
        <Fact term={words.route}>{words.routeText(world.home.name, receiver)}</Fact>
        {port ? <Fact term={words.distance}>{formatDistance(port.distance, language)}</Fact> : null}
        <Fact term={words.cycle}>{words.every(order.period)}</Fact>
        <Fact term={words.outbound}>
          {`${formatTons(order.tons, language)} · ${goodName(order.resource)}`}
        </Fact>
        <Fact term={words.reserveAt(world.home.name)}>{formatTons(order.floor, language)}</Fact>
        <Fact term={words.inbound}>
          {order.back
            ? `${formatTons(order.back.tons, language)} · ${goodName(order.back.resource)}`
            : words.empty}
        </Fact>
        {order.back ? (
          <Fact term={words.reserveAt(receiver)}>{formatTons(order.back.floor, language)}</Fact>
        ) : null}
      </dl>
      <Cautions order={order} world={world} language={language} />
      {order.back ? <p className="haul-hint">{words.farStock(receiver)}</p> : null}
      {outlook !== undefined && outlook !== null && outlook !== false ? (
        <div className="haul-forecast">
          <h5>{words.forecast}</h5>
          {outlook}
        </div>
      ) : null}
      <p className="haul-hint">{words.unsent}</p>
      <div className="haul-actions">
        <button type="button" className="haul-steel" disabled={busy} onClick={amend}>
          {words.amend}
        </button>
        {/* aria-disabled keeps keyboard focus here while the order is sent. */}
        <button
          type="button"
          className="haul-brass"
          aria-disabled={locked ? true : undefined}
          onClick={() => {
            if (!locked) sign();
          }}
        >
          {words.sign}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

export function ShuttleEditor({
  home,
  ports,
  cargo,
  free,
  busy,
  error,
  language,
  sign,
  close,
  forecast,
  reviewOnly,
  onGauge,
}: ShuttleEditorProps) {
  const words = WORDS[language];
  const world: World = { home, ports, cargo, free };
  const [state, dispatch] = React.useReducer(reduceEditor, INITIAL_STATE);
  const { draft, touched, review } = state;
  React.useEffect(() => {
    onGauge?.(
      draft.resource ? { resource: draft.resource, tons: parseAmount(draft.tons, language) ?? 0 } : null,
    );
  }, [draft.resource, draft.tons, language, onGauge]);

  const inFlight = review !== null && isInFlight(review, busy, error);
  // Withdrawn during render, so an outdated review is never painted. Once the
  // order has gone, the changes it causes must not reopen the form.
  if (review && !inFlight && review.stamp !== stampOf(review.order, world)) {
    dispatch({ type: 'sync', world });
  }

  const uid = React.useId();
  const receiverRef = React.useRef<HTMLSelectElement>(null);
  const reviewRef = React.useRef<HTMLHeadingElement>(null);
  // True at first: whoever opens the editor is about to use it.
  const holdsFocus = React.useRef(true);
  const reviewing = review !== null;

  // Swapping form and review removes the focused control. Hand focus over,
  // unless the player has already moved elsewhere in the ship.
  React.useEffect(() => {
    if (!holdsFocus.current) return;
    if (reviewing) reviewRef.current?.focus();
    else receiverRef.current?.focus();
  }, [reviewing]);

  const { order, problems } = assess(draft, world, language);
  const room = formatTons(free, language);
  const receiverName = ports.find((port) => port.id === draft.receiver)?.name ?? words.destination;
  const stockOf = (id: string) => {
    const good = cargo.find((candidate) => candidate.id === id);
    return good ? words.stock(formatTons(good.amount, language)) : undefined;
  };

  const explain = (field: Field): string | undefined => {
    const problem = problems[field];
    return problem ? words.problems[problem](room) : undefined;
  };
  const entry = (field: Field) => ({
    id: `${uid}-${field}`,
    value: draft[field],
    change: (value: string) => dispatch({ type: 'edit', field, value }),
    problem: touched[field] ? explain(field) : undefined,
  });

  const nextStep = (): string => {
    if (order) return words.ready;
    if (FIELDS.some((field) => problems[field] && touched[field])) return words.fixMarked;
    const field = FIELDS.find((candidate) => problems[candidate]);
    const message = (field && explain(field)) ?? words.fixMarked;
    return field?.startsWith('back') ? words.onReturn(message) : message;
  };

  const notice = (): string => {
    if (review?.sent && busy) return words.sending;
    if (inFlight) return words.sent;
    return state.stale ? words.stale : '';
  };
  const noticeText = notice();

  const signReviewed = () => {
    const agreed = signableOrder(review, world, busy, error);
    if (!agreed) return;
    sign(agreed);
    dispatch({ type: 'sent' });
  };

  const portChoices = ports.map((port) =>
    port.id === home.id
      ? { id: port.id, text: `${port.name} · ${words.departure}`, disabled: true }
      : { id: port.id, text: `${port.name} · ${formatDistance(port.distance, language)}` },
  );
  const goodChoices = cargo.map((good) => ({ id: good.id, text: good.name }));

  return (
    <section
      className="haul-programme"
      aria-labelledby={`${uid}-title`}
      aria-busy={busy}
      lang={language}
      onFocus={() => {
        holdsFocus.current = true;
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) holdsFocus.current = false;
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) {
          return;
        }
        // In a list, Escape only folds the list: it must not discard the draft.
        if (event.target instanceof HTMLSelectElement) return;
        event.preventDefault();
        event.stopPropagation();
        if (!review) close();
        else if (!busy) dispatch({ type: 'amend' });
      }}
    >
      <header className="haul-header">
        <h3 id={`${uid}-title`}>{words.title}</h3>
        {!reviewOnly && (
          <button
            type="button"
            className="haul-close"
            aria-label={words.close}
            title={words.close}
            onClick={close}
          >
            <X aria-hidden="true" size={18} />
          </button>
        )}
      </header>

      {review ? (
        <ReviewSheet
          order={review.order}
          world={world}
          language={language}
          locked={busy || inFlight}
          busy={busy}
          sign={signReviewed}
          amend={() => dispatch({ type: 'amend' })}
          forecast={forecast}
          headingRef={reviewRef}
        />
      ) : (
        <form
          className="haul-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (reviewOnly && order && !busy) {
              sign(order);
              return;
            }
            dispatch({ type: 'review', world, language });
          }}
        >
          <p className="haul-origin">
            <span>{words.from}</span>
            <strong>{home.name}</strong>
            <ArrowRight aria-hidden="true" size={16} />
          </p>

          <div className="haul-route">
            <ChoiceEntry
              {...entry('receiver')}
              label={words.to}
              placeholder={words.choosePort}
              gone={words.gone}
              choices={portChoices}
              hint={`${words.distance}${language === 'fr' ? ' :' : ':'} ${formatDistance(
                ports.find((port) => port.id === draft.receiver)?.distance ?? Number.NaN,
                language,
              )}`}
              selectRef={receiverRef}
            />
            <NumberEntry {...entry('period')} label={words.period} hint={words.periodHint} whole />
          </div>

          <fieldset>
            <legend>{words.outbound}</legend>
            <ChoiceEntry
              {...entry('resource')}
              label={words.good}
              placeholder={words.chooseGood}
              gone={words.gone}
              choices={goodChoices}
              hint={stockOf(draft.resource)}
            />
            <div className="haul-pair">
              <NumberEntry {...entry('tons')} label={words.load} hint={words.room(room)} />
              <NumberEntry {...entry('floor')} label={words.reserve} hint={words.reserveHint(home.name)} />
            </div>
          </fieldset>

          <fieldset>
            <legend>{words.inbound}</legend>
            <div className="haul-option">
              <Switch
                id={`${uid}-back`}
                checked={draft.back}
                aria-describedby={`${uid}-back-hint`}
                onChange={(event) => dispatch({ type: 'back', on: event.currentTarget.checked })}
              />
              <label htmlFor={`${uid}-back`}>{words.bringBack}</label>
            </div>
            <p className="haul-hint" id={`${uid}-back-hint`}>
              {words.bringBackHint}
            </p>
            {draft.back ? (
              <>
                <ChoiceEntry
                  {...entry('backResource')}
                  label={words.good}
                  placeholder={words.chooseGood}
                  gone={words.gone}
                  choices={goodChoices}
                  hint={words.farStock(receiverName)}
                />
                <div className="haul-pair">
                  <NumberEntry {...entry('backTons')} label={words.load} hint={words.room(room)} />
                  <NumberEntry
                    {...entry('backFloor')}
                    label={words.reserve}
                    hint={words.reserveHint(receiverName)}
                  />
                </div>
              </>
            ) : null}
          </fieldset>

          {order ? <Cautions order={order} world={world} language={language} /> : null}

          <details className="haul-help">
            <summary>{words.helpTitle}</summary>
            <ul>
              {words.help.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </details>

          <div className="haul-actions">
            <p className="haul-next" id={`${uid}-next`}>
              {nextStep()}
            </p>
            <button
              type="submit"
              className="haul-brass"
              disabled={!order}
              aria-describedby={`${uid}-next`}
            >
              {words.review}
            </button>
          </div>
        </form>
      )}

      {/* Always present, so that screen readers announce what appears in it. */}
      <div role="status" className="haul-status">
        {noticeText ? <p>{noticeText}</p> : null}
      </div>
      {error ? (
        <p role="alert" className="haul-error">
          {error}
        </p>
      ) : null}
    </section>
  );
}
