/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
import * as T from 'three';
import type { TelescopeFacts } from '../../../interior/telescope';
import { trim } from './frame';
import { Kit } from './kit';
import { hue, lamp } from './machines';
import { vista } from './port';
import type { Stage } from './stage';
import { OPENING, PARAPET, telescopeRoom } from './telescopePlan';
import { chance } from './water';

/** Colours of the building seen from the colony: slate and frost, pearl and carbon, brass rings, a cobalt fork, mint feeds. */
export const tone = {
  pearl: 0xdad7c7, frost: 0xa5abb2, steel: 0x68737d, slate: 0x47535e, carbon: 0x2a3138, cobalt: 0x325d8c, brass: 0xb48b53, mint: 0x338c83,
  amber: 0xffc258, ice: 0xd1ffff, blue: 0x59deff, red: 0xff4c36, teal: 0x6fd8d0,
} as const;
export const shine = (c: number, power: number) => new T.Color(c).multiplyScalar(power);

/** Sky and ground go this far past both walls: beyond the edges of the widest screen. */
export const SIDE = 125;

const GROUND = { temperate: [0x59624a, 0x4a5340], cold: [0x8d9aa2, 0x74818b], hot: [0x8a6c4c, 0x74573c], poison: [0x5f613f, 0x4e5035] } as const;
/** Behind the glass: the bare plateau of the telescope, its ridges, a few lamps of the colony far away. */
export function plateau(stage: Stage, root: T.Group, level: number) {
  const { length, depth } = telescopeRoom(level), k = new Kit(), mid = length / 2, [near, far] = GROUND[stage.climate as keyof typeof GROUND] ?? GROUND.temperate;
  k.part('yard', () => {
    k.box('concrete', near, [mid, -0.09, -depth - 37], [length + SIDE * 2, 0.12, 74], { bevel: 0 });
    // A bank at the far end: the sky begins over the ground, and nothing may show between them.
    for (const [z, y, c] of [[-73, 2.9, far], [-66, 1.5, near]] as const) k.box('rock', c, [mid, y / 2 - 0.1, -depth + z], [length + SIDE * 2, y, 1.4], { bevel: 0.4 });
    // Ridges, the higher the further from the axis of the opening: the dish keeps the sky for itself.
    for (let i = 0; i < 44; i++) {
      const s = i % 2 ? 1 : -1, off = 6 + (i >> 1) * 6.2 + 4 * chance(i, 1), h = 2.4 + Math.min(4.6, off * 0.06) + 1.8 * chance(i, 2), w = 7 + 6 * chance(i, 3);
      k.add('rock', i % 3 ? far : near, new T.ConeGeometry(w, h, 5, 1).rotateY(chance(i, 4) * 3).scale(1, 1, 0.5).translate(OPENING.x + s * off, h / 2 - 0.05, -depth - 50 - 12 * chance(i, 5)));
    }
    for (let i = 0; i < 14; i++) lamp(k, hue.warm, 2.2, [OPENING.x - 19 + i * 2.9 + chance(i, 6), 2.95 + 0.3 * chance(i, 7), -depth - 47], [0.34, 0.16, 0.05], 'beacon');
  });
  const out = stage.matter.mesh(k, 'Yard');
  out.traverse((o) => { o.castShadow = false; });
  const sky = vista(stage.matter, length, depth, stage, SIDE);
  root.add(out, sky);
  return sky.material as T.ShaderMaterial;
}

/** The frame of the great opening, its parapet, the rail and the two leaves of the shutter. */
export function shutter(k: Kit, level: number, lit: boolean) {
  const { length: L, depth: D } = telescopeRoom(level), { x, width: w, height: h } = OPENING, half = w / 2, on = Number(lit), z = -D + 0.86;
  k.part('opening', () => {
    trim(k, OPENING, -D - 0.16, tone.carbon, 0.28);
    k.box('concrete', tone.slate, [x, PARAPET / 2, -D - 0.06], [w, PARAPET, 0.44], { bevel: 0.03 });
    k.box('steel', tone.brass, [x, PARAPET + 0.03, -D - 0.04], [w - 0.02, 0.06, 0.52], { bevel: 0.01 });
    if (!lit) return;
    for (const s of [-1.5, 0, 1.5]) k.box('steel', tone.carbon, [x + s * (w / 4.5), (h + PARAPET) / 2, -D + 0.02], [0.08, h - PARAPET - 0.1, 0.12]);
    k.box('steel', tone.carbon, [x, 6.7, -D + 0.02], [w - 0.02, 0.08, 0.1]);
    k.box('glass', 0xdfeef2, [x, (h + PARAPET) / 2, -D - 0.04], [w - 0.1, h - PARAPET - 0.08, 0.02], { bevel: 0 });
  });
  k.part('shutter', () => {
    // Two leaves on one rail. Open, each one hangs beside the opening.
    k.box('steel', tone.steel, [x, h + 0.36, z], [w * 2 + 0.5, 0.2, 0.16]);
    for (const y of [h + 0.24, 0.12]) k.box('steel', tone.brass, [x, y, z + 0.02], [w * 2 + 0.3, 0.05, 0.05], { bevel: 0.01 });
    for (const s of [-1, 1]) {
      const at = x + s * (lit ? half * 1.5 + 0.08 : half / 2);
      k.ribs('panel', tone.frost, [at, h / 2 + 0.16, z - 0.02], half, h - 0.1, 0.46, 0.06);
      k.box('panel', tone.pearl, [at - s * (half / 2 - 0.09), h / 2 + 0.16, z + 0.03], [0.16, h - 0.1, 0.14], { bevel: 0.03 });
      for (const y of [0.9, h * 0.5, h - 0.7]) k.box('steel', tone.steel, [at, y, z + 0.05], [half - 0.3, 0.12, 0.05]);
      for (const d of [-1, 1]) k.rod('steel', tone.carbon, [at + d * half * 0.3, h + 0.5, z + 0.02], [at + d * half * 0.3, h + 0.5, z + 0.12], 0.12, 0.12, 16);
    }
    // Two small lamps say that the way of the leaves is free.
    for (const s of [-1, 1]) lamp(k, tone.teal, 2.4 * on, [x + s * (half + 0.24), PARAPET + 0.6, z + 0.1], [0.06, 0.4, 0.03]);
  });
  // A stopped telescope has no sky behind its leaves: a dark sheet closes the opening past its edges.
  if (!lit) k.part('dark opening', () => k.box('shade', 0x101a20, [x, h / 2 + 0.15, -D - 0.38], [w + 0.6, h + 0.3, 0.02], { bevel: 0 }));
  // The view must not find the light of the sky under the slab.
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.3, -1.72], [L + SIDE * 2, 2.36, 0.06], { bevel: 0 }));
}

/** Stars seen through the opening, by night and in no rain. */
export function starField(level: number) {
  const { depth } = telescopeRoom(level), n = 460, mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ toneMapped: false }), n), m = new T.Matrix4(), c = new T.Color();
  for (let i = 0; i < n; i++) {
    const s = 0.06 + 0.15 * chance(i, 3) ** 3;
    mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(OPENING.x - 62 + chance(i, 1) * 124, 6 + chance(i, 2) * 27, -depth - 66));
    mesh.setColorAt(i, c.setHSL(0.55 + 0.1 * chance(i, 4), 0.4, 0.75).multiplyScalar(0.5 + 1.9 * chance(i, 5)));
  }
  mesh.name = 'Stars'; mesh.frustumCulled = false;
  return mesh;
}

/** Rain, snow or dust, between the glass and the ridges. It never comes in and never flashes. */
const FALL = { rain: { size: [0.012, 0.5, 0.012], color: 0x9fc4dc, fall: 15, drift: 1.6 }, snow: { size: [0.05, 0.05, 0.05], color: 0xf2f7fb, fall: 1.5, drift: 0.7 }, dust: { size: [0.34, 0.03, 0.03], color: 0xc79a62, fall: 0.35, drift: 6 } } as const;
const DROPS = 420, BOX = { wide: 17, tall: 14, deep: 11 };
const cycle = (n: number, lap: number) => ((n % lap) + lap) % lap;
export function weather(level: number) {
  const { depth } = telescopeRoom(level), group = new T.Group(), m = new T.Matrix4();
  group.name = 'Weather';
  const kinds = Object.fromEntries((Object.keys(FALL) as (keyof typeof FALL)[]).map((kind) => {
    const { size, color } = FALL[kind], mesh = new T.InstancedMesh(new T.BoxGeometry(...size), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false }), DROPS);
    mesh.name = 'Fall ' + kind; mesh.frustumCulled = false; mesh.visible = false;
    group.add(mesh);
    return [kind, mesh] as const;
  }));
  let now: TelescopeFacts['outside']['fall'] = null;
  const pose = (seconds: number) => {
    if (!now) return;
    const { fall, drift } = FALL[now.kind], mesh = kinds[now.kind]!;
    for (let i = 0; i < mesh.count; i++) {
      const v = 0.8 + 0.4 * chance(i, 4);
      mesh.setMatrixAt(i, m.makeTranslation(OPENING.x - BOX.wide / 2 + cycle(chance(i, 1) * BOX.wide + seconds * drift * v, BOX.wide), cycle(chance(i, 2) * BOX.tall - seconds * fall * v, BOX.tall), -depth - 0.8 - chance(i, 3) * BOX.deep));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return {
    group, pose,
    read(next: TelescopeFacts['outside']['fall'], seconds: number) {
      now = next;
      for (const [kind, mesh] of Object.entries(kinds)) { mesh.visible = next?.kind === kind; mesh.count = next ? Math.max(1, Math.round(DROPS * Math.min(1, next.strength))) : 0; }
      pose(seconds);
    },
  };
}
