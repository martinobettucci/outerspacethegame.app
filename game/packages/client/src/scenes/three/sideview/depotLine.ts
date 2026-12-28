/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { Chorus } from './chorus';
import { weighing } from './depotCrew';
import { WEIGH } from './depotPlan';
import { Kit } from './kit';
import { hue, lamp } from './machines';
import type { Matter } from './matter';

const { deck, height, scale, winch, from, z, radius, pitch, rollers } = WEIGH;
const start = 8, centre = start + pitch * (rollers - 1) / 2, dial = 5.3;

/** Two white hoops, brass rails and a fixed scale hung from the gantry.
 * The bank of rollers runs between its feet. */
export function gantry(k: Kit, lit: boolean) {
  k.part('loading gantry', () => {
    for (const x of [7.54, 16.21]) {
      for (const s of [-1, 1]) {
        const post = z + s * 0.83;
        k.girder('paint', 0x5b6973, [x, 0, post], [x, 5.5, post], 0.22, 0.21);
        k.box('machine', 0x48515a, [x, 0.09, post], [0.43, 0.18, 0.44]);
        for (let i = 0; i < 7; i++) k.box('paint', i % 2 ? hue.dark : hue.hazard, [x, 0.27 + i * 0.18, post + 0.105], [0.23, 0.18, 0.023], { bevel: 0 });
        k.rod('steel', hue.steel, [x, 4.35, post], [x, 5.33, z], 0.065);
      }
      k.box('paint', 0xddd8c9, [x, 5.5, z], [0.34, 0.34, 2.2]);
      lamp(k, hue.cool, lit ? 5 : 0, [x, 5.31, z], [0.21, 0.04, 1.24]);
    }
    for (const s of [-1, 1]) {
      const rail = z + s * 0.77;
      k.girder('paint', 0xb47c22, [7.54, 5.5, rail], [16.21, 5.5, rail], 0.26, 0.16);
      k.rod('steel', hue.steel, [7.54, 5.84, rail], [16.21, 5.84, rail], 0.04);
      for (let i = 0; i < 12; i++)
        k.rod('steel', hue.steel, [7.56 + i * 0.72, 5.62, rail], [7.92 + i * 0.72, 5.84, rail], 0.025, 0.025, 5);
    }
    // A real drum carries the ropes. The load cell has a graduated needle facing the lane.
    k.box('machine', 0x474f53, [scale, 5.35, z], [1.32, 0.52, 1.74]);
    k.rod('steel', hue.steel, [scale - 0.63, 5.07, z], [scale + 0.63, 5.07, z], 0.22, 0.22, 20);
    for (const s of [-1, 1]) k.rod('paint', 0x8e4822, [scale + s * 0.58, 5.07, z], [scale + s * 0.63, 5.07, z], 0.265);
    k.rod('steel', hue.steel, [scale, dial, z + 0.82], [scale, dial, z + 1.02], 0.59, 0.59, 32);
    k.rod('paint', 0x142730, [scale, dial, z + 1.02], [scale, dial, z + 1.05], 0.51, 0.51, 32);
    for (let i = -8; i <= 8; i++) {
      const t = i * 0.22;
      k.box('lamp', new T.Color(i > 6 ? 0xff9162 : 0xb7e2e8).multiplyScalar(lit ? 1.8 : 0.08),
        [scale - 0.425 * Math.sin(t), dial + 0.425 * Math.cos(t), z + 1.065],
        [0.024, i % 4 ? 0.06 : 0.12, 0.02], { rot: [0, 0, t], bevel: 0 });
    }
  });
  k.part('roller bed', () => {
    for (const s of [-1, 1]) {
      const edge = z + s * 0.657;
      k.box('paint', 0x335463, [centre, deck - 0.31, edge], [8.02, 0.28, 0.093]);
      k.box('paint', 0xbeb99e, [centre, deck - 0.19, edge + 0.048], [8, 0.035, 0.02], { bevel: 0 });
      for (let i = 0; i <= 4; i++) {
        const x = centre - 3.8 + i * 1.9;
        k.box('machine', hue.dark, [x, 0.25, edge], [0.16, 0.5, 0.16]);
        k.box('steel', hue.steel, [x, 0.04, edge], [0.31, 0.08, 0.28]);
      }
    }
    k.box('machine', hue.dark, [centre, 0.475, z], [7.95, 0.18, 1.27]);
    for (const x of [7.83, 15.92]) {
      k.box('rubber', 0x23262b, [x, 0.81, z], [0.07, 0.52, 1.35]);
      k.box('paint', hue.hazard, [x, 1.08, z], [0.085, 0.08, 1.36]);
    }
    for (let i = 0; i < rollers; i++) {
      const x = start + pitch * i;
      k.box('steel', 0x737b80, [x, deck - 0.18, z + 0.674], [0.158, 0.14, 0.12]);
      k.rod('machine', hue.dark, [x, deck - radius, z + 0.6], [x, deck - radius, z + 0.737], 0.04);
    }
  });
}

/** The closed weighing vessel belongs to the line, even when it is empty. */
function lot(m: Matter) {
  const k = new Kit();
  k.part('sealed lot', () => {
    k.box('steel', 0x9da1a1, [0, 0.06, 0], [1.46, 0.12, 1.06]);
    k.box('paint', 0x8c341c, [0, 0.72, 0], [1.28, 1.2, 0.94], { bevel: 0.09 });
    k.box('machine', 0x41494e, [0, height - 0.06, 0], [1.42, 0.12, 1.04]);
    for (let i = -3; i <= 3; i++) k.box('paint', 0xb64c24, [0.134 * i, 0.7, 0.47], [0.059, 0.96, 0.048]);
    for (const x of [-0.61, 0.61]) for (const side of [-1, 1])
      k.box('steel', 0x7d848a, [x, 0.72, side * 0.46], [0.1, 1.22, 0.1]);
    k.box('paint', 0xf3daa4, [-0.15, 0.97, 0.496], [0.46, 0.27, 0.019]);
    for (const j of [0, 1, 2, 4, 7, 8, 10]) k.box('shade', 0x212222, [-0.33 + j * 0.035, 0.97, 0.51], [0.018, 0.2, 0.012]);
  });
  return m.mesh(k, 'Lot');
}

export function weighLine(m: Matter, root: T.Group, heard: Chorus, lit: boolean) {
  const roll = new Kit(), grip = new Kit(), wires = new Kit(), hand = new Kit();
  roll.part('roller', () => {
    roll.rod('steel', 0x949c9d, [0, 0, -0.6], [0, 0, 0.6], radius, radius, 16);
    roll.box('steel', 0xd39829, [0, 0.111, 0], [0.04, 0.006, 1.18], { bevel: 0 });
  });
  const first = m.mesh(roll, 'Roller');
  const bank = Array.from({ length: rollers }, (_, i) => {
    const wheel = i === 0 ? first : first.clone();
    wheel.position.set(start + i * pitch, deck - radius, z);
    root.add(wheel);
    return wheel;
  });
  grip.part('weighing head', () => {
    grip.box('paint', hue.hazard, [0, 0.11, 0], [1.4, 0.22, 1]);
    for (const x of [-0.45, 0.45]) {
      grip.box('steel', 0x535b63, [x, 0.12, 0], [0.19, 0.24, 1.02]);
      lamp(grip, hue.warm, lit ? 3 : 0, [x, 0.11, 0.53], [0.105, 0.065, 0.04]);
    }
  });
  // The ropes are built at their shortest length and only ever extend.
  const short = winch - WEIGH.high - 0.24;
  wires.part('weighing ropes', () => {
    for (const x of [-0.45, 0.45]) wires.rod('steel', hue.steel, [x, 0, 0], [x, short, 0], 0.024);
  });
  hand.part('scale needle', () => {
    hand.box('paint', 0xfba338, [0, 0.18, 0], [0.044, 0.4, 0.024]);
    hand.rod('steel', hue.steel, [0, 0, -0.012], [0, 0, 0.035], 0.082);
  });
  const load = lot(m), head = m.mesh(grip, 'Lifting head'), ropes = m.mesh(wires, 'Wire ropes'), needle = m.mesh(hand, 'Needle');
  root.add(load, head, ropes, needle);
  needle.position.set(scale, dial, z + 1.1);
  let seconds = 0, running = false;
  function pose(dt: number) {
    if (running) seconds += dt;
    const p = weighing(seconds);
    load.position.set(p.x, p.bottom, z);
    head.position.set(scale, p.head, z);
    ropes.position.set(scale, p.head + 0.24, z);
    ropes.scale.y = (winch - ropes.position.y) / short;
    needle.rotation.z = 1.7 - 2.6 * T.MathUtils.smootherstep(p.bottom - deck, 0, 0.22);
    for (const roller of bank) roller.rotation.z = -(p.x - from) / radius;
    const at = [scale, p.head, z] as const;
    const speed = heard.speed('cable', p.head);
    const travel = heard.speed('roller-bed', p.x);
    const weighed = heard.passes('top', p.bottom, deck + 1.15);
    const lock = heard.passes('grip', p.locked ? 1 : 0, 1);
    const landed = heard.passes('bed', p.bottom === deck ? 1 : 0, 1);
    const release = heard.passes('free', p.locked ? 0 : 1, 1);
    if (!running || dt <= 0) return;
    heard.motor('weigh', 'room/hoist', [scale, winch, z], speed, 1.15, 0.58);
    heard.motor('rollers', 'room/rollers', [p.x, deck - radius, z], travel, 1.6, .65);
    if (weighed) heard.strike('scale', [scale, dial, z + 1.1]);
    if (lock) heard.strike('hook', at);
    if (landed) heard.strike('rest', [scale, deck, z]);
    if (release) heard.strike('release', at);
  }
  pose(0);
  return {
    pose,
    stock(available: boolean) {
      // A reading can arrive halfway through a lift. Keep both supports
      // and the vessel in their exact places until the next lot is ready.
      const was = running;
      running = available && lit;
      return running !== was;
    },
  };
}
