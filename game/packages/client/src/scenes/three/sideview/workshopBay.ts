/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/ANIMATION.md §18 */
import * as T from 'three';
import type { WorkshopFacts } from '../../../interior/workshop';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import { lamp } from './machines';
import type { Matter } from './matter';
import { dice } from './rounds';
import type { Stage } from './stage';
import { glide } from './standby';
import { armOf, armPost } from './workshopArm';
import { Pieces, shellPlate, shine, siliconBoard, tone } from './workshopLooks';
import { ARM, BINS, careAt, CONSOLE, COUCH, couchesAt, HOME, HOOD, lapOf, PIECES, PLATE } from './workshopPlan';

type Couches = WorkshopFacts['couches'];
/** Height of the lower edge of the hood on its rails, and where the pad starts. */
const RAIL = COUCH.top - 0.03, PAD = 0.12;

/** A couch, its console, its rails, its two boxes and the petals over it. The furniture is the same at every level. */
export function couch(k: Kit, x: number, i: number, { job }: Couches[number], height: number) {
  const { z, top, half, deep, rails } = COUCH, n = i + 1;
  k.part('couch ' + n, () => {
    k.box('machine', tone.carbon, [x, 0.34, z], [1.5, 0.68, 0.5], { bevel: 0.06 });
    k.box('panel', tone.pearl, [x, top - PAD - 0.09, z], [2 * half + 0.06, 0.18, 2 * deep - 0.02], { bevel: 0.04 });
    // The rails go on to the right, where the hood waits.
    for (const s of [-1, 1]) k.rod('steel', tone.brass, [x - half - 0.06, RAIL - 0.05, z + s * HOOD.half], [x + rails, RAIL - 0.05, z + s * HOOD.half], 0.022, 0.022, 12);
    for (const at of [1.3, rails - 0.06]) { for (const s of [-1, 1]) k.rod('paint', tone.carbon, [x + at, 0, z + s * HOOD.half], [x + at, RAIL - 0.06, z + s * HOOD.half], 0.03, 0.025, 10); k.box('paint', tone.carbon, [x + at, 0.2, z], [0.05, 0.05, 2 * HOOD.half]); }
    for (const s of [-1, 1]) for (const at of [-half + 0.05, half - 0.05]) k.box('steel', tone.brass, [x + at, RAIL - 0.06, z + s * (HOOD.half - 0.03)], [0.06, 0.04, 0.07], { bevel: 0.006 });
  });
  k.part('bedding', () => { k.box('cloth', 0xdfe6e6, [x, top - PAD / 2, z], [2 * half - 0.04, PAD, 2 * deep - 0.06], { bevel: 0.04 }); k.box('cloth', 0xf0eadc, [x - half + 0.24, top + 0.045, z], [0.34, 0.09, 0.5], { bevel: 0.04 }); });
  k.part('console couch ' + n, () => {
    const { top: h, depth: d } = CONSOLE, c = x - 0.28;
    k.box('machine', 0x46565a, [c, (h - 0.05) / 2, CONSOLE.z - 0.02], [2.3, h - 0.05, d - 0.08]); k.box('paint', tone.carbon, [c, h - 0.025, CONSOLE.z], [2.44, 0.05, d]);
    for (const s of [-0.9, 0.9]) k.box('steel', tone.brass, [c + s, 0.5, CONSOLE.z + d / 2 - 0.055], [0.3, 0.5, 0.012], { bevel: 0 });
  });
  armPost(k, 'arm post ' + n, x, ARM);
  // New parts stand in rows in a rack; what is taken apart lies in two sorted boxes.
  BINS.x.forEach((dx, side) => k.part('sorted box', () => {
    const { width: w, depth: d, floor, rim } = BINS, at = x + dx, colour = job === 'apart' ? tone.ochre : side ? tone.mint : tone.pearl;
    for (const s of [-1, 1]) { for (const e of [-1, 1]) k.rod('paint', tone.carbon, [at + s * (w / 2 - 0.05), 0, BINS.z + e * (d / 2 - 0.05)], [at + s * (w / 2 - 0.05), floor - 0.03, BINS.z + e * (d / 2 - 0.05)], 0.02, 0.02, 8); k.box('paint', colour, [at + s * (w / 2 - 0.012), (floor + rim) / 2, BINS.z], [0.024, rim - floor, d]); k.box('paint', colour, [at, (floor + rim) / 2, BINS.z + s * (d / 2 - 0.012)], [w - 0.05, rim - floor, 0.024]); }
    k.box('paint', tone.carbon, [at, floor - 0.015, BINS.z], [w, 0.03, d]);
    // Its good on the front: a pearl plate or a dark board.
    k.at([at, (floor + rim) / 2, BINS.z + d / 2 + 0.002], 0, (a) => (side ? a.box('paint', 0x17544a, [0, 0, 0.006], [0.2, 0.12, 0.012], { bevel: 0 }) : a.box('panel', 0xf2efe8, [0, 0, 0.006], [0.26, 0.16, 0.012], { bevel: 0 })));
    if (job) for (let j = 0; j < 4; j++) k.at([at + (j % 2 ? 0.05 : -0.05), floor + 0.002 + j * 0.036, BINS.z + (j % 3 ? 0.03 : -0.03)], 0, side ? siliconBoard : shellPlate);
  }));
  // The four pearl petals of the roof, half open over the couch.
  k.part('petals ' + n, () => {
    k.rod('steel', tone.brass, [x - 1.9, 4.95, z], [x + 1.9, 4.95, z], 0.05, 0.05, 14);
    for (const s of [-1.6, 1.6]) k.rod('steel', 0x6d777b, [x + s, 5, z], [x + s, height - 0.3, z], 0.025, 0.025, 8);
    for (const [at, tilt] of [[-1.35, 0.42], [-0.46, 0.2], [0.46, -0.2], [1.35, -0.42]] as const) { k.box('panel', tone.pearl, [x + at, 4.62 - Math.abs(at) * 0.14, z], [0.84, 0.05, 1.5], { rot: [0, 0, tilt], bevel: 0.02 }); k.rod('steel', tone.brass, [x + at, 4.68 - Math.abs(at) * 0.14, z], [x + at, 4.93, z], 0.018, 0.018, 8); }
  });
}

/** The light of a couch: a strip along the pad and one under the petals. Out when nothing is done there. */
export const couchLight = (k: Kit, x: number, on: number) => {
  const { z, top, half, deep } = COUCH;
  k.box('lamp', shine(tone.ice, 3.2 * on), [x, top - PAD - 0.09, z + deep - 0.003], [2 * half - 0.1, 0.05, 0.012], { bevel: 0 });
  lamp(k, tone.ice, 5 * on, [x, 4.37, z], [1.5, 0.03, 0.16]);
};

/** Somebody at rest on their back, the head on the pillow, to the left. They keep still: only the pieces move. */
function atRest(stage: Stage, root: T.Group, x: number, seed: number) {
  const person = stage.wardrobe.person('forged', seed, { people: 'forged', age: 'actives', dress: 'frame', seed }), hold = new T.Group();
  hold.name = 'Sleeper';
  hold.matrix.makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(-1, 0, 0), new T.Vector3(0, 1, 0));
  hold.quaternion.setFromRotationMatrix(hold.matrix);
  hold.position.set(x + 0.88 * person.tall, COUCH.top + 0.135, COUCH.z);
  hold.add(person.root); root.add(hold);
  person.pose('sleep', 0, 0, { x: 0, y: 0, z: 0, yaw: 0 });
}
export function hoodKit(k: Kit) {
  const { length: l, half: r, high: h } = HOOD, N = 10, at = (i: number) => { const a = (i * Math.PI) / N; const square = (u: number) => Math.sign(u) * Math.abs(u) ** 0.6; return [r * square(Math.cos(a)), h * square(Math.sin(a))] as const; };
  for (let i = 0; i < N; i++) { const [z0, y0] = at(i), [z1, y1] = at(i + 1), rot = -Math.atan2(y1 - y0, z1 - z0); k.box('panel', tone.pearl, [0, (y0 + y1) / 2, (z0 + z1) / 2], [l, 0.022, Math.hypot(z1 - z0, y1 - y0) + 0.004], { rot: [rot, 0, 0], bevel: 0 }); }
  for (const s of [-0.98, -0.33, 0.33, 0.98]) for (let i = 0; i < N; i++) { const [z0, y0] = at(i), [z1, y1] = at(i + 1); k.rod('steel', tone.brass, [s, y0 * 1.02, z0 * 1.02], [s, y1 * 1.02, z1 * 1.02], 0.016, 0.016, 6); }
}

/** The bodies, their pieces, the arms and the hoods: one clock for each couch. */
export function* bay(stage: Stage, root: T.Group, heard: Chorus, level: number, couches: Couches, seed: string, on: number) {
  const { matter: m } = stage, X = couchesAt(level), roll = dice(seed + '|couch');
  const arms = X.map((x, i) => armOf(m, root, x, ARM, on, 'Care arm ' + (i + 1)));
  const hoods = X.map((x) => { const k = new Kit(); k.part('hood', () => hoodKit(k)); const o = m.mesh(k, 'Hood'); o.position.set(x + HOOD.parked, RAIL, COUCH.z); root.add(o); return o; });
  yield;
  const lights = X.map((x, i) => { const k = new Kit(); k.part('couch light', () => couchLight(k, x, on)); const o = m.mesh(k, 'Light couch ' + (i + 1)); root.add(o); return o; });
  for (const [i, x] of X.entries()) if (couches[i]!.job) { atRest(stage, root, x, Math.floor(roll() * 40)); yield; }
  const steel = PIECES.flatMap((p, i) => (p.good === 'steel' ? [i] : [])), silicon = PIECES.flatMap((p, i) => (p.good === 'silicon' ? [i] : []));
  const plates = new Pieces(m, root, 'Plates', steel.length * X.length, shellPlate), boards = new Pieces(m, root, 'Boards', silicon.length * X.length, siliconBoard);
  // Each couch is somewhere else in its lap, and past the hood: the first picture shows its job.
  const clocks = X.map((_, i) => { const job = couches[i]!.job; return job ? 9 + (lapOf(job) - 12) * (0.3 + 0.4 * roll()) : 0; }), speeds = X.map(() => 0);
  let first = true;
  const pose = (dt: number, paces: readonly number[], direct = false) => {
    const now = X.map((x, i) => {
      const { job } = couches[i]!, goal = job ? paces[i]! : 0;
      speeds[i] = first || direct ? goal : glide(speeds[i]!, goal, dt);
      clocks[i]! += dt * speeds[i]!;
      const care = job ? careAt(job, clocks[i]!) : undefined, tip = care?.tip ?? HOME, id = 'couch ' + i, held = !!care?.pieces.includes('held');
      arms[i]!(tip);
      hoods[i]!.position.x = x + HOOD.parked * (1 - (care?.hood ?? 0));
      const speed = Math.hypot(heard.speed(id + ' x', tip[0]), heard.speed(id + ' y', tip[1]), heard.speed(id + ' z', tip[2]));
      heard.motor(id + ' arm', 'room/servo', [x + tip[0], tip[1], tip[2]], speed, 1.2, 0.26);
      const cover = care?.hood ?? 0;
      heard.motor(id + ' hood', 'room/servo', [hoods[i]!.position.x, RAIL, COUCH.z], heard.speed(id + ' hood', cover), 0.4, 0.24);
      if (heard.passes(id + ' shut', cover, 1)) heard.strike('hood', [x, RAIL, COUCH.z], 0.4);
      // A piece touches the shell as softly as a hand on a table.
      if (heard.passes(id + ' takes', Number(held), 0.5)) heard.strike('coupling', [x + tip[0], tip[1], tip[2]], 0.22);
      if (heard.passes(id + ' lays', 1 - Number(held), 0.5)) heard.strike(job === 'apart' ? 'bin' : 'clip', [x + tip[0], tip[1], tip[2]], 0.24);
      return care;
    });
    const lay = (which: readonly number[]) => (q: number, p: T.Vector3) => {
      const c = Math.floor(q / which.length), i = which[q % which.length]!, piece = PIECES[i]!, care = now[c], state = care?.pieces[i];
      if (state === 'held') p.set(X[c]! + care!.tip[0], care!.tip[1] - PLATE.thick - 0.002, care!.tip[2]); else p.set(X[c]! + piece.x, piece.y, COUCH.z + piece.z);
      return state === 'on' || state === 'held';
    };
    plates.set(lay(steel)); boards.set(lay(silicon));
    first = false;
  };
  /** Which couches are lit: those where something goes on. */
  const light = (going: readonly boolean[]) => lights.reduce((changed, o, i) => { const was = o.visible; o.visible = !!on && going[i]!; return changed || was !== o.visible; }, false);
  return { pose, light };
}
