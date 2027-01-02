/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { sentence, type Told } from '../i18n/notices';
import {
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp, Flag, Lock, Minus, Plus, Trash2, X } from 'lucide-react';
import './patrol.css';

// ---------------------------------------------------------------------------
// Public contract
// ---------------------------------------------------------------------------

export type PatrolLang = 'en' | 'fr';
export type PatrolEngage = 'hold' | 'retaliate' | 'unknown' | 'all';

export type PatrolPort = {
  id: string;
  name: string;
  x: number;
  y: number;
};

export type PatrolValue = {
  points: string[];
  period: number;
  engage: 'hold' | 'retaliate' | 'unknown' | 'all';
};

export type PatrolEditorProps = {
  lang: PatrolLang;
  ports: readonly PatrolPort[];
  value: PatrolValue;
  onValue: (v: PatrolValue) => void;
  locked?: boolean;
};

export const PATROL_MIN_STOPS = 2;
export const PATROL_MAX_STOPS = 6;
export const PATROL_MIN_PERIOD = 1;
export const PATROL_MAX_PERIOD = 365;

const ENGAGE_RULES: readonly PatrolEngage[] = ['hold', 'retaliate', 'unknown', 'all'];
const PERIOD_PRESETS: readonly number[] = [1, 7, 30, 90, 365];

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

type Point = { x: number; y: number };

const DECIMALS: Record<PatrolLang, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en', { minimumFractionDigits: 1, maximumFractionDigits: 2 }),
  fr: new Intl.NumberFormat('fr', { minimumFractionDigits: 1, maximumFractionDigits: 2 }),
};

const SCALE_DIGITS: Record<PatrolLang, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en', { maximumSignificantDigits: 1 }),
  fr: new Intl.NumberFormat('fr', { maximumSignificantDigits: 1 }),
};

/** Rounds to two decimals and folds negative zero, so "-0.0" is never shown. */
function round2(n: number): number {
  const rounded = Number(n.toFixed(2));
  return rounded === 0 ? 0 : rounded;
}

function formatParsecs(length: number, lang: PatrolLang): string {
  if (length > 0 && round2(length) === 0) {
    return `< ${DECIMALS[lang].format(0.01)}\u00a0pc`;
  }
  return `${DECIMALS[lang].format(round2(length))}\u00a0pc`;
}

function formatPosition(point: Point, lang: PatrolLang): string {
  const format = DECIMALS[lang];
  return `${format.format(round2(point.x))} ; ${format.format(round2(point.y))}`;
}

function isLocated(point: Point | null | undefined): point is Point {
  return point != null && Number.isFinite(point.x) && Number.isFinite(point.y);
}

function distance(a: Point | undefined, b: Point | undefined): number | null {
  if (!isLocated(a) || !isLocated(b)) return null;
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  return Number.isFinite(length) ? length : null;
}

function isValidPeriod(period: number): boolean {
  return Number.isInteger(period) && period >= PATROL_MIN_PERIOD && period <= PATROL_MAX_PERIOD;
}

/** Nearest legal cadence. A non-finite input falls back to the minimum. */
export function clampPeriod(period: number): number {
  if (!Number.isFinite(period)) return PATROL_MIN_PERIOD;
  return Math.min(PATROL_MAX_PERIOD, Math.max(PATROL_MIN_PERIOD, Math.round(period)));
}

/** Strict reading of typed text: whole days within bounds, otherwise null. */
export function parsePeriod(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const period = Number(trimmed);
  return isValidPeriod(period) ? period : null;
}

// ---------------------------------------------------------------------------
// Stop list operations. Each returns a new array; illegal requests change nothing.
// ---------------------------------------------------------------------------

export function addStop(points: readonly string[], id: string): string[] {
  if (points.length >= PATROL_MAX_STOPS || points.includes(id)) return [...points];
  return [...points, id];
}

export function replaceStop(points: readonly string[], index: number, id: string): string[] {
  if (points.includes(id)) return [...points];
  return points.map((point, i) => (i === index ? id : point));
}

export function removeStop(points: readonly string[], index: number): string[] {
  return points.filter((_, i) => i !== index);
}

export function moveStop(points: readonly string[], from: number, to: number): string[] {
  const next = [...points];
  const moved = next[from];
  if (moved === undefined || !Number.isInteger(to) || to < 0 || to >= next.length) return next;
  next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Changes the departure without altering the circuit: the loop is rotated. */
export function startAt(points: readonly string[], index: number): string[] {
  if (!Number.isInteger(index) || index < 0 || index >= points.length) return [...points];
  return [...points.slice(index), ...points.slice(0, index)];
}

// ---------------------------------------------------------------------------
// Ports, legs and search
// ---------------------------------------------------------------------------

function indexPorts(ports: readonly PatrolPort[]): Map<string, PatrolPort> {
  const index = new Map<string, PatrolPort>();
  for (const port of ports) {
    if (!index.has(port.id)) index.set(port.id, port);
  }
  return index;
}

function labelOf(id: string, port: PatrolPort | undefined): string {
  return port?.name.trim() || id;
}

export type PatrolLeg = {
  /** Zero-based positions in the stop list. */
  from: number;
  to: number;
  /** Parsecs, or null when either end has no usable position. */
  length: number | null;
};

/** One outbound leg per stop; the last one returns to the departure. */
export function patrolLegs(ports: readonly PatrolPort[], points: readonly string[]): PatrolLeg[] {
  if (points.length < 2) return [];
  const index = indexPorts(ports);
  return points.map((id, from) => {
    const to = (from + 1) % points.length;
    return { from, to, length: distance(index.get(id), index.get(points[to] ?? '')) };
  });
}

/** Full loop in parsecs, or null as soon as one leg cannot be measured. */
export function loopLength(legs: readonly PatrolLeg[]): number | null {
  if (legs.length === 0) return null;
  let total = 0;
  for (const leg of legs) {
    if (leg.length === null) return null;
    total += leg.length;
  }
  return Number.isFinite(total) ? total : null;
}

function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\u2212/g, '-')
    .toLowerCase()
    .trim();
}

function coordinateTokens(needle: string, comma: '.' | ' '): string[] | null {
  const tokens = needle
    .replace(/[()]/g, ' ')
    .replace(/,/g, comma)
    .split(/[\s;/]+/)
    .filter((token) => token !== '')
    .map((token) => token.replace(/^\+/, ''));
  const numeric = tokens.every((token) => /^-?(?:\d+\.?\d*|\.\d+)$/.test(token));
  return numeric && (tokens.length === 1 || tokens.length === 2) ? tokens : null;
}

function coordinateStartsWith(coordinate: number, token: string): boolean {
  if (!Number.isFinite(coordinate)) return false;
  return round2(coordinate).toFixed(2).startsWith(token) || String(coordinate).startsWith(token);
}

/**
 * Keeps the ports whose name contains every typed word (case and accents
 * ignored) or whose coordinates begin with the typed figures. One figure is
 * tried on both axes, two are read as x then y. "12,5" is ambiguous between a
 * French decimal and a pair, so both readings are accepted.
 */
export function filterPorts(ports: readonly PatrolPort[], query: string): PatrolPort[] {
  const needle = fold(query);
  if (needle === '') return [...ports];
  const words = needle.split(/\s+/);
  const readings = [coordinateTokens(needle, '.'), coordinateTokens(needle, ' ')];
  return ports.filter((port) => {
    const name = fold(port.name);
    if (words.every((word) => name.includes(word))) return true;
    return readings.some((tokens) => {
      const first = tokens?.[0];
      if (first === undefined) return false;
      const second = tokens?.[1];
      return second === undefined
        ? coordinateStartsWith(port.x, first) || coordinateStartsWith(port.y, first)
        : coordinateStartsWith(port.x, first) && coordinateStartsWith(port.y, second);
    });
  });
}

// ---------------------------------------------------------------------------
// Chart geometry
// ---------------------------------------------------------------------------

export type RouteFrame = { width: number; height: number; pad: number };
export type RouteProjection = {
  /** Same order as the input; null where there was no usable position. */
  spots: (Point | null)[];
  /** Drawing units per parsec; 0 when every stop shares one position. */
  scale: number;
};
export type RouteBadge = Point & { width: number; stops: number[]; text: string };

export const ROUTE_FRAME: RouteFrame = { width: 280, height: 180, pad: 36 };
const BADGE_HEIGHT = 17;

/** Fits the route with one scale on both axes, x to the right and y upwards. */
export function projectRoute(
  points: readonly (Point | null | undefined)[],
  frame: RouteFrame = ROUTE_FRAME,
): RouteProjection {
  const located = points.filter(isLocated);
  if (located.length === 0) return { spots: points.map(() => null), scale: 0 };

  const xs = located.map((point) => point.x);
  const ys = located.map((point) => point.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  // A zero span gives an infinite ratio, which leaves the other axis in charge.
  const fit = Math.min(
    (frame.width - 2 * frame.pad) / (maxX - minX),
    (frame.height - 2 * frame.pad) / (maxY - minY),
  );
  const scale = Number.isFinite(fit) ? fit : 0;
  // Halving first keeps the midpoint finite for extreme coordinates.
  const midX = minX / 2 + maxX / 2;
  const midY = minY / 2 + maxY / 2;

  return {
    scale,
    spots: points.map((point) =>
      isLocated(point)
        ? {
            x: frame.width / 2 + (point.x - midX) * scale,
            y: frame.height / 2 - (point.y - midY) * scale,
          }
        : null,
    ),
  };
}

function makeBadge(stops: number[], x: number, y: number, frame: RouteFrame): RouteBadge {
  const text = stops.map((stop) => stop + 1).join('·');
  const width = 9 + 7 * text.length;
  const margin = width / 2 + 2;
  return {
    stops,
    text,
    width,
    x: Math.min(frame.width - margin, Math.max(margin, x)),
    y,
  };
}

/** Stop numbers for the chart. Numbers that would overlap share one badge. */
export function routeBadges(
  spots: readonly (Point | null)[],
  frame: RouteFrame = ROUTE_FRAME,
): RouteBadge[] {
  const badges = spots.flatMap((spot, i) =>
    spot === null ? [] : [makeBadge([i], spot.x, spot.y, frame)],
  );
  const mergeOne = (): boolean => {
    for (const [i, a] of badges.entries()) {
      for (const [j, b] of badges.entries()) {
        if (j <= i) continue;
        const apart =
          Math.abs(a.x - b.x) >= (a.width + b.width) / 2 + 2 || Math.abs(a.y - b.y) >= BADGE_HEIGHT + 2;
        if (apart) continue;
        const total = a.stops.length + b.stops.length;
        const x = (a.x * a.stops.length + b.x * b.stops.length) / total;
        const y = (a.y * a.stops.length + b.y * b.stops.length) / total;
        const stops = [...a.stops, ...b.stops].sort((m, n) => m - n);
        badges.splice(j, 1);
        badges[i] = makeBadge(stops, x, y, frame);
        return true;
      }
    }
    return false;
  };
  // Each merge removes a badge, so this always ends.
  while (mergeOne());
  return badges;
}

/** Largest 1, 2 or 5 step that fits, for an honest distance scale. */
export function scaleBar(scale: number, maxWidth = 80): { length: number; width: number } | null {
  const longest = maxWidth / scale;
  if (!(scale > 0) || !(longest >= 1e-6 && longest <= 1e9)) return null;
  const power = 10 ** Math.floor(Math.log10(longest));
  const length = [5, 2, 1].map((step) => step * power).find((step) => step <= longest);
  return length === undefined ? null : { length, width: length * scale };
}

/** Arrowhead just past the middle, so out-and-back legs keep both arrows apart. */
function arrowHead(a: Point, b: Point): string | null {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length < 16) return null;
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  const tip = { x: a.x + ux * length * 0.62, y: a.y + uy * length * 0.62 };
  const back = { x: tip.x - ux * 8, y: tip.y - uy * 8 };
  return [tip, { x: back.x - uy * 4, y: back.y + ux * 4 }, { x: back.x + uy * 4, y: back.y - ux * 4 }]
    .map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`)
    .join(' ');
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

type PatrolText = {
  title: string;
  locked: string;
  chart: string;
  chartEmpty: string;
  chartLabel: (stops: string) => string;
  axes: string;
  loop: string;
  shownLeg: string;
  notMeasured: string;
  stops: string;
  stopCount: (count: number) => string;
  noStops: string;
  departure: string;
  missing: string;
  noPosition: string;
  drift: (length: string) => string;
  legTo: (name: string) => string;
  legBack: (name: string) => string;
  actions: (position: number, name: string) => string;
  up: (position: number, name: string) => string;
  down: (position: number, name: string) => string;
  first: (position: number, name: string) => string;
  replace: (position: number, name: string) => string;
  remove: (position: number, name: string) => string;
  pickAdd: string;
  pickReplace: (position: number, name: string) => string;
  filter: string;
  filterHint: string;
  available: string;
  matches: (shown: number, total: number) => string;
  hidden: (count: number) => string;
  measuredFrom: (position: number, name: string) => string;
  noMatch: string;
  add: string;
  confirmReplace: string;
  cancel: string;
  full: string;
  cadence: string;
  cadenceLabel: string;
  days: (count: number) => string;
  fewer: string;
  more: string;
  cadenceError: string;
  engage: string;
  rules: Record<PatrolEngage, { name: string; detail: string }>;
  checks: string;
  clear: string;
  saidMoved: (name: string, position: number, count: number) => string;
  saidFirst: (name: string) => string;
  saidRemoved: (name: string) => string;
  saidAdded: (name: string, position: number) => string;
  saidReplaced: (before: string, after: string) => string;
  warnFew: string;
  warnMany: string;
  warnDuplicate: (name: string) => string;
  warnMissing: (position: number, id: string) => string;
  warnPosition: (position: number, name: string) => string;
  warnZero: string;
  warnLength: string;
  warnPeriod: string;
  warnEngage: string;
};

const TEXT: Record<PatrolLang, PatrolText> = {
  en: {
    title: 'Patrol order',
    locked: 'Order locked: read only.',
    chart: 'Route',
    chartEmpty: 'No position to plot',
    chartLabel: (stops) => `Patrol route, in order: ${stops}, then back to the departure.`,
    axes: 'x → · y ↑',
    loop: 'Full loop',
    shownLeg: 'Leg shown',
    notMeasured: 'not measurable',
    stops: 'Stops',
    stopCount: (count) => `${count} of ${PATROL_MAX_STOPS}`,
    noStops: 'No stop yet. Add at least two ports.',
    departure: 'Departure',
    missing: 'Port no longer listed',
    noPosition: 'Position unknown',
    drift: (length) => `Moved ${length} since this panel opened`,
    legTo: (name) => `to ${name}`,
    legBack: (name) => `back to ${name}`,
    actions: (position, name) => `Stop ${position}, ${name}`,
    up: (position, name) => `Move stop ${position}, ${name}, earlier`,
    down: (position, name) => `Move stop ${position}, ${name}, later`,
    first: (position, name) => `Start the loop at stop ${position}, ${name}`,
    replace: (position, name) => `Replace stop ${position}, ${name}`,
    remove: (position, name) => `Remove stop ${position}, ${name}`,
    pickAdd: 'Add a stop',
    pickReplace: (position, name) => `Replace stop ${position}: ${name}`,
    filter: 'Filter by name or coordinates',
    filterHint: 'Example of coordinates: 12.5 ; -3. Up and Down choose, Enter confirms.',
    available: 'Available ports',
    matches: (shown, total) => `${shown} of ${total} available`,
    hidden: (count) => `${count} without a known position, not offered.`,
    measuredFrom: (position, name) => `Distances from stop ${position}, ${name}.`,
    noMatch: 'No matching port',
    add: 'Add stop',
    confirmReplace: 'Replace stop',
    cancel: 'Cancel replacement',
    full: `All ${PATROL_MAX_STOPS} stops are used. Remove or replace one.`,
    cadence: 'Cadence',
    cadenceLabel: 'One loop every (game days)',
    days: (count) => (count === 1 ? '1 game day' : `${count} game days`),
    fewer: 'One day less',
    more: 'One day more',
    cadenceError: `Enter a whole number from ${PATROL_MIN_PERIOD} to ${PATROL_MAX_PERIOD}.`,
    engage: 'Opening fire',
    rules: {
      hold: { name: 'Never fire', detail: 'Holds fire even when attacked.' },
      retaliate: {
        name: 'Return fire only',
        detail: 'Fires only at a vessel that has fired on this patrol first.',
      },
      unknown: {
        name: 'Fire on unidentified vessels',
        detail:
          'Fires first at any vessel it cannot identify. Against identified vessels, returns fire only.',
      },
      all: {
        name: 'Fire on every vessel',
        detail: 'Fires first at any vessel, identified or not.',
      },
    },
    checks: 'Order check',
    clear: 'No fault found.',
    saidMoved: (name, position, count) => `${name} is now stop ${position} of ${count}.`,
    saidFirst: (name) => `The loop now starts at ${name}.`,
    saidRemoved: (name) => `${name} removed.`,
    saidAdded: (name, position) => `${name} added as stop ${position}.`,
    saidReplaced: (before, after) => `${before} replaced by ${after}.`,
    warnFew: `A patrol needs at least ${PATROL_MIN_STOPS} stops.`,
    warnMany: `A patrol has at most ${PATROL_MAX_STOPS} stops.`,
    warnDuplicate: (name) => `${name} appears more than once. Each stop must be unique.`,
    warnMissing: (position, id) =>
      `Stop ${position}: port ${id} is no longer listed. Replace or remove it.`,
    warnPosition: (position, name) => `Stop ${position}: ${name} has no known position.`,
    warnZero: 'All stops share the same position: the loop covers no distance.',
    warnLength: 'These coordinates are too far apart to measure the loop.',
    warnPeriod: `The cadence must be a whole number from ${PATROL_MIN_PERIOD} to ${PATROL_MAX_PERIOD} game days.`,
    warnEngage: 'Choose a rule for opening fire.',
  },
  fr: {
    title: 'Ordre de patrouille',
    locked: 'Ordre verrouillé\u00a0: lecture seule.',
    chart: 'Route',
    chartEmpty: 'Aucune position à tracer',
    chartLabel: (stops) => `Route de patrouille, dans l’ordre\u00a0: ${stops}, puis retour au départ.`,
    axes: 'x → · y ↑',
    loop: 'Boucle complète',
    shownLeg: 'Étape affichée',
    notMeasured: 'non mesurable',
    stops: 'Escales',
    stopCount: (count) => `${count} sur ${PATROL_MAX_STOPS}`,
    noStops: 'Aucune escale. Ajoutez au moins deux ports.',
    departure: 'Départ',
    missing: 'Port absent de la liste',
    noPosition: 'Position inconnue',
    drift: (length) => `Déplacé de ${length} depuis l’ouverture du panneau`,
    legTo: (name) => `vers ${name}`,
    legBack: (name) => `retour à ${name}`,
    actions: (position, name) => `Escale ${position}, ${name}`,
    up: (position, name) => `Avancer l’escale ${position}, ${name}`,
    down: (position, name) => `Reculer l’escale ${position}, ${name}`,
    first: (position, name) => `Commencer la boucle à l’escale ${position}, ${name}`,
    replace: (position, name) => `Remplacer l’escale ${position}, ${name}`,
    remove: (position, name) => `Retirer l’escale ${position}, ${name}`,
    pickAdd: 'Ajouter une escale',
    pickReplace: (position, name) => `Remplacer l’escale ${position}\u00a0: ${name}`,
    filter: 'Filtrer par nom ou coordonnées',
    filterHint: 'Exemple de coordonnées\u00a0: 12,5 ; -3. Haut et Bas choisissent, Entrée valide.',
    available: 'Ports disponibles',
    matches: (shown, total) => `${shown} sur ${total} disponibles`,
    hidden: (count) => `${count} sans position connue, non proposés.`,
    measuredFrom: (position, name) => `Distances depuis l’escale ${position}, ${name}.`,
    noMatch: 'Aucun port correspondant',
    add: 'Ajouter l’escale',
    confirmReplace: 'Remplacer l’escale',
    cancel: 'Annuler le remplacement',
    full: `Les ${PATROL_MAX_STOPS} escales sont prises. Retirez ou remplacez-en une.`,
    cadence: 'Cadence',
    cadenceLabel: 'Une boucle tous les (jours de jeu)',
    days: (count) => (count < 2 ? `${count} jour de jeu` : `${count} jours de jeu`),
    fewer: 'Un jour de moins',
    more: 'Un jour de plus',
    cadenceError: `Saisissez un nombre entier de ${PATROL_MIN_PERIOD} à ${PATROL_MAX_PERIOD}.`,
    engage: 'Ouverture du feu',
    rules: {
      hold: { name: 'Ne jamais tirer', detail: 'Ne tire pas, même sous le feu.' },
      retaliate: {
        name: 'Riposter seulement',
        detail: 'Tire uniquement sur un vaisseau qui a d’abord tiré sur la patrouille.',
      },
      unknown: {
        name: 'Tirer sur les vaisseaux non identifiés',
        detail:
          'Tire en premier sur tout vaisseau non identifié. Face aux vaisseaux identifiés, riposte seulement.',
      },
      all: {
        name: 'Tirer sur tous les vaisseaux',
        detail: 'Tire en premier sur tout vaisseau, identifié ou non.',
      },
    },
    checks: 'Contrôle de l’ordre',
    clear: 'Aucun défaut relevé.',
    saidMoved: (name, position, count) => `${name} est maintenant l’escale ${position} sur ${count}.`,
    saidFirst: (name) => `La boucle commence maintenant à ${name}.`,
    saidRemoved: (name) => `Escale retirée\u00a0: ${name}.`,
    saidAdded: (name, position) => `Escale ${position} ajoutée\u00a0: ${name}.`,
    saidReplaced: (before, after) => `Escale remplacée\u00a0: ${after} au lieu de ${before}.`,
    warnFew: `Une patrouille demande au moins ${PATROL_MIN_STOPS} escales.`,
    warnMany: `Une patrouille compte au plus ${PATROL_MAX_STOPS} escales.`,
    warnDuplicate: (name) => `${name} figure plusieurs fois. Chaque escale doit être unique.`,
    warnMissing: (position, id) =>
      `Escale ${position}\u00a0: le port ${id} est absent de la liste. Remplacez-le ou retirez-le.`,
    warnPosition: (position, name) => `Escale ${position}\u00a0: la position de ${name} est inconnue.`,
    warnZero: 'Toutes les escales ont la même position\u00a0: la boucle ne parcourt rien.',
    warnLength: 'Ces coordonnées sont trop éloignées pour mesurer la boucle.',
    warnPeriod: `La cadence doit être un nombre entier de ${PATROL_MIN_PERIOD} à ${PATROL_MAX_PERIOD} jours de jeu.`,
    warnEngage: 'Choisissez une règle d’ouverture du feu.',
  },
};

/** The signed rule in words, as the editor writes it. */
export function firingOrder(rule: PatrolEngage, lang: PatrolLang): string {
  const text = TEXT[lang];
  return `${text.engage} · ${text.rules[rule].name}`;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/**
 * Faults that make the order unfit to send, in reading order. An empty array
 * means the order is well formed for the given ports.
 */
export function patrolWarnings(
  ports: readonly PatrolPort[],
  value: PatrolValue,
  lang: PatrolLang,
): string[] {
  const t = TEXT[lang];
  const index = indexPorts(ports);
  const { points } = value;
  const warnings: string[] = [];

  if (points.length < PATROL_MIN_STOPS) warnings.push(t.warnFew);
  if (points.length > PATROL_MAX_STOPS) warnings.push(t.warnMany);

  const repeated = new Set(points.filter((id, i) => points.indexOf(id) !== i));
  for (const id of repeated) warnings.push(t.warnDuplicate(labelOf(id, index.get(id))));

  let allLocated = true;
  points.forEach((id, i) => {
    if (points.indexOf(id) !== i) return;
    const port = index.get(id);
    if (port === undefined) {
      allLocated = false;
      warnings.push(t.warnMissing(i + 1, id));
    } else if (!isLocated(port)) {
      allLocated = false;
      warnings.push(t.warnPosition(i + 1, labelOf(id, port)));
    }
  });

  if (allLocated && points.length >= PATROL_MIN_STOPS) {
    const total = loopLength(patrolLegs(ports, points));
    if (total === null) warnings.push(t.warnLength);
    else if (total === 0) warnings.push(t.warnZero);
  }

  if (!isValidPeriod(value.period)) warnings.push(t.warnPeriod);
  if (!ENGAGE_RULES.includes(value.engage)) warnings.push(t.warnEngage);
  return warnings;
}

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------

type KeyProps = {
  label: string;
  onPress: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Panel locked: the control leaves the tab order. */
  disabled: boolean;
  /** Momentarily without effect: stays focusable so focus is never dropped. */
  blocked?: boolean;
  pressed?: boolean | undefined;
  tone?: 'steel' | 'amber' | 'red';
  remover?: boolean;
  children: ReactNode;
};

function Key({
  label,
  onPress,
  disabled,
  blocked = false,
  pressed,
  tone = 'steel',
  remover = false,
  children,
}: KeyProps) {
  return (
    <button
      type="button"
      className={`ptl-key ptl-key-${tone}`}
      aria-label={label}
      title={label}
      aria-disabled={blocked ? true : undefined}
      aria-pressed={pressed}
      data-ptl-remove={remover ? '' : undefined}
      disabled={disabled}
      onClick={(event) => {
        if (!blocked) onPress(event);
      }}
    >
      {children}
    </button>
  );
}

type StopRow = {
  /** Stable across reordering, and unique even if the value holds duplicates. */
  key: string;
  id: string;
  index: number;
  label: string;
  port: PatrolPort | undefined;
};

function buildRows(points: readonly string[], index: Map<string, PatrolPort>): StopRow[] {
  const seen = new Map<string, number>();
  return points.map((id, i) => {
    const occurrence = seen.get(id) ?? 0;
    seen.set(id, occurrence + 1);
    const port = index.get(id);
    return { key: `${occurrence}:${id}`, id, index: i, port, label: labelOf(id, port) };
  });
}

function RouteChart({
  lang,
  rows,
  legs,
  activeIndex,
}: {
  lang: PatrolLang;
  rows: readonly StopRow[];
  legs: readonly PatrolLeg[];
  activeIndex: number;
}) {
  const t = TEXT[lang];
  const { spots, scale } = projectRoute(rows.map((row) => row.port));
  const badges = routeBadges(spots);
  const bar = scaleBar(scale);
  const barRight = ROUTE_FRAME.width - 10;
  const barY = ROUTE_FRAME.height - 9;

  const lines = legs.flatMap((leg) => {
    const a = spots[leg.from];
    const b = spots[leg.to];
    return a && b ? [{ leg, a, b, arrow: arrowHead(a, b) }] : [];
  });
  // The highlighted leg is painted last so that overlapping legs cannot hide it.
  const ordered = [
    ...lines.filter((line) => line.leg.from !== activeIndex),
    ...lines.filter((line) => line.leg.from === activeIndex),
  ];
  const named = rows.map((row) => `${row.index + 1} ${row.label}`).join(', ');

  return (
    <svg
      className="ptl-chart"
      viewBox={`0 0 ${ROUTE_FRAME.width} ${ROUTE_FRAME.height}`}
      role="img"
      aria-label={badges.length === 0 ? t.chartEmpty : t.chartLabel(named)}
    >
      {ordered.map(({ leg, a, b, arrow }) => {
        const live = leg.from === activeIndex;
        const ends = {
          x1: a.x.toFixed(2),
          y1: a.y.toFixed(2),
          x2: b.x.toFixed(2),
          y2: b.y.toFixed(2),
        };
        return (
          <g key={leg.from} className={live ? 'ptl-leg ptl-leg-live' : 'ptl-leg'}>
            <line className="ptl-leg-line" {...ends} />
            {live && <line className="ptl-leg-pulse" {...ends} />}
            {arrow !== null && <polygon className="ptl-leg-arrow" points={arrow} />}
          </g>
        );
      })}
      {spots.map((spot, i) =>
        spot === null ? null : (
          <circle
            key={i}
            className={i === 0 ? 'ptl-spot ptl-spot-first' : 'ptl-spot'}
            cx={spot.x.toFixed(2)}
            cy={spot.y.toFixed(2)}
            r={i === 0 ? 5 : 3}
          />
        ),
      )}
      {badges.map((badge) => (
        <g
          key={badge.text}
          className="ptl-badge"
          transform={`translate(${badge.x.toFixed(2)} ${(badge.y - 17).toFixed(2)})`}
        >
          <rect
            x={-badge.width / 2}
            y={-BADGE_HEIGHT / 2}
            width={badge.width}
            height={BADGE_HEIGHT}
            rx={2}
          />
          <text textAnchor="middle" y={4.2}>
            {badge.text}
          </text>
        </g>
      ))}
      {badges.length === 0 && (
        <text
          className="ptl-chart-note"
          x={ROUTE_FRAME.width / 2}
          y={ROUTE_FRAME.height / 2}
          textAnchor="middle"
        >
          {t.chartEmpty}
        </text>
      )}
      <text className="ptl-chart-note" x={10} y={barY}>
        {t.axes}
      </text>
      {bar !== null && (
        <g className="ptl-scale">
          <path d={`M${(barRight - bar.width).toFixed(2)} ${barY - 4}v4H${barRight}v-4`} />
          <text x={barRight} y={barY - 8} textAnchor="end">
            {`${SCALE_DIGITS[lang].format(bar.length)}\u00a0pc`}
          </text>
        </g>
      )}
    </svg>
  );
}

function CadenceControl({
  lang,
  period,
  locked,
  onPeriod,
}: {
  lang: PatrolLang;
  period: number;
  locked: boolean;
  onPeriod: (period: number) => void;
}) {
  const t = TEXT[lang];
  const id = useId();
  // Text being typed; null when the field simply mirrors the value.
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft === null ? !isValidPeriod(period) : parsePeriod(draft) === null;
  const base = clampPeriod(period);

  const choose = (next: number) => {
    setDraft(null);
    if (next !== period) onPeriod(next);
  };

  return (
    <section className="ptl-panel" aria-labelledby={`${id}-title`}>
      <h3 className="ptl-heading" id={`${id}-title`}>
        {t.cadence}
      </h3>
      <label className="ptl-label" htmlFor={`${id}-days`}>
        {t.cadenceLabel}
      </label>
      <div className="ptl-stepper">
        <Key
          label={t.fewer}
          disabled={locked}
          blocked={period === PATROL_MIN_PERIOD}
          onPress={() => choose(clampPeriod(base - 1))}
        >
          <Minus aria-hidden="true" size={20} />
        </Key>
        <input
          id={`${id}-days`}
          className="ptl-field ptl-field-number"
          type="number"
          inputMode="numeric"
          min={PATROL_MIN_PERIOD}
          max={PATROL_MAX_PERIOD}
          step={1}
          value={draft ?? (Number.isFinite(period) ? String(period) : '')}
          disabled={locked}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : undefined}
          onChange={(event) => {
            const text = event.currentTarget.value;
            setDraft(text);
            const next = parsePeriod(text);
            if (next !== null && next !== period) onPeriod(next);
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.preventDefault();
          }}
        />
        <Key
          label={t.more}
          disabled={locked}
          blocked={period === PATROL_MAX_PERIOD}
          onPress={() => choose(clampPeriod(base + 1))}
        >
          <Plus aria-hidden="true" size={20} />
        </Key>
      </div>
      {invalid && (
        <p className="ptl-error" id={`${id}-error`}>
          {t.cadenceError}
        </p>
      )}
      <div className="ptl-presets" role="group" aria-labelledby={`${id}-title`}>
        {PERIOD_PRESETS.map((days) => (
          <Key
            key={days}
            label={t.days(days)}
            disabled={locked}
            pressed={period === days}
            onPress={() => choose(days)}
          >
            {days}
          </Key>
        ))}
      </div>
    </section>
  );
}

function EngageControl({
  lang,
  engage,
  locked,
  onEngage,
}: {
  lang: PatrolLang;
  engage: PatrolEngage;
  locked: boolean;
  onEngage: (engage: PatrolEngage) => void;
}) {
  const t = TEXT[lang];
  const id = useId();
  return (
    <fieldset className="ptl-panel ptl-engage">
      <legend className="ptl-heading">{t.engage}</legend>
      <div className="ptl-rules">
        {ENGAGE_RULES.map((rule) => (
          <label
            key={rule}
            className={`ptl-rule ptl-rule-${rule}`}
            data-checked={engage === rule ? '' : undefined}
          >
            <input
              className="ptl-radio"
              type="radio"
              name={id}
              value={rule}
              checked={engage === rule}
              disabled={locked}
              aria-labelledby={`${id}-${rule}-name`}
              aria-describedby={`${id}-${rule}-detail`}
              onChange={() => onEngage(rule)}
            />
            <span className="ptl-rule-text">
              <span className="ptl-rule-name" id={`${id}-${rule}-name`}>
                {t.rules[rule].name}
              </span>
              <span className="ptl-rule-detail" id={`${id}-${rule}-detail`}>
                {t.rules[rule].detail}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// ---------------------------------------------------------------------------
// Editor
// ---------------------------------------------------------------------------

type PatrolSpeech = Pick<PatrolText, 'saidAdded' | 'saidReplaced' | 'saidMoved' | 'saidRemoved' | 'saidFirst'>;
/** A port is announced by its own name while the list moves. */
type PatrolNotice = Told<PatrolSpeech> | { port: string };

export function PatrolEditor({ lang, ports, value, onValue, locked = false }: PatrolEditorProps) {
  const t = TEXT[lang];
  const id = useId();
  const filterRef = useRef<HTMLInputElement>(null);

  // Positions as they stood on opening, used only to point out ports that moved.
  const [openedPorts] = useState(() => indexPorts(ports));
  const [query, setQuery] = useState('');
  const [pickedId, setPickedId] = useState('');
  const [targetKey, setTargetKey] = useState<string | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [message, setMessage] = useState<PatrolNotice | null>(null);

  const portIndex = useMemo(() => indexPorts(ports), [ports]);
  const sortedPorts = useMemo(() => {
    const collator = new Intl.Collator(lang, { numeric: true, sensitivity: 'base' });
    return [...portIndex.values()].sort((a, b) => collator.compare(labelOf(a.id, a), labelOf(b.id, b)));
  }, [portIndex, lang]);

  const { points } = value;
  const rows = buildRows(points, portIndex);
  const legs = patrolLegs(ports, points);
  const total = loopLength(legs);
  const warnings = patrolWarnings(ports, value, lang);

  const activeIndex = Math.max(
    0,
    rows.findIndex((row) => row.key === activeKey),
  );
  const activeLeg = legs[activeIndex];

  const target = locked ? undefined : rows.find((row) => row.key === targetKey);
  const unused = sortedPorts.filter((port) => !points.includes(port.id));
  const available = unused.filter(isLocated);
  const hiddenCount = unused.length - available.length;
  const candidates = filterPorts(available, query);
  const picked = candidates.find((port) => port.id === pickedId) ?? candidates[0];
  const full = target === undefined && points.length >= PATROL_MAX_STOPS;
  const canPick = !locked && !full && picked !== undefined;

  // Stop from which the next one is reached, so distances are useful to compare.
  const originIndex =
    target === undefined
      ? rows.length - 1
      : rows.length > 1
        ? (target.index - 1 + rows.length) % rows.length
        : -1;
  const origin = rows[originIndex];
  const originPort = isLocated(origin?.port) ? origin?.port : undefined;

  const setPoints = (next: string[]) => {
    if (!locked) onValue({ ...value, points: next });
  };

  const confirmPick = () => {
    if (!canPick || picked === undefined) return;
    const pickedLabel = labelOf(picked.id, picked);
    const position = candidates.indexOf(picked);
    const neighbour = candidates[position + 1] ?? candidates[position - 1];
    if (target === undefined) {
      setPoints(addStop(points, picked.id));
      setMessage({ key: 'saidAdded', args: [pickedLabel, points.length + 1] });
    } else {
      setPoints(replaceStop(points, target.index, picked.id));
      setMessage({ key: 'saidReplaced', args: [target.label, pickedLabel] });
    }
    setTargetKey(null);
    setPickedId(neighbour?.id ?? '');
  };

  const handleEnter = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    // Never submits a surrounding form.
    event.preventDefault();
    confirmPick();
  };

  const handleFilterKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (picked === undefined) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const next = candidates[candidates.indexOf(picked) + step] ?? picked;
      setPickedId(next.id);
      setMessage({ port: labelOf(next.id, next) });
      return;
    }
    handleEnter(event);
  };

  const handleMove = (row: StopRow, to: number) => {
    setPoints(moveStop(points, row.index, to));
    setMessage({ key: 'saidMoved', args: [row.label, to + 1, rows.length] });
  };

  const handleRemove = (row: StopRow, event: MouseEvent<HTMLButtonElement>) => {
    // Hand focus over while the neighbouring row is still certain to exist.
    const item = event.currentTarget.closest('li');
    const neighbour = item?.nextElementSibling ?? item?.previousElementSibling;
    const nextButton = neighbour?.querySelector<HTMLElement>('[data-ptl-remove]');
    (nextButton ?? filterRef.current)?.focus();
    if (row.key === targetKey) setTargetKey(null);
    setPoints(removeStop(points, row.index));
    setMessage({ key: 'saidRemoved', args: [row.label] });
  };

  const handleTarget = (row: StopRow) => {
    if (row.key === target?.key) {
      setTargetKey(null);
      return;
    }
    setTargetKey(row.key);
    filterRef.current?.focus();
  };

  const measure = (length: number | null | undefined) =>
    length == null ? t.notMeasured : formatParsecs(length, lang);

  const renderRow = (row: StopRow) => {
    const position = row.index + 1;
    const leg = legs[row.index];
    const destination = leg === undefined ? undefined : rows[leg.to];
    const drift = distance(openedPorts.get(row.id), row.port);
    const faulty = !isLocated(row.port);
    return (
      <li
        key={row.key}
        className="ptl-stop"
        data-active={row.index === activeIndex ? '' : undefined}
        data-faulty={faulty ? '' : undefined}
        data-target={row.key === target?.key ? '' : undefined}
        onFocus={() => setActiveKey(row.key)}
        onPointerEnter={() => setActiveKey(row.key)}
      >
        <span className="ptl-pilot" aria-hidden="true">
          {position}
        </span>
        <div className="ptl-stop-text">
          <span className="ptl-stop-name">
            {row.label}
            {row.index === 0 && <span className="ptl-tag">{t.departure}</span>}
          </span>
          <span className={faulty ? 'ptl-stop-line ptl-stop-fault' : 'ptl-stop-line'}>
            {row.port === undefined
              ? t.missing
              : isLocated(row.port)
                ? formatPosition(row.port, lang)
                : t.noPosition}
          </span>
          {drift !== null && drift > 0 && (
            <span className="ptl-stop-line ptl-stop-drift">{t.drift(formatParsecs(drift, lang))}</span>
          )}
          {leg !== undefined && destination !== undefined && (
            <span className="ptl-stop-line ptl-stop-leg">
              <span className="ptl-leg-code">{`${leg.from + 1} → ${leg.to + 1}`}</span>{' '}
              {leg.to === 0 ? t.legBack(destination.label) : t.legTo(destination.label)}
              {', '}
              <span className="ptl-nowrap">{measure(leg.length)}</span>
            </span>
          )}
        </div>
        <div className="ptl-keys" role="group" aria-label={t.actions(position, row.label)}>
          <Key
            label={t.up(position, row.label)}
            disabled={locked}
            blocked={row.index === 0}
            onPress={() => handleMove(row, row.index - 1)}
          >
            <ArrowUp aria-hidden="true" size={18} />
          </Key>
          <Key
            label={t.down(position, row.label)}
            disabled={locked}
            blocked={row.index === rows.length - 1}
            onPress={() => handleMove(row, row.index + 1)}
          >
            <ArrowDown aria-hidden="true" size={18} />
          </Key>
          <Key
            label={t.first(position, row.label)}
            disabled={locked}
            blocked={row.index === 0}
            onPress={() => {
              setPoints(startAt(points, row.index));
              setMessage({ key: 'saidFirst', args: [row.label] });
            }}
          >
            <Flag aria-hidden="true" size={18} />
          </Key>
          <Key
            label={t.replace(position, row.label)}
            disabled={locked}
            pressed={row.key === target?.key}
            onPress={() => handleTarget(row)}
          >
            <ArrowLeftRight aria-hidden="true" size={18} />
          </Key>
          <Key
            label={t.remove(position, row.label)}
            tone="red"
            remover
            disabled={locked}
            onPress={(event) => handleRemove(row, event)}
          >
            <Trash2 aria-hidden="true" size={18} />
          </Key>
        </div>
      </li>
    );
  };

  return (
    <section
      className="ptl-root"
      lang={lang}
      aria-labelledby={`${id}-title`}
      data-locked={locked ? '' : undefined}
    >
      <header className="ptl-header">
        <h2 className="ptl-title" id={`${id}-title`}>
          {t.title}
        </h2>
        {locked && (
          <p className="ptl-lock">
            <Lock aria-hidden="true" size={16} />
            {t.locked}
          </p>
        )}
      </header>

      <div className="ptl-columns">
        <div className="ptl-column">
          <section className="ptl-panel" aria-labelledby={`${id}-chart`}>
            <h3 className="ptl-heading" id={`${id}-chart`}>
              {t.chart}
            </h3>
            <div className="ptl-screen">
              <RouteChart lang={lang} rows={rows} legs={legs} activeIndex={activeIndex} />
              <dl className="ptl-readouts">
                <div className="ptl-readout">
                  <dt>{t.loop}</dt>
                  <dd>{measure(total)}</dd>
                </div>
                {activeLeg !== undefined && (
                  <div className="ptl-readout ptl-readout-leg">
                    <dt>{`${t.shownLeg} ${activeLeg.from + 1} → ${activeLeg.to + 1}`}</dt>
                    <dd>{measure(activeLeg.length)}</dd>
                  </div>
                )}
              </dl>
            </div>
          </section>

          <section className="ptl-panel" aria-labelledby={`${id}-stops`}>
            <h3 className="ptl-heading" id={`${id}-stops`}>
              {t.stops} <span className="ptl-count">{t.stopCount(rows.length)}</span>
            </h3>
            {rows.length === 0 ? (
              <p className="ptl-hint">{t.noStops}</p>
            ) : (
              <ol className="ptl-stops">{rows.map(renderRow)}</ol>
            )}
          </section>
        </div>

        <div className="ptl-column">
          <section className="ptl-panel" aria-labelledby={`${id}-picker`}>
            <h3 className="ptl-heading" id={`${id}-picker`}>
              {target === undefined ? t.pickAdd : t.pickReplace(target.index + 1, target.label)}
            </h3>
            <label className="ptl-label" htmlFor={`${id}-filter`}>
              {t.filter}
            </label>
            <input
              ref={filterRef}
              id={`${id}-filter`}
              className="ptl-field"
              type="search"
              autoComplete="off"
              spellCheck={false}
              value={query}
              disabled={locked}
              aria-describedby={`${id}-filter-hint`}
              onChange={(event) => setQuery(event.currentTarget.value)}
              onKeyDown={handleFilterKey}
            />
            <p className="ptl-hint" id={`${id}-filter-hint`}>
              {t.filterHint}
            </p>
            <label className="ptl-label" htmlFor={`${id}-ports`}>
              {t.available}
            </label>
            <select
              id={`${id}-ports`}
              className="ptl-field ptl-select"
              size={6}
              value={picked?.id ?? ''}
              disabled={locked}
              aria-describedby={`${id}-count`}
              onChange={(event) => setPickedId(event.currentTarget.value)}
              onKeyDown={handleEnter}
              onDoubleClick={confirmPick}
            >
              {candidates.length === 0 && (
                <option value="" disabled>
                  {t.noMatch}
                </option>
              )}
              {candidates.map((port) => {
                const away = distance(originPort, port);
                return (
                  <option key={port.id} value={port.id}>
                    {`${labelOf(port.id, port)} (${formatPosition(port, lang)})${
                      away === null ? '' : ` · ${formatParsecs(away, lang)}`
                    }`}
                  </option>
                );
              })}
            </select>
            <p className="ptl-hint" id={`${id}-count`} aria-live="polite">
              {t.matches(candidates.length, available.length)}.
              {hiddenCount > 0 && ` ${t.hidden(hiddenCount)}`}
              {origin !== undefined &&
                originPort !== undefined &&
                ` ${t.measuredFrom(origin.index + 1, origin.label)}`}
            </p>
            {full && <p className="ptl-notice">{t.full}</p>}
            <div className="ptl-picker-keys">
              <Key
                label={target === undefined ? t.add : t.confirmReplace}
                tone="amber"
                disabled={locked}
                blocked={!canPick}
                onPress={confirmPick}
              >
                {target === undefined ? (
                  <Plus aria-hidden="true" size={18} />
                ) : (
                  <ArrowLeftRight aria-hidden="true" size={18} />
                )}
                <span>{target === undefined ? t.add : t.confirmReplace}</span>
              </Key>
              {target !== undefined && (
                <Key
                  label={t.cancel}
                  disabled={locked}
                  onPress={() => {
                    setTargetKey(null);
                    filterRef.current?.focus();
                  }}
                >
                  <X aria-hidden="true" size={18} />
                </Key>
              )}
            </div>
          </section>

          <CadenceControl
            lang={lang}
            period={value.period}
            locked={locked}
            onPeriod={(period) => {
              if (!locked) onValue({ ...value, period });
            }}
          />
        </div>
      </div>

      <EngageControl
        lang={lang}
        engage={value.engage}
        locked={locked}
        onEngage={(engage) => {
          if (!locked) onValue({ ...value, engage });
        }}
      />

      <section
        className="ptl-panel ptl-checks"
        aria-labelledby={`${id}-checks`}
        data-clear={warnings.length === 0 ? '' : undefined}
      >
        <h3 className="ptl-heading" id={`${id}-checks`}>
          {t.checks}
        </h3>
        <div aria-live="polite">
          {warnings.length === 0 ? (
            <p className="ptl-check">{t.clear}</p>
          ) : (
            <ul className="ptl-check-list">
              {warnings.map((warning) => (
                <li key={warning} className="ptl-check">
                  {warning}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <p className="ptl-sr" role="status">
        {message && ('port' in message ? message.port : sentence<PatrolSpeech>(t, message))}
      </p>
    </section>
  );
}
