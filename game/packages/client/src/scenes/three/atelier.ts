/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 (parts named for the works) */
/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 (opening of a room) */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { paintSurface, type Finish, type Skin } from './surfaces';
import { byMotion, recordParts, type Solid } from './jointSkin';
import { carried, cornersOf, Moulds, welded, type Corners } from './corners';

export const paint = {
  pearl: 0xdad7c7,
  frost: 0xa5abb2,
  steel: 0x68737d,
  slate: 0x47535e,
  carbon: 0x2a3138,
  joint: 0x181b20,
  black: 0x0d1117,
  glass: 0x1b5b68,
  cobalt: 0x325d8c,
  ochre: 0xd9872f,
  terra: 0xb14028,
  mint: 0x338c83,
  amber: 0xffc258,
  blue: 0x59deff,
  plasma: 0xa981ff,
  red: 0xff4c36,
  lime: 0xa6f046,
  ice: 0xd1ffff,
  brass: 0xb48b53,
  white: 0xffffff,
} as const;
export type XYZ = [number, number, number];
export const TAU = Math.PI * 2;
export const rad = (deg: number) => (deg * Math.PI) / 180;
export { seedOf } from './seedOf';
export function randomFrom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Explicit material on a particular part. The tint remains available to
// untextured chart models, and climate and assembly colours stay per vertex.
type Coating = { color: number; skin: Finish; density?: number; phase?: number };
export type Paint = number | Coating;
/** @spec docs/BACKLOG.md#O1-81 | docs/DAT.md §14.142 */
export type SiteRole = 'footing' | 'member' | 'deck' | 'mass' | 'sheet' | 'plant' | 'detail' | 'lamp';
export const coat = {
  armour: (color: number): Coating => ({ color, skin: 'combat-armour' }),
  cladding: (color: number): Coating => ({ color, skin: 'habitat-ceramic' }),
  refractory: (color: number): Coating => ({ color, skin: 'heat-shield' }),
  concrete: (color: number): Coating => ({ color, skin: 'pad-concrete' }),
  /** @spec docs/BACKLOG.md#O1-81 | docs/DAT.md §14.142 — bare earth, on the grain of the roads. */
  soil: (color: number): Coating => ({ color, skin: 'road-asphalt', density: 2.1 }),
  // Five pressed crests per repeat. Lock one crest to a modelled rib.
  freight(color: number, rib: number, pitch: number): Coating {
    const density = 1 / (5 * pitch);
    return { color, skin: 'freight-steel', density, phase: 0.1 - rib * density };
  },
};

function surface(color: number, lit: boolean): Skin {
  if (lit) return 'lamp';
  switch (color) {
    case paint.glass:
      return 'glass';
    case paint.carbon:
    case paint.joint:
    case paint.slate:
      return 'service';
    case paint.steel:
    case paint.brass:
    case paint.black:
      return 'alloy';
    default:
      return 'ceramic';
  }
}

/** Box projection chooses a plane per triangle in the object's local frame.
 * This keeps physical panel size fixed across sweeps, chamfers and caps. */
export function projectMetal(g: T.BufferGeometry, density: number, phase = 0.143) {
  const pos = g.getAttribute('position'),
    norm = g.getAttribute('normal');
  g.setAttribute('uv', new T.BufferAttribute(projected(pos.array, norm.array, density, phase), 2));
}
function projected(p: ArrayLike<number>, n: ArrayLike<number>, density: number, phase = 0.143) {
  const uv = new Float32Array((p.length / 3) * 2);
  for (let i = 0; i < p.length; i += 9) {
    const x = Math.abs(n[i]! + n[i + 3]! + n[i + 6]!);
    const y = Math.abs(n[i + 1]! + n[i + 4]! + n[i + 7]!);
    const z = Math.abs(n[i + 2]! + n[i + 5]! + n[i + 8]!);
    const a = x >= y && x >= z ? 2 : 0, b = y > x && y >= z ? 2 : 1;
    for (let j = i; j < i + 9; j += 3) {
      uv[(2 * j) / 3] = phase + p[j + a]! * density;
      uv[(2 * j) / 3 + 1] = 0.347 + p[j + b]! * density;
    }
  }
  return uv;
}
/** The plain solids of every model, before their place and their colour. */
const moulds = new Moulds();

/** Batch by finish within each rigid assembly. A moving part has its own pivot. */
export class Atelier {
  private batches = new Map<Skin, Solid[]>();
  private labelled = false;
  private tag?: { label: string; motion?: Solid['motion'] };
  /** Mark a bearing or a fixed contact before welding. Survey still sees
   * the same individual shapes and their construction roles. */
  mark(label: string, draw: () => void, motion?: Solid['motion']) {
    const was = this.tag;
    this.labelled = true;
    this.tag = { label, motion };
    try { draw(); } finally { this.tag = was; }
  }
  constructor(
    readonly sides = 16,
    readonly density = 1.65,
    private climate?: string,
    private panels?: 'habitat-ceramic' | 'freight-steel',
    /** One metal sheet for the steel frame and the painted service tubes. */
    private sharedMetal = false,
  ) {}
  private part(
    solid: Corners,
    tint: Paint,
    at: XYZ,
    rotation?: XYZ | T.Matrix4,
    lit = false,
    finish?: Skin,
    lathe = false,
  ) {
    const color = typeof tint === 'number' ? tint : tint.color;
    const coating = this.sides >= 12 && !lit && typeof tint !== 'number' ? tint : undefined;
    const g = carried(solid, at, Array.isArray(rotation) ? new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)) : rotation);
    if (!coating || !lathe) g.uv = undefined;
    if (!g.normal) {
      const bare = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(g.position, 3));
      bare.computeVertexNormals();
      g.normal = bare.getAttribute('normal').array as Corners['position'];
    }
    const p = g.position, normal = g.normal;
    const rgb = new Float32Array(p.length);
    const c = new T.Color(color);
    if (this.climate) {
      // Preserve a painted surface's identity when going from sun to shade.
      // No random per-frame noise: every pane keeps its own light temperature.
      const hash = Math.abs(Math.sin(at[0] * 190.73 + at[1] * 460.06 + at[2] * 213.47) * 983.51) % 1;
      const frost = this.climate === 'cold',
        dry = this.climate === 'hot';
      const dust = new T.Color(
        frost ? 0xd4eafa : dry ? 0xb7784d : this.climate === 'poison' ? 0x65563c : 0x594e42,
      );
      if (lit) {
        const window = color === paint.amber || color === paint.ice;
        c.multiplyScalar(window ? 0.09 + 0.78 * hash ** 1.4 : 0.62 + 0.31 * hash);
        if (window) {
          c.g *= 0.6 + 0.43 * hash;
          c.b *= 0.67 + hash;
        }
      } else {
        const gray = c.getRGB(new T.Color());
        c.lerp(new T.Color().setScalar((gray.r + gray.g + gray.b) / 3), 0.115);
        c.multiplyScalar(0.83 + 0.17 * hash);
      }
      const vertex = new T.Color();
      for (let i = 0; i < p.length; i += 3) {
        const y = p[i + 1]!,
          up = Math.max(0, normal[i + 1]!);
        const grit = (1 - Math.min(1, Math.max(0, y - 0.045) * 7)) * 0.21;
        const cover = frost ? up ** 3 * (0.36 + hash * 0.36) : up * (dry ? 0.17 : 0.028);
        vertex.copy(c);
        if (!lit) vertex.lerp(dust, Math.min(0.83, cover + grit)).multiplyScalar(1 - grit * 2);
        vertex.toArray(rgb, i);
      }
    } else for (let i = 0; i < p.length; i += 3) { rgb[i] = c.r; rgb[i + 1] = c.g; rgb[i + 2] = c.b; }
    g.color = rgb;
    // Cylindrical nozzle jackets retain their original circumference UVs.
    // Other parts share the assembly frame, including neighbouring ribs.
    if (coating && !lathe) g.uv = projected(p, normal, coating.density ?? this.density, coating.phase);
    // On the plot plain panels use the building's cladding. Keep the
    // registered coordinates of every expressly pressed or turned piece.
    let skin = coating?.skin ?? finish ?? surface(color, lit);
    if (this.sharedMetal && skin === 'service') skin = 'alloy';
    if (skin === 'ceramic' && this.panels) {
      skin = this.panels;
      g.uv = projected(p, normal, this.density);
    }
    const parts = this.batches.get(skin) ?? [];
    if (this.tag) Object.assign(g, this.tag);
    parts.push(g);
    this.batches.set(skin, parts);
    return this;
  }
  box(c: Paint, at: XYZ, size: XYZ, rot?: XYZ, lit = false) {
    const short = Math.min(...size);
    const round = !lit && this.sides >= 14 && short > 0.023 && Math.max(...size) > 0.094 ? Math.min(short * 0.105, 0.018 / this.density) : 0;
    const solid = moulds.of('box ' + size + ' ' + round, () => (round ? new RoundedBoxGeometry(...size, 1, round) : new T.BoxGeometry(...size)));
    return this.part(solid, c, at, rot, lit);
  }
  /** @spec docs/BACKLOG.md#O1-81 | docs/DAT.md §14.142
   * Names the part that a run of solids plays on a building site, where their shape
   * alone would mislead. The finished model does not read it. */
  as(_role: SiteRole, lay: () => void) {
    lay();
    return this;
  }
  lamp(c: number, at: XYZ, size: XYZ, rot?: XYZ) {
    return this.box(c, at, size, rot, true);
  }
  drum(
    c: Paint,
    at: XYZ,
    radius: number,
    height: number,
    top = radius,
    sides = this.sides,
    rot?: XYZ,
    lit = false,
  ) {
    return this.part(this.tube(top, radius, height, sides), c, at, rot, lit);
  }
  private tube(top: number, radius: number, height: number, sides: number) {
    return moulds.of(`tube ${top} ${radius} ${height} ${sides}`, () => new T.CylinderGeometry(top, radius, height, sides));
  }
  ball(c: number, at: XYZ, scale: XYZ, lit = false, half = false) {
    const solid = moulds.of(`ball ${this.sides} ${scale} ${half}`, () =>
      new T.SphereGeometry(1, this.sides, this.sides / 2, 0, TAU, 0, half ? Math.PI / 2 : Math.PI).scale(...scale));
    return this.part(solid, c, at, undefined, lit);
  }
  rock(c: number, at: XYZ, scale: XYZ, rot: XYZ, detail = 0) {
    const rock = new T.DodecahedronGeometry(1, detail);
    if (detail > 1) {
      // Fracture ridges are functions of direction. Duplicate points at
      // dodecahedron face boundaries therefore stay welded after deformation.
      const pos = rock.getAttribute('position');
      const phase = at[0] * 113.62 + at[1] * 18.72 + at[2] * 30.9;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i);
        const fold = Math.abs(Math.sin(x * 5.09 + z * 2.88 + y * 4.86 + phase));
        const grit = Math.sin(25 * x + 6 * z - 13 * y) * Math.sin(17 * z + phase + 34 * y);
        const b = 1.05 - 0.24 * fold + 0.086 * grit + 0.08 * Math.sin(6 * x + 8 * z + phase);
        pos.setXYZ(i, x * b, y * b, z * b);
      }
      rock.computeVertexNormals();
    }
    return this.part(cornersOf(rock.scale(...scale)), c, at, rot, false, 'mineral');
  }
  hoop(
    c: number,
    at: XYZ,
    radius: number,
    tube: number,
    rot: XYZ = [Math.PI / 2, 0, 0],
    lit = false,
    arc = TAU,
  ) {
    return this.part(moulds.of(`hoop ${radius} ${tube} ${this.sides} ${arc}`, () => new T.TorusGeometry(radius, tube, 6, this.sides * 2, arc)), c, at, rot, lit);
  }
  beam(c: Paint, from: XYZ, to: XYZ, radius: number, tip = radius, lit = false, sides = 6) {
    const a = new T.Vector3(...from),
      b = new T.Vector3(...to);
    const delta = b.clone().sub(a);
    let solid = this.tube(tip, radius, delta.length(), sides);
    if (typeof c !== 'number' && this.sides >= 12 && !lit && radius + tip > 0) {
      // The unrolled wall makes a full turn. Preserve the aspect of the
      // heat tiles even on a short lip. The two circular ends keep their UVs.
      const uv = solid.uv!.slice(), repeat = delta.length() / (Math.PI * (radius + tip));
      for (let i = 1; i < sides * 6 * (Number(tip > 0) + Number(radius > 0)); i += 2) uv[i] = 0.347 + uv[i]! * repeat;
      solid = { ...solid, uv };
    }
    const turn = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()));
    return this.part(solid, c, a.lerp(b, 0.5).toArray(), turn, lit, undefined, true);
  }
  /** @spec docs/BACKLOG.md#O1-81 | docs/DAT.md §14.142
   * A thin bar of a frame or a lattice. Its ends are buried in others: no caps. */
  bar(c: number, from: XYZ, to: XYZ, radius: number, sides = 4) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to), run = b.clone().sub(a), length = run.length();
    const solid = moulds.of(`bar ${radius} ${length} ${sides}`, () => new T.CylinderGeometry(radius, radius, length, sides, 1, true));
    const turn = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), run.normalize()));
    return this.part(solid, c, a.lerp(b, 0.5).toArray(), turn, false, undefined, true);
  }
  /** Convex octagonal cross sections along X [x, centreY, halfHeight, halfBeam, offsetZ]. */
  hull(c: Paint, sections: [number, number, number, number, number?][], lit = false) {
    const xyz: number[] = [];
    const spans = sections.map(([x, y, h, w, z = 0]) =>
      [
        [1, 0.61],
        [0.53, 1],
        [-0.55, 1],
        [-1, 0.54],
        [-1, -0.54],
        [-0.55, -1],
        [0.53, -1],
        [1, -0.61],
      ].map(([a, b]) => [x, y + a! * h, z + b! * w] as XYZ),
    );
    for (let r = 1; r < spans.length; r++) {
      const start = spans[r - 1]!,
        end = spans[r]!;
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        xyz.push(...start[i]!, ...start[j]!, ...end[i]!, ...end[i]!, ...start[j]!, ...end[j]!);
      }
    }
    const a = spans[0]!,
      b = spans.at(-1)!;
    for (let i = 1; i < 7; i++)
      xyz.push(...a[0]!, ...a[i + 1]!, ...a[i]!, ...b[0]!, ...b[i]!, ...b[i + 1]!);
    return this.part({ position: new Float32Array(xyz) }, c, [0, 0, 0], undefined, lit);
  }
  /** Bottom of the assembled load before its supports are added. */
  underside() {
    let y = Infinity;
    for (const batch of this.batches.values()) for (const { position } of batch)
      for (let i = 1; i < position.length; i += 3) y = Math.min(y, position[i]!);
    return y;
  }
  finish(name: string, singleFinish = false) {
    // A small joint on the inspection rig owns one colour batch. Keep the
    // individual vertex colours and leave its separately driven lights alone.
    if (singleFinish) {
      const metal: Corners[] = [];
      for (const [skin, pieces] of this.batches) if (skin !== 'lamp') {
        metal.push(...pieces);
        this.batches.delete(skin);
      }
      this.batches.set('alloy', metal);
    }
    const group = new T.Group();
    group.name = name;
    this.batches.forEach((batch, skin) => {
      const emissive = skin === 'lamp';
      if (!batch.length) return;
      if (this.labelled) batch.sort(byMotion);
      const merged = welded(batch);
      if (this.labelled) recordParts(merged, batch);
      if (!emissive && this.sides >= 12 && !merged.hasAttribute('uv'))
        projectMetal(merged, this.density * (skin === 'service' ? 1.25 : 1));
      batch.length = 0;
      const mat = emissive
        ? new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
        : new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.23, roughness: 0.55 });
      const mesh = new T.Mesh(merged, mat);
      mesh.name = emissive ? 'lamps' : 'shell-' + skin;
      if (this.sides >= 12) paintSurface(mesh, skin);
      mesh.receiveShadow = mesh.castShadow = !emissive;
      group.add(mesh);
    });
    return group;
  }
}

export function lights(scene: T.Scene, shadows = false) {
  const sun = new T.DirectionalLight(0xffdfad, 3.65);
  sun.position.set(4.5, 5, -2.4);
  sun.castShadow = shadows;
  if (shadows) {
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 20 });
    sun.shadow.normalBias = 0.008;
    sun.shadow.bias = -0.0004;
    sun.shadow.camera.updateProjectionMatrix();
  }
  const rim = new T.DirectionalLight(0x8bcaff, 2.75);
  rim.position.set(-4, 1, 0.95);
  const fill = new T.HemisphereLight(0xd0e6ff, 0xb08a78, 0.68);
  scene.add(sun, rim, fill);
  return { sun, rim, fill };
}

export function disposeTree(root: T.Object3D) {
  const materials = new Set<T.Material>(),
    geometries = new Set<T.BufferGeometry>(),
    textures = new Set<T.Texture>();
  root.traverse((obj) => {
    if (obj instanceof T.Light && 'shadow' in obj) (obj.shadow as T.LightShadow)?.dispose();
    if (obj instanceof T.InstancedMesh) obj.dispose();
    if ('geometry' in obj && !(obj instanceof T.Sprite)) geometries.add((obj as T.Mesh).geometry);
    if ('material' in obj) {
      const m = (obj as T.Mesh).material;
      for (const item of Array.isArray(m) ? m : [m]) materials.add(item);
    }
  });
  for (const m of materials) {
    for (const field of Object.values(m)) if (field instanceof T.Texture) textures.add(field);
    if (m instanceof T.ShaderMaterial) {
      for (const u of Object.values(m.uniforms)) if (u.value instanceof T.Texture) textures.add(u.value);
    }
    m.dispose();
  }
  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => {
    if (!t.userData.library) t.dispose();
  });
  root.removeFromParent();
}

export function halo(color: number, size: number, opacity: number) {
  const data = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const r = Math.hypot((i % 64) - 31.5, (i >> 6) - 31.5) / 32;
    const alpha = Math.pow(Math.max(0, 1 - r), 2.6);
    data.set([255, 255, 255, Math.round(255 * alpha)], i * 4);
  }
  const map = new T.DataTexture(data, 64, 64);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map,
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  sprite.scale.set(size, size, 1);
  sprite.name = 'radiance';
  return sprite;
}
