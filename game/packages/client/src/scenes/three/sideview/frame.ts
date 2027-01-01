/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 */
/** @spec docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ASSET_PIPELINE.md §10.1 */
import * as T from 'three';
import { Kit, type V3 } from './kit';
import { hue, lamp } from './machines';
import type { Matter } from './matter';

export interface Room {
  length: number; height: number; depth: number;
  /** What the picture shows under the floor, when it is more than the service void. */
  under?: number;
  /** Depth of the subject to centre clear of the camera keys in the first view. */
  homeZ?: number;
}
const rnd = (i: number, k = 0) => { const x = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return x - Math.floor(x); };

/** Plan of the painted lines, drawn once per room and worn by the floor matter. */
export function markings(room: Room, draw: (g: Marker) => void) {
  const canvas = document.createElement('canvas'), k = Math.min(90, 8192 / (room.length + 4)), box: [number, number, number, number] = [-2, -room.depth, room.length + 4, room.depth];
  canvas.width = Math.round(box[2] * k);
  canvas.height = Math.round(box[3] * k);
  const c = canvas.getContext('2d')!;
  const X = (x: number) => (x - box[0]) * k, Z = (z: number) => (z - box[1]) * k;
  draw({
    line(color, a, b, width = 0.12, dash) {
      // Seen at a low angle, a line along the room needs three times its width to read.
      if (Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1])) width *= 3;
      c.strokeStyle = color; c.lineWidth = width * k; c.setLineDash((dash ?? []).map((d) => d * k));
      c.beginPath(); c.moveTo(X(a[0]), Z(a[1])); c.lineTo(X(b[0]), Z(b[1])); c.stroke(); c.setLineDash([]);
    },
    frame(color, x, z, w, d, width = 0.12) { c.fillStyle = color; for (const q of [z, z + d]) c.fillRect(X(x), Z(q - width * 1.5), w * k, width * 3 * k); for (const q of [x, x + w]) c.fillRect(X(q - width / 2), Z(z), width * k, d * k); },
    fill(color, x, z, w, d) { c.fillStyle = color; c.fillRect(X(x), Z(z), w * k, d * k); },
    hatch(color, x, z, w, d, pitch = 0.7) {
      c.save(); c.beginPath(); c.rect(X(x), Z(z), w * k, d * k); c.clip(); c.strokeStyle = color; c.lineWidth = pitch * 0.42 * k; c.beginPath();
      for (let u = -d; u < w + d; u += pitch) { c.moveTo(X(x + u), Z(z)); c.lineTo(X(x + u - d), Z(z + d)); }
      c.stroke(); c.restore();
    },
    text(color, say, x, z, size) {
      // Seen from the cut, at a low angle: the figures are drawn three times as deep as wide.
      c.save(); c.translate(X(x), Z(z)); c.scale(1, 3); c.fillStyle = color; c.font = `800 ${size * k}px "Arial Narrow", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(say, 0, 0); c.restore();
    },
    ring(color, x, z, r, width = 0.12) { c.fillStyle = color; c.beginPath(); c.ellipse(X(x), Z(z), r * k, r * k, 0, 0, 7); c.ellipse(X(x), Z(z), (r - width) * k, (r - width * 3) * k, 0, 0, 7); c.fill('evenodd'); },
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 16;
  return { map, box };
}
export interface Marker {
  line(color: string, a: [number, number], b: [number, number], width?: number, dash?: number[]): void;
  frame(color: string, x: number, z: number, w: number, d: number, width?: number): void;
  fill(color: string, x: number, z: number, w: number, d: number): void;
  hatch(color: string, x: number, z: number, w: number, d: number, pitch?: number): void;
  text(color: string, say: string, x: number, z: number, size: number): void;
  ring(color: string, x: number, z: number, r: number, width?: number): void;
}

/** Painted figures on a wall or a post. One small picture per room. */
export class Plates {
  private canvas = document.createElement('canvas');
  private c: CanvasRenderingContext2D;
  private spots: { m: T.Matrix4; u: [number, number, number, number]; w: number; h: number }[] = [];
  private x = 0;
  private y = 0;
  private known = new Map<string, [number, number, number, number]>();
  constructor() {
    this.canvas.width = this.canvas.height = 1024;
    this.c = this.canvas.getContext('2d')!;
  }
  put(say: string, at: V3, height: number, { ink = '#e9e2cc', back = '', yaw = 0, wide = 1 }: { ink?: string; back?: string; yaw?: number; wide?: number } = {}) {
    const id = [say, ink, back].join('|');
    let u = this.known.get(id);
    this.c.font = '800 84px "Arial Narrow", Arial, sans-serif';
    const w = Math.min(1000, Math.ceil(this.c.measureText(say).width) + 28);
    if (!u) {
      if (this.x + w > 1024) { this.x = 0; this.y += 100; }
      if (this.y > 924) return;
      if (back) { this.c.fillStyle = back; this.c.fillRect(this.x + 2, this.y + 2, w - 4, 94); }
      this.c.fillStyle = ink; this.c.textBaseline = 'middle'; this.c.fillText(say, this.x + 14, this.y + 52);
      this.known.set(id, (u = [this.x, this.y, w, 98]));
      this.x += w + 4;
    }
    const m = new T.Matrix4().makeRotationY(yaw).setPosition(...at);
    this.spots.push({ m, u, w: (height * u[2] * wide) / 98, h: height });
  }
  mesh(grain: T.Texture) {
    const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [], v = new T.Vector3();
    this.spots.forEach(({ m, u, w, h }, i) => {
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        v.set((a * w) / 2, (b * h) / 2, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z);
        v.set(0, 0, 1).transformDirection(m); nor.push(v.x, v.y, v.z);
        uv.push((u[0] + ((a + 1) / 2) * u[2]) / 1024, 1 - (u[1] + ((1 - b) / 2) * u[3]) / 1024);
      }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const map = new T.CanvasTexture(this.canvas);
    map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const mat = new T.MeshStandardMaterial({ map, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    mat.onBeforeCompile = (s) => {
      s.uniforms.grain = { value: grain };
      s.vertexShader = 'varying vec3 vSpot;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot=position;');
      s.fragmentShader = 'uniform sampler2D grain;varying vec3 vSpot;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat rub=texture2D(grain,vSpot.xy*.7+vSpot.z).g*.6+texture2D(grain,vSpot.xy*.13).b*.4;diffuseColor.a*=mix(.25,.95,smoothstep(.3,.5,rub));');
    };
    const mesh = new T.Mesh(g, mat);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    mesh.name = 'Painted figures';
    return mesh;
  }
}

/** Rock around the room: broken blocks, never a flat wall. */
export function rock(k: Kit, x0: number, x1: number, y0: number, y1: number, z: number, seed: number, color = 0x2a2b2e) {
  const step = 1.5, nx = Math.max(1, Math.round((x1 - x0) / step)), ny = Math.max(1, Math.round((y1 - y0) / step));
  const at = (i: number, j: number) => {
    const n = i * 57 + j * 131 + seed, edge = i === 0 || j === 0 || i === nx || j === ny;
    return new T.Vector3(x0 + ((x1 - x0) * i) / nx + (edge ? 0 : (rnd(n) - 0.5) * 1.1), y0 + ((y1 - y0) * j) / ny + (edge ? 0 : (rnd(n, 1) - 0.5) * 1.0), z + (edge ? 0.1 : (rnd(n, 2) - 0.2) * 1.5 + Math.sin(i * 0.9 + j * 0.6 + seed) * 0.5));
  };
  const pos: number[] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    for (const p of rnd(i, j) > 0.5 ? [a, b, c, a, c, d] : [a, b, d, b, c, d]) pos.push(p!.x, p!.y, p!.z);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  k.add('rock', color, g);
}

/** The section of the building, cut in front of the viewer. `open`: a house in the open air, on
 * its own ground, with no neighbour over it or beside it. */
export function* cutFrame(home: T.Group, m: Matter, { length: L, height: H, depth: D }: Room, bays: readonly number[], lit: boolean, seed = 1, waits = false, open = false) {
  const root = new T.Group();
  root.name = 'Cut frame';
  home.add(root);
  const dark = 0x15191e, k = new Kit(), out = 46;
  // Floor slab, then the void of the services under it.
  k.box('shade', 0x1d2228, [L / 2, -0.2, -0.24], [L + 1.6, 0.4, 0.5], { bevel: 0.035 });
  k.box('shade', dark, [L / 2, -2.02, -0.3], [L + 1.6, 0.36, 0.7], { bevel: 0.04 });
  // The backs of the service runs meet the rock beyond both ends of the
  // beams. Their top and bottom turn into the slabs even at an oblique view.
  k.box('shade', 0x0b0d10, [L / 2, -1.15, -1.5], [L + 6, 2.06, 0.1], { bevel: 0 });
  // Roof slab and its trusses.
  if (!open) {
    k.box('shade', 0x1d2228, [L / 2, H + 0.22, -0.24], [L + 1.6, 0.44, 0.5], { bevel: 0.035 });
    k.box('shade', dark, [L / 2, H + 2.3, -0.3], [L + 1.6, 0.4, 0.7], { bevel: 0.04 });
    k.box('shade', 0x0b0d10, [L / 2, H + 1.3, -1.5], [L + 6, 2.36, 0.1], { bevel: 0 });
  }
  for (let x = 0; x <= L; x += 3.1) {
    k.girder('shade', dark, [x, -1.84, -0.35], [x, -0.4, -0.35], 0.3, 0.3);
    if (open) continue;
    k.girder('shade', dark, [x, H + 0.44, -0.35], [x, H + 2.1, -0.35], 0.24, 0.24);
    if (x + 3.1 <= L) { k.rod('shade', dark, [x, H + 0.5, -0.35], [x + 1.55, H + 2.05, -0.35], 0.07, 0.07, 6); k.rod('shade', dark, [x + 1.55, H + 2.05, -0.35], [x + 3.1, H + 0.5, -0.35], 0.07, 0.07, 6); }
  }
  // Ducts, pipes and cable trays along the section.
  k.rod('shade', 0x2a3138, [-1, -1.12, -0.75], [L + 1, -1.12, -0.75], 0.42, 0.42, 16);
  for (let x = 1.2; x < L; x += 2.35) k.rod('shade', 0x343c44, [x, -1.12, -0.75], [x + 0.09, -1.12, -0.75], 0.46, 0.46, 16);
  for (const [y, z, r, c] of [[-0.62, -0.3, 0.085, 0x5a2f16], [-0.62, -0.55, 0.06, 0x2a3138], [-1.64, -0.3, 0.1, 0x243a44], [-1.66, -0.55, 0.06, 0x4a3a16]] as const) {
    k.rod('shade', c, [-1, y, z], [L + 1, y, z], r, r, 9);
    for (let x = 0.7; x < L; x += 3.1) k.rod('shade', dark, [x, y, z], [x + 0.12, y, z], r * 1.45, r * 1.45, 9);
  }
  if (!open) k.rod('shade', 0x2a3138, [-1, H + 1.25, -0.8], [L + 1, H + 1.25, -0.8], 0.5, 0.5, 16);
  for (let i = 0; i < 4 && !open; i++) {
    let x = -1;
    while (x < L) { const l = 5 + rnd(i * 31 + Math.round(x)) * 5; k.sag('shade', i % 2 ? 0x3a1d12 : dark, [x, H + 0.9 - i * 0.07, -0.18 - i * 0.05], [Math.min(L + 1, x + l), H + 0.9 - i * 0.07, -0.18 - i * 0.05], 0.12 + rnd(i, x) * 0.22, 0.028); x += l; }
  }
  // Work lights inside the voids: the section is dark, never dead.
  for (let x = 4; x < L; x += 11.5) {
    const on = lit ? 1 : 0.05;
    lamp(k, hue.warm, 5 * on, [x, -0.47, -0.42], [0.5, 0.05, 0.06]);
    if (!open) lamp(k, 0x57c7ff, 3 * on, [x + 5.2, H + 0.52, -0.42], [0.34, 0.05, 0.05]);
  }
  // Service crawlways: a lit recess behind the pipes gives the section its depth.
  for (let x = 7.5, i = 0; x < L - 3; x += 9 + rnd(i, seed) * 9, i++) {
    const w = 2.4 + rnd(i, seed + 1) * 2.6, low = open || i % 3 !== 1, y = low ? -1.1 : H + 1.3;
    // The niche stands in front of the pipes: a lit room, its frame and what is kept there.
    k.box('shade', 0x20262c, [x, y, -0.2], [w + 0.3, 1.36, 0.2], { bevel: 0.03 });
    lamp(k, i % 2 ? 0xffc98a : 0x9fb4bd, lit ? 0.17 : 0.01, [x, y - 0.08, -0.09], [w, 0.92, 0.02]);
    lamp(k, i % 2 ? hue.warm : 0xbfe6ff, lit ? 3 : 0.05, [x, y + 0.42, -0.07], [w * 0.7, 0.05, 0.03]);
    for (let u = -w / 2; u <= w / 2 + 0.01; u += w / 3) k.box('shade', dark, [x + u, y, -0.06], [0.08, 1.2, 0.06], { bevel: 0 });
    k.box('shade', dark, [x - w * 0.3, y - 0.3, -0.07], [w * 0.2, 0.5, 0.03], { bevel: 0 });
    k.box('shade', dark, [x + w * 0.08, y - 0.4, -0.07], [w * 0.22, 0.28, 0.03], { bevel: 0 });
    k.rod('shade', dark, [x + w * 0.38, y - 0.55, -0.07], [x + w * 0.38, y + 0.4, -0.07], 0.05, 0.05, 8);
  }
  // End walls, cut.
  for (const x of open ? [] : [-0.45, L + 0.45]) {
    k.box('shade', 0x1d2228, [x, H / 2, -0.24], [0.9, H, 0.5], { bevel: 0.035 });
    k.box('concrete', 0x4a5157, [x, H / 2, -D / 2 - 0.2], [0.9, H, D - 0.4], { bevel: 0 });
  }
  // Columns of the cut, one between two stretches.
  for (const x of bays) {
    k.girder('shade', 0x1a1f25, [x, 0, -0.35], [x, H, -0.35], 0.62, 0.5);
    for (const y of [0.25, H - 0.3]) k.box('shade', 0x20262c, [x, y, -0.35], [0.95, 0.5, 0.62]);
    k.rod('shade', 0x5a2f16, [x + 0.42, 0.3, -0.2], [x + 0.42, H, -0.2], 0.05, 0.05, 8);
    k.box('shade', 0x2a3138, [x + 0.02, 1.5, -0.03], [0.4, 0.6, 0.16]);
    lamp(k, lit ? 0x6dffb0 : 0xff4a2a, 3, [x + 0.02, 1.68, 0.06], [0.07, 0.05, 0.02]);
    // A room whose line can stop has the red mark too, dark while it works.
    if (waits && lit) lamp(k, 0xff4a2a, 3, [x + 0.02, 1.58, 0.06], [0.07, 0.05, 0.02], 'standby');
  }
  yield;
  rock(k, -out, L + out, -16, -2.2, -0.6, seed);
  if (!open) rock(k, -out, L + out, H + 2.5, H + 18, -0.6, seed + 3);
  rock(k, -out, -0.86, -2.3, open ? -0.05 : H + 2.6, -0.6, seed + 5);
  rock(k, L + 0.86, L + out, -2.3, open ? -0.05 : H + 2.6, -0.6, seed + 7);
  // Galleries of the neighbours, seen through the rock.
  for (const s of open ? [] : [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = s < 0 ? -7 - i * 13 : L + 7 + i * 13, y = H * (0.18 + 0.5 * rnd(i + seed, s + 2));
    k.box('shade', 0x1d2228, [x, y, 0.9], [5.4, 3.4, 0.9]);
    k.box('shade', 0x080a0d, [x, y, 1.33], [4.6, 2.6, 0.08], { bevel: 0 });
    for (const u of [-1.5, 0, 1.5]) lamp(k, hue.warm, lit ? 1.3 : 0.5, [x + u, y + 0.6, 1.39], [1.1, 0.5, 0.02]);
    for (const u of [-0.75, 0.75]) k.box('shade', 0x20262c, [x + u, y, 1.4], [0.16, 2.6, 0.12]);
    k.rod('shade', 0x2a3138, [x, y - 1.7, 0.9], [x, -12, 0.9], 0.35, 0.35, 12);
    k.rod('shade', 0x2a3138, [x + 1.1, y + 1.7, 0.9], [x + 1.1, H + 12, 0.9], 0.24, 0.24, 12);
  }
  yield;
  const section = m.mesh(k, 'Section');
  section.traverse((o) => { o.castShadow = false; });
  root.add(section);
  yield;
  // Very near, out of the light: they slide faster than the room.
  const near = new Kit(), ink = 0x0a0c0f;
  for (let x = 5, i = 0; x < L; x += 15 + rnd(i, 4) * 6, i++) {
    const z = 3.4 + rnd(i, 5) * 1.6, kind = (i + seed) % (open ? 2 : 3);
    if (kind === 0) {
      // A main and its valve: the wheel stands up into the picture.
      near.rod('shade', ink, [x - 5, -1.35, z], [x + 5, -1.35, z], 0.34, 0.34, 16);
      for (const u of [-3.2, -0.5, 0.5, 3.4]) near.rod('shade', ink, [x + u - 0.08, -1.35, z], [x + u + 0.08, -1.35, z], 0.47, 0.47, 16);
      near.rod('shade', ink, [x, -1.3, z], [x, -0.35, z], 0.13, 0.09, 10);
      const wheel = new Kit();
      wheel.add('shade', ink, new T.TorusGeometry(0.52, 0.05, 8, 30));
      for (let q = 0; q < 5; q++) wheel.rod('shade', ink, [0, 0, 0], [Math.cos(q * 1.257) * 0.5, Math.sin(q * 1.257) * 0.5, 0], 0.035, 0.035, 6);
      for (const [, g] of wheel.geometries()) near.add('shade', ink, g.rotateX(-0.9).translate(x, -0.3, z));
      near.rod('shade', ink, [x + 2.3, -1.3, z], [x + 2.3, -0.5, z], 0.05, 0.05, 8);
      near.add('shade', ink, new T.CylinderGeometry(0.26, 0.26, 0.12, 20).rotateX(1.4).translate(x + 2.3, -0.3, z));
    } else if (kind === 1) {
      for (const u of [0, 1.7, 3.4]) near.rod('shade', ink, [x + u, -2.2, z], [x + u, 0.35, z], 0.035, 0.035, 8);
      for (const y of [0.35, -0.2]) near.rod('shade', ink, [x - 0.6, y, z], [x + 4, y, z], 0.035, 0.035, 8);
    } else {
      near.sag('shade', ink, [x - 4, H + 2.4, z], [x + 3.5, H + 2.6, z], 1.6, 0.05);
      near.sag('shade', ink, [x - 3, H + 2.4, z + 0.3], [x + 5, H + 2.4, z + 0.3], 2.1, 0.035);
      near.rod('shade', ink, [x, H + 3, z], [x, H - 0.4, z], 0.02, 0.02, 6);
      near.box('shade', ink, [x, H - 0.55, z], [0.34, 0.42, 0.2], { bevel: 0.05 });
      near.add('shade', ink, new T.TorusGeometry(0.17, 0.045, 7, 14, 4.4).rotateZ(2.4).translate(x, H - 0.98, z), 0.6);
    }
  }
  const front = m.mesh(near, 'Foreground'), night = new T.MeshBasicMaterial({ color: 0x040608 });
  front.traverse((o) => { o.castShadow = o.receiveShadow = false; if (o instanceof T.Mesh) o.material = night; });
  root.add(front);
  yield;
}

/** Floor, walls and roof of a hall. `gaps` are the openings of the back wall. Behind `over`,
 * what stands on the floor carries the roof itself: nothing hangs from it there. */
export interface Gap { x: number; width: number; height: number }
/** A return against the sheet at both jambs and over the opening. The
 * outside edge meets the ribs, the inside edge catches the pane. */
export function trim(k: Kit, { x, width: w, height: h }: Gap, z: number, colour: number, reach = 0.12) {
  const middle = z + (reach - 0.02) / 2;
  for (const side of [-1, 1]) k.box('paint', colour, [x + side * (w / 2 - 0.03), h / 2, middle], [0.06, h, reach + 0.02], { bevel: 0 });
  k.box('paint', colour, [x, h - 0.03, middle], [w - 0.12, 0.06, reach + 0.02], { bevel: 0 });
}

/** Where the apron ends, the bank reaches the foot of the sky at 2.2 m. */
export function bankAtHorizon(k: Kit, length: number, depth: number, side: number, colour: number) {
  k.box('concrete', colour, [length / 2, 1.1, -depth - 73], [length + side * 2, 2.6, 1.2], { bevel: 0 });
}

export function* hall(home: T.Group, m: Matter, room: Room, gaps: readonly Gap[], marks: ReturnType<typeof markings>, tone = { wall: hue.wall, low: hue.wallLow }, over = -Infinity) {
  const { length: L, height: H, depth: D } = room, k = new Kit();
  k.box('floor', 0x5a5b58, [L / 2, -0.06, -D / 2 - 6], [L, 0.12, D + 12], { bevel: 0 });
  // Only what stands up throws a shadow. The roof does not: the key light comes through it.
  const open = (g: T.Group) => { g.traverse((o) => { o.castShadow = false; }); home.add(g); };
  open(m.mesh(k, 'Floor', marks));
  yield;
  const w = new Kit(), z = -D;
  const edges = [...gaps].sort((a, b) => a.x - b.x);
  const piece = (x0: number, x1: number, y0: number, y1: number) => {
    if (x1 - x0 < 0.05 || y1 - y0 < 0.05) return;
    if (y0 < 2.2) w.box('concrete', tone.low, [(x0 + x1) / 2, (y0 + Math.min(y1, 2.2)) / 2, z - 0.1], [x1 - x0, Math.min(y1, 2.2) - y0, 0.5], { bevel: 0.03 });
    const from = Math.max(y0, 2.2);
    if (y1 > from) w.ribs('paint', tone.wall, [(x0 + x1) / 2, (from + y1) / 2, z], x1 - x0, y1 - from, 0.62, 0.09);
  };
  let x = 0;
  for (const g of edges) { piece(x, g.x - g.width / 2, 0, H); piece(g.x - g.width / 2, g.x + g.width / 2, g.height, H); x = g.x + g.width / 2; }
  piece(x, L, 0, H);
  for (let p = 0; p <= L; p += 5.6) {
    if (edges.some((g) => Math.abs(p - g.x) < g.width / 2 + 0.3)) continue;
    w.girder('paint', 0x3b454d, [p, 0, z + 0.35], [p, H - 0.4, z + 0.35], 0.42, 0.4);
  }
  for (const y of [2.25, H * 0.62]) for (let i = 0, a = 0; i <= edges.length; i++) {
    const g = edges[i], end = g && g.height > y ? g.x - g.width / 2 : i === edges.length ? L : undefined;
    if (end === undefined) continue;
    if (end - a > 0.2) w.girder('paint', 0x3b454d, [a, y, z + 0.25], [end, y, z + 0.25], 0.24, 0.22);
    a = g ? g.x + g.width / 2 : L;
  }
  home.add(m.mesh(w, 'Walls'));
  yield;
  // Roof: main beams across the depth, purlins, ducts and trays.
  const up = new Kit();
  for (let p = 0; p <= L; p += 5.6) {
    up.girder('paint', 0x36424b, [p, H - 0.55, -0.6], [p, H - 0.55, Math.max(z, over)], 0.75, 0.34);
    for (let q = -3; q > Math.max(z, over); q -= 5) { up.rod('paint', 0x36424b, [p, H - 0.95, q], [p + 1.3, H - 0.15, q], 0.05, 0.05, 6); up.rod('paint', 0x36424b, [p, H - 0.95, q], [p - 1.3, H - 0.15, q], 0.05, 0.05, 6); }
  }
  for (let q = -2.4; q > z; q -= 3.4) up.girder('paint', 0x2f3a42, [0, H - 0.12, q], [L, H - 0.12, q], 0.22, 0.16);
  up.rod('steel', 0x747c82, [0, H - 1.35, z + 2.4], [L, H - 1.35, z + 2.4], 0.42, 0.42, 18);
  for (let p = 1.4; p < L; p += 2.8) up.rod('steel', 0x555c61, [p, H - 1.35, z + 2.4], [p + 0.08, H - 1.35, z + 2.4], 0.46, 0.46, 18);
  for (const [dz, r, c] of [[1.2, 0.09, 0x8d3a1c], [1.45, 0.07, 0x57626a], [1.7, 0.07, 0x9a7a22]] as const) up.rod('paint', c, [0, H - 1.1, z + dz], [L, H - 1.1, z + dz], r, r, 9);
  for (const [q, r] of [[-5.2, 0.34], [-11.5, 0.46]] as const) {
    if (q < over) continue;
    up.rod('steel', 0x6a7278, [0, H - 1.25, q], [L, H - 1.25, q], r, r, 18);
    for (let p = 0.9; p < L; p += 1.9) up.rod('steel', 0x4f575d, [p, H - 1.25, q], [p + 0.07, H - 1.25, q], r * 1.07, r * 1.07, 18);
    for (let p = 2.8; p < L; p += 5.6) { up.rod('steel', 0x2b3035, [p, H - 1.25 + r, q], [p, H - 0.2, q], 0.025, 0.025, 5); up.box('paint', 0x59636a, [p, H - 1.25 - r - 0.12, q], [0.9, 0.3, 0.5]); }
  }
  for (const [q, c] of [[-3.4, 0x4a3a16], [-8.2, 0x39434b]] as const) {
    if (q < over) continue;
    up.box('paint', c, [L / 2, H - 1.0, q], [L, 0.05, 0.5], { bevel: 0 });
    for (const s of [-1, 1]) up.box('paint', c, [L / 2, H - 0.94, q + s * 0.25], [L, 0.14, 0.03], { bevel: 0 });
    for (let i = 0; i < 4; i++) up.rod('rubber', [0x1a1b1d, 0x6a2a14, 0x1a1b1d, 0x23475c][i]!, [0, H - 0.93, q - 0.17 + i * 0.11], [L, H - 0.93, q - 0.17 + i * 0.11], 0.04, 0.04, 6);
  }
  open(m.mesh(up, 'Ceiling'));
  yield;
  // The roof sheet closes the picture but lets the key light in.
  const r = new Kit();
  r.box('panel', 0x20272d, [L / 2, H + 0.05, -D / 2], [L, 0.1, D], { bevel: 0 });
  open(m.mesh(r, 'Roof'));
}

/** Suspended lamp of a high hall. */
export function highBay(k: Kit, x: number, y: number, z: number, top: number, color: number, on: number) {
  k.rod('steel', 0x2b3035, [x, y + 0.4, z], [x, top, z], 0.02, 0.02, 5);
  k.rod('machine', 0x4d555b, [x, y + 0.14, z], [x, y + 0.45, z], 0.2, 0.13, 14);
  k.rod('paint', 0x39424a, [x, y - 0.12, z], [x, y + 0.16, z], 0.48, 0.2, 20, false);
  k.rod('lamp', new T.Color(color).multiplyScalar(on), [x, y - 0.1, z], [x, y - 0.07, z], 0.42, 0.42, 20);
}
