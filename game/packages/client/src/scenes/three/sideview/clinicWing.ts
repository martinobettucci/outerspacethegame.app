/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 | docs/ANIMATION.md §38 */
/** What the higher levels add: the side ward and its dome of glass, the analysis tower, the bay under the landing round. */
import * as T from 'three';
import { ANALYSTS, BAND, BAY, DESK, DOME, hubOf, HUB_Z, LIFT, SAMPLES, STOREYS, TOWER, UNIT, WALL, WARD } from './clinicPlan';
import { arc, facingHub, polar, shine, tone } from './clinicShell';
import type { Kit, V3 } from './kit';
import { hue, lamp, screen } from './machines';

/** The side ward: a crescent of four open rooms round its dome. */
export function sideWard(k: Kit, on: number) {
  const { u, v, near, far, high, half, bays } = WARD, step = (2 * half) / bays, top = high - BAND.high, inner = far - WALL;
  k.at([u, 0, v], 0, (q) => {
    q.part('house', () => {
      arc(q, 'panel', tone.pearl, near - BAND.over, far, top, high, -half, half, 5); arc(q, 'steel', tone.brass, near - BAND.over - 0.03, near - BAND.over, top + 0.04, top + 0.12, -half, half, 5);
      for (const [a, b] of [[0.002, 1.05], [2.9, top]] as const) arc(q, 'panel', tone.warm, inner, far - 0.02, a, b, -half, half, 5);
      arc(q, 'machine', tone.carbon, far - 0.02, far + 0.05, 0.002, 0.9, -half, half, 5);
      for (let i = 0; i < bays; i++) { const c = -half + (i + 0.5) * step, w = step * 0.32; arc(q, 'panel', tone.warm, inner, far - 0.02, 1.05, 2.9, c - step / 2, c - w); arc(q, 'panel', tone.warm, inner, far - 0.02, 1.05, 2.9, c + w, c + step / 2); arc(q, 'glass', 0xcfe6e4, far - 0.1, far - 0.08, 1.05, 2.9, c - w, c + w); for (const y of [1.05, 2.9]) arc(q, 'steel', tone.brass, inner - 0.03, far, y - 0.03, y + 0.03, c - w, c + w); }
      for (const s of [-1, 1]) facingHub(q, (near + far) / 2, s * (half - 1), 0, (p) => p.box('machine', tone.carbon, [0, top / 2 + 0.001, 0], [0.14, top - 0.002, far - near - 0.05], { bevel: 0.01 }));
      for (let i = 0; i <= bays; i++) facingHub(q, near, -half + i * step + (i ? (i === bays ? -1 : 0) : 1), 0, (p) => p.box('steel', tone.brass, [0, top / 2 + 0.001, 0.03], [0.09, top - 0.002, 0.22], { bevel: 0.015 }));
      for (const s of [-1, 0, 1]) facingHub(q, inner - 0.03, s * step, 0, (p) => lamp(p, tone.amber, 3 * on + 0.03, [0, 2.2, 0], [0.12, 0.9, 0.05]));
      for (const deg of [-60, -20, 20, 60]) facingHub(q, near + 1.3, deg, top, (p) => { p.box('machine', tone.carbon, [0, -0.025, 0], [0.9, 0.05, 0.36], { bevel: 0.01 }); lamp(p, 0xffeacb, 4 * on, [0, -0.056, 0], [0.8, 0.012, 0.28]); });
    });
    q.part('blanket store', () => facingHub(q, inner - 0.34, -58, 0, (p) => {
      for (const s of [-1, 1]) p.box('panel', tone.pearl, [s * 0.86, 1.05, 0], [0.05, 2.1, 0.46]); p.box('panel', tone.pearl, [0, 2.12, 0], [1.77, 0.05, 0.46]);
      for (const y of [0.16, 0.74, 1.32]) { p.box('concrete', tone.wood, [0, y, 0], [1.66, 0.035, 0.44], { bevel: 0.008 }); for (let i = 0; i < 4; i++) p.box('cloth', [0x8fb8a8, 0xc48a6c, 0xa9b7c4, 0xc9b17c][(i + Math.round(y * 5)) % 4]!, [-0.6 + i * 0.4, y + 0.15, 0], [0.34, 0.25, 0.34], { bevel: 0.05 }); }
    }));
    q.part('ward desk', () => facingHub(q, inner - 0.4, 56, 0, (p) => {
      p.box('panel', tone.pearl, [0, 0.46, 0], [1.4, 0.91, 0.42], { bevel: 0.05 }); p.box('concrete', tone.wood, [0, 0.94, 0], [1.5, 0.05, 0.5]); screen(p, tone.mint, 0.9 * on, [-0.3, 1.42, -0.16], 0.56, 0.36, 9); p.rod('steel', tone.brass, [-0.3, 0.96, -0.19], [-0.3, 1.24, -0.19], 0.025, 0.025, 8);
      p.rod('panel', tone.terracotta, [0.42, 0.965, -0.02], [0.42, 1.13, -0.02], 0.08, 0.1, 16);
    }));
  });
}
/** A whole dome of glass over one bed: brass foot, eight ribs, and a lamp of ice at its top. */
export function dome(k: Kit, on: number) {
  const { radius: r, high: h, foot } = DOME, at = (turn: number, up: number): V3 => [r * Math.cos(up) * Math.sin(turn), foot + h * Math.sin(up), r * Math.cos(up) * Math.cos(turn)];
  k.part('recovery dome', () => k.at([WARD.u, 0, WARD.v], 0, (q) => {
    q.add('steel', tone.brass, new T.CylinderGeometry(r + 0.05, r + 0.18, foot, 48, 1, true).translate(0, foot / 2 + 0.002, 0)); q.add('steel', tone.brass, new T.TorusGeometry(r, 0.05, 8, 56).rotateX(Math.PI / 2).translate(0, foot + 0.02, 0));
    q.add('glass', 0xd4ebe6, new T.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, h, r).translate(0, foot, 0));
    for (let i = 0; i < 8; i++) q.hose('steel', tone.brass, [0, 0.3, 0.6, 0.9, 1.2, 1.5].map((u) => at(((i + 0.5) * Math.PI) / 4, u)), 0.022, 14, 7);
    const top = foot + h; q.rod('panel', tone.pearl, [0, top - 0.03, 0], [0, top + 0.12, 0], 0.4, 0.26, 26); q.rod('lamp', shine(tone.ice, 5 * on), [0, top - 0.06, 0], [0, top - 0.035, 0], 0.3, 0.3, 26);
    for (let i = 0; i < 6; i++) { const [x, , z] = polar(r + 0.12, i * 60 + 30, 0); lamp(q, tone.ice, 3 * on, [x, foot + 0.005, z], [0.12, 0.05, 0.12]); }
  }));
}

/** The tower behind the storeys: a dark shaft with four pearl struts, a collar, and a lantern where people work. */
export function tower(k: Kit, on: number) {
  const { foot, neck, shoulder, collar, floor, glass, ceiling, cap, cupola, aerial } = TOWER, open = 0.29, turn = Math.PI * 2, bar = (k: Kit, r0: number, r1: number, y0: number, y1: number, c: number, stuff: 'machine' | 'panel' | 'steel', gap = 0) => k.add(stuff, c, new T.CylinderGeometry(r1, r0, y1 - y0, 44, 1, true, gap, turn - 2 * gap).translate(0, (y0 + y1) / 2, 0));
  k.at([0, 0, TOWER.v], 0, (q) => {
    q.part('house', () => {
      const door = STOREYS[2]!.y + 2.5, at = (y: number) => foot + ((neck - foot) * y) / shoulder;
      // Open in front as high as the lift stops at the storeys.
      bar(q, foot, at(door), 0.002, door, tone.carbon, 'machine', open); bar(q, at(door), neck, door, shoulder, tone.carbon, 'machine');
      for (const y of [13.6, 15.4, 17.2]) q.add('steel', tone.brass, new T.TorusGeometry(at(y) + 0.02, 0.05, 8, 48).rotateX(Math.PI / 2).translate(0, y, 0));
      for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.5; q.at([0, 0, 0], a, (p) => { lamp(p, tone.amber, 2.6 * on + 0.03, [0, 15.5, at(15.5) + 0.02], [0.34, 2.5, 0.05]); p.box('steel', tone.brass, [0, 15.5, at(15.5) + 0.03], [0.05, 2.5, 0.05], { bevel: 0 }); }); }
      bar(q, 0.1 * UNIT, collar, shoulder, 0.54 * UNIT, tone.pearl, 'panel'); bar(q, collar + 0.07, collar + 0.07, 0.54 * UNIT, floor + 0.02, tone.brass, 'steel');
      // The floor of the lantern, with the hole of the lift.
      const slab = new T.Shape().absarc(0, 0, collar, 0, turn, false), hole = new T.Path(), w = LIFT.half + 0.02, a = -(LIFT.front - TOWER.v), b = -(LIFT.v - LIFT.deep - TOWER.v);
      hole.moveTo(-w, a).lineTo(-w, b).lineTo(w, b).lineTo(w, a).closePath(); slab.holes.push(hole);
      q.add('concrete', tone.floor, new T.ExtrudeGeometry(slab, { depth: 0.24, bevelEnabled: false, curveSegments: 40 }).rotateX(-Math.PI / 2).translate(0, floor - 0.24, 0));
      for (const s of [-67.5, -22.5, 22.5, 67.5]) { const p = (r: number, y: number): V3 => [r * Math.sin((s * Math.PI) / 180), y, r * Math.cos((s * Math.PI) / 180)]; q.rod('panel', tone.pearl, p(foot, 0.22 * UNIT), p(0.122 * UNIT, 0.522 * UNIT), 0.25, 0.25, 14); }
      q.add('glass', 0xc4e6ec, new T.CylinderGeometry(glass, glass, ceiling - floor, 48, 1, true).translate(0, (floor + ceiling) / 2, 0));
      for (let i = 0; i < 12; i++) { const a0 = ((i + 0.5) / 12) * turn; q.rod('steel', tone.brass, [Math.sin(a0) * glass, floor, Math.cos(a0) * glass], [Math.sin(a0) * glass, ceiling, Math.cos(a0) * glass], 0.045, 0.045, 8); }
      q.rod('panel', tone.pearl, [0, ceiling, 0], [0, cap, 0], 0.122 * UNIT, 0.075 * UNIT, 44); q.rod('steel', tone.brass, [0, cap, 0], [0, cap + 0.2, 0], 0.064 * UNIT, 0.064 * UNIT, 36);
      q.rod('machine', tone.carbon, [0, ceiling - 0.05, 0], [0, ceiling, 0], 2.3, 2.3, 36); q.add('lamp', shine(tone.ice, 4 * on), new T.RingGeometry(1.7, 2.1, 40).rotateX(Math.PI / 2).translate(0, ceiling - 0.055, 0));
      q.add('glass', 0xc4e6ec, new T.SphereGeometry(1, 36, 14, 0, turn, 0, Math.PI / 2).scale(cupola.r, cupola.ry, cupola.r).translate(0, cupola.y, 0)); q.rod('lamp', shine(tone.amber, 1.8 * on), [0, cap + 0.2, 0], [0, cap + 0.5, 0], 0.9, 0.7, 24);
      q.rod('steel', tone.slate, [0, cupola.y + cupola.ry - 0.05, 0], [0, aerial, 0], 0.29, 0.21, 14);
      // The rail round the collar, outside the glass.
      for (let i = 0; i < 24; i++) { const a0 = (i / 24) * turn; q.rod('steel', tone.brass, [Math.sin(a0) * (collar - 0.12), floor, Math.cos(a0) * (collar - 0.12)], [Math.sin(a0) * (collar - 0.12), floor + 0.9, Math.cos(a0) * (collar - 0.12)], 0.02, 0.02, 6); }
      q.add('steel', tone.brass, new T.TorusGeometry(collar - 0.12, 0.03, 8, 60).rotateX(Math.PI / 2).translate(0, floor + 0.92, 0));
    });
    for (const [i, { u, v }] of ANALYSTS.entries()) q.part('analysis desk', () => q.at([u, floor, v - DESK.stands], 0, (p) => {
      const { top, depth: d, width: w } = DESK;
      p.box('panel', tone.pearl, [0, (top - 0.05) / 2 + 0.001, -0.02], [w - 0.2, top - 0.05, d - 0.1], { bevel: 0.04 }); p.box('concrete', tone.wood, [0, top - 0.025, 0], [w, 0.05, d]);
      p.rod('steel', tone.brass, [0, top, -0.1], [0, top + 0.2, -0.1], 0.02, 0.02, 8); screen(p, tone.mint, on, [0, top + 0.36, -0.1], 0.62, 0.34, i + 4);
    }));
  });
}
/** What turns under the cupola of the lantern: small sealed samples on two plates. */
export function samples(k: Kit) {
  k.rod('steel', tone.brass, [0, 0, 0], [0, 1.7, 0], 0.05, 0.05, 14);
  for (const y of [0.25, 1]) { k.rod('panel', tone.warm, [0, y, 0], [0, y + 0.04, 0], 1, 1, 36); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, x = Math.cos(a) * 0.82, z = Math.sin(a) * 0.82; k.rod('panel', [tone.mint, tone.amber, tone.ice, tone.linen][i % 4]!, [x, y + 0.04, z], [x, y + 0.28, z], 0.05, 0.05, 10); k.rod('paint', tone.carbon, [x, y + 0.28, z], [x, y + 0.33, z], 0.055, 0.055, 10); } }
}
export const samplesAt = (level: number): V3 => [hubOf(level), 0.08 * UNIT + TOWER.floor + SAMPLES.y, HUB_Z + TOWER.v + SAMPLES.v];
/** The aerial on the top, drawn from the end of its mast. */
export function aerial(k: Kit, on: number) {
  k.rod('steel', tone.slate, [0, 0, 0], [0, 0.084 * UNIT, 0], 0.21, 0.1, 12); k.add('steel', tone.brass, new T.CylinderGeometry(0.035 * UNIT, 0.035 * UNIT, 0.12, 30).rotateX(0.35).rotateZ(0.2).translate(0, 0.028 * UNIT, 0));
  k.box('lamp', shine(0xff3a2a, 6 * on), [0, 0.088 * UNIT, 0], [0.32, 0.32, 0.32], { bevel: 0.04 });
}

/** The bay of the ambulance: three walls under the landing round, open to the viewer. */
export function bay(k: Kit, on: number) {
  const { u, back, front, half, high } = BAY, deep = front - back, mid = (front + back) / 2, clear = high - 0.32;
  k.at([u, 0, mid], 0, (q) => q.part('house', () => {
    q.box('panel', tone.warm, [0, clear / 2 + 0.001, -deep / 2 + 0.08], [2 * half, clear, 0.16], { bevel: 0.01 }); for (const s of [-1, 1]) q.box('machine', tone.carbon, [s * (half - 0.08), clear / 2 + 0.001, 0.08], [0.16, clear, deep - 0.17], { bevel: 0.01 });
    q.box('panel', tone.pearl, [0, high - 0.16, 0.1], [2 * half + 0.24, 0.32, deep + 0.2], { bevel: 0.08 }); q.box('paint', tone.terracotta, [0, high - 0.16, deep / 2 + 0.205], [2 * half + 0.1, 0.13, 0.02], { bevel: 0 });
    for (const s of [-1, 1]) q.box('panel', tone.pearl, [s * (half - 0.14), clear / 2 + 0.001, deep / 2 - 0.05], [0.4, clear, 0.34], { bevel: 0.05 });
    lamp(q, tone.blue, 4 * on, [0, clear - 0.03, deep / 2 - 0.16], [3.6, 0.05, 0.14]); for (const z of [-1.2, 0.6]) lamp(q, 0xffeacb, 5 * on, [0, clear - 0.012, z], [2.2, 0.02, 0.3]);
    lamp(q, tone.amber, 2.4 * on, [-half - 0.012, 1.7, 0], [0.02, 0.5, 2.6]);
    for (let i = 0; i < 4; i++) q.box('steel', tone.brass, [0, 0.5 + i * 0.55, -deep / 2 + 0.17], [2 * half - 0.5, 0.03, 0.02], { bevel: 0 });
    // The fan of its roof, past the edge of the landing round.
    const f = bayFan.v - mid; q.box('steel', 0x8d969a, [0, high + 0.16, f], [1.7, 0.32, 1.7], { bevel: 0.04 }); q.add('machine', tone.carbon, new T.CylinderGeometry(0.84, 0.84, 0.22, 28, 1, true).translate(0, high + 0.41, f));
  }));
  k.part('bay rail', () => { for (const z of [back + 1.1, front - 1]) k.rod('steel', tone.brass, [BAY.rover + 1.42, 0.002, z], [BAY.rover + 1.42, 0.8, z], 0.045, 0.045, 12); k.rod('steel', tone.brass, [BAY.rover + 1.42, 0.78, back + 1.1], [BAY.rover + 1.42, 0.78, front - 1], 0.035, 0.035, 12); });
  k.part('bay chest', () => { k.box('panel', tone.pearl, [u + 1.75, 0.46, back + 0.5], [1.3, 0.9, 0.5], { bevel: 0.05 }); k.box('paint', tone.terracotta, [u + 1.75, 0.62, back + 0.755], [1.2, 0.08, 0.012], { bevel: 0 }); k.box('concrete', tone.wood, [u + 1.75, 0.93, back + 0.5], [1.36, 0.04, 0.54]); });
  k.at([BAY.rover, 0, back + 0.5 + 1.95], 0, (q) => rover(q, on));
}
export const bayFan = { u: BAY.u, y: BAY.high + 0.46, v: 6.85, r: 0.022 * UNIT } as const;
/** The parked vehicle, its nose to the viewer. */
function rover(k: Kit, on: number) {
  k.part('rover', () => {
    k.box('panel', tone.pearl, [0, 1.16, 0], [2, 1.3, 3.6], { bevel: 0.24 }); k.box('panel', tone.pearl, [0, 1.95, -0.35], [1.8, 0.44, 2.7], { bevel: 0.16 }); k.box('machine', tone.carbon, [0, 0.5, 0], [1.8, 0.24, 3.4]);
    k.box('paint', tone.terracotta, [0, 1.02, 1.804], [1.5, 0.16, 0.012], { bevel: 0 }); for (const s of [-1, 1]) k.box('paint', tone.terracotta, [s * 1.004, 1.02, 0], [0.012, 0.16, 3], { bevel: 0 });
    k.box('shade', 0x18242a, [0, 1.56, 1.79], [1.4, 0.34, 0.05]); for (const s of [-0.72, 0.72]) lamp(k, hue.white, 1.4 * on, [s, 0.86, 1.806], [0.28, 0.12, 0.012]);
    // One steady lamp on the roof. It never flashes.
    k.box('gauge', shine(tone.blue, 1.4 * on), [0, 2.23, 0.5], [0.7, 0.1, 0.16], { bevel: 0.02 });
    for (const s of [-1, 1]) for (const d of [-1.15, 1.15]) { k.rod('rubber', 0x1b1d1f, [s * 0.78, 0.402, d], [s * 1.06, 0.402, d], 0.4, 0.4, 26); k.rod('steel', tone.brass, [s * 1.06, 0.402, d], [s * 1.08, 0.402, d], 0.2, 0.2, 20); }
  });
}
