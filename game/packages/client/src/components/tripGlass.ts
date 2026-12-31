/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8/9/21 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/DAT.md §14.80 | docs/MANUAL_PLAN.md §10.78 */
/** Pictures drawn by hand on the destination glass. None reads game data
 * beyond the kind and size passed in, so none can hint at something else. */
import { drawClosedCargo } from '../scenes/debrisField';

const TAU = Math.PI * 2;
type Ink = CanvasRenderingContext2D;

function glass(c: Ink, size: number) {
  c.clearRect(0, 0, size, size);
  c.fillStyle = '#02070d';
  c.fillRect(0, 0, size, size);
}

/** A disc without surface, climate or light: only presence and class. */
export function paintSilhouette(c: Ink, size: number, share: number) {
  glass(c, size);
  const mid = size / 2,
    r = mid * share;
  const face = c.createRadialGradient(mid, mid, r * 0.1, mid, mid, r);
  face.addColorStop(0, '#16303b');
  face.addColorStop(1, '#0b1c26');
  c.beginPath();
  c.arc(mid, mid, r, 0, TAU);
  c.fillStyle = face;
  c.fill();
  c.lineWidth = size / 90;
  c.strokeStyle = '#7fb4c0';
  c.stroke();
  c.save();
  c.clip();
  c.lineWidth = size / 200;
  c.strokeStyle = '#7fb4c03d';
  c.beginPath();
  for (let d = -size; d < size; d += size / 16) {
    c.moveTo(d, 0);
    c.lineTo(d + size, size);
  }
  c.stroke();
  c.restore();
}

/** Always the same picture: a plane, a cross and nothing else. */
export function paintOpenSpace(c: Ink, size: number) {
  glass(c, size);
  const mid = size / 2;
  c.strokeStyle = '#1d4a56';
  c.lineWidth = size / 220;
  c.beginPath();
  for (let i = -8; i <= 8; i++) {
    const k = (i / 8) * size * 1.3;
    c.moveTo(mid + k - size, mid - size * 0.62);
    c.lineTo(mid + k + size, mid + size * 0.62);
    c.moveTo(mid + k + size, mid - size * 0.62);
    c.lineTo(mid + k - size, mid + size * 0.62);
  }
  c.stroke();
  const fade = c.createRadialGradient(mid, mid, size * 0.12, mid, mid, size * 0.68);
  fade.addColorStop(0, '#02070d00');
  fade.addColorStop(1, '#02070d');
  c.fillStyle = fade;
  c.fillRect(0, 0, size, size);
  c.strokeStyle = '#ffd18b';
  c.lineWidth = size / 88;
  c.beginPath();
  c.arc(mid, mid, size * 0.13, 0, TAU);
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    c.moveTo(mid + x * size * 0.08, mid + y * size * 0.08);
    c.lineTo(mid + x * size * 0.24, mid + y * size * 0.24);
  }
  c.stroke();
}

/** Loose plates, always in the same order. */
export function paintDebris(c: Ink, size: number, containers = false, fragments = true) {
  glass(c, size);
  const mid = size / 2;
  for (let i = 0; fragments && i < 26; i++) {
    const a = i * 2.39996,
      d = size * 0.075 * Math.sqrt(i + 0.6),
      s = size * (0.022 + 0.034 * ((i * 7919) % 13) / 13);
    c.save();
    c.translate(mid + Math.cos(a) * d, mid + Math.sin(a) * d * 0.72);
    c.rotate(a * 1.7);
    c.beginPath();
    c.moveTo(-s, -s * 0.5);
    c.lineTo(s * 0.8, -s * 0.7);
    c.lineTo(s, s * 0.45);
    c.lineTo(-s * 0.4, s * 0.7);
    c.closePath();
    c.fillStyle = i % 3 ? '#6d5b46' : '#8d7a61';
    c.fill();
    c.strokeStyle = '#d6b98c';
    c.lineWidth = size / 240;
    c.stroke();
    c.restore();
  }
  if (containers) drawClosedCargo(c, mid, mid, size * 0.47);
}
