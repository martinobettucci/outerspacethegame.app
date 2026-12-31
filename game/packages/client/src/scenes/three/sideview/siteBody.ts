/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.238 */
/** The building of a site at human size. Its outline, frame and walls are the pieces of its
 * outside model at the same stage, cut open where the yard begins. */
import type { BuildingKey } from '@atg/shared';
import * as T from 'three';
import type { SiteStage } from '../../../interior/site';
import { Atelier, paint, type Paint, type XYZ } from '../atelier';
import { surveyed } from '../colonyModels';
import { PRIMER, ZINC } from '../works/frame';
import { SLAB, spread } from '../works/sorting';
import { raised } from '../works/stages';
import { standing, Survey, type Piece } from '../works/survey';
import { Kit, type V3 } from './kit';
import type { Stuff } from './matter';
import { DECK, HALF, inYard, YARD, type SitePlan } from './sitePlan';

/** Each stage is built in this many courses, from the ground up. */
export const COURSES = 8;

const SKINS: Partial<Record<string, Stuff>> = { 'pad-concrete': 'concrete', 'heat-shield': 'tiles', 'road-asphalt': 'rock', 'freight-steel': 'container', 'habitat-ceramic': 'panel', 'combat-armour': 'panel' };
const METAL: readonly number[] = [paint.steel, paint.brass, paint.black, ZINC];
function matterOf(p: Paint): { stuff: Stuff; color: number } {
  if (typeof p !== 'number') return { stuff: SKINS[p.skin] ?? 'panel', color: p.color };
  return { stuff: p === paint.glass ? 'glass' : p === PRIMER ? 'paint' : METAL.includes(p) ? 'steel' : p === paint.carbon || p === paint.joint || p === paint.slate ? 'machine' : 'panel', color: p };
}

/** Lays the solids of the outside model in the yard, in metres. A bar of the frame becomes a
 * rolled section with its web and its two flanges. */
class Full extends Atelier {
  constructor(private k: Kit, private plan: SitePlan) { super(16); }
  private get unit() { return this.plan.look.unit; }
  private spot(p: XYZ): [number, number, number] { return inYard(this.plan, p[0], p[1], p[2]); }
  private solid(c: Paint, geometry: T.BufferGeometry, at: XYZ, turn: T.Matrix4 = new T.Matrix4()) {
    const { stuff, color } = matterOf(c), g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.applyMatrix4(turn.clone().setPosition(...this.spot(at)));
    this.k.add(stuff, color, g);
    return this;
  }
  override box(c: Paint, at: XYZ, size: XYZ, rot?: XYZ, lit = false) {
    if (lit) return this;
    const { stuff, color } = matterOf(c), full = size.map((v) => Math.max(0.03, v * this.unit)) as [number, number, number];
    this.k.box(stuff, color, this.spot(at), full, { bevel: 0.03, ...(rot && { rot }) });
    return this;
  }
  override drum(c: Paint, at: XYZ, radius: number, height: number, top = radius, sides = 16, rot?: XYZ, lit = false) {
    if (lit) return this;
    const { stuff, color } = matterOf(c), way = new T.Vector3(0, (height * this.unit) / 2, 0), mid = new T.Vector3(...this.spot(at));
    if (rot) way.applyEuler(new T.Euler(...rot));
    this.k.rod(stuff, color, mid.clone().sub(way).toArray(), mid.clone().add(way).toArray(), radius * this.unit, top * this.unit, Math.max(sides, radius * this.unit > 1.2 ? 24 : 12));
    return this;
  }
  override ball(c: number, at: XYZ, scale: XYZ, lit = false, half = false) {
    if (lit) return this;
    return this.solid(c, new T.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, half ? Math.PI / 2 : Math.PI).scale(scale[0] * this.unit, scale[1] * this.unit, scale[2] * this.unit), at);
  }
  override rock(c: number, at: XYZ, scale: XYZ, rot: XYZ) {
    return this.solid(c, new T.DodecahedronGeometry(1, 0).scale(scale[0] * this.unit, scale[1] * this.unit, scale[2] * this.unit), at, new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
  }
  override hoop(c: number, at: XYZ, radius: number, tube: number, rot: XYZ = [Math.PI / 2, 0, 0], lit = false, arc = Math.PI * 2) {
    if (lit) return this;
    return this.solid(c, new T.TorusGeometry(radius * this.unit, tube * this.unit, 8, 40, arc), at, new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
  }
  override beam(c: Paint, from: XYZ, to: XYZ, radius: number, tip = radius, lit = false, sides = 8) {
    if (lit) return this;
    const { stuff, color } = matterOf(c);
    this.k.rod(stuff, color, this.spot(from), this.spot(to), Math.max(0.02, radius * this.unit), Math.max(0.004, tip * this.unit), Math.max(sides, 8));
    return this;
  }
  override bar(c: number, from: XYZ, to: XYZ, radius: number) {
    const a = new T.Vector3(...this.spot(from)), b = new T.Vector3(...this.spot(to)), length = a.distanceTo(b), r = radius * this.unit, { stuff, color } = matterOf(c);
    if (length < 0.05) return this;
    if (r < 0.075) { this.k.rod(stuff, color, a.toArray(), b.toArray(), r * 0.7, r * 0.7, 6, false); return this; }
    // An upright column shows its web to the front, a beam stands on its flange.
    const way = b.clone().sub(a).normalize(), upright = Math.abs(way.y) > 0.9, side = new T.Vector3(0, upright ? 0 : 1, upright ? 1 : 0), other = side.clone().cross(way).normalize(), up = way.clone().cross(other).normalize();
    const e = new T.Euler().setFromRotationMatrix(new T.Matrix4().makeBasis(other, up, way)), rot: V3 = [e.x, e.y, e.z], mid = a.clone().add(b).multiplyScalar(0.5), wide = r * 1.75, high = r * 1.9, t = Math.max(0.018, r * 0.16);
    this.k.box(stuff, color, mid.toArray(), [t, high - 2 * t, length], { rot, bevel: 0 });
    for (const s of [-1, 1]) this.k.box(stuff, color, mid.clone().addScaledVector(up, (s * (high - t)) / 2).toArray(), [wide, t, length], { rot, bevel: 0 });
    return this;
  }
  override hull(c: Paint, sections: [number, number, number, number, number?][], lit = false) {
    if (lit) return this;
    const RING = [[1, 0.61], [0.53, 1], [-0.55, 1], [-1, 0.54], [-1, -0.54], [-0.55, -1], [0.53, -1], [1, -0.61]] as const, out: number[] = [];
    const rings = sections.map(([x, y, h, w, z = 0]) => RING.map(([a, b]) => this.spot([x, y + a * h, z + b * w])));
    for (let r = 1; r < rings.length; r++) for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, [p, q] = [rings[r - 1]!, rings[r]!]; out.push(...p[i]!, ...p[j]!, ...q[i]!, ...q[i]!, ...p[j]!, ...q[j]!); }
    const first = rings[0]!, last = rings.at(-1)!;
    for (let i = 1; i < 7; i++) out.push(...first[0]!, ...first[i + 1]!, ...first[i]!, ...last[0]!, ...last[i]!, ...last[i + 1]!);
    const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(out, 3)), { stuff, color } = matterOf(c);
    g.computeVertexNormals();
    this.k.add(stuff, color, g);
    return this;
  }
}

/** A piece as far as the cut lets it stand, or nothing. The yard is in front of the cut. */
function behind(p: Piece, cut: number): Piece['lay'] | null {
  if (p.lit || p.box.min.z >= cut - 0.004) return null;
  if (p.box.max.z <= cut) return p.lay;
  if (p.shape === 'beam') {
    const along = p.axes[1].clone().multiplyScalar(p.half.y), a = p.at.clone().sub(along), b = p.at.clone().add(along), [near, far] = a.z > b.z ? [a, b] : [b, a];
    // A thick bar ends sooner: its flank stays behind the cut too.
    const face = cut - Math.max(p.half.x, p.half.z) * Math.sqrt(Math.max(0, 1 - p.axes[1].z ** 2));
    if (near.z - far.z < 1e-4 || far.z >= face) return null;
    const end = far.clone().lerp(near, Math.min(1, (face - far.z) / (near.z - far.z)));
    return typeof p.paint === 'number' ? (k) => k.bar(p.paint as number, far.toArray(), end.toArray(), p.half.x) : (k) => k.beam(p.paint, far.toArray(), end.toArray(), p.half.x);
  }
  if (p.shape !== 'box' || !p.axes.every((a) => Math.max(Math.abs(a.x), Math.abs(a.y), Math.abs(a.z)) > 0.999)) return null;
  const { min, max } = p.box;
  return (k) => k.box(p.paint, [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + cut) / 2], [max.x - min.x, max.y - min.y, cut - min.z]);
}

export interface Course { kit: Kit; /** Its highest point, for the winch that lowers it. */ top: number }
interface Laid { piece: Piece; lay: Piece['lay'] }
/** The frame and what the next stage adds to it, both cut open. Without a next stage, `full` is empty. */
function added(plan: SitePlan, frame: readonly Piece[], full: readonly Piece[]): { front: Laid[]; more: Laid[] } {
  const have = new Set(frame.map((p) => p.key)), { cut } = plan.look;
  const cutOpen = (pieces: readonly Piece[], panels: boolean) => pieces.flatMap((piece) => {
    // A panel right behind the cut and across the view would close the place that it opens.
    const [thin, wide] = spread(piece), shuts = panels && piece.box.max.z > cut - 0.07 && thin < 0.02 && wide > 0.05 && piece.box.max.z - piece.box.min.z < 0.03;
    const lay = shuts ? null : behind(piece, cut);
    return lay ? [{ piece, lay }] : [];
  });
  const front = cutOpen(frame, full.length > 0), more = cutOpen(full.filter((p) => !have.has(p.key)), true);
  // What stood on a part in front of the cut has lost its support: it goes with it.
  const base = new Survey(16).box(0, [0, SLAB / 2, 0], [0.845, SLAB, 0.845]).pieces[0]!, held = new Set(standing([base, ...front.map((l) => l.piece), ...more.map((l) => l.piece)]));
  const keep = (l: Laid) => held.has(l.piece);
  return { front: front.filter(keep), more: more.filter(keep) };
}
const byHeight = (a: Laid, b: Laid) => a.piece.box.min.y - b.piece.box.min.y || a.piece.at.x - b.piece.at.x;
function kitOf(plan: SitePlan, parts: readonly Laid[]) {
  const kit = new Kit(), full = new Full(kit, plan);
  kit.part('building', () => { for (const { lay } of parts) lay(full); });
  return kit;
}

/** The slab under the building, its joints and its starter bars. */
function slab(k: Kit, plan: SitePlan) {
  const { middle, half, look } = plan, back = YARD.face - (HALF + look.cut) * look.unit, deep = YARD.face - back;
  k.part('building', () => {
    k.box('concrete', 0xa29b90, [middle, DECK / 2 - 0.1, back + deep / 2], [half * 2, DECK + 0.2, deep], { bevel: 0.03 });
    for (let i = 1; i < 5; i++) k.box('rubber', 0x3a3632, [middle - half + (i * half * 2) / 5, DECK + 0.003, back + deep / 2], [0.05, 0.006, deep - 0.1], { bevel: 0 });
  });
}

/** What stands when the stage begins, then its eight courses. It rests between two parts, so that the page stays alive. */
export function* bodyOf(plan: SitePlan, key: BuildingKey, level: number, recipe: string | null, stage: Exclude<SiteStage, 'grounds'>) {
  const goal = surveyed(key, level, recipe);
  yield;
  const frame = raised(goal, 'structure');
  yield;
  const full = stage === 'semi' ? raised(goal, 'semi') : [];
  yield;
  // The frame of the stage before stands as the visitor has left it.
  const { front } = added(plan, frame, []);
  yield;
  const before = stage === 'semi' ? front : [], now = (stage === 'semi' ? added(plan, frame, full).more : front).sort(byHeight);
  yield;
  const base = kitOf(plan, before);
  slab(base, plan);
  yield;
  const courses: Course[] = [];
  for (let i = 0; i < COURSES; i++) {
    const part = now.slice(Math.round((i * now.length) / COURSES), Math.round(((i + 1) * now.length) / COURSES));
    courses.push({ kit: kitOf(plan, part), top: Math.max(DECK, ...part.map((l) => inYard(plan, 0, l.piece.box.max.y, 0)[1])) });
    yield;
  }
  return { base, courses, boxes: [...before, ...now].map(({ piece }) => inBox(plan, piece)) };
}
/** Room taken by a piece, in metres. */
function inBox(plan: SitePlan, { box: { min, max } }: Piece) {
  return new T.Box3(new T.Vector3(...inYard(plan, min.x, min.y, min.z)), new T.Vector3(...inYard(plan, max.x, max.y, Math.min(max.z, plan.look.cut))));
}

/** One footing under a volume of the building: where it is dug, in metres. */
export interface Footing { x0: number; x1: number; z0: number; z1: number }
const LARGE = (p: Piece) => spread(p)[1] >= 0.075 && spread(p)[2] >= 0.1;
/** The volumes that stand on the ground tell where the trenches go. They never meet. */
export function footingsOf(plan: SitePlan, key: BuildingKey, level: number, recipe: string | null): Footing[] {
  const { cut } = plan.look, out: Footing[] = [];
  const feet = surveyed(key, level, recipe).pieces.filter(({ piece: p, role }) => ['mass', 'plant', 'footing', 'sheet', 'member'].includes(role) && p.box.min.y < 0.2 && (LARGE(p) || (role === 'member' && spread(p)[2] > 0.16)) && p.box.min.z < cut - 0.05)
    .map((s) => s.piece.box).sort((a, b) => (b.max.x - b.min.x) * (b.max.z - b.min.z) - (a.max.x - a.min.x) * (a.max.z - a.min.z));
  for (const b of feet) {
    // A wide hall stands on two rows of pads, a tower on one block.
    const x0 = Math.max(-0.4, b.min.x), x1 = Math.min(0.4, b.max.x), z0 = Math.max(-0.4, b.min.z), z1 = Math.min(cut - 0.03, b.max.z), wide = x1 - x0, n = wide > 0.34 ? 3 : wide > 0.2 ? 2 : 1, w = Math.max(0.055, Math.min(0.13, wide / n - 0.04)), d = Math.max(0.055, Math.min(0.15, (z1 - z0) * 0.8));
    for (let i = 0; i < n; i++) for (const z of z1 - z0 > 0.34 ? [z0 + d / 2 + 0.01, z1 - d / 2 - 0.01] : [(z0 + z1) / 2]) {
      const x = x0 + ((i + 0.5) * wide) / n, [ax, , az] = inYard(plan, x - w / 2, SLAB, z - d / 2), [bx, , bz] = inYard(plan, x + w / 2, SLAB, z + d / 2), f = { x0: ax, x1: bx, z0: az, z1: Math.min(bz, YARD.face - 0.35) };
      if (f.z1 - f.z0 > 0.9 && f.x1 - f.x0 > 0.9 && !out.some((o) => f.x0 < o.x1 + 0.6 && f.x1 > o.x0 - 0.6 && f.z0 < o.z1 + 0.6 && f.z1 > o.z0 - 0.6)) out.push(f);
    }
    if (out.length >= 14) break;
  }
  return out.sort((a, b) => a.x0 - b.x0);
}
