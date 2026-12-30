/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 */
import * as T from 'three';
import type { ClinicFacts, Patient } from '../../../interior/clinic';
import { patientRole } from './clinicCrew';
import { AIR, ANALYSTS, BAY, BED, bedsAt, DOME, FOOT, ROVER, TOWER } from './clinicPlan';
import { shine, tone } from './clinicShell';
import { Kit, type V3 } from './kit';
import { hue, lamp, screen } from './machines';
import type { Matter } from './matter';
import type { Stage } from './stage';

/** Blankets of the ward, one colour for each bed. */
const WOOL = [0x8fb8a8, 0xc48a6c, 0xa9b7c4, 0xc9b17c] as const;
const HEAD = BED.half + 0.05;

/** A bed with its boards, its lamp, its small screen and the desk at its foot. A closed one has a
 * bare mattress, a folded blanket and no light: its lamps are drawn out. */
export function bed(k: Kit, x: number, i: number, open: boolean, used: boolean, on: number) {
  const { z, top, half, deep } = BED, lit = open ? on : 0, wool = WOOL[i]!;
  k.part('bed ' + (i + 1), () => {
    k.box('panel', tone.pearl, [x, top - 0.2, z], [2 * half, 0.14, 2 * deep], { bevel: 0.05 }); k.box('machine', tone.slate, [x, 0.24, z], [1.3, 0.3, 0.56], { bevel: 0.06 }); k.box('machine', tone.carbon, [x, 0.05, z], [1.5, 0.1, 0.7]);
    k.box('panel', tone.pearl, [x - HEAD, 0.68, z], [0.08, 0.96, 2 * deep + 0.06], { bevel: 0.035 }); k.box('steel', tone.brass, [x - HEAD, 1.18, z], [0.09, 0.03, 2 * deep + 0.07], { bevel: 0.008 });
  });
  k.part('bedding', () => { k.box('cloth', open ? tone.linen : 0xb9b5aa, [x, top - 0.065, z], [2 * half - 0.06, 0.13, 2 * deep - 0.06], { bevel: 0.045 }); if (open) k.box('cloth', 0xf3efe4, [x - half + 0.26, top + 0.045, z], [0.36, 0.1, 0.56], { bevel: 0.045 }); });
  // Whoever lies there has their own blanket: an empty bed keeps it folded at its foot.
  if (!used) k.part('blanket', () => { for (const s of [0, 1]) k.box('cloth', wool, [x + half - 0.36, top + 0.035 + s * 0.065, z], [0.44 - s * 0.04, 0.065, 0.66], { bevel: 0.028 }); });
  k.part('bed head ' + (i + 1), () => {
    const at = x - half + 0.1, back = z - deep - 0.34;
    k.rod('steel', tone.brass, [at, 0.03, back], [at, 2.05, back], 0.025, 0.025, 12); k.rod('machine', tone.carbon, [at, 0, back], [at, 0.03, back], 0.2, 0.18, 22);
    k.rod('panel', tone.pearl, [at, 2.02, back], [at, 2.22, back], 0.2, 0.08, 22, false); k.rod('lamp', shine(hue.warm, 5 * lit), [at, 2.03, back], [at, 2.06, back], 0.15, 0.15, 20);
    k.box('panel', tone.pearl, [at + 0.62, 1.42, back - 0.05], [0.62, 0.42, 0.05]); screen(k, tone.mint, 0.8 * lit, [at + 0.62, 1.42, back + 0.02], 0.5, 0.3, i + 5); k.rod('steel', tone.brass, [at, 1.42, back - 0.04], [at + 0.32, 1.42, back - 0.04], 0.016, 0.016, 8);
  });
  k.part('foot desk ' + (i + 1), () => { const at = x + FOOT.dx; k.box('panel', tone.pearl, [at, (FOOT.top - 0.04) / 2, z], [FOOT.width - 0.06, FOOT.top - 0.04, FOOT.deep - 0.1], { bevel: 0.04 }); k.box('concrete', 0x9a7452, [at, FOOT.top - 0.02, z], [FOOT.width, 0.04, FOOT.deep], { bevel: 0.012 }); });
}
/** An arch over a bed: a pearl vault and its two brass ribs. */
function arch(k: Kit, x: number, r: number) {
  const z = BED.z - 1.35, rise = 3.3;
  const at = (i: number, dz: number): V3 => { const a = (i / 14) * Math.PI; return [x - Math.cos(a) * r, 0.9 + Math.sin(a) * rise, z + dz]; };
  for (const dz of [-0.32, 0.32]) { k.hose('steel', tone.brass, Array.from({ length: 15 }, (_, i) => at(i, dz)), 0.045, 42, 8); for (const s of [0, 14]) { const [ax, , az] = at(s, dz); k.rod('steel', tone.brass, [ax, 0, az], [ax, 0.9, az], 0.045, 0.045, 8); } }
  for (let i = 0; i < 14; i++) { const [ax, ay] = at(i, 0), [bx, by] = at(i + 1, 0); k.box('panel', i % 2 ? tone.pearl : tone.warm, [(ax + bx) / 2, (ay + by) / 2, z], [Math.hypot(bx - ax, by - ay) - 0.02, 0.05, 0.54], { rot: [0, 0, Math.atan2(by - ay, bx - ax)], bevel: 0.012 }); }
}
/** The two beds that every clinic has, under their arches, and the three canisters of the way out. */
export function ward(k: Kit, on: number) {
  bedsAt(1).forEach((x, i) => k.part('arch ' + (i + 1), () => arch(k, x, 1.55)));
  k.part('oxygen canisters', () => {
    [0, 1, 2].forEach((i) => {
      const x = 26.24 + i * 0.56, z = -10.3;
      k.rod('panel', tone.pearl, [x, 0.12, z], [x, 1.7, z], 0.22, 0.22, 24); k.add('panel', tone.pearl, new T.SphereGeometry(0.22, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(x, 1.7, z)); k.rod('paint', tone.mint, [x, 1.2, z], [x, 1.36, z], 0.225, 0.225, 24);
      k.rod('machine', tone.carbon, [x, 0, z], [x, 0.12, z], 0.24, 0.24, 24); k.rod('steel', tone.brass, [x, 1.84, z], [x, 2.02, z], 0.03, 0.03, 10);
    });
    k.rod('steel', tone.brass, [26.1, 2.03, -10.3], [27.5, 2.03, -10.3], 0.035, 0.035, 12); k.box('gauge', shine(tone.mint, 1.6 * on), [26.8, 0.75, -10.075], [0.12, 0.3, 0.012], { bevel: 0 });
  });
}
/** A point of the shell. `turn` goes round the back from left to right, `up` from the ring to the top. */
const shell = (turn: number, up: number, grow = 0): V3 => [DOME.x + (DOME.rx + grow) * Math.cos(up) * Math.sin(turn), 0.16 + (DOME.ry + grow) * Math.sin(up), DOME.z - (DOME.rz + grow) * Math.cos(up) * Math.cos(turn)];
/** Half a dome of glass on its brass ring, open to the hall, and its air column. */
export function dome(k: Kit, on: number, ceiling: number) {
  const ribs = 8, turns = Array.from({ length: ribs + 1 }, (_, i) => (i / ribs - 0.5) * Math.PI), rows = 7, ups = Array.from({ length: rows + 1 }, (_, j) => (j / rows) * (Math.PI / 2));
  k.part('recovery dome', () => {
    turns.forEach((t, i) => k.hose('steel', i % ribs ? tone.brass : tone.pearl, ups.map((u) => shell(t, u)), i % ribs ? 0.035 : 0.075, 18, 8));
    for (const u of [0, ups[3]!]) k.hose('steel', tone.brass, Array.from({ length: 19 }, (_, i) => shell((i / 18 - 0.5) * Math.PI, u)), u ? 0.03 : 0.08, 42, 8);
    for (let i = 0; i < ribs; i++) for (let j = 0; j < rows; j++) {
      const [a, b, c, d] = [shell(turns[i]!, ups[j]!), shell(turns[i + 1]!, ups[j]!), shell(turns[i + 1]!, ups[j + 1]!), shell(turns[i]!, ups[j + 1]!)], g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals();
      k.add('glass', 0xd4ebe6, g);
    }
    const top = DOME.ry + 0.16;
    k.rod('panel', tone.pearl, [DOME.x, top - 0.06, DOME.z], [DOME.x, top + 0.2, DOME.z], 0.5, 0.36, 28); k.rod('lamp', shine(tone.ice, 5 * on), [DOME.x, top - 0.1, DOME.z], [DOME.x, top - 0.07, DOME.z], 0.36, 0.36, 28); k.rod('steel', 0x2b3035, [DOME.x, top + 0.2, DOME.z], [DOME.x, ceiling, DOME.z], 0.025, 0.025, 8);
  });
  const { x, z, radius: r, height: h } = AIR;
  k.part('air column', () => {
    k.rod('machine', tone.carbon, [x, 0, z], [x, 0.3, z], r + 0.14, r + 0.08, 32); k.rod('panel', tone.pearl, [x, 0.3, z], [x, h, z], r, r, 32); k.rod('panel', tone.warm, [x, h, z], [x, h + 0.4, z], r, 0.24, 32);
    for (const y of [1, 2.5, 4]) k.rod('steel', tone.brass, [x, y, z], [x, y + 0.08, z], r + 0.025, r + 0.025, 32);
    for (let i = 0; i < 5; i++) k.box('shade', 0x20282c, [x, 1.4 + i * 0.16, z + r - 0.02], [0.56, 0.05, 0.05], { bevel: 0 }); lamp(k, tone.mint, 1.8 * on, [x, 3.2, z + r + 0.004], [0.1, 0.8, 0.012]);
    k.hose('panel', tone.pearl, [[x, h + 0.3, z], [x - 0.5, h + 0.75, z + 0.2], [DOME.x + 2.6, h + 0.5, DOME.z - 0.7], [DOME.x + 1.6, h + 0.1, DOME.z - 0.4]], 0.13, 24, 12);
  });
}
/** The drum of the analysis tower, its glass lantern, and the desk of the two analysts. */
export function tower(k: Kit, on: number) {
  const { x, z, radius: r, drum, lantern, height: h } = TOWER;
  k.part('analysis tower', () => {
    k.rod('machine', tone.carbon, [x, 0, z], [x, drum, z], r, r, 44); k.rod('steel', tone.brass, [x, drum - 0.2, z], [x, drum - 0.12, z], r + 0.03, r + 0.03, 44); k.rod('panel', tone.pearl, [x, drum, z], [x, drum + 0.14, z], r + 0.07, r + 0.07, 44);
    k.rod('panel', tone.pearl, [x, lantern, z], [x, lantern + 0.2, z], r + 0.07, r + 0.07, 44); k.rod('machine', tone.carbon, [x, lantern + 0.2, z], [x, h - 0.5, z], r * 0.94, r * 0.8, 44); k.rod('panel', tone.pearl, [x, h - 0.5, z], [x, h - 0.3, z], r * 0.86, r * 0.8, 44); k.rod('panel', tone.pearl, [x, h - 0.3, z], [x, h, z], r * 0.7, 0.16, 36);
    for (const y of [4.2, 5]) k.rod('steel', tone.brass, [x, y, z], [x, y + 0.07, z], r * 0.95, r * 0.95, 44);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, c = Math.cos(a) * (r - 0.04), s = Math.sin(a) * (r - 0.04); k.rod('steel', tone.brass, [x + c, drum + 0.14, z + s], [x + c, lantern, z + s], 0.03, 0.03, 8); }
    k.add('glass', 0xc4e6ec, new T.CylinderGeometry(r - 0.08, r - 0.08, lantern - drum - 0.16, 40, 1, true).translate(x, (lantern + drum + 0.14) / 2, z)); k.rod('lamp', shine(tone.ice, 2.6 * on), [x, lantern - 0.06, z], [x, lantern - 0.02, z], r * 0.6, r * 0.6, 32);
    lamp(k, tone.amber, 2 * on, [x, 4.6, z + r * 0.9], [0.9, 0.12, 0.06]);
  });
  k.part('analysis desk', () => {
    const { z: at, top, depth: d } = ANALYSTS;
    k.box('panel', tone.pearl, [x, (top - 0.05) / 2, at - 0.03], [3.1, top - 0.05, d - 0.08], { bevel: 0.04 }); k.box('concrete', 0x9a7452, [x, top - 0.025, at], [3.3, 0.05, d]); k.box('steel', tone.brass, [x, 0.12, at + d / 2 - 0.06], [2.8, 0.05, 0.02], { bevel: 0 });
    for (const s of ANALYSTS.x) { k.rod('steel', tone.brass, [s, top, at - 0.1], [s, top + 0.2, at - 0.1], 0.02, 0.02, 8); screen(k, tone.mint, on, [s, top + 0.38, at - 0.1], 0.56, 0.32, s); }
  });
}
/** What turns in the lantern: small sealed samples on two plates. */
export function samples(k: Kit) {
  k.rod('steel', tone.brass, [0, 0, 0], [0, 1.7, 0], 0.05, 0.05, 14);
  for (const y of [0.25, 1]) { k.rod('panel', tone.warm, [0, y, 0], [0, y + 0.04, 0], 1, 1, 36); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, x = Math.cos(a) * 0.82, z = Math.sin(a) * 0.82; k.rod('panel', [tone.mint, tone.amber, tone.ice, tone.linen][i % 4]!, [x, y + 0.04, z], [x, y + 0.28, z], 0.05, 0.05, 10); k.rod('paint', tone.carbon, [x, y + 0.28, z], [x, y + 0.33, z], 0.055, 0.055, 10); } }
}
/** The ambulance bay: the parked rover and its line on the floor. */
export function rover(k: Kit, on: number) {
  const { x, z } = ROVER;
  k.part('rover', () => {
    k.box('panel', tone.pearl, [x, 1.16, z], [2, 1.3, 3.6], { bevel: 0.24 }); k.box('panel', tone.pearl, [x, 1.95, z - 0.35], [1.8, 0.44, 2.7], { bevel: 0.16 }); k.box('machine', tone.carbon, [x, 0.5, z], [1.8, 0.24, 3.4]);
    k.box('paint', tone.terracotta, [x, 1.02, z + 1.804], [1.5, 0.16, 0.012], { bevel: 0 }); for (const s of [-1, 1]) k.box('paint', tone.terracotta, [x + s * 1.004, 1.02, z], [0.012, 0.16, 3], { bevel: 0 });
    k.box('shade', 0x18242a, [x, 1.56, z + 1.79], [1.4, 0.34, 0.05]); for (const s of [-0.72, 0.72]) lamp(k, hue.white, 1.4 * on, [x + s, 0.86, z + 1.806], [0.28, 0.12, 0.012]);
    // One steady lamp on the roof. It never flashes.
    k.box('gauge', shine(tone.blue, 1.4 * on), [x, 2.23, z + 0.5], [0.7, 0.1, 0.16], { bevel: 0.02 });
    for (const s of [-1, 1]) for (const d of [-1.15, 1.15]) { k.rod('rubber', 0x1b1d1f, [x + s * 0.78, 0.4, z + d], [x + s * 1.06, 0.4, z + d], 0.4, 0.4, 26); k.rod('steel', tone.brass, [x + s * 1.06, 0.4, z + d], [x + s * 1.08, 0.4, z + d], 0.2, 0.2, 20); }
  });
  k.part('bay rail', () => { for (const s of [-1, 1]) { const at = BAY.x + s * 1.75; for (const d of [-9.2, -11.6]) k.rod('steel', tone.brass, [at, 0, d], [at, 0.5, d], 0.05, 0.05, 12); k.rod('steel', tone.brass, [at, 0.46, -9.2], [at, 0.46, -11.6], 0.04, 0.04, 12); } });
}

/** Somebody who rests in a bed, in their clothes, under a blanket up to the chest. */
export function resting(stage: Stage, root: T.Group, m: Matter, level: number, seed: string, { patients }: Pick<ClinicFacts, 'patients'>) {
  return patients.filter((p): p is Patient => p.place === 'bed').map((p) => {
    const role = patientRole(p, seed), x = bedsAt(level)[p.n - 1]!, { top: y, z } = BED, person = stage.wardrobe.person(role.people, role.seed, role), hold = new T.Group(), k = new Kit();
    hold.name = 'Sleeper';
    // Along the bed, the head to the left, the face to the ceiling.
    hold.matrix.makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(-1, 0, 0), new T.Vector3(0, 1, 0)); hold.quaternion.setFromRotationMatrix(hold.matrix);
    hold.position.set(x - 0.72 + 1.63 * person.tall, y + 0.135, z);
    hold.add(person.root); root.add(hold);
    const from = hold.position.x - 1.27 * person.tall, to = x + BED.half - 0.05, wool = WOOL[p.n - 1]!, long = to - from, mid = (from + to) / 2;
    k.part('blanket', () => {
      k.add('cloth', wool, new T.CylinderGeometry(0.36, 0.36, long, 22, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.93, 1).translate(mid, y, z));
      k.box('cloth', wool, [mid, y + 0.012, z], [long, 0.024, 0.8], { bevel: 0.01 }); k.box('cloth', tone.linen, [from + 0.05, y + 0.2, z], [0.16, 0.27, 0.6], { bevel: 0.07 });
    });
    root.add(m.mesh(k, 'Blanket'));
    return person;
  });
}
