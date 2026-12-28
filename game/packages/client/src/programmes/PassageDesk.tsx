/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import type { FuelLimits } from '@atg/shared';
import { editLimits, FuelFields, readLimits } from '../payment/FuelFields';
import { fuelLimitLabels } from '../i18n/fuelLimitLabels';
import { Analog } from '../components/Hardware';
import { useId, useRef, useState, type ReactNode } from 'react';
import { Anchor, ClipboardCheck, Fuel, Package, RefreshCw, Route, X } from 'lucide-react';
import './passage.css';

export type CircuitOrder = {
  fuelLimits?: FuelLimits;
  port: string;
  period: number;
  out: { resource: string; tons: number; floor: number; minimum: number };
  back: { resource: string; tons: number; maximum: number };
  gate: null | { id: string; resource: string | null; tollCap: number };
  refillBelow: number;
};

export type Language = 'en' | 'fr';
type Port = { id: string; name: string; distance: number };
type Cargo = { id: string; name: string; amount: number };
type Gate = { id: string; port: string; name: string; resource: string | null; toll: number };

/** The live facts supplied by the parent. They may change while the player is typing. */
export type World = {
  home: string;
  ports: readonly Port[];
  cargo: readonly Cargo[];
  gates: readonly Gate[];
  capacity: number;
};

export type PassageDeskProps = World & {
  shipLimits?: FuelLimits;
  language: Language;
  busy: boolean;
  error?: string;
  onReview: (order: CircuitOrder) => void;
  onCancel: () => void;
};

/** Every editable field, in reading order: a refused review focuses the first faulty one. */
export const FIELDS = [
  'port',
  'period',
  'outResource',
  'outTons',
  'floor',
  'minimum',
  'backResource',
  'backTons',
  'maximum',
  'gate',
  'tollCap',
  'refill',
] as const;
export type Field = (typeof FIELDS)[number];

/** Facts as they stood when the player made each choice. */
type Seen = {
  portName: string;
  distance: number;
  outName: string;
  backName: string;
  gate: null | { name: string; resource: string | null; toll: number };
  capacity: number;
};
/** Raw text for each field; an empty `gate` means the direct route. */
export type Draft = Record<Field, string> & { seen: Seen };

export type Issue =
  | 'choose'
  | 'required'
  | 'number'
  | 'decimals'
  | 'large'
  | 'positive'
  | 'range'
  | 'capacity'
  | 'gone'
  | 'quote';
export type Stale = 'port' | 'distance' | 'out' | 'back' | 'gate' | 'denomination' | 'toll' | 'capacity';
export type Notice = 'stock' | 'coverage' | 'tollCap' | 'sameCargo';

type Figures = Record<
  'period' | 'outTons' | 'floor' | 'minimum' | 'backTons' | 'maximum' | 'tollCap' | 'refill',
  number | null
>;
export type Assessment = {
  errors: Partial<Record<Field, Issue>>;
  stale: Stale[];
  figures: Figures;
  /** Present only when every field is valid and no choice is stale. */
  order: CircuitOrder | null;
};

const EN = {
  title: 'Circuit order',
  intro:
    'Compose a standing round trip: sell at a port, buy there, bring the cargo home. Nothing is ordered here; the next step is the binding review.',
  choosePort: 'port to choose',
  voyage: 'Port and rhythm',
  port: 'Trading port',
  pick: 'Choose…',
  unavailable: (name: string) => `${name} (no longer available)`,
  distance: (value: string) => `distance ${value}`,
  period: 'Days between departures',
  periodHint: 'Whole days, 1 to 365.',
  days: 'days',
  out: 'Outbound: sell',
  outResource: 'Cargo to sell',
  outTons: 'Tonnes to sell per voyage',
  holdHint: (value: string) => `Hold capacity: ${value} T.`,
  floor: 'Stock to keep at home',
  floorHint: 'Loading never takes the stock below this floor.',
  minimum: 'Minimum sale price per tonne',
  minimumHint: 'Net fuel cells per tonne. No sale below this limit.',
  back: 'Return: buy',
  backResource: 'Cargo to buy',
  backTons: 'Tonnes to buy per voyage',
  maximum: 'Maximum purchase price per tonne',
  maximumHint: 'Fuel cells per tonne, fees included. No purchase above this limit.',
  noCredit: fuelLimitLabels.en.trade,
  route: 'Route',
  direct: 'Direct route',
  directDetail: 'No gate, no toll.',
  free: 'free passage',
  toll: (value: string) => `Toll: ${value} per passage`,
  badQuote: 'Quote unusable',
  routeNoPort: 'Choose a port to see the gates that serve it.',
  routeNoGate: 'No gate is quoted for this port.',
  routeHint:
    'After a gate passage, ships disperse on exit and still fly the approach to the port. The toll applies to each passage.',
  tollCap: (resource: string) => `Toll cap per passage, in ${resource}`,
  tollCapHint: fuelLimitLabels.en.toll,
  fuel: 'Fuel',
  refill: 'Refuel when the tank falls below',
  refillHint: 'At 0% the threshold is never crossed; at 100% any fuel burned triggers refuelling.',
  percent: (value: string) => `${value}%`,
  preview: 'Forecast per voyage',
  pending: 'Awaiting figures',
  proceeds: 'Sale at the minimum price',
  cost: 'Return at the maximum price',
  balance: 'Balance at both limits',
  balanceHint: 'Trade amounts are in the port’s quoted unit, before tolls and fuel.',
  stockLeft: 'Home stock after loading',
  stockValue: (left: string, floor: string) => `${left} T (floor ${floor} T)`,
  stockShort: 'Insufficient',
  hold: 'Hold, outbound / return',
  holdValue: (out: string, back: string, capacity: string) => `${out} / ${back} of ${capacity} T`,
  notices: {
    stock: (value) =>
      `Today’s stock is ${value} T short of this load plus the floor. The floor takes priority.`,
    coverage: fuelLimitLabels.en.missing,
    tollCap: () => 'The cap is below today’s toll: this passage is not authorised at the current quote.',
    sameCargo: () => 'The same cargo is sold and bought back at this port.',
  } as Record<Notice, (value: string) => string>,
  staleTitle: 'The situation has changed',
  staleBody: 'Review is blocked until these choices are updated.',
  accept: 'Use current figures',
  stalePort: (name: string) => `${name} is no longer open to this circuit. Choose another port.`,
  staleCargo: (name: string) => `${name} is no longer listed. Choose another cargo.`,
  staleGate: (name: string) => `${name} no longer serves this port. Choose another route.`,
  staleDistance: (name: string, from: string, to: string) => `Distance to ${name}: ${from}, now ${to}.`,
  staleToll: (name: string, from: string, to: string) => `Toll at ${name}: ${from}, now ${to}.`,
  staleDenomination: (name: string, from: string, to: string) =>
    `Toll at ${name}: ${from}, now ${to}. Your cap will be cleared.`,
  staleCapacity: (from: string, to: string) => `Hold capacity: ${from} T, now ${to} T.`,
  decimals: (places: number) => `Use at most ${places} decimal places.`,
  periodRange: 'Enter a whole number of days from 1 to 365.',
  refillRange: 'Enter a whole percentage from 0 to 100.',
  issues: {
    choose: 'Make a choice.',
    required: 'Enter a value.',
    number: 'Enter a plain number, with no sign or thousands separator.',
    large: 'This value is too large.',
    positive: 'Enter a value above zero.',
    capacity: 'This load exceeds the hold capacity.',
    gone: 'This choice is no longer available.',
    quote: 'This gate has no usable quote. Choose another route.',
  },
  review: 'Review the order',
  busy: 'Preparing the review…',
  cancel: 'Cancel',
};
type Copy = typeof EN;

const FR: Copy = {
  title: 'Ordre de circuit',
  intro:
    'Composez un aller-retour permanent\u00a0: vendre dans un port, y acheter, rapporter la cargaison. Rien n’est ordonné ici\u00a0; l’étape suivante est la revue qui engage.',
  choosePort: 'port à choisir',
  voyage: 'Port et cadence',
  port: 'Port de commerce',
  pick: 'Choisir…',
  unavailable: (name) => `${name} (plus disponible)`,
  distance: (value) => `distance ${value}`,
  period: 'Jours entre deux départs',
  periodHint: 'Jours entiers, de 1 à 365.',
  days: 'jours',
  out: 'Aller\u00a0: vendre',
  outResource: 'Cargaison à vendre',
  outTons: 'Tonnes à vendre par voyage',
  holdHint: (value) => `Capacité de la soute\u00a0: ${value}\u00a0T.`,
  floor: 'Stock à conserver au port d’attache',
  floorHint: 'Le chargement ne descend jamais sous ce plancher.',
  minimum: 'Prix de vente minimal par tonne',
  minimumHint: 'Dans l’unité cotée par le port. Aucune vente en dessous.',
  back: 'Retour\u00a0: acheter',
  backResource: 'Cargaison à acheter',
  backTons: 'Tonnes à acheter par voyage',
  maximum: 'Prix d’achat maximal par tonne',
  maximumHint: 'Dans l’unité cotée par le port. Aucun achat au-dessus.',
  noCredit: fuelLimitLabels.fr.trade,
  route: 'Route',
  direct: 'Route directe',
  directDetail: 'Sans portail ni péage.',
  free: 'passage gratuit',
  toll: (value) => `Péage\u00a0: ${value} par passage`,
  badQuote: 'Cotation inutilisable',
  routeNoPort: 'Choisissez un port pour voir les portails qui le desservent.',
  routeNoGate: 'Aucun portail n’est coté pour ce port.',
  routeHint:
    'Après le passage d’un portail, les vaisseaux se dispersent à la sortie et doivent encore voler en approche jusqu’au port. Le péage s’applique à chaque passage.',
  tollCap: (resource) => `Plafond de péage par passage, en ${resource}`,
  tollCapHint: fuelLimitLabels.fr.toll,
  fuel: 'Carburant',
  refill: 'Ravitailler quand le réservoir passe sous',
  refillHint:
    'À 0\u00a0%, le seuil n’est jamais franchi\u00a0; à 100\u00a0%, toute consommation déclenche le ravitaillement.',
  percent: (value) => `${value}\u00a0%`,
  preview: 'Prévision par voyage',
  pending: 'À renseigner',
  proceeds: 'Vente au prix minimal',
  cost: 'Retour au prix maximal',
  balance: 'Solde aux deux limites',
  balanceHint: 'Montants commerciaux dans l’unité cotée par le port, hors péages et carburant.',
  stockLeft: 'Stock restant après chargement',
  stockValue: (left, floor) => `${left}\u00a0T (plancher ${floor}\u00a0T)`,
  stockShort: 'Insuffisant',
  hold: 'Soute, aller / retour',
  holdValue: (out, back, capacity) => `${out} / ${back} sur ${capacity}\u00a0T`,
  notices: {
    stock: (value) =>
      `Il manque aujourd’hui ${value}\u00a0T pour couvrir ce chargement et le plancher. Le plancher est prioritaire.`,
    coverage: fuelLimitLabels.fr.missing,
    tollCap: () =>
      'Le plafond est inférieur au péage du jour\u00a0: ce passage n’est pas autorisé à la cotation actuelle.',
    sameCargo: () => 'La même cargaison est vendue puis rachetée dans ce port.',
  },
  staleTitle: 'La situation a changé',
  staleBody: 'La revue est bloquée tant que ces choix ne sont pas actualisés.',
  accept: 'Prendre les valeurs actuelles',
  stalePort: (name) => `${name} n’est plus ouvert à ce circuit. Choisissez un autre port.`,
  staleCargo: (name) => `${name}\u00a0: ressource absente de la liste. Choisissez une autre cargaison.`,
  staleGate: (name) => `${name} ne dessert plus ce port. Choisissez une autre route.`,
  staleDistance: (name, from, to) => `Distance jusqu’à ${name}\u00a0: ${from}, désormais ${to}.`,
  staleToll: (name, from, to) => `Péage de ${name}\u00a0: ${from}, désormais ${to}.`,
  staleDenomination: (name, from, to) =>
    `Péage de ${name}\u00a0: ${from}, désormais ${to}. Votre plafond sera effacé.`,
  staleCapacity: (from, to) => `Capacité de la soute\u00a0: ${from}\u00a0T, désormais ${to}\u00a0T.`,
  decimals: (places) => `Utilisez au plus ${places} décimales.`,
  periodRange: 'Saisissez un nombre entier de jours, de 1 à 365.',
  refillRange: 'Saisissez un pourcentage entier, de 0 à 100.',
  issues: {
    choose: 'Faites un choix.',
    required: 'Saisissez une valeur.',
    number: 'Saisissez un nombre simple, sans signe ni séparateur de milliers.',
    large: 'Cette valeur est trop grande.',
    positive: 'Saisissez une valeur supérieure à zéro.',
    capacity: 'Ce chargement dépasse la capacité de la soute.',
    gone: 'Ce choix n’est plus disponible.',
    quote: 'Ce portail n’a pas de cotation utilisable. Choisissez une autre route.',
  },
  review: 'Revoir l’ordre',
  busy: 'Préparation de la revue…',
  cancel: 'Annuler',
};
const COPY: Record<Language, Copy> = { en: EN, fr: FR };

/* ---------- Numbers ---------- */

/** Largest scaled integer accepted: low enough for thousandths and millionths to survive as doubles. */
const SCALED_LIMIT = 10n ** 15n;
const NANO = 10n ** 9n;

type Parsed = { value: number; issue: null } | { value: null; issue: Issue };

/** A comma is a decimal mark in French only: in English "1,500" would be ambiguous, so it is refused. */
export function parseDecimal(raw: string, places: number, language: Language): Parsed {
  const text = raw.trim();
  if (text === '') return { value: null, issue: 'required' };
  const match = /^(\d+)(?:\.(\d+))?$/.exec(language === 'fr' ? text.replace(',', '.') : text);
  if (!match) return { value: null, issue: 'number' };
  const whole = match[1] ?? '0';
  const fraction = (match[2] ?? '').replace(/0+$/, '');
  if (fraction.length > places) return { value: null, issue: 'decimals' };
  if (BigInt(whole + fraction.padEnd(places, '0')) > SCALED_LIMIT) return { value: null, issue: 'large' };
  return { value: Number(`${whole}.${fraction || '0'}`), issue: null };
}

/** Exact tonnes × price, in billionths: thousandths of a tonne times millionths of a price unit. */
export function tradeTotal(tons: number, price: number): bigint {
  return BigInt(Math.round(tons * 1_000)) * BigInt(Math.round(price * 1_000_000));
}

export function formatNumber(value: number | bigint, language: Language, places = 3): string {
  return new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    maximumFractionDigits: places,
  }).format(value);
}

/** Formats billionths without passing through a double. */
export function formatTotal(total: bigint, language: Language): string {
  const size = total < 0n ? -total : total;
  const fraction = (size % NANO).toString().padStart(9, '0').replace(/0+$/, '');
  const whole = formatNumber(size / NANO, language, 0);
  return `${total < 0n ? '−' : ''}${whole}${fraction ? (language === 'fr' ? ',' : '.') + fraction : ''}`;
}

/** Tonnes missing to load `tons` while keeping `floor`; stock is rounded down to the thousandth. */
export function stockShortfall(amount: number, tons: number, floor: number): number {
  const missing = Math.round(tons * 1_000) + Math.round(floor * 1_000) - Math.floor(amount * 1_000 + 1e-6);
  return Math.max(0, missing) / 1_000;
}

/* ---------- Draft ---------- */

/** `home` may be a display name or the id of a listed port; that port is never a destination. */
const destinations = (world: World) => world.ports.filter(({ id }) => id !== world.home);
const homeName = (world: World) => world.ports.find(({ id }) => id === world.home)?.name ?? world.home;
const findPort = (draft: Draft, world: World) => destinations(world).find(({ id }) => id === draft.port);
const findCargo = (id: string, world: World) => world.cargo.find((entry) => entry.id === id);
const resourceName = (id: string, world: World) => findCargo(id, world)?.name ?? id;
const findGate = (draft: Draft, world: World) =>
  world.gates.find(({ id, port }) => id === draft.gate && port === draft.port);
const quoteIsSound = ({ resource, toll }: Gate) =>
  Number.isFinite(toll) && toll >= 0 && (resource === null ? toll === 0 : resource !== '');
/** Distances are compared as displayed, so invisible drift does not block the player. */
const shownDistance = (value: number) => Math.round(value * 10) / 10;

export function createDraft(world: World): Draft {
  return {
    port: '',
    period: '',
    outResource: '',
    outTons: '',
    floor: '',
    minimum: '',
    backResource: '',
    backTons: '',
    maximum: '',
    gate: '',
    tollCap: '',
    refill: '30',
    seen: { portName: '', distance: 0, outName: '', backName: '', gate: null, capacity: world.capacity },
  };
}

/** Applies one edit and records the facts that the player is relying on. */
export function editDraft(draft: Draft, field: Field, value: string, world: World): Draft {
  const next: Draft = { ...draft, [field]: value };
  const { seen } = draft;
  switch (field) {
    case 'port': {
      const port = findPort(next, world);
      return {
        ...next,
        gate: '',
        tollCap: '',
        seen: { ...seen, portName: port?.name ?? value, distance: port?.distance ?? 0, gate: null },
      };
    }
    case 'outResource':
      return { ...next, seen: { ...seen, outName: resourceName(value, world) } };
    case 'backResource':
      return { ...next, seen: { ...seen, backName: resourceName(value, world) } };
    case 'gate': {
      const gate = findGate(next, world);
      return {
        ...next,
        tollCap: '',
        seen: {
          ...seen,
          gate: gate ? { name: gate.name, resource: gate.resource, toll: gate.toll } : null,
        },
      };
    }
    case 'outTons':
    case 'backTons':
      // The first load entered is judged against the capacity on screen at that moment.
      return draft.outTons === '' && draft.backTons === ''
        ? { ...next, seen: { ...seen, capacity: world.capacity } }
        : next;
    default:
      return next;
  }
}

/** Lists choices whose underlying facts moved. Home stock is excluded: it fluctuates and is shown live. */
export function findStale(draft: Draft, world: World): Stale[] {
  const stale: Stale[] = [];
  const { seen } = draft;
  if (draft.port) {
    const port = findPort(draft, world);
    if (!port) stale.push('port');
    else if (!Object.is(shownDistance(port.distance), shownDistance(seen.distance)))
      stale.push('distance');
  }
  if (draft.outResource && !findCargo(draft.outResource, world)) stale.push('out');
  if (draft.backResource && !findCargo(draft.backResource, world)) stale.push('back');
  if (draft.gate) {
    const gate = findGate(draft, world);
    if (!gate || !seen.gate) stale.push('gate');
    else if (gate.resource !== seen.gate.resource) stale.push('denomination');
    else if (!Object.is(gate.toll, seen.gate.toll)) stale.push('toll');
  }
  if ((draft.outTons || draft.backTons) && !Object.is(world.capacity, seen.capacity))
    stale.push('capacity');
  return stale;
}

/** These can be accepted as they are; a vanished choice has to be replaced instead. */
const isAcceptable = (kind: Stale) =>
  kind === 'distance' || kind === 'denomination' || kind === 'toll' || kind === 'capacity';

/** Adopts the current figures. A cap typed for another denomination is never carried over. */
export function acceptChanges(draft: Draft, world: World): Draft {
  const port = findPort(draft, world);
  const gate = findGate(draft, world);
  const { seen } = draft;
  const sameDenomination = !gate || gate.resource === seen.gate?.resource;
  return {
    ...draft,
    tollCap: sameDenomination ? draft.tollCap : '',
    seen: {
      ...seen,
      distance: port?.distance ?? seen.distance,
      gate: gate ? { name: gate.name, resource: gate.resource, toll: gate.toll } : seen.gate,
      capacity: world.capacity,
    },
  };
}

export function assess(draft: Draft, world: World, language: Language): Assessment {
  const errors: Assessment['errors'] = {};
  const decimal = (field: Field, places: number, positive: boolean): number | null => {
    const parsed = parseDecimal(draft[field], places, language);
    const issue = parsed.issue ?? (positive && parsed.value === 0 ? 'positive' : null);
    if (issue === null) return parsed.value;
    errors[field] = issue;
    return null;
  };
  const whole = (field: Field, low: number, high: number): number | null => {
    const parsed = parseDecimal(draft[field], 0, language);
    if (parsed.value !== null && parsed.value >= low && parsed.value <= high) return parsed.value;
    errors[field] = parsed.issue === 'required' ? 'required' : 'range';
    return null;
  };
  const load = (field: 'outTons' | 'backTons'): number | null => {
    const tons = decimal(field, 3, true);
    if (tons !== null && !(tons <= world.capacity)) errors[field] = 'capacity';
    return tons;
  };
  const listed = (field: 'port' | 'outResource' | 'backResource', found: boolean) => {
    if (!draft[field]) errors[field] = 'choose';
    else if (!found) errors[field] = 'gone';
  };

  listed('port', findPort(draft, world) !== undefined);
  listed('outResource', findCargo(draft.outResource, world) !== undefined);
  listed('backResource', findCargo(draft.backResource, world) !== undefined);
  const period = whole('period', 1, 365);
  const outTons = load('outTons');
  const floor = decimal('floor', 3, false);
  const minimum = decimal('minimum', 6, true);
  const backTons = load('backTons');
  const maximum = decimal('maximum', 6, true);
  const refill = whole('refill', 0, 100);

  const gate = findGate(draft, world);
  let tollCap: number | null = null;
  if (draft.gate && !gate) errors.gate = 'gone';
  else if (gate && !quoteIsSound(gate)) errors.gate = 'quote';
  else if (gate) tollCap = gate.resource === null ? 0 : decimal('tollCap', 3, false);

  const stale = findStale(draft, world);
  let order: CircuitOrder | null = null;
  if (
    stale.length === 0 &&
    FIELDS.every((field) => errors[field] === undefined) &&
    period !== null &&
    outTons !== null &&
    floor !== null &&
    minimum !== null &&
    backTons !== null &&
    maximum !== null &&
    refill !== null
  ) {
    order = {
      port: draft.port,
      period,
      out: { resource: draft.outResource, tons: outTons, floor, minimum },
      back: { resource: draft.backResource, tons: backTons, maximum },
      gate: gate && tollCap !== null ? { id: gate.id, resource: gate.resource, tollCap } : null,
      refillBelow: refill,
    };
  }
  return {
    errors,
    stale,
    figures: { period, outTons, floor, minimum, backTons, maximum, tollCap, refill },
    order,
  };
}

/** Lawful but noteworthy situations: they inform the player and never block the review. */
export function findNotices(draft: Draft, world: World, { figures }: Assessment): Notice[] {
  const notices: Notice[] = [];
  const { outTons, floor, minimum, backTons, maximum, tollCap } = figures;
  const stock = findCargo(draft.outResource, world);
  const gate = findGate(draft, world);
  if (stock && outTons !== null && floor !== null && stockShortfall(stock.amount, outTons, floor) > 0)
    notices.push('stock');
  if (
    outTons !== null &&
    minimum !== null &&
    backTons !== null &&
    maximum !== null &&
    tradeTotal(outTons, minimum) < tradeTotal(backTons, maximum)
  )
    notices.push('coverage');
  if (gate && gate.resource !== null && tollCap !== null && tollCap < gate.toll) notices.push('tollCap');
  if (draft.outResource && draft.outResource === draft.backResource) notices.push('sameCargo');
  return notices;
}

/* ---------- Wording ---------- */

function issueText(field: Field, issue: Issue, t: Copy): string {
  if (issue === 'decimals') return t.decimals(field === 'minimum' || field === 'maximum' ? 6 : 3);
  if (issue === 'range') return field === 'period' ? t.periodRange : t.refillRange;
  return t.issues[issue];
}

function tollText(
  quote: { resource: string | null; toll: number },
  world: World,
  language: Language,
): string {
  return quote.resource === null
    ? COPY[language].free
    : `${formatNumber(quote.toll, language, 6)} ${resourceName(quote.resource, world)}`;
}

export function staleText(kind: Stale, draft: Draft, world: World, language: Language): string {
  const t = COPY[language];
  const { seen } = draft;
  const port = findPort(draft, world);
  const gate = findGate(draft, world);
  const before = seen.gate ? tollText(seen.gate, world, language) : '';
  const after = gate ? tollText(gate, world, language) : '';
  switch (kind) {
    case 'port':
      return t.stalePort(seen.portName);
    case 'distance':
      return t.staleDistance(
        seen.portName,
        formatNumber(seen.distance, language, 1),
        formatNumber(port?.distance ?? 0, language, 1),
      );
    case 'out':
      return t.staleCargo(seen.outName);
    case 'back':
      return t.staleCargo(seen.backName);
    case 'gate':
      return t.staleGate(seen.gate?.name ?? draft.gate);
    case 'denomination':
      return t.staleDenomination(seen.gate?.name ?? draft.gate, before, after);
    case 'toll':
      return t.staleToll(seen.gate?.name ?? draft.gate, before, after);
    case 'capacity':
      return t.staleCapacity(
        formatNumber(seen.capacity, language),
        formatNumber(world.capacity, language),
      );
  }
}

/* ---------- Controls ---------- */

type Control = {
  id: string;
  value: string;
  message: string | undefined;
  onChange: (value: string) => void;
  onBlur: () => void;
};

const describedBy = (id: string, hint: boolean, message: string | undefined) =>
  [hint ? `${id}-hint` : '', message ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;

function FieldError({ id, message }: { id: string; message: string | undefined }) {
  return message ? (
    <p className="pd-error" id={`${id}-error`}>
      {message}
    </p>
  ) : null;
}

function NumberField({
  control,
  label,
  hint,
  unit,
  whole,
}: {
  control: Control;
  label: string;
  hint: string;
  unit: string;
  whole: boolean;
}) {
  const { id, value, message, onChange, onBlur } = control;
  return (
    <div className="pd-field">
      <label htmlFor={id}>{label}</label>
      <div className="pd-input">
        <input
          id={id}
          type="text"
          inputMode={whole ? 'numeric' : 'decimal'}
          autoComplete="off"
          required
          value={value}
          aria-invalid={message ? true : undefined}
          aria-describedby={describedBy(id, true, message)}
          onChange={(event) => onChange(event.currentTarget.value)}
          onBlur={onBlur}
        />
        {unit && <span aria-hidden="true">{unit}</span>}
      </div>
      <p className="pd-hint" id={`${id}-hint`}>
        {hint}
      </p>
      <FieldError id={id} message={message} />
    </div>
  );
}

function SelectField({
  control,
  label,
  placeholder,
  options,
  missing,
}: {
  control: Control;
  label: string;
  placeholder: string;
  missing: string;
  options: readonly { id: string; label: string }[];
}) {
  const { id, value, message, onChange, onBlur } = control;
  return (
    <div className="pd-field pd-wide">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        required
        value={value}
        aria-invalid={message ? true : undefined}
        aria-describedby={describedBy(id, false, message)}
        onChange={(event) => onChange(event.currentTarget.value)}
        onBlur={onBlur}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {value !== '' && !options.some((option) => option.id === value) && (
          <option value={value} disabled>
            {missing}
          </option>
        )}
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <FieldError id={id} message={message} />
    </div>
  );
}

function Panel({
  id,
  title,
  icon,
  children,
}: {
  id: string;
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="pd-panel" aria-labelledby={id}>
      <h3 id={id}>
        {icon}
        {title}
      </h3>
      <div className="pd-grid">{children}</div>
    </section>
  );
}

/** Decorative brass scale; the same figures are always given as text. */
function LoadScale({ tons, capacity }: { tons: number | null; capacity: number }) {
  const share = tons !== null && capacity > 0 ? Math.min(1, tons / capacity) : 0;
  return (
    <div className="pd-scale pd-wide" aria-hidden="true">
      <span style={{ width: `${share * 100}%` }} />
    </div>
  );
}

export function RoutePicker({
  id,
  language,
  world,
  draft,
  message,
  onChoose,
}: {
  id: string;
  language: Language;
  world: World;
  draft: Draft;
  message: string | undefined;
  onChoose: (gate: string) => void;
}) {
  const t = COPY[language];
  const gates = world.gates.filter(({ port }) => draft.port !== '' && port === draft.port);
  const hint = draft.port === '' ? t.routeNoPort : gates.length === 0 ? t.routeNoGate : t.routeHint;
  const quote = (gate: Gate) => {
    if (!quoteIsSound(gate)) return t.badQuote;
    return gate.resource === null ? t.free : t.toll(tollText(gate, world, language));
  };
  const choice = (value: string, inputId: string, name: string, detail: string, disabled: boolean) => (
    <label className="pd-route" key={inputId}>
      <input
        type="radio"
        id={inputId}
        name={`${id}-choice`}
        value={value}
        checked={draft.gate === value}
        disabled={disabled}
        onChange={() => onChoose(value)}
      />
      <span>
        <strong>{name}</strong>
        <small>{detail}</small>
      </span>
    </label>
  );
  return (
    <fieldset
      className="pd-routes pd-wide"
      role="radiogroup"
      aria-labelledby={`${id}-legend`}
      aria-invalid={message ? true : undefined}
      aria-describedby={describedBy(id, true, message)}
    >
      <legend id={`${id}-legend`} className="pd-hidden">
        {t.route}
      </legend>
      {choice('', id, t.direct, t.directDetail, false)}
      {gates.map((gate, index) =>
        choice(gate.id, `${id}-${index}`, gate.name, quote(gate), !quoteIsSound(gate)),
      )}
      <p className="pd-hint" id={`${id}-hint`}>
        {hint}
      </p>
      <FieldError id={id} message={message} />
    </fieldset>
  );
}

export function StaleAlert({
  id,
  language,
  world,
  draft,
  stale,
  onAccept,
}: {
  id: string;
  language: Language;
  world: World;
  draft: Draft;
  stale: readonly Stale[];
  onAccept: () => void;
}) {
  const t = COPY[language];
  if (stale.length === 0) return null;
  return (
    <div className="pd-stale" id={id} tabIndex={-1} role="group" aria-labelledby={`${id}-title`}>
      <div role="alert">
        <p id={`${id}-title`}>
          <strong>{t.staleTitle}</strong>
        </p>
        <p>{t.staleBody}</p>
        <ul>
          {stale.map((kind) => (
            <li key={kind}>{staleText(kind, draft, world, language)}</li>
          ))}
        </ul>
      </div>
      {stale.some(isAcceptable) && (
        <button type="button" className="pd-button" onClick={onAccept}>
          <RefreshCw size={18} aria-hidden="true" />
          {t.accept}
        </button>
      )}
    </div>
  );
}

/** Composes a circuit draft and hands it to the parent, which owns the binding review. */
export function PassageDesk(props: PassageDeskProps) {
  const { language, capacity, busy, error, onReview, onCancel } = props;
  const world: World = props;
  const t = COPY[language];
  const uid = useId();
  const reviewButton = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState<Draft>(() => createDraft(world));
  const [limits, setLimits] = useState(() => editLimits());
  const fuelLimits = readLimits(limits);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [attempted, setAttempted] = useState(false);

  const assessment = assess(draft, world, language);
  const { errors, stale, figures, order } = assessment;
  const { outTons, floor, minimum, backTons, maximum } = figures;
  const number = (value: number) => formatNumber(value, language);

  const change = (field: Field, value: string) =>
    setDraft((current) => editDraft(current, field, value, world));
  /** Omissions wait for a review attempt; malformed values show on leaving; lost choices show at once. */
  const messageFor = (field: Field): string | undefined => {
    const issue = errors[field];
    if (!issue) return undefined;
    const omitted = issue === 'required' || issue === 'choose';
    const shown =
      attempted || issue === 'gone' || issue === 'quote' || (touched[field] === true && !omitted);
    return shown ? issueText(field, issue, t) : undefined;
  };
  const control = (field: Field): Control => ({
    id: `${uid}-${field}`,
    value: draft[field],
    message: messageFor(field),
    onChange: (value) => change(field, value),
    onBlur: () => setTouched((current) => ({ ...current, [field]: true })),
  });

  const submit = () => {
    if (busy) return;
    if (order && fuelLimits) {
      // The fields are locked while busy, so park the focus on a control that stays reachable.
      reviewButton.current?.focus();
      onReview({ ...order, fuelLimits });
      return;
    }
    setAttempted(true);
    const target = stale.length > 0 ? 'stale' : FIELDS.find((field) => errors[field] !== undefined);
    if (target) document.getElementById(`${uid}-${target}`)?.focus();
    else reviewButton.current?.form?.querySelector<HTMLInputElement>('.fuel-policy [aria-invalid=true]')?.focus();
  };
  const accept = () => {
    // The accept button disappears with the alert.
    reviewButton.current?.focus();
    setDraft((current) => acceptChanges(current, world));
  };

  const port = findPort(draft, world);
  const gate = findGate(draft, world);
  const stock = findCargo(draft.outResource, world);
  const proceeds = outTons !== null && minimum !== null ? tradeTotal(outTons, minimum) : null;
  const cost = backTons !== null && maximum !== null ? tradeTotal(backTons, maximum) : null;
  const balance = proceeds !== null && cost !== null ? proceeds - cost : null;
  const total = (value: bigint | null) => (value === null ? t.pending : formatTotal(value, language));
  const missing =
    stock && outTons !== null && floor !== null ? stockShortfall(stock.amount, outTons, floor) : null;
  const stockCell =
    !stock || outTons === null || floor === null || missing === null
      ? t.pending
      : missing > 0
        ? t.stockShort
        : t.stockValue(number(stock.amount - outTons), number(floor));
  const noticeDetail: Record<Notice, string> = {
    stock: number(missing ?? 0),
    coverage: balance !== null && balance < 0n ? formatTotal(-balance, language) : '',
    tollCap: '',
    sameCargo: '',
  };
  const rows: readonly (readonly [string, string])[] = [
    [t.proceeds, total(proceeds)],
    [t.cost, total(cost)],
    [t.balance, total(balance)],
    [t.stockLeft, stockCell],
    [
      t.hold,
      outTons === null || backTons === null
        ? t.pending
        : t.holdValue(number(outTons), number(backTons), number(capacity)),
    ],
  ];
  const tollResource = gate && gate.resource !== null ? resourceName(gate.resource, world) : null;
  const refill = control('refill');

  return (
    <section className="passage-desk" lang={language} aria-labelledby={`${uid}-title`}>
      <form
        noValidate
        aria-busy={busy}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <header className="pd-head">
          <h2 id={`${uid}-title`}>{t.title}</h2>
          <p className="pd-line">
            {homeName(world)} ⇄ {port?.name ?? t.choosePort}
          </p>
          <p>{t.intro}</p>
        </header>

        <StaleAlert
          id={`${uid}-stale`}
          language={language}
          world={world}
          draft={draft}
          stale={stale}
          onAccept={accept}
        />

        <fieldset className="pd-body" disabled={busy}>
          <Panel id={`${uid}-voyage`} title={t.voyage} icon={<Anchor size={18} aria-hidden="true" />}>
            <SelectField
              control={control('port')}
              label={t.port}
              placeholder={t.pick}
              missing={t.unavailable(draft.seen.portName)}
              options={destinations(world).map(({ id, name, distance }) => ({
                id,
                label: `${name}, ${t.distance(formatNumber(distance, language, 1))}`,
              }))}
            />
            <NumberField
              control={control('period')}
              label={t.period}
              hint={t.periodHint}
              unit={t.days}
              whole
            />
          </Panel>

          <Panel id={`${uid}-out`} title={t.out} icon={<Package size={18} aria-hidden="true" />}>
            <SelectField
              control={control('outResource')}
              label={t.outResource}
              placeholder={t.pick}
              missing={t.unavailable(draft.seen.outName)}
              options={world.cargo.map(({ id, name, amount }) => ({
                id,
                label: `${name}, ${number(amount)} T`,
              }))}
            />
            <NumberField
              control={control('outTons')}
              label={t.outTons}
              hint={t.holdHint(number(capacity))}
              unit="T"
              whole={false}
            />
            <NumberField
              control={control('floor')}
              label={t.floor}
              hint={t.floorHint}
              unit="T"
              whole={false}
            />
            <LoadScale tons={outTons} capacity={capacity} />
            <NumberField
              control={control('minimum')}
              label={t.minimum}
              hint={t.minimumHint}
              unit="/ T"
              whole={false}
            />
          </Panel>

          <Panel id={`${uid}-back`} title={t.back} icon={<Package size={18} aria-hidden="true" />}>
            <SelectField
              control={control('backResource')}
              label={t.backResource}
              placeholder={t.pick}
              missing={t.unavailable(draft.seen.backName)}
              options={world.cargo.map(({ id, name }) => ({ id, label: name }))}
            />
            <NumberField
              control={control('backTons')}
              label={t.backTons}
              hint={t.holdHint(number(capacity))}
              unit="T"
              whole={false}
            />
            <NumberField
              control={control('maximum')}
              label={t.maximum}
              hint={t.maximumHint}
              unit="/ T"
              whole={false}
            />
            <LoadScale tons={backTons} capacity={capacity} />
            <p className="pd-rule pd-wide">{t.noCredit}</p>
          </Panel>

          <Panel id={`${uid}-route`} title={t.route} icon={<Route size={18} aria-hidden="true" />}>
            <RoutePicker
              id={`${uid}-gate`}
              language={language}
              world={world}
              draft={draft}
              message={messageFor('gate')}
              onChoose={(value) => change('gate', value)}
            />
            {tollResource !== null && (
              <NumberField
                control={control('tollCap')}
                label={t.tollCap(tollResource)}
                hint={t.tollCapHint(tollResource)}
                unit=""
                whole={false}
              />
            )}
          </Panel>

          <Panel id={`${uid}-fuel`} title={t.fuel} icon={<Fuel size={18} aria-hidden="true" />}>
            <div className="pd-field pd-wide">
              <div className="pd-gauge">
                <label htmlFor={refill.id}>{t.refill}</label>
                <output htmlFor={refill.id}>{t.percent(refill.value)}</output>
              </div>
              <Analog
                kind="horizontal"
                id={refill.id}
                min={0}
                max={100}
                step={1}
                value={Number(refill.value)}
                name={t.refill}
                formatted={t.percent(refill.value)}
                describedBy={describedBy(refill.id, true, refill.message)}
                onValue={(n) => refill.onChange(String(n))}
                disabled={busy}
                onBlur={refill.onBlur}
              />
              <div className="pd-ticks" aria-hidden="true">
                <span>0</span>
                <span>25</span>
                <span>50</span>
                <span>75</span>
                <span>100</span>
              </div>
              <p className="pd-hint" id={`${refill.id}-hint`}>
                {t.refillHint}
              </p>
              <FieldError id={refill.id} message={refill.message} />
            </div>
            <FuelFields lang={language} scope="flight" draft={limits} change={setLimits} ship={props.shipLimits} />
          </Panel>
        </fieldset>

        <section className="pd-preview" aria-labelledby={`${uid}-preview`}>
          <h3 id={`${uid}-preview`}>{t.preview}</h3>
          <dl>
            {rows.map(([term, value]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="pd-hint">{t.balanceHint}</p>
          <div role="status">
            {findNotices(draft, world, assessment).map((notice) => (
              <p className="pd-notice" key={notice}>
                {t.notices[notice](noticeDetail[notice])}
              </p>
            ))}
          </div>
        </section>

        <footer className="pd-actions">
          {error && (
            <p className="pd-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" ref={reviewButton} className="pd-button pd-primary" aria-disabled={busy}>
            <ClipboardCheck size={18} aria-hidden="true" />
            {busy ? t.busy : t.review}
          </button>
          <button type="button" className="pd-button" onClick={onCancel}>
            <X size={18} aria-hidden="true" />
            {t.cancel}
          </button>
        </footer>
      </form>
    </section>
  );
}
