/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
import { Box3, Vector3 } from 'three';
import type { WorksStage } from '@atg/shared';
import { coat, paint, randomFrom, seedOf, type Paint, type SiteRole, type XYZ } from '../atelier';
import { cabin, digger, hook, jib, mast, pallet, pipes, scaffold, set, steelStack, tracks } from './plant';
import { cladding, core, PRIMER, skeleton } from './frame';
import { isRoof, lot, PLOT, roleOf, SLAB, spread } from './sorting';
import { standing, Survey, touch, type Piece } from './survey';

/** Pieces of a building, sorted once and read at every stage. */
export interface Plan {
  pieces: readonly { piece: Piece; role: SiteRole; roof: boolean }[];
  top: number;
}
export function planOf(pieces: readonly Piece[]): Plan {
  const sorted = pieces.map((piece) => ({ piece, role: roleOf(piece), roof: false }));
  const solids = sorted.filter((s) => s.role !== 'detail').map((s) => s.piece);
  for (const s of sorted) s.roof = s.role === 'deck' && !s.piece.named && isRoof(s.piece, solids);
  return { pieces: sorted, top: pieces.reduce((y, p) => Math.max(y, p.box.max.y), SLAB) };
}

/** Where the machines of a site stand. The inspection moves them, the colony
 * draws them at rest. */
export interface Machines {
  crane: { x: number; z: number; y: number; yaw: number; reach: number; pick: Berth; place: Berth } | null;
  /** `dump` is where the full bucket turns to. */
  digger: { x: number; z: number; y: number; yaw: number; dump: number } | null;
}
/** Where a load lies: bearing and distance from the mast, height under it. */
export interface Berth { yaw: number; out: number; top: number }
export interface Works {
  stage: Exclude<WorksStage, 'finished'>;
  /** The building to reach. */
  goal: Plan;
  /** The level that stands and stays during a change of level. */
  kept: Plan | null;
  demolishing: boolean;
  /** The accent of the building, painted on what is delivered. */
  colour: number;
}
export interface SitePlan { pieces: Piece[]; machines: Machines }

/** Free height of the crane over the roofs. */
const CLEARANCE = 0.115;
/** What a lens leaves over the roofs: the peak of the crane, and the rise in the
 * picture of a mast that stands on the far corner. */
export const OVERHEAD = CLEARANCE + 0.08 + 0.2;
const slab = coat.concrete(0xaaa49a);
const large = (p: Piece) => spread(p)[1] >= 0.075 && spread(p)[2] >= 0.1;
const roomy = (p: Piece) => spread(p)[2] >= 0.15 && spread(p)[1] >= 0.1;

/** What each part of the building has put on the site: the pieces `from` to `to` of the survey. */
interface Laid { piece: Piece; from: number; to: number }
/** Raises the parts of a building as far as they are at this stage. */
function raise(site: Survey, fresh: Plan['pieces'], stage: 'structure' | 'semi', top: number): Laid[] {
  const real = (p: Piece) => { p.lay(site); }, laid: Laid[] = [];
  for (const { piece: p, role, roof } of fresh) {
    if (role === 'lamp' || role === 'detail') continue;
    laid.push({ piece: p, from: site.pieces.length, to: Infinity });
    if (stage === 'structure') {
      if (role === 'footing' || role === 'member' || (role === 'deck' && !roof)) real(p);
      // What a plan names as plant arrives whole, with the panels.
      else if (p.named === 'plant') continue;
      else if (role === 'mass' || role === 'plant') {
        if (large(p) && p.shape !== 'rock' && p.shape !== 'hoop') skeleton(site, p);
        else if (role === 'mass') core(site, p);
      } else if (large(p)) skeleton(site, p);
      continue;
    }
    // Work climbs: the lower a part, the more likely it is already closed.
    const height = Math.max(0, (p.at.y - 0.12) / Math.max(0.2, top - 0.12)), whole = lot(p, 'whole')() > 0.4 + 0.5 * height;
    if (role === 'sheet' || roof) {
      // A long sheet arrives in panels, one bay after the other.
      if (roomy(p) || (spread(p)[2] >= 0.25 && spread(p)[1] >= 0.06)) { if (whole) real(p); else { skeleton(site, p); cladding(site, p, top); } }
      else if (lot(p)() > 0.12 + 0.42 * height) real(p);
    } else if (roomy(p) && !p.named && !(whole && spread(p)[2] < 0.24) && (role === 'mass' || (role === 'plant' && spread(p)[1] >= 0.2 && p.shape !== 'rock'))) {
      skeleton(site, p);
      cladding(site, p, top);
    } else real(p);
  }
  laid.forEach((l, i) => { l.to = laid[i + 1]?.from ?? site.pieces.length; });
  return laid;
}
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
/** The building alone at one stage, on its slab, without the machines of the site: what a visitor
 * finds inside is what the colony shows from above. */
export function raised(goal: Plan, stage: 'structure' | 'semi'): Piece[] {
  const site = new Survey(16);
  site.box(slab, [0, SLAB / 2, 0], [0.845, SLAB, 0.845]);
  const base = site.pieces[0]!, laid = raise(site, goal.pieces, stage, goal.top), colour = stage === 'semi' ? paint.steel : PRIMER;
  let held = standing(site.pieces);
  for (let round = 0; round < 5 && prop(site, laid, held, colour); round++) held = standing(site.pieces);
  return held.filter((p) => p !== base);
}

/** Everything on the plot at one stage of the works. The pieces come from the
 * building itself, so each type has its own site. */
export function siteOf({ stage, goal, kept, demolishing, colour }: Works): SitePlan {
  const site = new Survey(16);
  const old = new Set(kept?.pieces.map((s) => s.piece.key));
  const fresh = goal.pieces.filter((s) => !old.has(s.piece.key));
  const wanted = new Set(goal.pieces.map((s) => s.piece.key));
  const top = Math.max(goal.top, kept?.top ?? 0);
  const rand = randomFrom(seedOf(goal.pieces.map((s) => s.piece.key).join().slice(0, 900) + stage));

  if (!kept) {
    if (stage === 'grounds') earthworks(site, goal, rand, demolishing);
    else foundation(site, stage);
  }
  if (stage === 'grounds') {
    // Small shutters beside a finished building wear its paint: no finish is added for them.
    if (kept) footings(site, fresh.map((s) => s.piece), SLAB, slab.color);
  }
  const laid = stage === 'grounds' ? [] : raise(site, fresh, stage, top);

  const machines = siteWorks(site, { stage, fresh: fresh.map((s) => s.piece), kept, top, colour, demolishing, rand });
  const built = kept ? kept.pieces.map((s) => s.piece) : [];
  // A piece that the new level replaces makes room when its successor is in place.
  const stays = stage !== 'semi' ? built : built.filter((p) => wanted.has(p.key) ||
    !fresh.some(({ piece: q, role }) => role !== 'lamp' && role !== 'detail' && overlap(p.box, q.box) > 0.55));
  const base = new Survey(16);
  if (kept) base.box(paint.carbon, [0, SLAB / 2, 0], [0.845, SLAB, 0.845]);
  let held = standing([...base.pieces, ...built, ...site.pieces]);
  for (let round = 0; round < 5 && prop(site, laid, held, stage === 'semi' ? paint.steel : PRIMER); round++) held = standing([...base.pieces, ...built, ...site.pieces]);
  const own = new Set(site.pieces), inside = (p: Piece) => Math.max(-p.box.min.x, p.box.max.x, -p.box.min.z, p.box.max.z) <= PLOT;
  return { pieces: [...stays, ...held.filter((p) => own.has(p) && inside(p))], machines };
}

/** Columns under what the missing parts would have carried. Lowest first: a
 * storey that finds its columns carries the next one. */
function prop(site: Survey, laid: readonly Laid[], held: readonly Piece[], colour: number) {
  const firm = new Set(held);
  const loose = laid.filter(({ piece: p, from, to }) => to > from && spread(p)[2] >= 0.1 && !site.pieces.slice(from, to).some((q) => firm.has(q)))
    .sort((a, b) => a.piece.box.min.y - b.piece.box.min.y || area(b.piece) - area(a.piece));
  const base = loose[0]?.piece.box.min.y;
  if (base === undefined) return false;
  let done = false;
  for (const { piece: p, from, to } of loose) {
    if (p.box.min.y > base + 0.03) break;
    // The lowest bars of the part itself are what a column has to reach.
    const feet = site.pieces.slice(from, to).sort((a, b) => a.box.min.y - b.box.min.y).slice(0, 4);
    for (const foot of feet) {
      const { x, z } = foot.at;
      const under = held.reduce((y, q) => (q.box.min.x < x && q.box.max.x > x && q.box.min.z < z && q.box.max.z > z && q.box.max.y < foot.at.y && !q.lit ? Math.max(y, q.box.max.y) : y), 0);
      const gap = foot.at.y - under;
      if (!under || gap < 0.002 || gap > 0.32) continue;
      site.bar(colour, [x, under - 0.004, z], [x, foot.at.y, z], 0.0062);
      done = true;
    }
  }
  return done;
}

function overlap(a: Box3, b: Box3) {
  const both = a.clone().intersect(b);
  if (both.isEmpty()) return 0;
  const volume = (x: Box3) => { const s = x.getSize(new Vector3()); return Math.max(1e-9, s.x * s.y * s.z); };
  return volume(both) / volume(a);
}

/** The slab under the frame. It is raw until the last stage, without its lights. */
function foundation(site: Survey, stage: 'structure' | 'semi') {
  site.box(slab, [0, 0.034, 0], [0.845, 0.059, 0.845]);
  site.box(stage === 'semi' ? paint.slate : slab, [0, 0.062, 0], [0.79, 0.019, 0.79]);
  site.box(stage === 'semi' ? paint.joint : slab, [0, 0.076, 0], [0.68, 0.016, 0.68]);
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    site.box(stage === 'semi' ? paint.steel : slab, [s * 0.365, 0.053, t * 0.365], [0.139, 0.094, 0.139]);
    // Joints of the pour, and the starter bars that wait at the edge.
    site.box(paint.joint, [s * 0.19, 0.0845, 0], [0.003, 0.0012, 0.66]);
    if (stage === 'structure') for (let i = -3; i <= 3; i++) site.bar(0x7a5a48, [i * 0.05 + 0.02 * s, 0.06, t * 0.384], [i * 0.05 + 0.02 * s, 0.1, t * 0.384], 0.0016);
  }
}

const CELLS = 16, PITCH = 0.845 / CELLS, SOIL = 0.058, FLOOR = 0.016;
/** Cleared ground, trenches under the walls to come, footings in the trenches. */
function earthworks(site: Survey, goal: Plan, rand: () => number, demolishing: boolean) {
  const feet = goal.pieces.filter(({ piece, role }) => (role === 'mass' || role === 'plant' || role === 'footing' || role === 'sheet') && piece.box.min.y < 0.2 && large(piece)).map((s) => s.piece);
  const centre = (i: number) => (i + 0.5) * PITCH - 0.4225, half = PITCH * 0.42;
  const dug = (i: number, j: number) => i > 0 && j > 0 && i < CELLS - 1 && j < CELLS - 1 &&
    feet.some(({ box }) => centre(i) + half > box.min.x && centre(i) - half < box.max.x && centre(j) + half > box.min.z && centre(j) - half < box.max.z);
  const earth = coat.soil(0x8a6748), deep = coat.soil(0x5f4630);
  site.box(deep, [0, FLOOR / 2, 0], [0.845, FLOOR, 0.845]);
  // What stays of the ground, in as few blocks as possible.
  const used = new Set<number>();
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    const free = (x: number, z: number) => x < CELLS && z < CELLS && !dug(x, z) && !used.has(z * CELLS + x);
    if (!free(i, j)) continue;
    let w = 1, d = 1;
    while (free(i + w, j)) w++;
    while (Array.from({ length: w }, (_, k) => free(i + k, j + d)).every(Boolean)) d++;
    for (let x = i; x < i + w; x++) for (let z = j; z < j + d; z++) used.add(z * CELLS + x);
    site.box(earth, [(i + w / 2) * PITCH - 0.4225, SOIL / 2, (j + d / 2) * PITCH - 0.4225], [w * PITCH, SOIL, d * PITCH]);
  }
  // The earth pushed to the rim: no straight edge.
  for (let k = 0; k < 40; k++) {
    const along = (((k % 10) + 0.5) / 10) * 0.82 - 0.41 + 0.04 * (rand() - 0.5), out = 0.41 + 0.012 * rand(), side = k < 20 ? 1 : -1, flat = k % 20 < 10;
    const long = 0.05 + 0.034 * rand(), wide = 0.028 + 0.013 * rand(), high = 0.03 + 0.027 * rand(), lean = (rand() - 0.5) * 0.5;
    const [x, z] = flat ? [along, side * out] : [side * out, along];
    site.rock(k % 3 ? 0x8a6748 : 0x7d5c40, [x, high * 0.4, z],
      [long, high, wide], [0.3 * (rand() - 0.5), (flat ? 0 : Math.PI / 2) + lean * 0.4, 0.4 * lean]);
  }
  // Loose clods soften the edge of the cut.
  for (let j = 1; j < CELLS - 1; j++) for (let i = 1; i < CELLS - 1; i++) {
    if (dug(i, j) || ![dug(i - 1, j), dug(i + 1, j), dug(i, j - 1), dug(i, j + 1)].some(Boolean) || rand() < 0.35) continue;
    const r = 0.011 + 0.012 * rand();
    site.rock(rand() < 0.5 ? 0x7d5c40 : 0x6b4e36, [centre(i) + (rand() - 0.5) * 0.02, SOIL, centre(j) + (rand() - 0.5) * 0.02], [r * 1.3, r * 0.7, r], [rand(), rand() * 6, 0]);
  }
  footings(site, feet, FLOOR);
  if (demolishing) for (let i = 0; i < 26; i++) {
    const a = rand() * 6.28, d = 0.31 * Math.sqrt(rand()), r = 0.012 + 0.02 * rand();
    site.rock([0x8d877c, 0x6d6a66, 0x9c4a35][i % 3]!, [Math.cos(a) * d, FLOOR + 0.03, Math.sin(a) * d], [r * 1.4, r + 0.02, r], [rand(), a, rand()]);
  }
}

/** Shuttering, pads and starter bars under each volume to come. */
function footings(site: Survey, volumes: readonly Piece[], floor: number, pour: Paint = slab) {
  const done: Box3[] = [];
  for (const p of [...volumes].sort((a, b) => area(b) - area(a))) {
    if (p.box.min.y > 0.2 || !large(p) || done.length >= 7) continue;
    const b = p.box, x0 = Math.max(-0.4, b.min.x), x1 = Math.min(0.4, b.max.x), z0 = Math.max(-0.4, b.min.z), z1 = Math.min(0.4, b.max.z);
    if (x1 - x0 < 0.06 || z1 - z0 < 0.06 || done.some((d) => d.min.x <= x0 + 0.01 && d.max.x >= x1 - 0.01 && d.min.z <= z0 + 0.01 && d.max.z >= z1 - 0.01)) continue;
    done.push(new Box3(new Vector3(x0, 0, z0), new Vector3(x1, 1, z1)));
    const y = floor + 0.011, w = 0.024;
    for (const z of [z0 + w / 2, z1 - w / 2]) site.box(pour, [(x0 + x1) / 2, y, z], [x1 - x0, 0.022, w]);
    for (const x of [x0 + w / 2, x1 - w / 2]) site.box(pour, [x, y, (z0 + z1) / 2], [w, 0.022, z1 - z0]);
    for (const [x, z, sx, sz] of [[(x0 + x1) / 2, z1 + 0.002, x1 - x0, 0.004], [x1 + 0.002, (z0 + z1) / 2, 0.004, z1 - z0]] as const)
      site.box(0xa87f4c, [x, y + 0.004, z], [sx, 0.03, sz]);
    const nx = Math.max(1, Math.round((x1 - x0) / 0.13)), nz = Math.max(1, Math.round((z1 - z0) / 0.13));
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      if (i > 0 && i < nx && j > 0 && j < nz) continue;
      const x = x0 + w / 2 + ((x1 - x0 - w) * i) / nx, z = z0 + w / 2 + ((z1 - z0 - w) * j) / nz;
      site.box(pour, [x, floor + 0.014, z], [0.036, 0.03, 0.036]);
      for (const a of [-0.008, 0.008]) for (const c of [-0.008, 0.008]) site.bar(0x7a5a48, [x + a, floor + 0.02, z + c], [x + a, floor + 0.075, z + c], 0.0017);
    }
  }
}
const area = (p: Piece) => (p.box.max.x - p.box.min.x) * (p.box.max.z - p.box.min.z);

type Yard = { stage: Works['stage']; fresh: Piece[]; kept: Plan | null; top: number; colour: number; demolishing: boolean; rand: () => number };
/** Crane, digger, supplies, scaffold and marking, on the free parts of the plot. */
function siteWorks(site: Survey, { stage, fresh, kept, top, colour, rand }: Yard): Machines {
  const machines: Machines = { crane: null, digger: null };
  const floor = kept || stage !== 'grounds' ? SLAB : SOIL;
  const solid = [...(kept?.pieces.map((s) => s.piece) ?? []), ...(stage === 'grounds' ? [] : fresh)].filter((p) => !p.lit && p.box.max.y > floor + 0.02 && spread(p)[2] > 0.04);
  const taken: Piece[] = [];
  /** Bare earth is dug at two heights. A machine stands on one of them. */
  const earth = site.pieces.filter((p) => p.shape === 'box' && p.box.min.y <= 0.001);
  const ground = (x: number, z: number) => earth.reduce((y, { box: b }) => (b.min.x <= x && b.max.x >= x && b.min.z <= z && b.max.z >= z ? Math.max(y, b.max.y) : y), 0);
  const uneven = (x: number, z: number, yaw: number) => {
    const c = Math.cos(yaw) * 0.055, d = Math.sin(yaw) * 0.055, heights = [[0, 0], [c, -d], [-c, d]].map(([a, b]) => ground(x + a!, z + b!));
    return Math.max(...heights) - Math.min(...heights) > 0.004;
  };
  /** How much a block of this size would run into at a place. */
  const crowd = (x: number, z: number, yaw: number, size: XYZ) => {
    const probe = new Survey(16);
    probe.box(0, [x, floor + 0.008 + size[1] / 2, z], size, [0, yaw, 0]);
    const block = probe.pieces[0]!;
    const count = (list: readonly Piece[]) => list.reduce((n, p) => n + (touch(p, block, 0) ? 1 : 0), 0);
    return { block, load: count(solid) + 4 * count(taken) };
  };
  const place = (size: XYZ, spots: readonly [number, number, number][], most = Infinity, level = false) => {
    let best: { x: number; z: number; yaw: number; load: number; block: Piece } | undefined;
    for (const [x, z, yaw] of spots) {
      const found = crowd(x, z, yaw, size);
      if (level && uneven(x, z, yaw)) found.load += 2;
      if (!best || found.load < best.load) best = { x, z, yaw, ...found };
      if (!best.load) break;
    }
    if (!best || best.load > most) return null;
    taken.push(best.block);
    return best;
  };
  const E = 0.385, turnY = Math.PI / 2;
  if (stage !== 'grounds') {
    const corners: [number, number, number][] = [[-E, -E, 0], [-E, E, 0], [E, -E, 0]];
    const foot = place([0.068, Math.max(0.2, top), 0.068], corners)!;
    const y = Math.min(1.1, top + CLEARANCE), yaw = Math.atan2(foot.z, -foot.x) + (foot.x === foot.z ? 0.16 : -0.16), reach = stage === 'structure' ? 0.72 : 0.62;
    mast(site, foot.x, SLAB - 0.004, foot.z, y);
    machines.crane = { x: foot.x, z: foot.z, y, yaw, reach, pick: { yaw, out: reach / 2, top }, place: { yaw, out: reach / 2, top } };
  }
  const rim: [number, number, number][] = [];
  for (const t of [0, 0.15, -0.15, 0.27, -0.27]) rim.push([t, 0.392, 0], [0.392, t, turnY], [-0.392, t, turnY], [t, -0.392, 0]);
  if (stage === 'grounds') {
    const spots: [number, number, number][] = [];
    for (const x of [0.05, -0.12, 0.2, -0.25, 0.3]) for (const z of [0.1, 0.24, -0.1, -0.24, 0.33]) spots.push([x, z, 0.5 + 2 * rand()]);
    const dig = place([0.15, 0.1, 0.075], kept ? [...spots, ...rim] : spots, kept ? 0 : Infinity, !kept);
    if (dig) {
      const y = kept ? SLAB : ground(dig.x, dig.z);
      tracks(site, dig.x, y, dig.z, dig.yaw);
      machines.digger = { x: dig.x, z: dig.z, y, yaw: dig.yaw, dump: dig.yaw };
    }
  }
  const box = place([0.102, 0.056, 0.046], rim, kept ? 0 : Infinity);
  if (box) cabin(site, box.x, floor - 0.001, box.z, box.yaw);
  const steel = place([0.138, 0.03, 0.052], rim, kept ? 1 : Infinity);
  if (steel && stage !== 'semi') steelStack(site, steel.x, floor - 0.001, steel.z, steel.yaw);
  const goods = place([0.064, 0.044, 0.052], rim, kept ? 1 : Infinity);
  if (goods) pallet(site, goods.x, floor - 0.001, goods.z, goods.yaw, colour);
  const tubes = place([0.102, 0.04, 0.058], rim, kept ? 0 : Infinity);
  if (tubes && stage !== 'structure') pipes(site, tubes.x, floor - 0.001, tubes.z, tubes.yaw);

  if (stage === 'grounds' && !kept) {
    // Lines of the building to come: stakes and a white cord around the dig.
    const m = 0.408;
    for (const s of [-1, 1]) for (const t of [-1, 0, 1]) for (const [x, z] of [[s * m, t * m], [t * m, s * m]] as const)
      site.bar(paint.ochre, [x, 0.02, z], [x, 0.105, z], 0.0032);
    for (const s of [-1, 1]) {
      site.bar(paint.frost, [-m, 0.096, s * m], [m, 0.096, s * m], 0.0012);
      site.bar(paint.frost, [s * m, 0.096, -m], [s * m, 0.096, m], 0.0012);
    }
    // Spoil from the trenches, beside them.
    for (const [cx, cz] of [[-0.3, 0.3], [0.31, -0.3]] as const) for (let i = 0; i < 9; i++) {
      const a = rand() * 6.28, d = 0.055 * rand(), r = 0.034 - d * 0.32;
      site.rock(i % 2 ? 0x7d5c40 : 0x8a6748, [cx + Math.cos(a) * d, ground(cx, cz) + 0.008, cz + Math.sin(a) * d], [r * 1.2, r, r * 1.1], [rand(), a, 0]);
    }
  }
  if (stage === 'grounds' && kept) for (const s of [-1, 1]) for (const [x0, z0, x1, z1] of [[-0.41, s * 0.41, 0.41, s * 0.41]] as const) {
    // The standing building works on behind a barrier.
    for (let i = 0; i <= 6; i++) site.box(i % 2 ? paint.ochre : paint.pearl, [x0 + ((x1 - x0) * i) / 6, SLAB + 0.014, z0], [0.008, 0.034, 0.008]);
    site.bar(paint.ochre, [x0, SLAB + 0.026, z0], [x1, SLAB + 0.026, z1], 0.0028);
  }
  if (stage === 'semi') scaffolds(site, fresh, solid, floor);
  berths(machines, site.pieces);
  return machines;
}

/** Chooses where the crane loads and unloads and where the digger tips. */
function berths({ crane, digger: dig }: Machines, pieces: readonly Piece[]) {
  const roofs = pieces.filter((p) => p.shape !== 'beam' || spread(p)[2] > 0.02).map((p) => p.box);
  const top = (x: number, z: number) => roofs.reduce((y, b) => (b.min.x - 0.012 <= x && b.max.x + 0.012 >= x && b.min.z - 0.012 <= z && b.max.z + 0.012 >= z ? Math.max(y, b.max.y) : y), 0);
  const under = (x0: number, z0: number, yaw: number, out: number) => {
    const c = Math.cos(yaw), s = -Math.sin(yaw), x = x0 + c * out, z = z0 + s * out;
    const heights = [-0.045, 0, 0.045].map((d) => top(x + c * d, z + s * d));
    return { yaw, out, top: Math.max(...heights), uneven: Math.max(...heights) - Math.min(...heights), edge: Math.max(Math.abs(x + c * 0.05), Math.abs(z + s * 0.05), Math.abs(x), Math.abs(z)) };
  };
  if (crane) {
    // The two sides of the plot that meet at the mast bound its sweep.
    const mid = Math.atan2(crane.z, -crane.x), spots = [];
    for (let i = -6; i <= 6; i++) for (let out = 0.22; out <= crane.reach - 0.05; out += 0.05) spots.push(under(crane.x, crane.z, mid + (i / 6) * (Math.PI / 4), out));
    const free = spots.filter((s) => s.edge <= 0.44);
    const pick = free.reduce((a, b) => (b.top + b.uneven < a.top + a.uneven ? b : a));
    const rest = free.filter((s) => Math.abs(s.yaw - pick.yaw) > 0.5);
    const place = rest.reduce((a, b) => (b.uneven * 3 - b.top < a.uneven * 3 - a.top ? b : a));
    crane.pick = { yaw: pick.yaw, out: pick.out, top: pick.top };
    crane.place = { yaw: place.yaw, out: place.out, top: place.top };
  }
  if (dig) {
    const tips = [1.5, -1.5, 2.1, -2.1, 1, -1].map((turn) => under(dig.x, dig.z, dig.yaw + turn, 0.12));
    dig.dump = tips.reduce((a, b) => (b.top + Math.max(0, b.edge - 0.43) * 9 < a.top + Math.max(0, a.edge - 0.43) * 9 ? b : a)).yaw;
  }
}

/** Scaffolds against the free faces of the tallest new volumes. */
function scaffolds(site: Survey, fresh: readonly Piece[], solid: readonly Piece[], floor: number) {
  const bodies = fresh.filter((p) => { const r = roleOf(p); return (r === 'mass' || r === 'plant' || r === 'sheet') && !p.named && large(p); })
    .sort((a, b) => b.half.length() * b.box.max.y - a.half.length() * a.box.max.y).slice(0, 5);
  const depth = 0.036, options: { x: number; z: number; yaw: number; length: number; height: number; base: number; score: number }[] = [];
  for (const { box: b } of bodies) for (const [nx, nz] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) {
    const face = nx ? (nx > 0 ? b.max.x : -b.min.x) : nz > 0 ? b.max.z : -b.min.z;
    if (face + 0.008 + depth > 0.425) continue;
    const from = Math.max(-0.4, nx ? b.min.z : b.min.x), to = Math.min(0.4, nx ? b.max.z : b.max.x), length = Math.min(0.26, to - from);
    if (length < 0.08) continue;
    const mid = (from + to) / 2, out = face + 0.008 + depth / 2, base = floor - 0.002;
    const height = Math.min(0.31, b.max.y - base - 0.004);
    if (height < 0.09) continue;
    const probe = new Survey(16);
    probe.box(0, [nx ? nx * out : mid, base + height / 2 + 0.01, nz ? nz * out : mid], nx ? [depth, height - 0.02, length] : [length, height - 0.02, depth]);
    const load = solid.reduce((n, p) => n + (touch(p, probe.pieces[0]!, -0.004) ? 1 : 0), 0);
    const yaw = nz > 0 ? 0 : nz < 0 ? Math.PI : nx > 0 ? turnOf(1) : turnOf(-1);
    const start = nz > 0 ? [mid - length / 2, face + 0.008] : nz < 0 ? [mid + length / 2, -face - 0.008] : nx > 0 ? [face + 0.008, mid + length / 2] : [-face - 0.008, mid - length / 2];
    options.push({ x: start[0]!, z: start[1]!, yaw, length, height, base, score: length * height * (nx + nz > 0 ? 1.5 : 1) - 0.02 * load });
  }
  options.sort((a, b) => b.score - a.score);
  const first = options[0];
  if (!first) return;
  for (const o of [first, options.find((q) => q.yaw !== first.yaw && q.score > 0.006)]) if (o) scaffold(site, o.x, o.base, o.z, o.yaw, o.length, o.height, depth);
}
const turnOf = (s: number) => (s * Math.PI) / 2;

/** The machines at rest, for a view that does not animate them. */
export function parkedMachines({ crane, digger: dig }: Machines, stage: WorksStage) {
  const kit = new Survey(16);
  if (crane) {
    jib(kit, crane.x, crane.y, crane.z, crane.yaw, crane.reach);
    hook(kit, crane.x, crane.y, crane.z, crane.yaw, crane.reach * 0.62, 0.075, stage === 'semi' ? 'panel' : 'steel');
  }
  if (dig) for (const part of Object.values(digger)) part(set(kit, dig.x, dig.y, dig.z, dig.yaw));
  return kit.pieces;
}
