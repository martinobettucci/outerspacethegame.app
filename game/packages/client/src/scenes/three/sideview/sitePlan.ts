/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §§14.237, 14.238 */
/** Where everything of a building site stands, in metres. Pure: the builder, the crew and the
 * checks read the same numbers. */
import { BUILDINGS, type BuildingKey } from '@atg/shared';
import type { SiteStage } from '../../../interior/site';
import { surveyed } from '../colonyModels';
import { SLAB } from '../works/sorting';
import type { Room } from './frame';
import { siteLooks, type PitKind, type SiteLook } from './siteLooks';

/** The strip of the yard where people work, the line over which the crane carries, the scaffolds
 * and the face where the building is cut. */
export const YARD = { back: -4.4, crane: -5.2, scaffold: { front: -5.62, back: -7.1 }, face: -7.35 } as const;
/** Half of the plot of the outside model, in its own unit. */
export const HALF = 0.4225;
/** Top of the raw slab over the yard. */
export const DECK = 0.12;
/** Depth of the working pits, and how far they reach from the cut. */
export const PIT = { deep: 1.7, back: -4.2 } as const;

/** One stretch of the yard with a work of its own. The letters are those of `SiteLook.row`:
 * Hut, Goods, Survey, Pit, Table, Weld, Digger, pUmp, Carriers. */
export type BlockKind = 'H' | 'G' | 'S' | 'P' | 'T' | 'W' | 'D' | 'U' | 'C';
export interface Block { kind: BlockKind; from: number; to: number; pit?: PitKind }
const WIDE: Record<BlockKind, number> = { H: 4, G: 3.5, S: 2.7, P: 6, T: 3.2, W: 3.6, D: 8.6, U: 3.4, C: 5.8 };

/** An opening in the ground, seen from the front through the cut. */
export interface Hole { from: number; to: number; back: number; deep: number; kind: PitKind | 'dig' }
export interface Deck { from: number; to: number; levels: number }
export interface SitePlan {
  look: SiteLook; room: Room;
  blocks: Block[]; holes: Hole[];
  /** Middle of the building along the yard, and half of its width. */
  middle: number; half: number;
  /** Height of the finished building. */
  top: number;
  scaffolds: Deck[];
  /** It grows with the building: low while the ground is dug. Its mast, the jib over the roofs, and the two places where it takes and sets down. */
  crane: { mast: number; way: 1 | -1; high: number; tip: number; pick: number; place: number };
  goods: number;
}
const known = new Map<string, SitePlan>();
/** Where the parts of the digger's stretch are, from its left end. */
export const DIG = { heap: 1.45, digger: 4.35, hole: [6.2, 7.9], z: -2.4 } as const;
/** Height of a floor of a scaffold. */
export const LIFT_HEIGHT = 2.1;

/** Metres of ground under the yard: the floor of the pits is in the first view, however high the crane.
 * That view shows 12.2 m on a screen of 720 points, and the higher the place, the closer it is. */
function underOf(height: number) {
  let under = 3;
  for (let i = 0; i < 12; i++) under = 2.05 * Math.max(1, (height + under + 0.55) / 12.2) ** 1.2;
  return Math.round(under * 10) / 10;
}

export function siteLayout(key: BuildingKey, level: number, recipe: string | null, stage: SiteStage): SitePlan {
  const id = [key, level, recipe, stage === 'grounds'].join('/'), was = known.get(id);
  if (was) return was;
  const look = siteLooks[recipe && /hydrogen|oxygen|deuterium/.test(recipe) && key === 'mine' ? 'well' : key];
  const goods = Math.max(1, Object.keys(BUILDINGS[key].placementCost).length), blocks: Block[] = [], holes: Hole[] = [];
  let x = 1.2;
  for (const word of look.row.split(' ')) {
    const kind = word[0] as BlockKind, [size, pit] = word.slice(1).split(':'), wide = kind === 'G' ? WIDE.G * goods : Number(size) || WIDE[kind];
    blocks.push({ kind, from: x, to: x + wide, ...(kind === 'P' && { pit: pit as PitKind }) });
    if (kind === 'P') holes.push({ from: x, to: x + wide, back: PIT.back, deep: PIT.deep, kind: pit as PitKind });
    if (kind === 'D') holes.push({ from: x + DIG.hole[0], to: x + DIG.hole[1], back: -3.5, deep: 1.35, kind: 'dig' });
    x += wide + 0.5;
  }
  const length = Math.round((x + 0.7) * 10) / 10, half = HALF * look.unit, goal = surveyed(key, level, recipe), high = (goal.top - SLAB) * look.unit + DECK;
  const middle = Math.min(length - half - 4.4, Math.max(half + 4.4, look.at * length)), jib = stage === 'grounds' ? 6.6 : high + 3.4, way = look.crane === 'left' ? 1 : -1;
  const mast = way > 0 ? middle - half - 2.2 : middle + half + 2.2, tip = middle + way * (half + 1.4);
  /** No scaffold rises over the part of the building that it serves. */
  const heightOf = (a: number, b: number) => goal.pieces.reduce((y, { piece: { box }, role }) => (role !== 'lamp' && role !== 'detail' && box.max.x > (a * 2 - 1) * HALF + 0.03 && box.min.x < (b * 2 - 1) * HALF - 0.03 && box.max.z > look.cut - 0.26 && box.min.z < look.cut ? Math.max(y, (box.max.y - SLAB) * look.unit + DECK) : y), 0);
  const plan: SitePlan = {
    look, blocks, holes, middle, half, top: high, goods,
    room: { length, height: Math.max(9.5, jib + 2.2), depth: 8 + look.unit * (HALF + look.cut), under: underOf(Math.max(9.5, jib + 2.2)) },
    scaffolds: look.scaffolds.map(([a, b, levels]) => ({ from: middle - half + a * 2 * half, to: middle - half + b * 2 * half, levels: Math.min(levels, Math.max(1, Math.floor(heightOf(a, b) / LIFT_HEIGHT))) })),
    crane: { mast, way, high: jib, tip, pick: mast + way * 4.6, place: middle + way * half * 0.55 },
  };
  known.set(id, plan);
  return plan;
}
/** The stretches of one kind, from left to right. */
export const blocksOf = (plan: SitePlan, kind: BlockKind) => plan.blocks.filter((b) => b.kind === kind);
/** Scale and place of the outside model: one point of it in the yard. */
export function inYard({ look: { unit, cut }, middle }: Pick<SitePlan, 'look' | 'middle'>, x: number, y: number, z: number): [number, number, number] {
  return [middle + x * unit, (y - SLAB) * unit + DECK, YARD.face + (z - cut) * unit];
}
