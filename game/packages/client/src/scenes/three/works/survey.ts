/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
import * as T from 'three';
import { Atelier, type Paint, type SiteRole, type XYZ } from '../atelier';

/** One solid of a plan, before it becomes geometry: where it is, how large it is,
 * and how to lay it again on another kit exactly as its author wrote it. */
export interface Piece {
  shape: 'box' | 'drum' | 'ball' | 'rock' | 'hoop' | 'beam' | 'hull';
  paint: Paint;
  lit: boolean;
  /** Centre, half sizes along its own axes, and those axes. */
  at: T.Vector3;
  half: T.Vector3;
  axes: [T.Vector3, T.Vector3, T.Vector3];
  box: T.Box3;
  /** Radii at the foot and at the top of a round piece. */
  foot: number;
  top: number;
  /** Same solid, same place, same paint: the same piece in two levels. */
  key: string;
  named?: SiteRole;
  lay(kit: Atelier): void;
}

const EULER = new T.Euler(), TURN = new T.Matrix4(), UP = new T.Vector3(0, 1, 0);
const round = (v: number) => Math.round(v * 2000);

/** Reads a plan without making any triangle. */
export class Survey extends Atelier {
  readonly pieces: Piece[] = [];
  private role?: SiteRole;
  private note(shape: Piece['shape'], paint: Paint, at: XYZ, size: XYZ, turn: T.Matrix4 | undefined, lit: boolean, lay: Piece['lay'], foot = 0, top = 0) {
    const axes: Piece['axes'] = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)];
    if (turn) turn.extractBasis(...axes);
    const half = new T.Vector3(size[0] / 2, size[1] / 2, size[2] / 2), centre = new T.Vector3(...at), reach = new T.Vector3();
    for (const [i, h] of [half.x, half.y, half.z].entries())
      reach.add(new T.Vector3(Math.abs(axes[i]!.x), Math.abs(axes[i]!.y), Math.abs(axes[i]!.z)).multiplyScalar(h));
    const box = new T.Box3(centre.clone().sub(reach), centre.clone().add(reach));
    const colour = typeof paint === 'number' ? paint : paint.color + paint.skin;
    const key = [shape, colour, lit, ...at.map(round), ...size.map(round), round(foot), round(top), ...axes[0].toArray().map(round), ...axes[1].toArray().map(round)].join();
    this.pieces.push({ shape, paint, lit, at: centre, half, axes, box, foot, top, key, named: this.role, lay });
    return this;
  }
  private turned(rot?: XYZ) {
    return rot && new T.Matrix4().makeRotationFromEuler(EULER.set(...rot));
  }
  override as(role: SiteRole, lay: () => void) {
    const before = this.role;
    this.role = role;
    lay();
    this.role = before;
    return this;
  }
  override box(c: Paint, at: XYZ, size: XYZ, rot?: XYZ, lit = false) {
    return this.note('box', c, at, size, this.turned(rot), lit, (k) => k.box(c, at, size, rot, lit));
  }
  override drum(c: Paint, at: XYZ, radius: number, height: number, top = radius, sides = this.sides, rot?: XYZ, lit = false) {
    const d = 2 * Math.max(radius, top);
    return this.note('drum', c, at, [d, height, d], this.turned(rot), lit, (k) => k.drum(c, at, radius, height, top, sides, rot, lit), radius, top);
  }
  override ball(c: number, at: XYZ, scale: XYZ, lit = false, half = false) {
    const [x, y, z] = scale;
    return this.note('ball', c, half ? [at[0], at[1] + y / 2, at[2]] : at, [2 * x, half ? y : 2 * y, 2 * z], undefined, lit, (k) => k.ball(c, at, scale, lit, half), half ? 1 : 0);
  }
  override rock(c: number, at: XYZ, scale: XYZ, rot: XYZ, detail = 0) {
    return this.note('rock', c, at, [2 * scale[0], 2 * scale[1], 2 * scale[2]], this.turned(rot), false, (k) => k.rock(c, at, scale, rot, detail));
  }
  override hoop(c: number, at: XYZ, radius: number, tube: number, rot: XYZ = [Math.PI / 2, 0, 0], lit = false, arc = Math.PI * 2) {
    const d = 2 * (radius + tube);
    return this.note('hoop', c, at, [d, d, 2 * tube], this.turned(rot), lit, (k) => k.hoop(c, at, radius, tube, rot, lit, arc), radius, tube);
  }
  override beam(c: Paint, from: XYZ, to: XYZ, radius: number, tip = radius, lit = false, sides = 6) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to), run = b.clone().sub(a), length = run.length(), d = 2 * Math.max(radius, tip);
    const turn = TURN.clone().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(UP, run.normalize()));
    return this.note('beam', c, a.lerp(b, 0.5).toArray(), [d, length, d], turn, lit, (k) => k.beam(c, from, to, radius, tip, lit, sides), radius, tip);
  }
  override bar(c: number, from: XYZ, to: XYZ, radius: number, sides = 4) {
    this.beam(c, from, to, radius, radius, false, sides);
    this.pieces.at(-1)!.lay = (k) => k.bar(c, from, to, radius, sides);
    return this;
  }
  override hull(c: Paint, sections: [number, number, number, number, number?][], lit = false) {
    const box = new T.Box3();
    for (const [x, y, h, w, z = 0] of sections)
      box.expandByPoint(new T.Vector3(x, y - h, z - w)).expandByPoint(new T.Vector3(x, y + h, z + w));
    return this.note('hull', c, box.getCenter(new T.Vector3()).toArray(), box.getSize(new T.Vector3()).toArray(), undefined, lit, (k) => k.hull(c, sections, lit));
  }
}

const L = new T.Vector3(), AXIS = new T.Vector3();
/** Two solids meet when no plane parts their boxes by more than the slack. */
export function touch(a: Piece, b: Piece, slack: number) {
  for (const k of ['x', 'y', 'z'] as const)
    if (a.box.min[k] > b.box.max[k] + slack || b.box.min[k] > a.box.max[k] + slack) return false;
  L.copy(b.at).sub(a.at);
  const apart = (axis: T.Vector3) => {
    const far = Math.abs(L.dot(axis));
    const reach = (p: Piece) => Math.abs(p.axes[0].dot(axis)) * p.half.x + Math.abs(p.axes[1].dot(axis)) * p.half.y + Math.abs(p.axes[2].dot(axis)) * p.half.z;
    return far > reach(a) + reach(b) + slack;
  };
  for (const axis of [...a.axes, ...b.axes]) if (apart(axis)) return false;
  for (const u of a.axes) for (const v of b.axes) {
    AXIS.crossVectors(u, v);
    if (AXIS.lengthSq() > 1e-6 && apart(AXIS.normalize())) return false;
  }
  return true;
}

/** The pieces that rest on the ground, directly or through others. What would
 * hang in the air is left for the stage that brings its support. */
export function standing(pieces: readonly Piece[], slack = 0.007) {
  const held = new Set<Piece>(), queue = pieces.filter((p) => p.box.min.y <= 0.012), cell = 0.12;
  const grid = new Map<string, Piece[]>();
  const cells = (p: Piece, pad: number) => {
    const out: string[] = [];
    for (let x = Math.floor((p.box.min.x - pad) / cell); x <= Math.floor((p.box.max.x + pad) / cell); x++)
      for (let z = Math.floor((p.box.min.z - pad) / cell); z <= Math.floor((p.box.max.z + pad) / cell); z++) out.push(x + '/' + z);
    return out;
  };
  for (const p of pieces) for (const c of cells(p, 0)) grid.set(c, [...(grid.get(c) ?? []), p]);
  queue.forEach((p) => held.add(p));
  while (queue.length) {
    const p = queue.pop()!;
    for (const c of cells(p, slack)) for (const q of grid.get(c) ?? [])
      if (!held.has(q) && touch(p, q, slack)) { held.add(q); queue.push(q); }
  }
  return pieces.filter((p) => held.has(p));
}
