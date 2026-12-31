/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 | docs/ANIMATION.md §34 | docs/AUDIO_PLAN.md §13 */
/** The machines of a site that move: the tower crane, the digger and the mixer. Their own clock
 * stops with the works, so each of them stays where the stop has found it. */
import * as T from 'three';
import type { SiteStage } from '../../../interior/site';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import { hue, lamp, shadeless } from './machines';
import type { Matter } from './matter';
import { cage } from './siteGround';
import { DECK, DIG, YARD, type Block, type SitePlan } from './sitePlan';
import { swing } from './storeCrew';

const YELLOW = 0xd59a1f, DARK = 0x23282d;
/** Everything that follows the clock of the works, in seconds of work. */
export type Moving = (work: number, dt: number) => void;

/** One square lattice between two points, along x or upright. */
function lattice(k: Kit, colour: number, from: number, to: number, wide: number, at: (u: number, a: number, b: number) => [number, number, number]) {
  const n = Math.max(1, Math.round(Math.abs(to - from) / (wide * 1.1))), step = (to - from) / n, h = wide / 2;
  for (const a of [-h, h]) for (const b of [-h, h]) k.rod('paint', colour, at(from, a, b), at(to, a, b), 0.05, 0.05, 6, false);
  for (let i = 0; i < n; i++) for (const s of [-h, h]) {
    const u = from + i * step, v = u + step, flip = i % 2 ? 1 : -1;
    k.rod('paint', colour, at(u, flip * h, s), at(v, -flip * h, s), 0.026, 0.026, 5, false);
    k.rod('paint', colour, at(u, s, flip * h), at(v, s, -flip * h), 0.026, 0.026, 5, false);
    k.rod('paint', colour, at(u, -h, s), at(u, h, s), 0.022, 0.022, 5, false);
    k.rod('paint', colour, at(u, s, -h), at(u, s, h), 0.022, 0.022, 5, false);
  }
}
const COLOURS = [0xd59a1f, 0xc9581c, 0xb8bcb4, 0x2f6f8c] as const;

/** Mast, jib, cabin and counterweight. They never move: the load travels along the building. */
export function craneMast(k: Kit, { crane: { mast, way, high, tip }, look }: SitePlan) {
  const z = YARD.crane, colour = COLOURS[look.row.length % COLOURS.length]!, back = mast - way * 4.2;
  k.part('crane mast', () => {
    k.box('concrete', 0x9a948a, [mast, 0.16, z], [1.36, 0.36, 1.3], { bevel: 0.04 });
    lattice(k, colour, 0.34, high, 0.95, (u, a, b) => [mast + a, u, z + b]);
    k.box('paint', colour, [mast, high + 0.32, z], [1.15, 0.5, 1.1]);
    lattice(k, colour, mast + way * 0.5, tip, 0.7, (u, a, b) => [u, high + 1 + a, z + b]);
    lattice(k, colour, mast - way * 0.5, back, 0.6, (u, a, b) => [u, high + 0.9 + a, z + b]);
    k.box('concrete', 0x8a857c, [back, high + 0.2, z], [1.1, 1.5, 0.9], { bevel: 0.04 });
    // Head of the mast and its stays.
    k.rod('paint', colour, [mast, high + 0.5, z], [mast, high + 2.9, z], 0.09, 0.05, 8);
    k.rod('steel', DARK, [mast, high + 2.85, z], [mast + way * Math.abs(tip - mast) * 0.72, high + 1.38, z], 0.022, 0.022, 5, false);
    k.rod('steel', DARK, [mast, high + 2.85, z], [back, high + 1.2, z], 0.022, 0.022, 5, false);
    // Cabin under the jib.
    k.box('paint', 0xe6e0d0, [mast + way * 1.02, high - 0.62, z + 0.05], [0.95, 1.25, 1], { bevel: 0.05 });
    k.box('shade', 0x31454f, [mast + way * 1.02, high - 0.5, z + 0.565], [0.74, 0.66, 0.03], { bevel: 0 });
    k.box('shade', 0x31454f, [mast + way * 1.51, high - 0.5, z + 0.05], [0.03, 0.66, 0.74], { bevel: 0 });
    lamp(k, 0xff4a2a, 6, [mast, high + 2.98, z], [0.14, 0.12, 0.14], 'beacon');
    lamp(k, 0xff4a2a, 5, [tip, high + 1.42, z], [0.12, 0.1, 0.12], 'beacon');
  });
}
/** What the hook carries at each stage: reinforcement, beams, then a panel. */
function freight(stage: SiteStage) {
  const k = new Kit();
  let high = 0.5;
  k.part('load', () => {
    if (stage === 'grounds') { cage(k, 0, 0.1, 0, 2.3, 0.5, 0.6); high = 0.72; }
    else if (stage === 'structure') { for (const z of [-0.2, 0.2]) { k.box('paint', 0x9c4a35, [0, 0.26, z], [3.6, 0.3, 0.03], { bevel: 0 }); for (const y of [0.1, 0.42]) k.box('paint', 0x9c4a35, [0, y, z], [3.6, 0.03, 0.26], { bevel: 0 }); } high = 0.44; }
    else { k.box('panel', 0xd8d3c4, [0, 1.02, 0], [2.6, 1.8, 0.12], { bevel: 0.02 }); for (const x of [-1.1, 1.1]) k.box('steel', hue.steel, [x, 1.02, 0.02], [0.08, 1.84, 0.2]); high = 1.95; }
  });
  const ring = high + 1.05;
  k.part('sling', () => {
    const s = stage === 'structure' ? 1.1 : 0.8;
    for (const x of [-s, s]) k.rod('steel', 0x2c3033, [x, high - 0.02, 0], [0, ring - 0.09, 0], 0.014, 0.014, 5, false);
    k.add('steel', 0x9a9fa3, new T.TorusGeometry(0.09, 0.018, 6, 16).translate(0, ring - 0.05, 0));
  });
  return { kit: k, top: ring - 0.02 };
}
/** Seconds for one load there and one back: the higher the jib, the longer the winch turns. */
const lapOf = (high: number) => 40 + high * 9;
export function* towerCrane(m: Matter, root: T.Group, heard: Chorus, plan: SitePlan, stage: SiteStage): Generator<void, Moving> {
  const { crane: { high, pick, place } } = plan, z = YARD.crane, t = new Kit(), h = new Kit(), r = new Kit(), { kit, top } = freight(stage);
  t.box('machine', 0x5e666c, [0, high + 0.42, 0], [1.1, 0.22, 0.9]);
  t.rod('steel', 0x3b4045, [-0.3, high + 0.24, 0], [0.3, high + 0.24, 0], 0.14, 0.14, 12);
  h.box('paint', YELLOW, [0, 0.42, 0], [0.46, 0.36, 0.3]);
  h.part('hook', () => { h.rod('steel', 0x9a9fa3, [0, 0.07, 0], [0, 0.26, 0], 0.04, 0.04, 8); h.add('steel', 0x9a9fa3, new T.TorusGeometry(0.07, 0.022, 7, 16, 4.6).rotateZ(-3.4).rotateY(Math.PI / 2)); });
  for (const x of [-0.16, 0.16]) r.rod('steel', 0x2c3033, [x, 0, 0], [x, 1, 0], 0.014, 0.014, 5, false);
  const trolley = shadeless(m.mesh(t, 'Crane trolley')), hook = shadeless(m.mesh(h, 'Crane hook')), ropes = shadeless(m.mesh(r, 'Crane ropes')), load = m.mesh(kit, 'Crane load');
  root.add(trolley, hook, ropes, load);
  yield;
  const up = high - 1.5, lap = lapOf(high);
  return (work) => {
    const s = swing(work, lap), [a, b] = s.back ? [place, pick] : [pick, place], x = a + (b - a) * s.way, floor = top + DECK, y = up + (floor - up) * s.down;
    trolley.position.set(x, 0, z);
    hook.position.set(x + s.sway, y, z);
    ropes.position.set(x + s.sway * 0.5, y + 0.58, z); ropes.scale.y = Math.max(0.1, high + 0.3 - y - 0.58);
    load.position.set(s.held ? x + s.sway : s.before ? a : b, s.held ? y - top : DECK, z);
    const at = [x, y, z] as const, above = [x, high, z] as const;
    heard.motor('crane', 'room/crane', above, heard.speed('crane', x), 1.4, 0.6);
    heard.motor('hoist', 'room/hoist', above, heard.speed('hoist', y), 0.8, 0.5);
    if (heard.passes('hook', s.held ? 1 : 0, 1)) heard.strike('hook', at);
    if (heard.passes('rest', s.held ? s.down : 0, 1) && s.way === 1) heard.strike('rest', at);
    if (heard.passes('release', s.held ? 0 : 1, 1)) heard.strike('release', at);
  };
}

const PIVOT = { x: 0.62, y: 1.02 } as const, BOOM = 2.35, STICK = 1.65, SCOOP = 32;
const soft = (u: number, a: number, b: number) => T.MathUtils.smootherstep(u, a, b);
/** Where the hinge of the bucket is through one scoop: bearing, reach and height, and what it holds. */
export function scoop(work: number) {
  const u = (((work % SCOOP) + SCOOP) % SCOOP) / SCOOP, dig = soft(u, 0.02, 0.12) * (1 - soft(u, 0.2, 0.3)), over = soft(u, 0.3, 0.52) * (1 - soft(u, 0.68, 0.92)), dump = soft(u, 0.55, 0.62) * (1 - soft(u, 0.64, 0.72));
  // The arm folds in while it swings: nothing stands within that circle.
  const folded = Math.sin(Math.PI * over);
  return { yaw: Math.PI * over, reach: 2.75 + 0.25 * soft(u, 0.12, 0.2) * -1 * (1 - over) - 0.95 * folded, y: 1.75 - 2.1 * dig + 0.35 * folded, curl: 0.9 * soft(u, 0.12, 0.22) * (1 - dump * 1.6) * (1 - soft(u, 0.72, 0.95)), earth: soft(u, 0.14, 0.2) * (1 - soft(u, 0.57, 0.62)) };
}
/** A digger guided from the ground. Its arm turns over the back of its own stretch. */
export function digger(m: Matter, root: T.Group, heard: Chorus, x: number, colour: number): Moving {
  const under = new Kit();
  under.part('tracks', () => {
    for (const s of [-0.62, 0.62]) {
      under.box('rubber', 0x24272a, [0, 0.36, s], [2.1, 0.62, 0.36], { bevel: 0.14 });
      for (let i = -4; i <= 4; i++) under.box('steel', 0x3a3f44, [i * 0.23, 0.36, s], [0.1, 0.68, 0.4], { bevel: 0.02 });
      for (const w of [-0.78, 0.78]) under.rod('steel', 0x5b6267, [w, 0.36, s - 0.2], [w, 0.36, s + 0.2], 0.21, 0.21, 14);
    }
    under.box('steel', DARK, [0, 0.6, 0], [1.2, 0.26, 0.9]);
  });
  const house = new Kit();
  house.box('paint', colour, [-0.25, 1.08, 0], [1.7, 0.62, 1.4], { bevel: 0.08 });
  house.box('machine', DARK, [-0.98, 1.06, 0], [0.34, 0.74, 1.4], { bevel: 0.08 });
  house.rod('steel', DARK, [0, 0.72, 0], [0, 0.8, 0], 0.5, 0.5, 20);
  // No cabin: a guided machine carries its lamps and its eyes on a short post.
  house.box('paint', 0x2b3036, [-0.1, 1.52, -0.42], [0.8, 0.28, 0.46]);
  house.rod('steel', hue.steel, [-0.1, 1.66, -0.42], [-0.1, 1.98, -0.42], 0.03, 0.03, 8);
  house.box('shade', 0x1b2228, [-0.02, 2.04, -0.42], [0.3, 0.16, 0.34]);
  lamp(house, 0x8fe6ff, 3, [0.14, 2.04, -0.42], [0.02, 0.06, 0.2]);
  lamp(house, hue.warm, 5, [0.61, 1.22, 0.5], [0.03, 0.1, 0.24]);
  house.rod('steel', hue.steel, [PIVOT.x, PIVOT.y, -0.2], [PIVOT.x, PIVOT.y, 0.2], 0.09, 0.09, 12);
  const boom = new Kit(), stick = new Kit(), bucket = new Kit(), earth = new Kit();
  boom.box('paint', colour, [BOOM * 0.27, 0.06, 0], [BOOM * 0.58, 0.28, 0.22], { rot: [0, 0, 0.12], bevel: 0.04 });
  boom.box('paint', colour, [BOOM * 0.75, 0.08, 0], [BOOM * 0.54, 0.22, 0.2], { rot: [0, 0, -0.14], bevel: 0.04 });
  boom.rod('steel', 0xaeb4b8, [0.25, -0.12, 0.14], [BOOM * 0.55, -0.02, 0.14], 0.04, 0.03, 8);
  stick.box('paint', colour, [STICK / 2 - 0.05, 0, 0], [STICK + 0.1, 0.18, 0.16], { bevel: 0.03 });
  stick.rod('steel', 0xaeb4b8, [0.1, 0.15, 0], [STICK * 0.7, 0.13, 0], 0.035, 0.025, 8);
  // An open bucket: back, floor, two cheeks and its teeth.
  bucket.box('steel', 0x4a5056, [0.02, -0.3, 0], [0.06, 0.56, 0.62]);
  bucket.box('steel', 0x4a5056, [-0.24, -0.55, 0], [0.54, 0.06, 0.62]);
  for (const s of [-0.3, 0.3]) bucket.box('steel', 0x545b61, [-0.22, -0.33, s], [0.5, 0.44, 0.04]);
  for (const s of [-0.24, -0.08, 0.08, 0.24]) bucket.box('steel', 0x8b9297, [-0.54, -0.55, s], [0.14, 0.04, 0.07]);
  earth.add('rubber', 0x5d4430, new T.IcosahedronGeometry(0.27, 1).scale(0.9, 0.7, 0.95).translate(-0.24, -0.34, 0));
  const base = m.mesh(under, 'Digger'), body = m.mesh(house, 'Digger'), arm = m.mesh(boom, 'Digger'), fore = m.mesh(stick, 'Digger'), hand = m.mesh(bucket, 'Digger'), held = m.mesh(earth, 'Digger'), all = new T.Group();
  all.name = 'Digger'; all.position.set(x, 0, DIG.z);
  arm.position.set(PIVOT.x, PIVOT.y, 0); fore.position.set(BOOM, 0, 0); hand.position.set(STICK, 0, 0);
  hand.add(held); fore.add(hand); arm.add(fore); body.add(arm); all.add(base, body); root.add(all);
  return (work) => {
    const p = scoop(work), dx = p.reach - PIVOT.x, dy = p.y - PIVOT.y, far = Math.min(BOOM + STICK - 0.02, Math.hypot(dx, dy));
    const lift = Math.atan2(dy, dx) + Math.acos((BOOM * BOOM + far * far - STICK * STICK) / (2 * BOOM * far)), bend = Math.acos((BOOM * BOOM + STICK * STICK - far * far) / (2 * BOOM * STICK)) - Math.PI;
    body.rotation.y = p.yaw;
    arm.rotation.z = lift; fore.rotation.z = bend; hand.rotation.z = -lift - bend + p.curl - 0.2;
    held.scale.setScalar(Math.max(0.02, p.earth));
    const at = [x, 1, DIG.z] as const;
    heard.motor('digger', 'room/forks', at, heard.speed('digger', p.yaw + p.reach + p.y), 0.7, 0.55);
  };
}
/** The mixer on its trailer. The drum turns as long as people work. */
export function mixer(m: Matter, root: T.Group, heard: Chorus, x: number, colour: number): Moving {
  const drum = new Kit(), z = DIG.z - 0.5;
  drum.rod('paint', colour, [-1.05, 0, 0], [-0.3, 0, 0], 0.4, 0.78, 20);
  drum.rod('paint', 0xe4ded0, [-0.3, 0, 0], [0.45, 0, 0], 0.78, 0.78, 20);
  drum.rod('paint', colour, [0.45, 0, 0], [1.25, 0, 0], 0.78, 0.36, 20);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; drum.box('steel', DARK, [0.05, 0.79 * Math.cos(a), 0.79 * Math.sin(a)], [0.72, 0.03, 0.1], { rot: [a, 0, 0], bevel: 0 }); }
  const turning = m.mesh(drum, 'Mixer drum');
  turning.position.set(x, 1.72, z); turning.rotation.order = 'ZXY'; turning.rotation.z = 0.2; root.add(turning);
  let turned = 0;
  return (_, dt) => {
    turned += dt * 0.9;
    turning.rotation.x = turned % (Math.PI * 2);
    heard.motor('mixer', 'room/crane', [x, 1.7, z], heard.speed('mixer', turned), 0.9, 0.4);
  };
}
/** What stands still of the mixer. */
export function mixerFrame(k: Kit, x: number, colour: number) {
  const z = DIG.z - 0.5;
  k.box('steel', DARK, [x, 0.62, z], [3, 0.16, 1.1]);
  for (const s of [-0.95, 0.95]) for (const w of [-0.62, 0.62]) k.rod('rubber', 0x1e2022, [x + s, 0.36, z + w - 0.12], [x + s, 0.36, z + w + 0.12], 0.36, 0.36, 18);
  k.box('steel', hue.steel, [x - 1.28, 1.08, z], [0.12, 0.8, 0.7]); k.box('steel', hue.steel, [x + 1.38, 1.25, z], [0.12, 1.1, 0.6]);
  k.box('paint', colour, [x + 1.62, 1.02, z + 0.1], [0.36, 0.6, 0.8]);
  k.box('steel', 0x7c8489, [x - 1.75, 0.92, z], [0.7, 0.05, 0.4], { rot: [0, 0, 0.5] });
}
/** Middle of the machine on its stretch. */
export const diggerAt = (b: Block) => b.from + DIG.digger;
