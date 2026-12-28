/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2/§3 | docs/GAME_BOOK.md §25 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.122 | docs/MANUAL_PLAN.md §10.103 */
import { BASE_SKY_PC, HABITAT, UNIVERSE_SIZE_PC, distancePc, type Plot, type SightCircle } from '@atg/shared';
import type { GalaxyBody } from '../api';
import { PlanCamera } from '../scenes/three/orbit';

/** Pixels per parsec: from tens of thousands of parsecs in view to one parsec wide as a thumb. */
const ZOOM = { minZoom: 0.01, maxZoom: 40 };
const EDGE = UNIVERSE_SIZE_PC - 0.0001;
const NORTH_UP = 87;

/** The flat chart of the navigator, with the pointer grammar of the other charts. */
export function chartRig(yard: Plot, width: number, height: number) {
  const rig = new PlanCamera({
    ...ZOOM, x: yard.x, z: yard.y, yaw: 0, tilt: NORTH_UP, minTilt: NORTH_UP, maxTilt: NORTH_UP,
    zoom: Math.min(width, height) / (2.3 * BASE_SKY_PC),
    bounds: { minX: 0, maxX: EDGE, minZ: 0, maxZ: EDGE },
  });
  rig.resize(width, height, 1);
  return rig;
}

/** Keys of the chart. It never turns: the bearing dial reads the same picture. */
export function steerRig(rig: PlanCamera, key: string, shift: boolean) {
  if (/^(q|e|pageup|pagedown)$/i.test(key)) return false;
  const handled = rig.key(key, shift && !key.startsWith('Arrow'));
  rig.set({ yaw: 0 });
  return handled;
}

/** The place under a pixel, rounded to what the eye can tell apart. */
export function placeAt(rig: PlanCamera, pixelX: number, pixelY: number): Plot {
  const p = rig.ground(pixelX, pixelY);
  const digits = Math.min(2, Math.max(0, Math.ceil(Math.log10(rig.scale))));
  const read = (n: number) => Number(Math.min(EDGE, Math.max(0, n)).toFixed(digits));
  return { x: read(p.x), y: read(p.z) };
}

/** Whole parsecs from the yard world to the last place that the captain sees. */
export function farthestSight(yard: Plot, sight: readonly SightCircle[] | null) {
  const reach = (sight ?? []).map((c) => distancePc(yard, c) + c.radius - HABITAT.clearancePc);
  return Math.max(BASE_SKY_PC, Math.floor(Math.max(0, ...reach)));
}

/** The keys stand on the right edge of the picture. */
const KEYS_PX = 56;
export function frameSight(rig: PlanCamera, yard: Plot, sight: readonly SightCircle[]) {
  const areas = [{ ...yard, radius: BASE_SKY_PC }, ...sight];
  const west = Math.min(...areas.map((c) => c.x - c.radius)), east = Math.max(...areas.map((c) => c.x + c.radius));
  const north = Math.min(...areas.map((c) => c.y - c.radius)), south = Math.max(...areas.map((c) => c.y + c.radius));
  const zoom = Math.min((rig.width - KEYS_PX) / (east - west), rig.height / (south - north)) * 0.92;
  rig.set({ x: (west + east) / 2 + KEYS_PX / 2 / zoom, z: (north + south) / 2, zoom });
}

/** Round length of the scale bar, in parsecs. */
export function chartStep(scale: number) {
  const wanted = 36 / scale, power = 10 ** Math.floor(Math.log10(wanted));
  return [1, 2, 5, 10].map((n) => n * power).find((n) => n >= wanted * (1 - 1e-9))!;
}

export interface ChartPicture {
  clearancePc?: number;
  yard: Plot & { id: string };
  /** The place under review, if its coordinates can be read. */
  place: Plot | null;
  refused: boolean;
  bodies: readonly GalaxyBody[];
  /** Null while the sight of the captain is not read. */
  sight: readonly SightCircle[] | null;
}
const INK = { seen: '#0b3a40', rim: '#4fb8a8', grid: '#7fc4c21c', known: '#a9d8dc', own: '#8dffe0', star: '#ffd28a', good: '#fee0aa', bad: '#ff8a7a' };

function trace(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

export function paintChart(ctx: CanvasRenderingContext2D, rig: PlanCamera, picture: ChartPicture, number: (n: number) => string) {
  const { width: w, height: h, scale } = rig, { yard, place, bodies, sight, refused, clearancePc = HABITAT.clearancePc } = picture;
  const spot = (p: Plot) => rig.project(p.x, p.y);
  const inside = (x: number, y: number, margin: number) => x > -margin && y > -margin && x < w + margin && y < h + margin;
  ctx.fillStyle = '#03090e';
  ctx.fillRect(0, 0, w, h);
  // Hatched means not seen. The seen areas are laid over it, as one surface.
  ctx.strokeStyle = '#6d8d9426';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = -h; x < w; x += 9) { ctx.moveTo(x, h); ctx.lineTo(x + h, 0); }
  ctx.stroke();
  const areas = (sight ?? []).map((c) => ({ ...spot(c), r: c.radius * scale })).filter((c) => inside(c.x, c.y, c.r));
  ctx.strokeStyle = INK.rim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const c of areas) trace(ctx, c.x, c.y, c.r);
  ctx.stroke();
  ctx.fillStyle = INK.seen;
  for (const c of areas) { ctx.beginPath(); trace(ctx, c.x, c.y, c.r); ctx.fill(); }

  const step = chartStep(scale), corner = rig.ground(0, 0), end = rig.ground(w, h);
  ctx.strokeStyle = INK.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(corner.x / step) * step; x < end.x; x += step) {
    const at = rig.project(x, corner.z).x;
    ctx.moveTo(at, 0); ctx.lineTo(at, h);
  }
  for (let z = Math.ceil(corner.z / step) * step; z < end.z; z += step) {
    const at = rig.project(corner.x, z).y;
    ctx.moveTo(0, at); ctx.lineTo(w, at);
  }
  ctx.stroke();

  const home = spot(yard), aim = place && spot(place);
  if (aim) {
    ctx.strokeStyle = refused ? INK.bad : INK.good;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(home.x, home.y); ctx.lineTo(aim.x, aim.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.font = '500 11px Inter, sans-serif';
  ctx.textBaseline = 'middle';
  const taken: { x: number; y: number; r: number }[] = [];
  const shown = bodies.map((b) => ({ b, ...spot(b) })).filter((p) => inside(p.x, p.y, 20))
    .sort((a, b) => Number(b.b.id === yard.id) - Number(a.b.id === yard.id) || Number(b.b.owned) - Number(a.b.owned));
  for (const { b, x, y } of shown) {
    const radius = b.id === yard.id ? 5 : b.bodyType === 'planet' ? 3 : 4;
    ctx.beginPath(); trace(ctx, x, y, radius);
    ctx.fillStyle = b.bodyType === 'black_hole' ? '#000' : b.bodyType === 'star' ? INK.star : b.owned ? INK.own : INK.known;
    ctx.fill();
    if (b.bodyType === 'black_hole') { ctx.strokeStyle = INK.star; ctx.stroke(); }
    if (clearancePc * scale > radius + 2) {
      ctx.strokeStyle = '#ff8a7a99';
      ctx.beginPath(); trace(ctx, x, y, clearancePc * scale); ctx.stroke();
    }
    const text = { x: x + radius + 4, y, r: x + radius + 8 + ctx.measureText(b.name).width };
    if (text.r > w || taken.some((t) => Math.abs(t.y - y) < 14 && t.x < text.r && text.x < t.r)) continue;
    taken.push(text);
    ctx.fillStyle = '#dceff0';
    ctx.fillText(b.name, text.x, y);
  }
  if (aim) {
    const { x, y } = aim, r = Math.max(7, clearancePc * scale);
    ctx.strokeStyle = refused ? INK.bad : INK.good;
    ctx.lineWidth = 2;
    if (inside(x, y, 0)) {
      ctx.beginPath(); trace(ctx, x, y, r);
      const turn = refused ? Math.PI / 4 : 0; // a shape beside the colour
      for (let i = 0; i < 4; i++) {
        const c = Math.cos(turn + (i * Math.PI) / 2), s = Math.sin(turn + (i * Math.PI) / 2);
        ctx.moveTo(x + c * (r - 3), y + s * (r - 3)); ctx.lineTo(x + c * (r + 6), y + s * (r + 6));
      }
      ctx.stroke();
    } else {
      // Out of view: an arrow on the frame points to it.
      const angle = Math.atan2(y - h / 2, x - w / 2);
      const k = Math.min((w / 2 - 12) / Math.abs(Math.cos(angle)), (h / 2 - 12) / Math.abs(Math.sin(angle)));
      ctx.save();
      ctx.translate(w / 2 + Math.cos(angle) * k, h / 2 + Math.sin(angle) * k);
      ctx.rotate(angle);
      ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(3, 0); ctx.lineTo(-6, 6); ctx.stroke();
      ctx.restore();
    }
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e8c888';
  ctx.beginPath();
  ctx.moveTo(10, h - 15); ctx.lineTo(10, h - 10); ctx.lineTo(10 + step * scale, h - 10); ctx.lineTo(10 + step * scale, h - 15);
  ctx.stroke();
  ctx.font = "500 11px 'JetBrains Mono', monospace";
  ctx.fillStyle = '#f3dfb4';
  ctx.fillText(number(step) + ' pc', 12, h - 23);
}
