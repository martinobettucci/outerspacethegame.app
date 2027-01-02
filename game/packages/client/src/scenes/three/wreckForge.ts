/** @spec docs/BACKLOG.md#O1-75 | docs/DAT.md §14.113 | docs/DESIGN_SYSTEM_APP.md §14.130 */
/** @spec docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/ANIMATION.md §17 | docs/ASSET_PIPELINE.md §10 */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { projectMetal, randomFrom, type XYZ } from './atelier';
import type { Skin } from './surfaces';

/** A colour on one of the shipped surfaces. The maps come from SurfaceLibrary. */
export type Coat = { readonly tint: number; readonly skin: Skin };
export type Plate = { readonly skin: Skin; readonly geometry: T.BufferGeometry };
type Warp = (v: T.Vector3) => void;
type Outline = readonly (readonly [number, number])[];
/** Lays a painted map on a piece, from the points of the shape before it is
 * placed or dented, and from the coordinates the shape was made with. */
export type Chart = (at: T.Vector3, uv: T.Vector2) => readonly [number, number];

const TAU = Math.PI * 2;

/** Smooth, repeatable dents. Neighbouring points move together, so a sheet
 * folds instead of tearing at every edge. */
export function dent(depth: number, pitch: number, phase: number): Warp {
  return (v) => {
    const { x, y, z } = v;
    v.x += depth * Math.sin(y * pitch * 1.3 + z * pitch + phase);
    v.y += depth * Math.sin(z * pitch * 1.1 + x * pitch * 0.9 + phase * 2.3);
    v.z += depth * Math.sin(x * pitch * 1.2 - y * pitch * 0.8 + phase * 3.1);
  };
}

/** Builds one wrecked part. Pieces of the same surface merge into one mesh. */
export class WreckForge {
  /** Placement of the next pieces inside the part. */
  readonly frame = new T.Matrix4();
  /** Deformation of the next pieces, after placement. */
  warp?: Warp;
  private readonly batches = new Map<Skin, T.BufferGeometry[]>();
  private readonly burns: { at: T.Vector3; reach: number }[] = [];
  /** `only` puts every piece on one surface and keeps its own colour. */
  constructor(private readonly only?: Skin) {}

  at(position: XYZ, turn: XYZ = [0, 0, 0], scale = 1) {
    this.frame.compose(
      new T.Vector3(...position),
      new T.Quaternion().setFromEuler(new T.Euler(...turn)),
      new T.Vector3(scale, scale, scale),
    );
    return this;
  }
  /** Soot around a break. Applied to every piece of the part at the end. */
  burn(at: XYZ, reach: number) {
    this.burns.push({ at: new T.Vector3(...at), reach });
    return this;
  }

  put(source: T.BufferGeometry, coat: Coat, at: XYZ = [0, 0, 0], turn: XYZ = [0, 0, 0], chart?: Chart) {
    const g = source.index ? source.toNonIndexed() : source;
    if (g !== source) source.dispose();
    // Third value 1 marks a point whose map is laid out here, not projected.
    const laid = new Float32Array(g.getAttribute('position').count * 3);
    if (chart) {
      const shape = g.getAttribute('position'),
        own = g.getAttribute('uv'),
        v = new T.Vector3(),
        uv = new T.Vector2();
      for (let i = 0; i < shape.count; i++) {
        if (own) uv.set(own.getX(i), own.getY(i));
        laid.set([...chart(v.fromBufferAttribute(shape, i), uv), 1], i * 3);
      }
    }
    for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
    g.setAttribute('chart', new T.BufferAttribute(laid, 3));
    const local = new T.Matrix4().compose(
      new T.Vector3(...at),
      new T.Quaternion().setFromEuler(new T.Euler(...turn)),
      new T.Vector3(1, 1, 1),
    );
    g.applyMatrix4(local.premultiply(this.frame));
    const p = g.getAttribute('position');
    if (this.warp) {
      const v = new T.Vector3();
      for (let i = 0; i < p.count; i++) {
        this.warp(v.fromBufferAttribute(p, i));
        p.setXYZ(i, v.x, v.y, v.z);
      }
    }
    const c = new T.Color(coat.tint),
      rgb = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) c.toArray(rgb, i * 3);
    g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    const skin = this.only ?? coat.skin,
      batch = this.batches.get(skin);
    if (batch) batch.push(g);
    else this.batches.set(skin, [g]);
    return this;
  }
  box(size: XYZ, coat: Coat, at?: XYZ, turn?: XYZ, chart?: Chart) {
    return this.put(new T.BoxGeometry(...size), coat, at, turn, chart);
  }
  /** A cylinder or a cone along X. */
  drum(r0: number, r1: number, length: number, coat: Coat, at: XYZ = [0, 0, 0], sides = 12, open = false) {
    return this.put(
      new T.CylinderGeometry(r1, r0, length, sides, 1, open).rotateZ(-Math.PI / 2),
      coat,
      at,
    );
  }
  /** A bar of square section between two points. */
  bar(from: XYZ, to: XYZ, width: number, coat: Coat, depth = width) {
    const a = new T.Vector3(...from),
      along = new T.Vector3(...to).sub(a);
    const g = new T.BoxGeometry(along.length(), width, depth);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), along.clone().normalize()),
    );
    a.addScaledVector(along, 0.5);
    return this.put(g, coat, [a.x, a.y, a.z]);
  }
  /** A hose or a cable that hangs where it was cut. */
  hose(points: readonly XYZ[], radius: number, coat: Coat, steps = 10, sides = 5) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    return this.put(new T.TubeGeometry(path, steps, radius, sides), coat);
  }
  /** A flat plate cut to an outline, with real thickness. */
  sheet(outline: Outline, thickness: number, coat: Coat, at?: XYZ, turn?: XYZ, hole?: Outline) {
    const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)));
    if (hole) shape.holes.push(new T.Path(hole.map(([x, y]) => new T.Vector2(x, y))));
    const g = new T.ExtrudeGeometry(shape, { depth: thickness, steps: 1, bevelEnabled: false });
    return this.put(g.translate(0, 0, -thickness / 2), coat, at, turn);
  }
  /** A turned body around X, given as [x, radius]. `turn` below a full
   * revolution leaves a broken opening. */
  lathe(profile: Outline, coat: Coat, sides = 16, turn = TAU, start = 0, chart?: Chart) {
    const g = new T.LatheGeometry(
      profile.map(([x, r]) => new T.Vector2(r, x)),
      sides,
      start,
      turn,
    );
    return this.put(g.rotateZ(-Math.PI / 2), coat, undefined, undefined, chart);
  }
  /** A thin curved skin with a ragged edge: two faces and a visible rim.
   * `form` places u (around) and v (along), both from 0 to 1, at a depth
   * from 0 for the outer face to 1 for the inner one. */
  skin(
    form: (u: number, v: number, depth: number) => XYZ,
    [across, along]: readonly [number, number],
    outer: Coat,
    inner: Coat,
    seed: number,
    bite = 0.5,
  ) {
    const random = randomFrom(seed);
    const kept: boolean[] = [];
    for (let j = 0; j < along; j++)
      for (let i = 0; i < across; i++) {
        const rim = Math.min(i, across - 1 - i, j, along - 1 - j);
        kept.push(random() > (rim === 0 ? bite : rim === 1 ? bite * 0.25 : 0));
      }
    const has = (i: number, j: number) =>
      i >= 0 && j >= 0 && i < across && j < along && kept[j * across + i]!;
    // Loose corners on the grid keep the cuts from following straight rows.
    const jitter = Array.from({ length: (across + 1) * (along + 1) * 2 }, () => (random() - 0.5) * 0.55);
    const point = (i: number, j: number, depth: number) => {
      const k = 2 * (j * (across + 1) + i);
      return form((i + jitter[k]!) / across, (j + jitter[k + 1]!) / along, depth);
    };
    const front: number[] = [],
      back: number[] = [];
    const quad = (to: number[], a: XYZ, b: XYZ, c: XYZ, d: XYZ) => to.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let j = 0; j < along; j++)
      for (let i = 0; i < across; i++) {
        if (!has(i, j)) continue;
        const o = [point(i, j, 0), point(i + 1, j, 0), point(i + 1, j + 1, 0), point(i, j + 1, 0)] as const;
        const n = [point(i, j, 1), point(i + 1, j, 1), point(i + 1, j + 1, 1), point(i, j + 1, 1)] as const;
        quad(front, ...o);
        quad(back, n[3], n[2], n[1], n[0]);
        const beside = [has(i, j - 1), has(i + 1, j), has(i, j + 1), has(i - 1, j)];
        beside.forEach((solid, e) => {
          const f = (e + 1) % 4;
          if (!solid) quad(back, o[f]!, o[e]!, n[e]!, n[f]!);
        });
      }
    for (const [xyz, coat] of [[front, outer], [back, inner]] as const) {
      if (!xyz.length) continue;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
      this.put(g, coat);
    }
    return this;
  }
  /** A lump of fused slag. Its ridges depend on direction only, so shared
   * corners of the ball stay together. */
  slag(radius: number, coat: Coat, at: XYZ, seed: number, detail = 1, stretch: XYZ = [1, 1, 1]) {
    const g = new T.IcosahedronGeometry(1, detail);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const fold = Math.abs(Math.sin(x * 3.1 + z * 2.3 + y * 2.7 + seed));
      const pit = Math.sin(7 * x - 5 * y + seed * 1.7) * Math.sin(6 * z + 4 * y + seed);
      const r = radius * (1.08 - 0.34 * fold + 0.14 * pit);
      p.setXYZ(i, x * r * stretch[0], y * r * stretch[1], z * r * stretch[2]);
    }
    return this.put(g, coat, at);
  }

  /** One geometry per surface, centred together, with normals, map
   * coordinates and soot. `grain` gives a surface its own map density. */
  finish(density: number, grain: Partial<Record<Skin, number>> = {}): Plate[] {
    const plates = Array.from(this.batches, ([skin, parts]) => {
      const geometry = mergeGeometries(parts);
      for (const part of parts) part.dispose();
      return { skin, geometry };
    });
    this.batches.clear();
    const box = new T.Box3(),
      v = new T.Vector3();
    for (const { geometry } of plates) {
      geometry.computeBoundingBox();
      box.union(geometry.boundingBox!);
    }
    const centre = box.getCenter(new T.Vector3());
    for (const { skin, geometry } of plates) {
      const p = geometry.getAttribute('position'),
        c = geometry.getAttribute('color');
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        let clean = 1;
        for (const { at, reach } of this.burns)
          clean *= T.MathUtils.smoothstep(v.distanceTo(at), reach * 0.25, reach) * 0.84 + 0.16;
        c.setXYZ(i, c.getX(i) * clean, c.getY(i) * clean, c.getZ(i) * clean);
      }
      geometry.translate(-centre.x, -centre.y, -centre.z);
      geometry.computeVertexNormals();
      projectMetal(geometry, grain[skin] ?? density);
      const laid = geometry.getAttribute('chart'),
        uv = geometry.getAttribute('uv');
      for (let i = 0; i < p.count; i++) if (laid.getZ(i)) uv.setXY(i, laid.getX(i), laid.getY(i));
      geometry.deleteAttribute('chart');
      geometry.computeBoundingSphere();
    }
    this.burns.length = 0;
    return plates;
  }
}
