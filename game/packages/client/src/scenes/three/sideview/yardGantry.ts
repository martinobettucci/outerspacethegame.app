/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §§14.231, 14.237 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** The machines of the slip: the portal and its weld head, what the jib crane carries, the rolls and the gauge.
 * `portal` and `gaugeRail` are drawn from the deck up. What moves is placed in the room. */
import * as T from 'three';
import type { YardFacts } from '../../../interior/yard';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import { hue, lamp, shadeless, sparks } from './machines';
import type { Matter } from './matter';
import { levelOf } from './sidePlan';
import { glide } from './standby';
import { Pieces, shine, tone } from './workshopLooks';
import type { Built } from './yardHull';
import { lattice, look } from './yardShell';
import { gaugeAt, haulAt, lengthOf, pointAt, rolledAt, SHORTEST, weldAt } from './yardMoves';
import { BAYS, beamOf, CRANE, DECK, GAUGE, gaugeSpan, mastOf, PORTAL, railOf, reachOf, ROLLS, SLIP, tailOf, TORCH_LONG } from './yardPlan';

/** The portal at `x`, on its two rails, across the slip: the beam goes over the largest hull of the level.
 * Legs that lean together, black ends on the beam, as on the colony. The third level has two beams. */
export function portal(k: Kit, x: number, level: number, on: number) {
  const { front, back, base } = PORTAL, y = beamOf(level), mid = (front + back) / 2, long = front - back, two = levelOf(level) > 2;
  k.part('portal', () => {
    for (const s of two ? [-1, 1] : [0]) { k.box('paint', tone.ochre, [x + s * 0.4, y + 0.36, mid], [two ? 0.44 : 0.72, 0.72, long + 0.9], { bevel: 0.05 }); if (two) k.box('steel', look.carbon, [x + s * 0.4, y + 0.02, mid], [0.5, 0.06, long + 0.5], { bevel: 0.01 }); }
    if (two) for (let i = 1; i < 6; i++) k.box('machine', look.carbon, [x, y + 0.36, back + (i * long) / 6], [0.4, 0.3, 0.3], { bevel: 0.02 });
    k.box('steel', 0x3b444a, [x + (two ? 0.66 : 0.42), y + 0.36, mid], [0.1, 0.2, long + 0.5], { bevel: 0.02 });
    for (const z of [front, back]) {
      const out = z === front ? 1 : -1;
      k.box('machine', look.carbon, [x, y + 0.36, z + out * 0.42], [two ? 1.6 : 1.12, 1.04, 0.86], { bevel: 0.12 });
      for (const s of [-1, 1]) {
        const top = 0.46, run = base - top, high = y - 0.35, lean = Math.atan2(run, high);
        k.box('paint', tone.ochre, [x + (s * (top + base)) / 2, 0.5 + high / 2 - 0.05, z], [0.46, Math.hypot(run, high) + 0.1, 0.5], { rot: [0, 0, s * lean], bevel: 0.04 });
        k.box('machine', look.carbon, [x + s * base, 0.34, z], [1.12, 0.44, 0.46], { bevel: 0.06 });
        for (const w of [-0.3, 0.3]) k.rod('steel', 0x8a9196, [x + s * base + w, 0.24, z + out * 0.23], [x + s * base + w, 0.24, z + out * 0.29], 0.18, 0.18, 18);
      }
      for (const f of [0.34, 0.68]) { const w = 2 * (base + (0.46 - base) * f); k.box('paint', 0x8f5c17, [x, 0.5 + (y - 0.45) * f, z], [w, 0.3, 0.3], { bevel: 0.03 }); }
      k.box('paint', tone.ochre, [x, 0.56, z], [base * 2, 0.24, 0.34], { bevel: 0.03 });
    }
    // Work lamps under the beam light the seam from both sides.
    for (const z of [front - 1.2, mid, back + 1.2]) lamp(k, hue.white, 7 * on, [x, y - 0.03, z], [0.5, 0.06, 0.9]);
    k.box('beacon', new T.Color(0xff8a1c).multiplyScalar(on > 0.5 ? 5 : 0.05), [x, y + 0.97, front + 0.5], [0.18, 0.2, 0.18], { bevel: 0.03 });
  });
  // A plate stands in this holder until the portal lifts it to its place: a box with three walls and a front.
  k.part('plate holder', () => {
    const z = CRANE.z;
    for (const s of [-1, 1]) k.box('paint', 0x8f5c17, [x + s * 0.98, 0.9, z], [0.08, 1.2, 0.72]);
    for (const s of [-1, 1]) k.box('panel', 0x59646b, [x, 0.9, z + s * 0.32], [1.88, 1.2, 0.08]);
    k.box('steel', 0x4d565c, [x, 0.27, z], [2.04, 0.08, 0.72]);
    for (const s of [-1, 1]) k.box('paint', 0x8f5c17, [x + s * 0.7, 0.42, (z - 0.38 + front + 0.2) / 2], [0.16, 0.2, z - 0.36 - front - 0.16]);
    for (let i = 0; i < 6; i++) k.box('paint', i % 2 ? hue.dark : hue.hazard, [x - 0.8 + i * 0.32, 1.42, z + 0.366], [0.32, 0.12, 0.012], { bevel: 0 });
  });
}
/** The plate line: its table and the frame of its two rolls. */
export function rollStand(k: Kit, x: number, on: number) {
  const { z, high, length } = ROLLS, r = 0.4;
  k.part('roll stand', () => {
    for (const s of [-1, 1]) {
      k.box('machine', 0x424c53, [x + s * (length / 4 + 0.36), high / 2 - 0.16, z], [length / 2 - 0.72, high - 0.44, 1.1]);
      for (let i = 0; i < 5; i++) k.rod('steel', 0xa4adb1, [x + s * (0.78 + i * 0.38), high - 0.1, z - 0.62], [x + s * (0.78 + i * 0.38), high - 0.1, z + 0.62], 0.075, 0.075, 14);
      for (const q of [-1, 1]) k.box('paint', tone.ochre, [x + s * (length / 4 + 0.36), high - 0.12, z + q * 0.68], [length / 2 - 0.72, 0.2, 0.08], { bevel: 0.01 });
      for (const q of [-1, 1]) k.box('paint', tone.cobalt, [x + s * 0.58, 1.1, z + q * 0.86], [0.18, 2.2, 0.24], { bevel: 0.02 });
    }
    for (const q of [-1, 1]) { k.box('paint', tone.cobalt, [x, 2.28, z + q * 0.86], [1.5, 0.3, 0.3], { bevel: 0.03 }); k.box('paint', tone.cobalt, [x, 0.12, z + q * 0.86], [1.5, 0.24, 0.3], { bevel: 0.03 }); }
    k.box('machine', 0x59636a, [x, 2.28, z], [1.1, 0.24, 1.4]); lamp(k, hue.warm, 6 * on, [x, 2.13, z + 0.5], [0.9, 0.03, 0.1]);
    // The bearings of both rolls, between the posts.
    for (const s of [-1, 1]) for (const q of [-1, 1]) k.box('machine', 0x3d474e, [x, high + s * (r + 0.03) + 0.015, z + q * 0.86], [0.97, 0.26, 0.22], { bevel: 0.02 });
  });
}
/** The rail of the gauge, on a mast at each end, behind the hull. */
export function gaugeRail(k: Kit, level: number) {
  const { from, to } = gaugeSpan(level), { y, z } = GAUGE;
  k.part('gauge rail', () => {
    k.box('steel', 0x9aa3a7, [(from + to) / 2, y, z], [to - from, 0.14, 0.14], { bevel: 0.01 }); lattice(k, 'machine', look.steel, [from, y + 0.5, z - 0.5], [to, y + 0.5, z - 0.5], 0.56, Math.round((to - from) / 1.2), 0.045);
    for (let x = from + 1; x < to; x += 3.7) k.box('paint', tone.carbon, [x, y + 0.1, z - 0.2], [0.12, 0.1, 0.4]);
    for (const x of [from, to]) { k.box('machine', look.carbon, [x, 0.3, z - 0.5], [1.1, 0.6, 1.1], { bevel: 0.05 }); k.box('panel', tone.pearl, [x, 5, z - 0.5], [0.62, 1.8, 0.62], { bevel: 0.04 }); lattice(k, 'machine', look.steel, [x, 0.6, z - 0.5], [x, y + 0.8, z - 0.5], 0.56, 13, 0.05); k.box('paint', tone.brass, [x, y + 0.95, z - 0.5], [0.9, 0.3, 0.9], { bevel: 0.04 }); }
  });
}

/** Everything that moves for the hull. Its clocks stop with the slip, and nothing is lit but by what it touches. */
export function gantry(m: Matter, root: T.Group, heard: Chorus, level: number, facts: YardFacts, built: Built | null, x: number, on: number) {
  const n = levelOf(level), y = beamOf(level), l = mastOf(level), { hull } = facts;
  const make = (name: string, part: string, draw: (k: Kit) => void, home: T.Object3D = root) => { const k = new Kit(); k.part(part, () => draw(k)); const o = shadeless(m.mesh(k, name)); home.add(o); return o; };
  // The weld head: a trolley on the side of the beam, and seven tubes that slide into each other.
  const head = new T.Group();
  head.name = 'Weld head'; head.position.set(x + PORTAL.arm, DECK, SLIP.z);
  root.add(head);
  make('Weld trolley', 'weld trolley', (k) => {
    k.box('machine', 0x4d5960, [-(PORTAL.arm - 0.52) / 2 + 0.16, y + 0.36, 0], [PORTAL.arm - 0.78, 0.5, 0.7], { bevel: 0.04 });
    // The pale case of the winches rides on the beam, as on the colony.
    k.box('panel', tone.pearl, [-PORTAL.arm, y + 1.08, 0], [1.75, 0.6, 1.9], { bevel: 0.06 }); k.box('machine', 0x23292d, [-PORTAL.arm - 0.3, y + 1.5, 0.2], [0.7, 0.24, 0.9], { bevel: 0.04 }); k.box('machine', 0x4d5960, [-1, y + 0.72, 0], [0.24, 0.98, 0.7], { bevel: 0.03 });
    k.box('paint', tone.ochre, [0, y + 0.33, 0], [0.7, 0.64, 0.8], { bevel: 0.05 }); lamp(k, tone.ice, 3 * on, [0, y + 0.36, 0.41], [0.36, 0.1, 0.02]);
  }, head);
  const tubes = Array.from({ length: PORTAL.tubes }, (_, i) => make('Weld mast', 'weld mast', (k) => { const w = 0.46 - i * 0.055; k.box('paint', i % 2 ? 0x8d979c : tone.pearl, [0, l / 2, 0], [w, l, w], { bevel: 0.02 }); k.box('steel', tone.brass, [0, 0.04, 0], [w + 0.03, 0.08, w + 0.03], { bevel: 0.01 }); }, head));
  const torch = make('Weld torch', 'weld torch', (k) => { k.rod('machine', tone.carbon, [0, TORCH_LONG, 0], [0, 0.3, 0], 0.08, 0.07, 16); k.rod('steel', 0xc2c8c8, [0, 0.3, 0], [0, 0.1, 0], 0.035, 0.03, 12); k.rod('steel', 0xb5713a, [0, 0.1, 0], [0, 0.012, 0], 0.03, 0.012, 12); }, head);
  const spark = new Pieces(m, root, 'Weld light', 1, (k) => k.rod('beacon', shine(0xcfe8ff, 14), [0, 0.002, 0], [0, 0.028, 0], 0.03, 0.02, 10)), arc = sparks(70);
  root.add(arc.mesh);
  const light = { at: new T.Vector3(x + PORTAL.arm, DECK + 4, SLIP.z + 1), color: 0xcfe6ff, power: 0 };
  const run = built?.run ?? [], long = lengthOf(run), seams = long >= SHORTEST && hull !== null, burns = seams && hull.stage !== 'closed';
  const set = (z: number, tip: number) => {
    head.position.z = SLIP.z + z;
    const end = y - (tip + TORCH_LONG);
    tubes.forEach((o, i) => { o.position.y = y - (l + (end - l) * (i / (tubes.length - 1))); });
    torch.position.y = tip;
  };
  // The crane of the plates.
  const rail = railOf(level), high = DECK + 3.3, trolley = make('Crane trolley', 'crane trolley', (k) => { k.box('machine', 0x4d5960, [0, -0.36, 0], [0.9, 0.26, 0.82], { bevel: 0.04 }); for (const s of [-1, 1]) for (const q of [-1, 1]) k.box('steel', 0x3b444a, [s * 0.3, -0.21, q * 0.45], [0.2, 0.3, 0.07]); lamp(k, hue.warm, 4 * on, [0, -0.36, 0.415], [0.4, 0.08, 0.01]); });
  const ropes = make('Crane rope', 'crane rope', (k) => { for (const s of [-1, 1]) k.rod('steel', 0x26292b, [s * 0.4, 0, 0], [s * 0.4, 1, 0], 0.014, 0.014, 6); });
  const clamp = new T.Group();
  clamp.name = 'Plate clamp'; root.add(clamp);
  make('Plate clamp', 'plate clamp', (k) => { k.box('paint', tone.ochre, [0, 0.08, 0], [1.5, 0.12, 0.1], { bevel: 0.02 }); for (const s of [-1, 1]) { k.box('machine', 0x3d474e, [s * 0.5, 0.02, 0], [0.2, 0.18, 0.16]); k.rod('steel', 0xb9c1c4, [s * 0.4, 0.14, 0], [s * 0.4, 0.24, 0], 0.03, 0.03, 10); } }, clamp);
  const heavy = hull?.size === 'l', sheet = new Pieces(m, root, 'Hull plate', 1, (k) => { k.box('steel', heavy ? 0x5b646a : 0xb9c1c4, [0, -0.56, 0], [CRANE.reach, 1.1, heavy ? 0.09 : 0.045], { bevel: 0.01 }); k.box('paint', tone.red, [0, -1.02, 0], [CRANE.reach - 0.3, 0.05, heavy ? 0.1 : 0.055], { bevel: 0 }); });
  // A closed hull, or one that takes its engine, needs no more plates.
  const from = BAYS[heavy ? 1 : 0]!.x, way = x - from, hauls = !!hull && (hull.stage === 'keel' || hull.stage === 'frames' || hull.stage === 'plates');
  // The bay lies at the foot of the deck, the holder of the portal over it.
  const lift = (at: number, down: number, full: boolean, up: boolean) => { const cy = high - (high - 1.42 - (up ? DECK : 0)) * down; trolley.position.set(at, rail, CRANE.z); clamp.position.set(at, cy, CRANE.z); ropes.position.set(at, cy + 0.25, CRANE.z); ropes.scale.y = rail - 0.49 - cy - 0.25; sheet.set((_, p) => { p.set(at, cy, CRANE.z); return full; }); return cy; };
  // The rolls bend a plate for a medium hull, the gauge measures a large one.
  const roll = n > 1 ? { x: tailOf(level) + ROLLS.dx, sheets: hull?.size === 'm', turns: [] as T.Object3D[], plate: undefined as T.Object3D | undefined } : undefined;
  if (roll) {
    for (const s of [-1, 1]) { const o = make('Forming roll', 'forming roll', (k) => { k.rod('steel', 0x8f989c, [0, 0, -0.68], [0, 0, 0.68], 0.4, 0.4, 32); k.rod('steel', 0xb9c1c4, [0, 0, -0.74], [0, 0, 1], 0.08, 0.08, 14); k.rod('paint', tone.carbon, [0, 0, 1], [0, 0, 1.07], 0.3, 0.3, 24); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; k.box('paint', tone.brass, [Math.cos(a) * 0.19, Math.sin(a) * 0.19, 1.075], [i % 2 ? 0.05 : 0.2, i % 2 ? 0.2 : 0.05, 0.012], { bevel: 0 }); } }); o.position.set(roll.x, ROLLS.high + 0.015 + s * 0.43, ROLLS.z); roll.turns.push(o); }
    if (roll.sheets) roll.plate = make('Rolled plate', 'rolled plate', (k) => k.box('steel', 0xb9c1c4, [0, 0, 0], [2.3, 0.04, 1.1], { bevel: 0.008 }));
  }
  const gauge = n > 2 ? make('Gauge', 'gauge', (k) => { k.box('panel', tone.pearl, [0, -0.1, 0.24], [0.7, 0.6, 0.32], { bevel: 0.05 }); k.rod('machine', tone.carbon, [0, -0.14, 0.4], [0, -0.14, 0.46], 0.19, 0.19, 22); k.rod('beacon', shine(0xff3a2a, heavy && on ? 5 : 0.06), [0, -0.14, 0.46], [0, -0.14, 0.475], 0.14, 0.14, 22); }) : undefined, span = gaugeSpan(level);

  let weld = 3, haul = 9, turn = 6, look = 5, speed = 0, first = true, burning = 0;
  return {
    light, seams,
    /** `t` is the clock of the room, for the sparks alone. */
    pose(t: number, dt: number, pace: number, direct = false) {
      speed = first || direct ? pace : glide(speed, pace, dt);
      first = false;
      const step = dt * speed;
      weld += step; haul += step; turn += step; look += step;
      const a = weldAt(weld, long), p = seams ? pointAt(run, a.far) : ([2, 0] as const), rest = Math.min(reachOf(level).high, y - TORCH_LONG - l - 0.3);
      const tip = seams ? Math.min(rest, p[1] + 0.022 + a.lift) : rest;
      set(p[0], tip);
      const at = [x + PORTAL.arm, DECK + tip, SLIP.z + p[0]] as const;
      heard.motor('weld trolley', 'room/servo', [at[0], DECK + y, at[2]], heard.speed('weld trolley', p[0]), 0.4, 0.4);
      heard.motor('weld mast', 'room/hoist', [at[0], DECK + y - 1, at[2]], heard.speed('weld mast', tip), 0.4, 0.24);
      const live = burns && a.on && speed > 0.05 && tip - p[1] < 0.035, want = live ? 1 : 0;
      // The light grows and dies: it never beats.
      burning = direct || dt <= 0 ? want : Math.max(0, Math.min(1, burning + (want ? dt : -dt) * 3));
      spark.set((_, p) => { p.set(...at); return live; }); light.power = 40 * burning; light.at.set(at[0] + 0.3, at[1] + 0.5, at[2] + 0.7);
      arc.mesh.position.set(at[0], at[1] + 0.01, at[2]); arc.tick(t, live && dt > 0 ? 1 : 0);
      if (live) heard.voice({ id: 'weld', clip: 'repair', at, power: 0.75 });
      const c = hauls ? haulAt(haul, way) : { way: 0, down: 0, full: false }, cx = from + way * c.way, cy = lift(cx, c.down, c.full, c.way > 0.5);
      heard.motor('crane', 'room/crane', [cx, rail, CRANE.z], heard.speed('crane', cx), 1, 0.7); heard.motor('hoist', 'room/hoist', [cx, rail, CRANE.z], heard.speed('hoist', cy), 0.8, 0.5);
      if (heard.passes('plate up', c.full ? 1 : 0, 1)) heard.strike('hook', [cx, cy, CRANE.z], 0.7);
      if (heard.passes('plate down', hauls && c.down > 0.99 && c.way > 0.99 ? 1 : 0, 1)) heard.strike('plate', [cx, DECK + 1, CRANE.z], 0.8);
      if (roll) {
        const u = roll.sheets ? rolledAt(turn) : 0;
        roll.turns.forEach((o, i) => { o.rotation.z = ((i ? 1 : -1) * u) / 0.41; });
        roll.plate?.position.set(roll.x + u, ROLLS.high + 0.015, ROLLS.z);
        heard.motor('rolls', 'rolling', [roll.x, ROLLS.high, ROLLS.z], heard.speed('rolls', u), 0.3, 0.5);
      }
      if (gauge) { const u = heavy ? gaugeAt(look, GAUGE.seconds) : 0; gauge.position.set(span.from + 1.2 + (span.to - span.from - 2.4) * u, DECK + GAUGE.y, GAUGE.z); heard.motor('gauge', 'room/rail', gauge.position.toArray(), heard.speed('gauge', gauge.position.x), 1.2, 0.3); }
    },
  };
}
