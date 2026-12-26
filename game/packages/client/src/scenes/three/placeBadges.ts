/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
/** Screen-space packing in CSS pixels. The instrument rectangles participate in placement for every pass. */

export interface Circle {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

export interface CelestialBody extends Circle {
  readonly id: string;
  readonly labelWidth: number;
  /** >1 selected, >0 protected (active/owned), otherwise optional. */
  readonly priority: number;
}

export interface Badge {
  id: string;
  /** Top-left corner of the labelWidth x BADGE_HEIGHT rectangle. */
  x: number;
  y: number;
  leader: boolean;
}

export interface Segment {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export const BADGE_HEIGHT = 24;
export const BADGE_GAP = 10;

const H = BADGE_HEIGHT;
/** Sub-pixel guard against rounding at tangent contacts. */
const EPS = 1e-4;
/** Breathing room for every placement that is not a preferred slot. */
const COMFORT = 4;
/** Point-like bodies still count as a visible dot. */
const MIN_BODY_RADIUS = 1;
/** From this radius a badge can never hide its own body completely. */
const ON_DISC_RADIUS = H;
/** Cost, in leader pixels, of each line/body/badge crossing. */
const CLUTTER_COST = 40;
/** Small pull towards the body, which also breaks ties. */
const DRIFT_COST = 0.05;
const REPAIR_PASSES = 3;
const REPAIR_LIMIT = 32;
const NOBODY = -1;

/** Quick comfortable search first, then an exhaustive whole-pixel-row search. */
const SEARCHES: readonly { readonly step: number; readonly pad: number }[] = [
  { step: 8, pad: COMFORT },
  { step: 1, pad: 0 },
];

interface Label extends CelestialBody {
  readonly index: number;
}

interface Disc extends Circle {
  readonly owner: number;
}

interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

export type PanelRect = { x: number; y: number; w: number; h: number };
interface Scene {
  readonly panels: readonly PanelRect[];
  readonly w: number;
  readonly h: number;
  readonly maxY: number;
  readonly discs: readonly Disc[];
  /** Discs indexed by the BADGE_HEIGHT-tall horizontal bands they touch. */
  readonly discBands: readonly (readonly Disc[])[];
}

interface Layout {
  readonly scene: Scene;
  readonly boxes: Box[];
  readonly boxBands: Box[][];
  readonly leaders: Segment[];
  readonly badges: Map<number, Badge>;
  /** Smallest width known not to fit, per entry of SEARCHES. */
  readonly failedWidth: number[];
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);

/** Largest practical start such that start + size <= edge, despite rounding. */
function startBefore(edge: number, size: number): number {
  const start = edge - size;
  return start + size > edge ? start - EPS : start;
}

function distanceToBox(p: Point, x: number, y: number, w: number): number {
  const dx = Math.max(x - p.x, 0, p.x - (x + w));
  const dy = Math.max(y - p.y, 0, p.y - (y + H));
  return Math.sqrt(dx * dx + dy * dy);
}

/** Length of the visible gap between a body and its badge; 0 on contact. */
function leaderLength(label: CelestialBody, x: number, y: number): number {
  return Math.max(0, distanceToBox(label, x, y, label.labelWidth) - label.r);
}

/** Shortest line from the body's rim to its badge, ready for drawing. */
export function leaderSegment(
  body: Circle & { readonly labelWidth: number },
  badge: { readonly x: number; readonly y: number },
): Segment {
  const x2 = clamp(body.x, badge.x, badge.x + body.labelWidth);
  const y2 = clamp(body.y, badge.y, badge.y + H);
  const dx = x2 - body.x;
  const dy = y2 - body.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  if (distance <= body.r) return { x1: x2, y1: y2, x2, y2 };
  const k = body.r / distance;
  return { x1: body.x + dx * k, y1: body.y + dy * k, x2, y2 };
}

function segmentHitsDisc(s: Segment, c: Circle): boolean {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : clamp(((c.x - s.x1) * dx + (c.y - s.y1) * dy) / lengthSq, 0, 1);
  const ex = s.x1 + t * dx - c.x;
  const ey = s.y1 + t * dy - c.y;
  return ex * ex + ey * ey < c.r * c.r;
}

function segmentHitsBox(s: Segment, x: number, y: number, w: number): boolean {
  let enter = 0;
  let exit = 1;
  const axes = [
    [s.x1, s.x2 - s.x1, x, x + w],
    [s.y1, s.y2 - s.y1, y, y + H],
  ] as const;
  for (const [origin, delta, lo, hi] of axes) {
    if (delta === 0) {
      if (origin <= lo || origin >= hi) return false;
      continue;
    }
    const a = (lo - origin) / delta;
    const b = (hi - origin) / delta;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
  }
  return enter < exit;
}

function createScene(
  w: number,
  h: number,
  bodies: readonly CelestialBody[],
  avoid: readonly Circle[],
  panels: readonly PanelRect[],
): Scene {
  const discs: Disc[] = [];
  const discBands: Disc[][] = Array.from({ length: Math.floor(h / H) + 1 }, () => []);
  const add = (c: Circle, r: number, owner: number): void => {
    if (!isUsableCircle(c) || !touchesViewport(c.x, c.y, r, w, h)) return;
    const disc: Disc = { x: c.x, y: c.y, r, owner };
    discs.push(disc);
    const from = Math.max(0, Math.floor((c.y - r) / H));
    const to = Math.min(discBands.length - 1, Math.floor((c.y + r) / H));
    for (let b = from; b <= to; b++) discBands[b]?.push(disc);
  };
  bodies.forEach((body, i) => add(body, Math.max(body.r, MIN_BODY_RADIUS), i));
  for (const c of avoid) if (c.r > 0) add(c, c.r, NOBODY);
  return { w, h, maxY: startBefore(h, H), discs, discBands, panels };
}

function isUsableCircle(c: Circle): boolean {
  return Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.r) && c.r >= 0;
}

function touchesViewport(x: number, y: number, r: number, w: number, h: number): boolean {
  const dx = Math.max(-x, 0, x - w);
  const dy = Math.max(-y, 0, y - h);
  return dx * dx + dy * dy <= r * r;
}

function createLayout(scene: Scene): Layout {
  return {
    scene,
    boxes: [],
    boxBands: scene.discBands.map(() => []),
    leaders: [],
    badges: new Map(),
    failedWidth: SEARCHES.map(() => Infinity),
  };
}

/** Exact test: inside the viewport and clear of every disc and badge. */
function isFree(layout: Layout, x: number, y: number, w: number): boolean {
  const { scene } = layout;
  if (scene.panels.some((p) => x < p.x + p.w && x + w > p.x && y < p.y + p.h && y + H > p.y)) return false;
  if (x < 0 || y < 0 || x + w > scene.w || y + H > scene.h) return false;
  const from = Math.max(0, Math.floor(y / H));
  const to = Math.min(scene.discBands.length - 1, Math.floor((y + H) / H));
  for (let b = from; b <= to; b++) {
    for (const c of scene.discBands[b] ?? []) {
      const dx = Math.max(x - c.x, 0, c.x - (x + w));
      const dy = Math.max(y - c.y, 0, c.y - (y + H));
      if (dx * dx + dy * dy < c.r * c.r) return false;
    }
    for (const box of layout.boxBands[b] ?? []) {
      if (x < box.x + box.w && box.x < x + w && y < box.y + H && box.y < y + H) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Free left edges nearest to `target` on row `y`: the target itself, or the
 * closest free position on each side. Each obstacle forbids one open interval
 * of left edges, so the ends of the merged interval around target are free.
 */
function freeNear(
  layout: Layout,
  target: number,
  y: number,
  w: number,
  pad: number,
  ignoredOwner?: number,
): number[] {
  const { scene } = layout;
  const maxX = startBefore(scene.w, w);
  const spans: { lo: number; hi: number }[] = [];
  const forbid = (left: number, right: number): void => {
    const lo = startBefore(left, w);
    if (right > 0 && lo < maxX) spans.push({ lo, hi: right });
  };

  for (const p of scene.panels)
    if (y - pad < p.y + p.h && y + H + pad > p.y) forbid(p.x - pad, p.x + p.w + pad);
  const from = Math.max(0, Math.floor((y - pad) / H));
  const to = Math.min(scene.discBands.length - 1, Math.floor((y + H + pad) / H));
  for (let b = from; b <= to; b++) {
    for (const c of scene.discBands[b] ?? []) {
      if (c.owner === ignoredOwner) continue;
      const r = c.r + pad;
      const dy = Math.max(y - c.y, 0, c.y - (y + H));
      if (dy >= r) continue;
      const exact = dy === 0 && Number.isInteger(c.x) && Number.isInteger(r);
      const reach = exact ? r : Math.sqrt(r * r - dy * dy) + EPS;
      forbid(c.x - reach, c.x + reach);
    }
    for (const box of layout.boxBands[b] ?? []) {
      if (box.y < y + H + pad && y < box.y + H + pad) {
        forbid(box.x - pad, box.x + box.w + pad);
      }
    }
  }

  spans.sort((a, b) => a.lo - b.lo);
  let lo = Infinity;
  let hi = -Infinity;
  for (const span of spans) {
    if (span.lo < hi) {
      hi = Math.max(hi, span.hi);
      continue;
    }
    if ((lo < target && target < hi) || span.lo >= target) break;
    lo = span.lo;
    hi = span.hi;
  }
  if (!(lo < target && target < hi)) return [target];
  const result: number[] = [];
  if (hi <= maxX) result.push(hi);
  if (lo >= 0) result.push(lo);
  return result;
}

/** Leaderless slots, all exactly BADGE_GAP away from the body's rim. */
function findAdjacent(layout: Layout, label: Label): Point | undefined {
  const { scene } = layout;
  const w = label.labelWidth;
  const midX = label.x - w / 2;
  const midY = label.y - H / 2;
  const below = label.y + label.r + BADGE_GAP;
  const above = label.y - label.r - BADGE_GAP - H;
  const right = label.x + label.r + BADGE_GAP;
  const left = label.x - label.r - BADGE_GAP - w;

  // Optional badges must also keep protected leader lines readable.
  const accepts = (x: number, y: number): boolean =>
    isFree(layout, x, y, w) &&
    (label.priority > 0 || !layout.leaders.some((s) => segmentHitsBox(s, x, y, w)));

  const preferred: readonly Point[] = [
    { x: midX, y: below },
    { x: midX, y: above },
    { x: right, y: midY },
    { x: left, y: midY },
  ];
  for (const p of preferred) if (accepts(p.x, p.y)) return p;

  // Slide along the body while the badge still spans its centre line.
  const targetX = clamp(midX, 0, startBefore(scene.w, w));
  for (const y of [below, above]) {
    if (y < 0 || y > scene.maxY) continue;
    let best: number | undefined;
    for (const x of freeNear(layout, targetX, y, w, COMFORT)) {
      const shift = Math.abs(x - midX);
      if (shift > w / 2 || !accepts(x, y)) continue;
      if (best === undefined || shift < Math.abs(best - midX)) best = x;
    }
    if (best !== undefined) return { x: best, y };
  }
  const sideRows = [clamp(midY, 0, scene.maxY), midY + H / 2, midY - H / 2];
  for (const x of [right, left]) {
    for (const y of sideRows) {
      if (Math.abs(y - midY) <= H / 2 && accepts(x, y)) return { x, y };
    }
  }
  return undefined;
}

/** Counts visual conflicts, stopping as soon as `limit` is reached. */
function countClutter(layout: Layout, label: Label, x: number, y: number, limit: number): number {
  let count = 0;
  for (const s of layout.leaders) {
    if (segmentHitsBox(s, x, y, label.labelWidth) && ++count >= limit) {
      return count;
    }
  }
  if (leaderLength(label, x, y) <= BADGE_GAP + EPS) return count;
  const line = leaderSegment(label, { x, y });
  for (const box of layout.boxes) {
    if (segmentHitsBox(line, box.x, box.y, box.w) && ++count >= limit) {
      return count;
    }
  }
  for (const c of layout.scene.discs) {
    if (c.owner !== label.index && segmentHitsDisc(line, c) && ++count >= limit) {
      return count;
    }
  }
  return count;
}

/**
 * Scans rows outwards from the body and minimises leader length plus clutter.
 * The vertical part of the cost is a lower bound that never decreases along
 * the scan, so stopping once it reaches the best cost loses nothing.
 */
function searchRows(
  layout: Layout,
  label: Label,
  step: number,
  pad: number,
  ignoredOwner?: number,
): Point | undefined {
  const { scene } = layout;
  const w = label.labelWidth;
  const targetX = clamp(label.x - w / 2, 0, startBefore(scene.w, w));
  const idealY = label.y - H / 2;
  const rows = Math.ceil(scene.maxY / step) + 1;
  let down = clamp(Math.ceil(idealY / step), 0, rows);
  let up = down - 1;
  let best: Point | undefined;
  let bestCost = Infinity;

  while (up >= 0 || down < rows) {
    const upY = up >= 0 ? Math.min(up * step, scene.maxY) : -Infinity;
    const downY = down < rows ? Math.min(down * step, scene.maxY) : Infinity;
    const goDown = downY - idealY <= idealY - upY;
    const y = goDown ? downY : upY;
    if (goDown) down++;
    else up--;

    const rise = Math.abs(y - idealY);
    const bound = Math.max(0, rise - H / 2 - label.r) + DRIFT_COST * rise;
    if (bound >= bestCost) break;

    for (const x of freeNear(layout, targetX, y, w, pad, ignoredOwner)) {
      const base = leaderLength(label, x, y) + DRIFT_COST * (rise + Math.abs(x - targetX));
      if (base >= bestCost) continue;
      const limit = (bestCost - base) / CLUTTER_COST;
      const cost = base + CLUTTER_COST * countClutter(layout, label, x, y, limit);
      if (cost < bestCost) {
        bestCost = cost;
        best = { x, y };
      }
    }
  }
  return best;
}

function findProtected(layout: Layout, label: Label): Point | undefined {
  const adjacent = findAdjacent(layout, label);
  if (adjacent) return adjacent;

  for (const [i, { step, pad }] of SEARCHES.entries()) {
    // Obstacles only accumulate, so a width that failed once keeps failing.
    if (label.labelWidth >= (layout.failedWidth[i] ?? Infinity)) continue;
    const spot = searchRows(layout, label, step, pad);
    if (spot) return spot;
    layout.failedWidth[i] = label.labelWidth;
  }

  // A body filling the view leaves no outside space: write on its own disc.
  return label.r >= ON_DISC_RADIUS ? searchRows(layout, label, 4, 0, label.index) : undefined;
}

function commit(layout: Layout, label: Label, { x, y }: Point): void {
  const leader = leaderLength(label, x, y) > BADGE_GAP + EPS;
  const box: Box = { x, y, w: label.labelWidth };
  layout.badges.set(label.index, { id: label.id, x, y, leader });
  layout.boxes.push(box);
  const from = Math.max(0, Math.floor(y / H));
  const to = Math.min(layout.boxBands.length - 1, Math.floor((y + H) / H));
  for (let b = from; b <= to; b++) layout.boxBands[b]?.push(box);
  if (leader) layout.leaders.push(leaderSegment(label, { x, y }));
}

function layOutProtected(scene: Scene, order: readonly Label[]): Layout {
  const layout = createLayout(scene);
  for (const label of order) {
    const spot = findProtected(layout, label);
    if (spot) commit(layout, label, spot);
  }
  return layout;
}

/** Compares retained counts tier by tier, highest priority first. */
function retainsMore(a: Layout, b: Layout, ranked: readonly Label[]): boolean {
  let delta = 0;
  for (const [i, label] of ranked.entries()) {
    delta += Number(a.badges.has(label.index)) - Number(b.badges.has(label.index));
    const tierEnds = ranked[i + 1]?.priority !== label.priority;
    if (tierEnds && delta !== 0) return delta > 0;
  }
  return false;
}

/** Greedy layout, then a few retries that promote a label left without room. */
function solveProtected(scene: Scene, ranked: readonly Label[]): Layout {
  let best = layOutProtected(scene, ranked);
  if (ranked.length > REPAIR_LIMIT) return best;
  const pinned = (ranked[0]?.priority ?? 0) > 1 ? 1 : 0;
  let order = ranked;
  let latest = best;
  for (let pass = 0; pass < REPAIR_PASSES; pass++) {
    const tried = latest;
    const missing = order.find((label, i) => i > pinned && !tried.badges.has(label.index));
    if (!missing) break;
    order = [
      ...order.slice(0, pinned),
      missing,
      ...order.slice(pinned).filter((label) => label !== missing),
    ];
    latest = layOutProtected(scene, order);
    if (retainsMore(latest, best, ranked)) best = latest;
  }
  return best;
}

function byRank(a: Label, b: Label): number {
  if (a.priority !== b.priority) return a.priority > b.priority ? -1 : 1;
  if (a.id !== b.id) return a.id < b.id ? -1 : 1;
  return a.index - b.index;
}

/**
 * Places text badges for the bodies visible in a w x h viewport.
 *
 * - Badges lie inside the viewport and never overlap one another, an avoid
 *   circle or another body. A badge may sit on its own body only if r >= 24
 *   and no outside spot was found.
 * - `leader` is true exactly when the badge is over BADGE_GAP from its body.
 * - Protected badges (priority > 0) are placed before optional ones. Optional
 *   badges only use adjacent slots and are otherwise dropped.
 * - Bodies entirely outside the viewport, and unusable input, get no badge.
 * - Results follow input order. With unique ids, positions do not depend on it.
 */
export function placeBadges(
  w: number,
  h: number,
  bodies: readonly CelestialBody[],
  avoid: readonly Circle[],
  panels: readonly PanelRect[] = [],
): Badge[] {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h < H) return [];

  const labels: Label[] = [];
  bodies.forEach((body, index) => {
    if (
      isUsableCircle(body) &&
      body.labelWidth > 0 &&
      body.labelWidth <= w &&
      touchesViewport(body.x, body.y, body.r, w, h)
    ) {
      const priority = Number.isNaN(body.priority) ? 0 : body.priority;
      labels.push({ ...body, priority, index });
    }
  });
  labels.sort(byRank);

  const layout = solveProtected(
    createScene(w, h, bodies, avoid, panels),
    labels.filter((label) => label.priority > 0),
  );
  for (const label of labels) {
    if (label.priority > 0) continue;
    const spot = findAdjacent(layout, label);
    if (spot) commit(layout, label, spot);
  }

  const result: Badge[] = [];
  bodies.forEach((_, index) => {
    const badge = layout.badges.get(index);
    if (badge) result.push(badge);
  });
  return result;
}
