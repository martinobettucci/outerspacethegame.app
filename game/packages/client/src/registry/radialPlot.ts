/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */

import { routeValue } from '../i18n/issuedNames';

/**
 * Pure model behind the CharterPlot instrument: offsets from an origin, ring
 * scales, projection onto the dial, tag layout, keyboard order and figures.
 *
 * Conventions: +x is east, +y is north, distances are parsecs, bearings are
 * degrees clockwise from north. Dial units have their centre at (0, 0) with y
 * pointing down, as in SVG.
 */

export type Lang = 'en' | 'fr';

export interface Vec {
  readonly x: number;
  readonly y: number;
}

export interface Point extends Vec {
  readonly id: string;
  readonly name: string;
  readonly grade?: string | undefined;
}

export interface Offset {
  readonly east: number;
  readonly north: number;
  readonly range: number;
  /** Null when the target sits on the origin: no direction exists. */
  readonly bearing: number | null;
}

export type ContactKind = 'issued' | 'existing';

export interface Contact extends Offset {
  readonly id: string;
  readonly name: string;
  readonly grade: string | null;
  readonly kind: ContactKind;
  /** Call sign: C1, C2… for issued positions, H1, H2… for existing worlds. */
  readonly sign: string;
}

export interface Survey {
  /** Issued positions first, then existing worlds, each in input order. */
  readonly contacts: readonly Contact[];
  /** Entries left out because their coordinates cannot be measured. */
  readonly rejected: number;
}

export interface Scale {
  /** Distance at the rim of the dial; always the last ring. */
  readonly reach: number;
  readonly rings: readonly number[];
}

export interface PlotMark extends Vec {
  /** True when the contact lies beyond the rim and is pinned to it. */
  readonly offScale: boolean;
}

/** Radius of the plotting area, in dial units. */
export const PLOT_RADIUS = 80;

/** Tag height and the side of the square kept clear around marks. */
export const TAG_HEIGHT = 11;
export const MARK_SIZE = 8;

const MIN_DISTANCE = 1e-300;
const MAX_DISTANCE = 1e300;
const DEFAULT_REACH = 10;
/** Absorbs floating-point residue, such as the one left by averaging a centroid. */
const RELATIVE_TOLERANCE = 1e-12;

// ---------------------------------------------------------------- offsets

function toOffset(east: number, north: number): Offset {
  const range = Math.hypot(east, north);
  if (range === 0) return { east: 0, north: 0, range: 0, bearing: null };
  const degrees = (Math.atan2(east, north) * 180) / Math.PI;
  return { east, north, range, bearing: (degrees + 360) % 360 };
}

export function isUsable(point: Vec): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y);
}

/** Offset from origin to target, or null when it cannot be represented. */
export function measureOffset(origin: Vec, target: Vec): Offset | null {
  if (!isUsable(origin) || !isUsable(target)) return null;
  const magnitude = Math.max(
    Math.abs(origin.x),
    Math.abs(origin.y),
    Math.abs(target.x),
    Math.abs(target.y),
  );
  const tolerance = Math.max(MIN_DISTANCE, magnitude * RELATIVE_TOLERANCE);
  const settle = (delta: number) => (Math.abs(delta) <= tolerance ? 0 : delta);
  const offset = toOffset(settle(target.x - origin.x), settle(target.y - origin.y));
  return offset.range <= MAX_DISTANCE ? offset : null;
}

/**
 * Measures both lists. Ids are unique in the result: the first entry wins, and
 * an issued position wins over an existing world. Call signs follow the input
 * position, so an unusable entry never renumbers the ones after it.
 */
export function surveyContacts(origin: Vec, existing: readonly Point[], issued: readonly Point[]): Survey {
  const contacts: Contact[] = [];
  const seen = new Set<string>();
  let rejected = 0;

  const collect = (points: readonly Point[], kind: ContactKind, prefix: string) => {
    points.forEach((point, index) => {
      if (seen.has(point.id)) return;
      seen.add(point.id);
      const offset = measureOffset(origin, point);
      if (offset === null) {
        rejected += 1;
        return;
      }
      contacts.push({
        ...offset,
        id: point.id,
        name: point.name,
        grade: point.grade || null,
        kind,
        sign: `${prefix}${index + 1}`,
      });
    });
  };

  collect(issued, 'issued', 'C');
  collect(existing, 'existing', 'H');
  return { contacts, rejected };
}

// ----------------------------------------------------------------- scales

const RING_STEPS = [1, 2, 2.5, 5] as const;
/** Ascending, so that equal reaches settle on the plainer dial. */
const RING_COUNTS = [3, 4, 5] as const;

/** Dividing by a positive power keeps decimals such as 0.3 exact. */
function timesPowerOfTen(value: number, power: number): number {
  return power >= 0 ? value * 10 ** power : value / 10 ** -power;
}

function buildScale(step: number, count: number, power: number): Scale {
  const rings = Array.from({ length: count }, (_, index) => timesPowerOfTen(step * (index + 1), power));
  return { rings, reach: timesPowerOfTen(step * count, power) };
}

function isWithin(range: number, reach: number): boolean {
  return range <= reach * (1 + RELATIVE_TOLERANCE);
}

/** Tightest dial with round ring values that still contains the range. */
export function fitScale(range: number): Scale {
  const target =
    Number.isFinite(range) && range > 0
      ? Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, range))
      : DEFAULT_REACH;
  const exponent = Math.floor(Math.log10(target));
  // Always large enough; every better candidate replaces it.
  let best = buildScale(5, 3, exponent + 1);
  for (const power of [exponent - 1, exponent, exponent + 1]) {
    for (const count of RING_COUNTS) {
      for (const step of RING_STEPS) {
        const candidate = buildScale(step, count, power);
        if (isWithin(target, candidate.reach) && candidate.reach < best.reach) best = candidate;
      }
    }
  }
  return best;
}

/**
 * Useful scales, widest first. The first shows every contact; each following
 * one closes in on a nearer contact, so no step ever shows an empty dial.
 */
export function scaleLadder(ranges: readonly number[]): readonly [Scale, ...Scale[]] {
  const descending = ranges.filter((range) => range > 0).sort((a, b) => b - a);
  const widest = fitScale(descending[0] ?? 0);
  const ladder: [Scale, ...Scale[]] = [widest];
  let last = widest;
  for (const range of descending) {
    const scale = fitScale(range);
    if (scale.reach < last.reach) {
      ladder.push(scale);
      last = scale;
    }
  }
  return ladder;
}

// ------------------------------------------------------------- projection

export function project(offset: Offset, scale: Scale): PlotMark {
  const offScale = !isWithin(offset.range, scale.reach);
  const factor = PLOT_RADIUS / (offScale ? offset.range : scale.reach);
  // Subtracting from zero avoids a negative zero on the axis.
  return { x: offset.east * factor, y: 0 - offset.north * factor, offScale };
}

/** Offset under a dial position, or null outside the plotting area. */
export function unproject(position: Vec, scale: Scale): Offset | null {
  if (!(Math.hypot(position.x, position.y) <= PLOT_RADIUS)) return null;
  return toOffset((position.x / PLOT_RADIUS) * scale.reach, 0 - (position.y / PLOT_RADIUS) * scale.reach);
}

export interface Chord {
  /** Signed distance from the centre. */
  readonly at: number;
  readonly half: number;
}

/** Grid lines clipped to the dial, with the given number of cells per radius. */
export function graticuleChords(cells: number): readonly Chord[] {
  const chords: Chord[] = [];
  for (let index = 1 - cells; index < cells; index += 1) {
    const at = (index / cells) * PLOT_RADIUS;
    chords.push({ at, half: Math.sqrt(PLOT_RADIUS ** 2 - at ** 2) });
  }
  return chords;
}

// ------------------------------------------------------------- tag layout

/** Axis-aligned box described by its centre. */
export interface Box extends Vec {
  readonly width: number;
  readonly height: number;
}

export interface TagRequest extends Vec {
  readonly id: string;
  readonly width: number;
  /** Required tags are always placed; the others are dropped without room. */
  readonly required: boolean;
}

const TAG_DISTANCES = [14, 24, 35, 47, 60] as const;
const TAG_DIRECTIONS = 16;

export function overlapArea(a: Box, b: Box): number {
  const width = (a.width + b.width) / 2 - Math.abs(a.x - b.x);
  const height = (a.height + b.height) / 2 - Math.abs(a.y - b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

function isInsideDial(box: Box): boolean {
  return Math.hypot(Math.abs(box.x) + box.width / 2, Math.abs(box.y) + box.height / 2) <= PLOT_RADIUS;
}

/** Candidate boxes, nearest first, fanning out from the outward direction. */
function tagCandidates(request: TagRequest): Box[] {
  const atCentre = request.x === 0 && request.y === 0;
  const outward = atCentre ? -Math.PI / 4 : Math.atan2(request.y, request.x);
  const extraWidth = Math.max(0, request.width - TAG_HEIGHT) / 2;
  const candidates: Box[] = [];
  for (const distance of TAG_DISTANCES) {
    for (let index = 0; index < TAG_DIRECTIONS; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      const angle = outward + (side * Math.ceil(index / 2) * 2 * Math.PI) / TAG_DIRECTIONS;
      const box: Box = {
        x: request.x + Math.cos(angle) * (distance + extraWidth),
        y: request.y + Math.sin(angle) * distance,
        width: request.width,
        height: TAG_HEIGHT,
      };
      if (isInsideDial(box)) candidates.push(box);
    }
  }
  return candidates;
}

/** Total overlap, giving up as soon as it reaches the limit. */
function overlapCost(box: Box, blockers: readonly Box[], limit: number): number {
  let cost = 0;
  for (const blocker of blockers) {
    cost += overlapArea(box, blocker);
    if (cost >= limit) break;
  }
  return cost;
}

/**
 * Greedy layout in request order. Marks keep their true position; only tags
 * move. Ids missing from the result had no free room.
 */
export function placeTags(
  requests: readonly TagRequest[],
  obstacles: readonly Box[],
): ReadonlyMap<string, Vec> {
  const blockers: Box[] = [
    ...obstacles,
    ...requests.map(({ x, y }) => ({ x, y, width: MARK_SIZE, height: MARK_SIZE })),
  ];
  const placed = new Map<string, Vec>();
  for (const request of requests) {
    let best: Box | null = null;
    // Optional tags accept no overlap at all; required ones take the least.
    let bestCost = request.required ? Number.POSITIVE_INFINITY : Number.MIN_VALUE;
    for (const candidate of tagCandidates(request)) {
      const cost = overlapCost(candidate, blockers, bestCost);
      if (cost < bestCost) {
        best = candidate;
        bestCost = cost;
      }
      if (cost === 0) break;
    }
    if (best !== null) {
      blockers.push(best);
      placed.set(request.id, { x: best.x, y: best.y });
    }
  }
  return placed;
}

// --------------------------------------------------------- keyboard order

export type Step =
  | 'clockwise'
  | 'counterclockwise'
  | 'farther'
  | 'nearer'
  | 'next'
  | 'previous'
  | 'first'
  | 'last';

function byBearing(a: Contact, b: Contact): number {
  return (a.bearing ?? -1) - (b.bearing ?? -1) || a.range - b.range;
}

function byRange(a: Contact, b: Contact): number {
  return a.range - b.range || byBearing(a, b);
}

/**
 * Id reached from the current contact. Each direction follows a total order,
 * so coincident contacts stay reachable. Bearings wrap; the other orders stop.
 */
export function stepContact(contacts: readonly Contact[], currentId: string, step: Step): string | null {
  const isTurning = step === 'clockwise' || step === 'counterclockwise';
  const isRanging = step === 'farther' || step === 'nearer';
  const ordered = isTurning
    ? [...contacts].sort(byBearing)
    : isRanging
      ? [...contacts].sort(byRange)
      : contacts;
  const lastIndex = ordered.length - 1;
  const current = ordered.findIndex((contact) => contact.id === currentId);
  if (step === 'first' || current === -1) return ordered[0]?.id ?? null;
  if (step === 'last') return ordered[lastIndex]?.id ?? null;

  const forward = step === 'clockwise' || step === 'farther' || step === 'next';
  const target = current + (forward ? 1 : -1);
  const index = isTurning
    ? (target + ordered.length) % ordered.length
    : Math.min(lastIndex, Math.max(0, target));
  return ordered[index]?.id ?? null;
}

// ---------------------------------------------------------------- figures

const LOCALES: Readonly<Record<Lang, string>> = { en: 'en-US', fr: 'fr-FR' };
const formatters = new Map<string, Intl.NumberFormat>();

function numberFormat(
  lang: Lang,
  digits: number,
  notation: 'standard' | 'scientific',
  signed: boolean,
): Intl.NumberFormat {
  const key = `${lang}/${digits}/${notation}/${signed}`;
  let format = formatters.get(key);
  if (format === undefined) {
    format = new Intl.NumberFormat(LOCALES[lang], {
      maximumFractionDigits: digits,
      notation,
      signDisplay: signed ? 'exceptZero' : 'auto',
    });
    formatters.set(key, format);
  }
  return format;
}

/** Compact figure without unit; extremes switch to scientific notation. */
export function formatDistance(value: number, lang: Lang, signed = false): string {
  const size = Math.abs(value);
  if (size !== 0 && (size < 0.001 || size >= 1e6)) {
    return numberFormat(lang, 2, 'scientific', signed).format(value);
  }
  const digits = size >= 1000 ? 0 : size >= 100 ? 1 : size >= 1 ? 2 : 3;
  return numberFormat(lang, digits, 'standard', signed).format(value);
}

/** Three-figure bearing with tenths, such as 045.0°; a dash when undefined. */
export function formatBearing(bearing: number | null, lang: Lang): string {
  if (bearing === null) return '—';
  const tenths = Math.round(bearing * 10) % 3600;
  const text = `${routeValue(tenths / 10, lang, 1).padStart(5, '0')}°`;
  return lang === 'fr' ? text.replace('.', ',') : text;
}
