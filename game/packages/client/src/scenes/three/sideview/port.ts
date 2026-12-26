/** @spec docs/BACKLOG.md#O1-76 | docs/GAME_BOOK.md §14 | docs/ANIMATION.md §8 | docs/DAT.md §§14.77, 14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { bake } from './bake';
import { buildVessel } from '../vessels';
import { cutFrame, hall, highBay, markings, Plates, type Gap } from './frame';
import { Kit, type V3 } from './kit';
import type { Shaft } from './lens';
import { crane, hue, lamp, screen, sparks, tug } from './machines';
import { crewOf } from './crew';
import { portShift, SLING, TOWER, type Door } from './portCrew';
import { BELLY, berthsOf, doorOf, HULL_METRES, levelOf, portRoom, type Berth } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';

interface Standing { length: number; width: number; height: number; belly: number }
function legs(k: Kit, { length: l, width: w, height: h, belly }: Standing) {
  const spots: V3[] = [[l * 0.3, 0, 0], [-l * 0.24, 0, w * 0.2], [-l * 0.24, 0, -w * 0.2]], r = 0.055 * Math.sqrt(l);
  for (const [x, , z] of spots) {
    k.rod('paint', 0x8d9296, [x, belly * 0.42, z], [x, belly + h * 0.34, z], r, r * 1.25, 14);
    k.rod('steel', 0xc3c7c9, [x, 0.2, z], [x, belly * 0.55, z], r * 0.62, r * 0.62, 12);
    k.rod('steel', 0x4a5055, [x - r * 4.5, belly + h * 0.3, z], [x, belly * 0.5, z], r * 0.5, r * 0.5, 8);
    k.box('machine', 0x545c62, [x, 0.13, z], [r * 8, 0.16, r * 6], { bevel: 0.04 });
    k.box('rubber', 0x18191a, [x, 0.03, z], [r * 8.4, 0.06, r * 6.4]);
    for (const s of [-1, 1]) k.box('paint', hue.hazard, [x + s * (r * 4 + 0.32), 0.14, z], [0.34, 0.22, r * 5], { bevel: 0.05 });
  }
}
/** A visiting hull under its cover: size and place are known, nothing else. */
function covered({ length: l, width: w, height: h, belly }: Standing) {
  const nx = 72, nz = 44, g = new T.PlaneGeometry(l * 1.04, w * 1.08, nx, nz).rotateX(-Math.PI / 2), p = g.getAttribute('position');
  const top = belly + h;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (l / 2), v = p.getZ(i) / (w / 2);
    const body = Math.max(0, 1 - Math.abs(u) ** 3.2) ** 0.5 * (0.62 + 0.38 * Math.max(0, 1 - Math.abs(v * 1.3) ** 2)), wing = Math.max(0, 1 - (v / (0.62 + 0.38 * Math.max(0, -u))) ** 6);
    const edge = Math.max(Math.abs(u), Math.abs(v)), drop = T.MathUtils.smoothstep(edge, 0.84, 1);
    const q = Math.atan2(v, u), fold = Math.sin(q * 34 + Math.sin(q * 9) * 2) * 0.16 * drop + Math.sin(u * 13 + v * 7) * 0.05 + Math.sin(u * 5 - v * 17) * 0.045;
    p.setY(i, Math.max(0.35 + fold, (belly * 0.75 + (top - belly * 0.75) * body * wing) * (1 - drop) + 0.55 * drop + fold));
    p.setX(i, p.getX(i) * (1 + fold * 0.12)); p.setZ(i, p.getZ(i) * (1 + fold * 0.18));
  }
  g.computeVertexNormals();
  return g;
}
/** Stairs on wheels, up to the door of the hull. */
function gangway(k: Kit, height: number) {
  const n = Math.round(height / 0.21), run = n * 0.27;
  for (const s of [-1, 1]) {
    k.rod('paint', 0xc9c4b2, [s * 0.55, 0.3, run], [s * 0.55, height, 0], 0.06, 0.06, 8);
    k.rod('paint', hue.hazard, [s * 0.58, 1.3, run], [s * 0.58, height + 1.05, 0], 0.028, 0.028, 7);
    k.rod('paint', hue.hazard, [s * 0.58, height + 1.05, 0], [s * 0.58, height + 1.05, -1.3], 0.028, 0.028, 7);
    for (let i = 0; i <= 4; i++) { const t = i / 4; k.rod('paint', hue.hazard, [s * 0.58, height * (1 - t) + 0.3 * t, run * t], [s * 0.58, height * (1 - t) + 0.3 * t + 1, run * t], 0.02, 0.02, 6); }
    k.rod('paint', 0x6a7278, [s * 0.5, 0.3, -1.1], [s * 0.5, height, -1.1], 0.06, 0.06, 8);
    k.rod('paint', 0x6a7278, [s * 0.5, 0.35, run * 0.86], [s * 0.5, height * 0.96, -1.0], 0.04, 0.04, 7);
    for (const z of [-0.9, run * 0.85]) k.rod('rubber', 0x18191a, [s * 0.6 - 0.07, 0.18, z], [s * 0.6 + 0.07, 0.18, z], 0.18, 0.18, 14);
  }
  k.box('machine', 0x4d565d, [0, 0.36, run * 0.4], [1.2, 0.16, run + 1.0]);
  for (let i = 0; i < n; i++) k.box('steel', 0x8a9196, [0, 0.35 + (i * (height - 0.3)) / n, run - i * 0.27 - 0.1], [1.05, 0.04, 0.27], { bevel: 0.008 });
  k.box('steel', 0x8a9196, [0, height, -0.65], [1.15, 0.06, 1.35]);
}

/** A spare engine in its sling: what the crane of a hangar is there for. */
function engineKit() {
  const k = new Kit(), y = 0.95;
  k.rod('steel', 0x8b9298, [-1.5, y, 0], [0.7, y, 0], 0.62, 0.72, 28);
  k.rod('paint', 0xb0541c, [-0.5, y, 0], [0.1, y, 0], 0.76, 0.76, 28);
  k.rod('steel', 0x3b4147, [0.7, y, 0], [1.75, y, 0], 0.5, 0.86, 28, false);
  for (let i = 0; i < 6; i++) k.rod('steel', 0x565d63, [0.8 + i * 0.16, y, 0], [0.85 + i * 0.16, y, 0], 0.58 + i * 0.055, 0.58 + i * 0.055, 28);
  k.rod('machine', 0x59636a, [-1.95, y, 0], [-1.5, y, 0], 0.4, 0.56, 20);
  for (let i = 0; i < 9; i++) { const q = (i / 9) * Math.PI * 2; k.hose('rubber', i % 3 ? 0x23262a : 0x8d3a1c, [[-1.4, y + Math.sin(q) * 0.66, Math.cos(q) * 0.66], [-0.4, y + Math.sin(q) * 0.84, Math.cos(q) * 0.84], [0.65, y + Math.sin(q) * 0.72, Math.cos(q) * 0.72]], 0.035); }
  for (const x of [-1.1, 0.5]) { k.box('paint', hue.hazard, [x, 0.16, 0], [0.16, 0.3, 1.3], { bevel: 0.02 }); for (const s of [-1, 1]) k.rod('steel', 0x9aa0a4, [x, y, s * 0.7], [-0.3, 2.6, 0], 0.022, 0.022, 6); }
  for (const s of [-1, 1]) k.box('paint', hue.hazard, [-0.3, 0.08, s * 0.5], [2.6, 0.12, 0.14], { bevel: 0.02 });
  return k;
}

/** Great ribs between the berths, with their walkways and lamps. */
function rib(k: Kit, plates: Plates, x: number, H: number, on: number, name: string) {
  for (const z of [-9.5, -20, -30.5]) {
    k.girder('paint', 0x3f4a52, [x, 0, z], [x, H - 1.6, z], 0.95, 0.7);
    for (const s of [-1, 1]) k.rod('paint', 0x3f4a52, [x, H - 4.4, z], [x + s * 3.4, H - 0.9, z], 0.16, 0.16, 8);
    k.box('steel', hue.dark, [x, 0.14, z], [1.5, 0.28, 1.2], { bevel: 0.04 });
    for (let i = 0; i < 6; i++) k.box('paint', i % 2 ? 0x17191b : hue.hazard, [x, 0.42 + i * 0.27, z + 0.37], [0.96, 0.27, 0.02], { bevel: 0 });
    lamp(k, hue.warm, 6 * on, [x, 4.3, z + 0.42], [0.16, 0.9, 0.07]);
    lamp(k, hue.cool, 3.4 * on, [x, H * 0.66, z + 0.42], [0.1, 1.4, 0.07]);
  }
  for (const y of [5.2, H * 0.64]) {
    k.box('mesh', 0x7e868b, [x, y, -20], [1.5, 0.02, 21], { bevel: 0 });
    for (const s of [-1, 1]) {
      k.box('paint', 0x4d575f, [x + s * 0.76, y - 0.08, -20], [0.08, 0.2, 21.4]);
      for (const h of [0.55, 1.05]) k.rod('paint', hue.hazard, [x + s * 0.76, y + h, -9.6], [x + s * 0.76, y + h, -30.4], 0.026, 0.026, 6);
      for (let z = -9.6; z > -30.6; z -= 2.1) k.rod('paint', hue.hazard, [x + s * 0.76, y, z], [x + s * 0.76, y + 1.05, z], 0.026, 0.026, 6);
    }
  }
  for (const [u, c] of [[-0.3, 0x8d3a1c], [0, 0x57626a], [0.3, 0x9a7a22]] as const) k.rod('paint', c, [x + u, 0.4, -9.02], [x + u, 5, -9.02], 0.055, 0.055, 8);
  k.box('paint', 0x5c666d, [x, 1.35, -8.9], [1.0, 1.3, 0.4], { bevel: 0.05 });
  screen(k, 0x74ffc0, on, [x - 0.14, 1.6, -8.67], 0.5, 0.34, x);
  k.box('paint', 0x18344f, [x, 6.5, -8.96], [1.5, 1.1, 0.1]);
  plates.put(name, [x, 6.5, -8.9], 0.95, { ink: '#f0e6c4' });
}

/** Control gallery: work below, windows over the hall above. */
function gallery(k: Kit, plates: Plates, on: number, H: number) {
  const { x, z } = TOWER, w = 11.2, y = TOWER.y - 0.28, top = Math.min(H - 2.4, 9.4);
  k.ribs('paint', 0x566874, [x, y / 2 + 0.4, z - 0.38], w, y - 0.8, 0.9, 0.07);
  k.box('concrete', 0x575f64, [x, 0.42, z - 0.34], [w + 0.1, 0.84, 0.2], { bevel: 0.03 });
  for (const s of [-1, 1]) k.box('paint', 0x4a5862, [x + s * w / 2, y / 2, z - 3], [0.24, y, 5.4]);
  k.box('machine', 0x46505a, [x, y + 0.12, z - 1.9], [w + 0.9, 0.34, 8]);
  k.girder('paint', 0x39434b, [x - w / 2 - 0.4, y - 0.05, z + 2.0], [x + w / 2 + 0.4, y - 0.05, z + 2.0], 0.4, 0.24);
  for (const u of [-w / 2 + 0.3, 0, w / 2 - 0.3]) k.girder('paint', 0x39434b, [x + u, 0, z + 1.9], [x + u, y - 0.2, z + 1.9], 0.34, 0.3);
  // The room itself: deep, lit, with its desks and wall screens.
  k.ribs('paint', 0x46535c, [x, (y + top) / 2, z - 5.6], w, top - y, 1.1, 0.06);
  k.box('paint', 0x36424b, [x, top + 0.16, z - 2.6], [w + 0.7, 0.42, 6.8], { bevel: 0.08 });
  for (const s of [-1, 1]) k.box('paint', 0x4a565f, [x + (s * w) / 2, (y + top) / 2, z - 2.8], [0.24, top - y, 5.6]);
  for (let i = 0; i < 5; i++) {
    const u = x - w / 2 + (i + 0.5) * (w / 5);
    screen(k, [0x5fd8ff, 0xffb14a, 0x5fd8ff, 0x74ffc0, 0x5fd8ff][i]!, 1.3 * on, [u, Math.min(y + 2.7, top - 0.75), z - 5.4], 1.75, 1.05, i + 3);
    lamp(k, hue.warm, 5 * on, [u, top - 0.12, z - 2.2], [1.3, 0.05, 0.3]);
    k.box('paint', 0x2a333a, [u, y + 0.82, z - 0.9], [1.9, 0.95, 0.6], { bevel: 0.05 });
    for (const v of [-0.46, 0.46]) { k.box('shade', 0x1c2126, [u + v, y + 1.6, z - 0.72], [0.62, 0.42, 0.05]); lamp(k, 0x6fdcff, 1.2 * on, [u + v, y + 1.6, z - 0.75], [0.54, 0.34, 0.01]); }
  }
  // Leaning windows.
  for (let i = 0; i <= 5; i++) k.rod('paint', 0x2b343b, [x - w / 2 + (i * w) / 5, y + 0.95, z + 0.1], [x - w / 2 + (i * w) / 5, top, z + 0.75], 0.07, 0.07, 8);
  k.box('glass', 0x9fd0e0, [x, (y + 0.95 + top) / 2, z + 0.42], [w, top - y - 0.95, 0.03], { bevel: 0, rot: [0.18, 0, 0] });
  k.box('paint', 0x566874, [x, y + 0.6, z + 0.06], [w, 0.72, 0.18]);
  for (const h of [0.55, 1.05]) k.rod('paint', hue.hazard, [x - w / 2 - 0.4, y + 0.3 + h, z + 2.0], [x + w / 2 + 0.4, y + 0.3 + h, z + 2.0], 0.028, 0.028, 6);
  for (let u = -w / 2 - 0.4; u <= w / 2 + 0.41; u += 1.2) k.rod('paint', hue.hazard, [x + u, y + 0.25, z + 2.0], [x + u, y + 1.35, z + 2.0], 0.028, 0.028, 6);
  // Ground floor: hatch, lockers, bench.
  for (const u of [-3.6, 3.7]) { k.box('paint', 0x39444c, [x + u, 1.25, z - 0.28], [1.9, 2.5, 0.16]); k.box('paint', 0x6b7780, [x + u, 1.2, z - 0.2], [1.5, 2.2, 0.06]); k.box('glass', 0x9fd0e0, [x + u, 1.75, z - 0.16], [0.5, 0.6, 0.02]); lamp(k, 0x74ffc0, 4 * on, [x + u, 2.66, z - 0.22], [1.1, 0.07, 0.05]); }
  for (let i = 0; i < 6; i++) { k.box('paint', i % 3 === 1 ? 0xb06a24 : 0x4a6474, [x - 1.7 + i * 0.62, 1.08, z - 0.08], [0.58, 2.1, 0.5]); for (let j = 0; j < 3; j++) k.box('shade', 0x1a1f24, [x - 1.7 + i * 0.62, 1.8 - j * 0.07, z + 0.175], [0.3, 0.02, 0.01], { bevel: 0 }); }
  // Press: the plans waiting to be printed are held in this cabinet.
  k.box('paint', 0x394750, [x + 2.24, 1.0, z + 0.06], [0.9, 2.0, 0.55], { bevel: 0.04 });
  screen(k, 0x67e8ff, 1.4 * on, [x + 2.24, 1.5, z + 0.36], 0.66, 0.44, 2);
  k.box('shade', 0x14191d, [x + 2.24, 1.02, z + 0.34], [0.66, 0.1, 0.02], { bevel: 0 });
  lamp(k, hue.warm, 3 * on, [x + 2.24, 0.93, z + 0.345], [0.6, 0.02, 0.01]);
  lamp(k, hue.warm, 7 * on, [x, y - 0.32, z + 0.9], [6, 0.05, 0.16]);
  plates.put('CTRL 01', [x + 1.75, 3.5, z - 0.24], 0.9, { ink: '#f0e6c4' });
}

/** Sky behind the great doors. A painted sky of `generated/interiors` replaces a night view here. */
export const skies = (climate: RoomPlan['climate'], evening: boolean) => `interiors/sky-${climate}-${evening ? 'dusk' : 'day'}`;
/** Sky of the world outside, painted for its climate. */
function vista(m: Stage['matter'], L: number, D: number, { climate, evening }: Pick<Stage, 'climate' | 'evening'>) {
  // The horizon of the picture lies on its lower third and stands at eye height: only the sky is used.
  const w = L + 110, h = 34, picture = (h / 0.66) * 1.5;
  const mat = new T.ShaderMaterial({
    uniforms: { view: { value: new T.Texture() }, wide: { value: w / picture }, gain: { value: 0 } },
    vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D view;uniform float wide,gain;varying vec2 p;
      void main(){
        vec3 c=texture2D(view,vec2(p.x*wide+.1,.34+p.y*.66)).rgb*gain;
        gl_FragColor=vec4(c+vec3(.05,.09,.15)*exp(-p.y*5.),1.);
      }`,
  });
  void m.map(skies(climate, evening), true).then((t) => {
    t.wrapS = T.MirroredRepeatWrapping;
    mat.uniforms.view!.value = t; mat.uniforms.gain!.value = evening ? 1.5 : 0.75;
  }).catch(() => undefined);
  const sky = new T.Mesh(new T.PlaneGeometry(w, h), mat);
  sky.position.set(L / 2, 2.2 + h / 2, -D - 74);
  return sky;
}

export const portPlace = (level: number): Place => ({ room: portRoom(level), start: levelOf(level) === 1 ? 20 : berthsOf(level)[0]!.x });
export function* buildPort(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), { room } = portPlace(level), { length: L, height: H, depth: D } = room;
  const lit = plan.active, on = lit ? 1 : 0.02, plates = new Plates(), spots = berthsOf(level);
  const held = new Map(plan.objects.flatMap((o) => (o.kind === 'berth' && o.hull ? [[o.n - 1, o.hull] as const] : [])));
  const door = (b: Berth): Gap => ({ x: b.x, width: b.width - 3.2, height: Math.min(H - 2.6, b.size === 's' ? 8.4 : b.size === 'm' ? 11.2 : 14.6) });
  const gaps = spots.map(door);
  const marks = markings(room, (g) => {
    const y = '#d3a024', w = '#d6d1be';
    for (const z of [-1.5, -7.2]) g.line(y, [0, z], [L, z], 0.16);
    g.line(w, [0, -3.0], [L, -3.0], 0.1, [1, 0.8]);
    spots.forEach((b, i) => {
      const r = b.width * 0.41;
      g.ring(w, b.x, b.z, r, 0.2); g.ring(y, b.x, b.z, r * 0.9, 0.1);
      g.line(y, [b.x, -7.2], [b.x, -D], 0.22);
      g.hatch(y, b.x - r * 0.55, -8.5, r * 1.1, 1.1, 0.9);
      g.text(w, String(i + 1).padStart(2, '0'), b.x - b.width * 0.3, -9.6, 1.6);
      g.text(w, b.size.toUpperCase(), b.x + b.width * 0.31, -9.6, 1.4);
      g.line(w, [b.x - b.width / 2, -7.2], [b.x - b.width / 2, -D], 0.12);
    });
  });
  // Every matter is prepared for a number of lamps: the torch hangs here before the walls are drawn.
  const flash = new T.PointLight(0x9fd4ff, 0, 11, 1.7);
  if (plan.crew) root.add(flash);
  yield;
  yield* hall(root, m, room, gaps, marks, { wall: 0x4d5a63, low: 0x3a434a });
  const borders = spots.map((b) => b.x - b.width / 2).concat(L - 6);
  yield* cutFrame(root, m, room, borders.filter((_, i) => i % 2 === 0 || level > 1), lit, 5);
  yield 'walls';

  const k = new Kit(), shafts: Shaft[] = [], pools: T.Vector3[] = [], glows: Scene['glows'] = [];
  borders.forEach((x, i) => rib(k, plates, x, H, on, i < spots.length ? 'B' + (i + 1) : 'F1'));
  gallery(k, plates, on, H);
  yield;
  spots.forEach((b, i) => {
    const g = gaps[i]!, w = g.width / 2;
    // The leaves of the great door, slid open, and its sill of lamps.
    for (const s of [-1, 1]) {
      k.box('machine', 0x4b555d, [b.x + s * (w + 0.55), g.height / 2, -D + 0.75], [1.3, g.height, 0.4]);
      for (let j = 0; j < 7; j++) k.box('paint', j % 2 ? 0x17191b : hue.hazard, [b.x + s * (w + 0.1), 0.5 + j * 0.7, -D + 0.97], [0.36, 0.7, 0.02], { bevel: 0 });
    }
    k.girder('paint', 0x3b454d, [b.x - w - 1, g.height + 0.3, -D + 0.7], [b.x + w + 1, g.height + 0.3, -D + 0.7], 0.9, 0.6);
    for (let u = -w; u <= w; u += 1.6) lamp(k, lit ? hue.warm : 0xff3a20, lit ? 5 : 0.6, [b.x + u, 0.05, -D + 0.5], [0.3, 0.05, 0.12]);
    // Fuel pit, its reel and its post. The hose is only run to a hull.
    const px = b.x + b.width * 0.36, pz = b.z + b.width * 0.24;
    k.box('steel', 0x3c444a, [px, 0.02, pz], [1.5, 0.05, 1.1]);
    k.box('paint', 0xa8a493, [px + 0.4, 0.62, pz - 0.2], [0.7, 1.15, 0.6], { bevel: 0.06 });
    k.rod('paint', hue.hazard, [px + 0.02, 0.85, pz - 0.2], [px - 0.2, 0.85, pz - 0.2], 0.42, 0.42, 18);
    lamp(k, held.has(i) ? 0x5fb8ff : 0x74ffc0, 4 * on, [px + 0.4, 1.12, pz + 0.11], [0.4, 0.14, 0.02]);
    for (const u of [-0.27, 0.27]) {
      const x = b.x + u * b.width, y = H - 2.1;
      highBay(k, x, y, -5, H - 0.2, hue.warm, 11 * on);
      highBay(k, x, y, b.z - 2, H - 0.2, hue.white, 11 * on);
      pools.push(new T.Vector3(x, y - 0.3, -5));
      shafts.push({ at: new T.Vector3(x, y, -5), color: new T.Color(hue.warm), power: lit ? 0.8 : 0, spread: 0.3 }, { at: new T.Vector3(x, y, b.z - 2), color: new T.Color(hue.cool), power: lit ? 0.8 : 0, spread: 0.32 });
      glows.push({ at: new T.Vector3(b.x + u * b.width * 1.5, 2.2, b.z + b.width * 0.42), color: u < 0 ? 0xffc98a : 0xa8d8ff, power: b.size === 's' ? 60 : 130 });
    }
  });
  glows.push({ at: new T.Vector3(TOWER.x, TOWER.y + 2.2, TOWER.z - 2), color: 0xffc98a, power: 40 }, { at: new T.Vector3(TOWER.x, 3.4, TOWER.z + 1.6), color: 0xffb765, power: 26 });
  // Propellant on the far side: bottles as high as two people.
  for (let i = 0; i < 1 + level; i++) {
    const x = L - 5 + (i % 2) * 2.3, z = -12 - Math.floor(i / 2) * 3;
    k.rod('panel', 0xb9b6aa, [x, 0.7, z], [x, 5.2, z], 0.95, 0.95, 28);
    k.add('panel', 0xb9b6aa, new T.SphereGeometry(0.95, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(x, 5.2, z));
    for (const y of [1.4, 4.6]) k.rod('paint', hue.hazard, [x, y, z], [x, y + 0.12, z], 0.97, 0.97, 28);
    for (const q of [0, 2.1, 4.2]) k.rod('steel', 0x4a5055, [x + Math.cos(q) * 0.75, 0, z + Math.sin(q) * 0.75], [x + Math.cos(q) * 0.75, 0.9, z + Math.sin(q) * 0.75], 0.07, 0.07, 8);
    k.hose('steel', 0x7a8288, [[x, 5.7, z], [x, 6.4, z], [x - 0.8, 6.7, z], [L - 6.4, 6.7, z]], 0.07);
  }

  const hulls = new T.Group(), dress = new Kit(), doors = new Map<number, Door>(), places = new Map<string, Mark>();
  const spot = (id: string, min: V3, max: V3, pin: V3, behind = 0) => places.set(id, { boxes: [new T.Box3(new T.Vector3(...min), new T.Vector3(...max))], pins: [new T.Vector3(...pin)], behind });
  spot('desk-landing', [TOWER.x - 5.6, TOWER.y - 0.2, TOWER.z - 5.6], [TOWER.x + 5.6, Math.min(H - 2.3, 9.4), TOWER.z + 0.7], [TOWER.x - 2, TOWER.y + 1.9, TOWER.z + 0.7]);
  spot('desk-press', [TOWER.x + 1.8, 0, TOWER.z - 0.25], [TOWER.x + 2.7, 2.05, TOWER.z + 0.4], [TOWER.x + 2.24, 2.3, TOWER.z + 0.4]);
  spot('desk-shift', [TOWER.x - 2, 0, TOWER.z - 0.35], [TOWER.x + 1.7, 2.15, TOWER.z + 0.2], [TOWER.x - 0.4, 2.3, TOWER.z + 0.3]);
  yield;
  for (const [i, b] of spots.entries()) {
    const hull = held.get(i), size = hull?.size ?? b.size;
    if (!hull) {
      const r = b.width * 0.36;
      spot('berth-' + i, [b.x - r, 0, b.z - r], [b.x + r, 0.35, b.z + r], [b.x, 1.6, b.z], 3);
      // A free berth keeps its chocks, its folded stairs and its coiled hose.
      for (const s of [-1, 1]) dress.box('paint', hue.hazard, [b.x + s * 1.1, 0.12, b.z + 1], [0.36, 0.24, 1], { bevel: 0.06 });
      dress.at([b.x - b.width * 0.36, 0, b.z - 2], 0.5, (n) => gangway(n, BELLY[b.size] + 0.7));
      for (let j = 0; j < 3; j++) dress.add('rubber', 0x1d1e20, new T.TorusGeometry(0.52 - j * 0.1, 0.06, 7, 26).rotateX(Math.PI / 2).translate(b.x + b.width * 0.3, 0.07 + j * 0.09, b.z + b.width * 0.24));
      continue;
    }
    const metres = HULL_METRES[size], holder = new T.Group(), frame: Standing = { length: metres, width: 0, height: 0, belly: BELLY[size] };
    if (hull.ship) {
      const model = buildVessel(hull.ship, true), box = new T.Box3().setFromObject(model), s = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3()), scale = metres / s.x;
      model.scale.setScalar(scale);
      model.position.set(-c.x * scale, frame.belly - box.min.y * scale, -c.z * scale);
      frame.width = s.z * scale; frame.height = s.y * scale;
      holder.add(model);
    } else {
      frame.width = metres * 0.6; frame.height = metres * 0.27;
      const cover = new Kit();
      cover.add('canvas', 0x5b6158, covered(frame));
      const lines: V3[] = [];
      for (const u of [-0.3, -0.05, 0.2]) {
        lines.length = 0;
        for (let j = 0; j <= 14; j++) { const v = j / 7 - 1; lines.push([u * metres, frame.belly * 0.4 + (frame.belly * 0.62 + frame.height * 0.96) * Math.max(0, 1 - Math.abs(v) ** 5) * (0.86 + 0.14 * (1 - v * v)) , v * frame.width * 0.52]); }
        cover.hose('rubber', 0xb4702a, lines, 0.035, 40, 5);
      }
      for (const s of [-1, 1]) for (const u of [-0.38, -0.12, 0.14, 0.38]) cover.box('concrete', 0x8b867a, [u * metres, 0.25, s * frame.width * 0.56], [0.6, 0.5, 0.5], { bevel: 0.05 });
      holder.add(m.mesh(cover, 'Covered hull'));
    }
    holder.position.set(b.x, 0, b.z); holder.rotation.y = b.yaw;
    hulls.add(holder);
    const { min, max } = new T.Box3().setFromObject(holder);
    spot('berth-' + i, [min.x, 0, min.z], [max.x, max.y, max.z], [b.x, Math.min(max.y + 0.4, H - 1.6), b.z], 3);
    dress.at([b.x, 0, b.z], b.yaw, (n) => legs(n, frame));
    // Hoses from the pit to the belly, stairs to the side of the bow.
    const px = b.x + b.width * 0.36 - 0.2, pz = b.z + b.width * 0.24;
    if (hull.ship) {
      for (const [j, c] of [0x1d1e20, 0x7a3a18, 0x2a3f4c].entries()) dress.hose('rubber', c, [[px, 0.8, pz - 0.2 + j * 0.1], [px - 0.9, 0.12, pz + 0.5 + j * 0.3], [b.x + b.width * 0.16, 0.1, b.z + b.width * 0.16 + j * 0.35], [b.x + 0.8 + j * 0.3, frame.belly * 0.55, b.z + 0.6], [b.x + 0.4 + j * 0.3, frame.belly + frame.height * 0.25, b.z]], 0.075, 30, 8);
      const at = doorOf(b, i, frame);
      dress.at([at.x, 0, at.z], at.yaw, (n) => gangway(n, at.y));
      doors.set(i, at);
    }
    yield;
  }
  hulls.updateMatrixWorld(true);
  yield* bake(hulls);
  root.add(hulls, m.mesh(k, 'Hangar'), m.mesh(dress, 'Berths'), plates.mesh(m.noise));
  yield;

  // Outside: the field, its lamps and the sky of the world.
  const out = new Kit();
  out.box('concrete', 0x3c4144, [L / 2, -0.09, -D - 36], [L + 110, 0.1, 74], { bevel: 0 });
  for (const b of spots) for (let i = 1; i < 8; i++) for (const s of [-1, 1]) lamp(out, i % 2 ? hue.warm : 0x7fd0ff, 7 * on, [b.x + s * (b.width * 0.28), 0.1, -D - i * 7], [0.34, 0.14, 0.34]);
  for (let i = 0; i < 6; i++) { const x = L * (i / 5) + ((i * 37) % 11) - 5, h = 2.2 + ((i * 53) % 13) * 0.22; out.box('concrete', 0x3a4148, [x, h / 2, -D - 62], [7 + ((i * 29) % 9), h, 5]); for (let j = 0; j < 5; j++) lamp(out, hue.warm, 2.4 * on, [x - 2 + j, h * (0.3 + ((j * 7 + i) % 5) * 0.13), -D - 59.4], [0.5, 0.3, 0.05]); out.rod('paint', 0x3a4148, [x + 2, h, -D - 62], [x + 2, h + 6, -D - 62], 0.12, 0.05, 6); lamp(out, 0xff3a20, 8, [x + 2, h + 6, -D - 62], [0.24, 0.24, 0.24]); }
  const field = m.mesh(out, 'Field');
  field.traverse((o) => { o.castShadow = false; });
  root.add(field, vista(m, L, D, stage));
  yield;

  const board = crane(m, H - 1.55, -1.3, -7.0);
  root.add(board.root);
  let tick: Scene['tick'] = () => undefined;
  if (!plan.crew) {
    const cart = tug(m);
    board.pose(L - 12, -4.2, H - 4.2);
    cart.root.position.set(L - 9, 0, -5.4); cart.root.rotation.y = -1.45;
    root.add(cart.root);
  } else {
    const crew = yield* crewOf(stage, root, portShift(level, doors, plan.id), crewShown(plan.crew, level), plan.folk, () => ({ machine: tug(m) }));
    const freight = m.mesh(engineKit(), 'Engine'), first = spots.findIndex((_, i) => doors.has(i));
    crew.haul(board, freight, SLING, Math.min(H - 3.6, 8.4));
    root.add(freight);
    if (first >= 0 && crew.welds) {
      const arc = sparks(), b = spots[first]!;
      arc.mesh.position.set(b.x + b.width * 0.1 - 0.3, 0.85, b.z + b.width * 0.2 - 0.85);
      flash.position.copy(arc.mesh.position);
      root.add(arc.mesh);
      crew.every((t, dt) => {
        const burn = dt > 0 && Math.sin(t * 0.9) > -0.55 && Math.sin(t * 2.3 + 1) > -0.8 ? 1 : 0, flick = burn * (0.6 + 0.4 * Math.sin(t * 61) * Math.sin(t * 37));
        arc.tick(t, burn);
        flash.intensity = 85 * flick;
      });
    }
    tick = crew.tick;
  }
  return {
    shafts, pools, glows, tick, marks: places,
    openings: lit ? spots.map((b, i) => ({ at: new T.Vector3(b.x, gaps[i]!.height / 2, -D), half: new T.Vector2(gaps[i]!.width / 2, gaps[i]!.height / 2), way: new T.Vector3(0.05, -0.2, 1), color: new T.Color(0x9cc4e6), power: 0.5 })) : [],
  };
}
