/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
import type { ShipContact } from '@atg/shared';
import type { PanelRect } from './placeBadges';

type Point = { x: number; y: number };
type Fix = Point & { id: string };
export type RadarBox = PanelRect & { ids: string[]; origin: Point; icon: Point };
export const TOUCH = 44;
const pitch = TOUCH + 4;
const labelWidth = 128;

export function withoutBeacons(rows: ShipContact[], beacons: readonly { id: string }[]) {
  const links = new Set(beacons.map(b => b.id));
  return rows.filter(r => !links.has(r.id));
}

/** The later sample supplies all fields, including absence. Interpolate
 * positions only, even when a telescope has just lost a grade. */
export function joinFixes(now: ShipContact[], before: readonly Fix[], progress: number) {
  if (!before.length || progress >= 1) return now;
  const previous = new Map(before.map(r => [r.id, r]));
  const t = Math.max(0, progress);
  return now.map(r => {
    const p = previous.get(r.id);
    return p ? { ...r, x: p.x + (r.x - p.x) * t, y: p.y + (r.y - p.y) * t } : r;
  });
}

/** Nearby screen positions share a key. Use neighbouring cells too, so
 * two hulls on opposite sides of a cell edge still share a key. */
function groups(rows: Fix[]) {
  const cells = new Map<string, Fix[][]>();
  const result: Fix[][] = [];
  for (const row of rows.sort((a, b) => a.id.localeCompare(b.id))) {
    const x = Math.floor(row.x / pitch), y = Math.floor(row.y / pitch);
    let group: Fix[] | undefined;
    let distance = pitch;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      for (const nearby of cells.get((x + dx) + ':' + (y + dy)) ?? []) {
        const first = nearby[0]!;
        const d = Math.hypot(first.x - row.x, first.y - row.y);
        if (d < distance) { group = nearby; distance = d; }
      }
    }
    if (group) group.push(row);
    else {
      const key = x + ':' + y, next = [row];
      cells.set(key, [...(cells.get(key) ?? []), next]);
      result.push(next);
    }
  }
  return result;
}

const offsets = Array.from({ length: 49 }, (_, i) => ({ x: (i % 7 - 3) * pitch, y: (Math.floor(i / 7) - 3) * pitch }))
  .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));

/** Reserve all finger targets before expanding any name. Crowds that
 * exhaust the nearby space join the nearest key. The index remains
 * available even when a panel covers the entire plot. */
export function placeRadar(rows: Fix[], width: number, height: number, obstacles: PanelRect[]) {
  const boxes: RadarBox[] = [];
  const visible = rows.filter(p => p.x >= 0 && p.y >= 0 && p.x < width && p.y < height);
  if (!visible.length || width < TOUCH + 4 || height < TOUCH + 4) return boxes;
  // Look only in the screen cells touched by a candidate. The same key
  // can grow into a caption later, without reserving the name twice.
  const cells = new Map<number, PanelRect[]>();
  const columns = Math.ceil(width / pitch);
  function visit(b: PanelRect, gap: number, check: (cell: number) => boolean) {
    const right = Math.floor(Math.min(width - 1, b.x + b.w + gap) / pitch);
    const bottom = Math.floor(Math.min(height - 1, b.y + b.h + gap) / pitch);
    for (let y = Math.max(0, Math.floor((b.y - gap) / pitch)); y <= bottom; y++)
      for (let x = Math.max(0, Math.floor((b.x - gap) / pitch)); x <= right; x++)
        if (!check(y * columns + x)) return false;
    return true;
  }
  function reserve(b: PanelRect) {
    visit(b, 2, key => {
      const row = cells.get(key);
      if (row) row.push(b);
      else cells.set(key, [b]);
      return true;
    });
  }
  for (const obstacle of obstacles) reserve(obstacle);
  const free = (b: PanelRect, self?: RadarBox) => {
    const overlaps = (o: PanelRect) => self !== o && b.x < o.x + o.w + 2 && b.x + b.w + 2 > o.x &&
      b.y < o.y + o.h + 2 && b.y + b.h + 2 > o.y;
    return b.x >= 2 && b.y >= 2 && b.x + b.w <= width - 2 && b.y + b.h <= height - 2 &&
      visit(b, 0, key => !cells.get(key)?.some(overlaps));
  };
  function add(group: Fix[], slot: PanelRect) {
    const box = { ...slot, ids: group.map(r => r.id), origin: group[0]!,
      icon: { x: slot.x + TOUCH / 2, y: slot.y + TOUCH / 2 } };
    boxes.push(box);
    reserve(box);
  }
  const overflow: Fix[][] = [];
  for (const group of groups(visible)) {
    const origin = group[0]!;
    const placed = offsets.some(offset => {
      const x = Math.min(width - TOUCH - 2, Math.max(2, origin.x - TOUCH / 2 + offset.x));
      const y = Math.min(height - TOUCH - 2, Math.max(2, origin.y - TOUCH / 2 + offset.y));
      const slot = { x, y, w: TOUCH, h: TOUCH };
      if (!free(slot)) return false;
      add(group, slot);
      return true;
    });
    if (!placed) overflow.push(group);
  }
  // A wide panel may hide every nearby slot, even on an empty chart.
  // Search the remaining free area once, then use each slot at most once.
  const distant: PanelRect[] = [];
  if (overflow.length) {
    for (let y = 2; y + TOUCH <= height - 2; y += pitch) for (let x = 2; x + TOUCH <= width - 2; x += pitch) {
      const slot = { x, y, w: TOUCH, h: TOUCH };
      if (free(slot)) distant.push(slot);
    }
  }
  for (const group of overflow) {
    const point = group[0]!;
    const d = (b: RadarBox) => Math.hypot(b.icon.x - point.x, b.icon.y - point.y);
    const nearest = boxes.length && boxes.reduce((best, b) => d(b) < d(best) ? b : best);
    if (distant.length && (!nearest || d(nearest) > 3 * pitch)) {
      const distance = (slot: PanelRect) => (slot.x + TOUCH / 2 - point.x) ** 2 + (slot.y + TOUCH / 2 - point.y) ** 2;
      const best = distant.reduce((i, b, j) => distance(b) < distance(distant[i]!) ? j : i, 0);
      add(group, distant.splice(best, 1)[0]!);
    } else if (nearest) nearest.ids.push(...group.map(r => r.id));
  }
  for (const box of boxes) {
    if (box.ids.length !== 1) continue;
    const wide = { ...box, w: TOUCH + labelWidth };
    if (free(wide, box)) box.w = wide.w;
    else if (free({ ...wide, x: wide.x - labelWidth }, box)) {
      box.x -= labelWidth;
      box.w = wide.w;
    }
    if (box.w > TOUCH) reserve(box);
  }
  return boxes;
}
