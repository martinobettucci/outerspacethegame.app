/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
import { paint, randomFrom, seedOf, type SiteRole } from '../atelier';
import type { Piece } from './survey';

/** Level of the finished slab under every building. */
export const SLAB = 0.084;
/** The plot, from its centre to its rim. */
export const PLOT = 0.47;

export const spread = (p: Piece) => [p.half.x * 2, p.half.y * 2, p.half.z * 2].sort((a, b) => a - b) as [number, number, number];
/** A lot drawn once and for all for a piece: the same picture at each visit. */
export const lot = (p: Piece, salt = '') => randomFrom(seedOf(p.key + salt));

/** What a piece is on a building site, read from its shape and its place. A plan
 * names the few that would mislead. */
export function roleOf(p: Piece): SiteRole {
  if (p.named) return p.named;
  if (p.lit) return 'lamp';
  const [thin, wide, long] = spread(p);
  const { min, max } = p.box;
  // Bases, and the rails let into the slab.
  if (max.y <= 0.135) return Math.min(max.x - min.x, max.z - min.z) >= 0.075 || (long >= 0.3 && wide >= 0.012) ? 'footing' : 'detail';
  if (long < 0.05) return 'detail';
  if (p.shape === 'hoop') return 'plant';
  // Glazing closes a frame, whatever way it leans.
  if (p.paint === paint.glass && thin <= 0.034 && wide > 0.03) return 'sheet';
  // A lath as thin as a plate is a panel, not a beam.
  const plate = p.shape === 'box' && wide >= 0.016 && thin < 0.4 * wide;
  if (wide <= 0.055 && long >= 2.2 * wide && !plate) return wide >= 0.0052 ? 'member' : 'detail';
  if (thin <= 0.034 && p.shape !== 'ball' && p.shape !== 'rock') {
    const axis = p.axes[[p.half.x, p.half.y, p.half.z].indexOf(thin / 2)] ?? p.axes[0];
    return Math.abs(axis.y) > 0.93 ? 'deck' : 'sheet';
  }
  return p.shape === 'box' || p.shape === 'hull' ? 'mass' : 'plant';
}

/** A slab that carries nothing closes what is under it: a roof, which waits.
 * One that carries a storey or a column is a floor, poured with the frame. */
export function isRoof(deck: Piece, others: readonly Piece[]) {
  if (deck.box.max.y < SLAB + 0.07) return false;
  const { min, max } = deck.box;
  return !others.some((q) => q !== deck && !q.lit && spread(q)[2] >= 0.09 && q.box.max.y > max.y + 0.05 &&
    q.box.min.y < max.y + 0.02 && q.box.min.y > min.y - 0.05 && q.at.x > min.x && q.at.x < max.x && q.at.z > min.z && q.at.z < max.z);
}
