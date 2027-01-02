/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** The one ordered piece and the tools that follow its clock. */
import * as T from 'three';
import type { FoundryFacts } from '../../../interior/foundry';
import { paint as p, type Paint } from '../atelier';
import { weapon } from '../architecture/yardStock';
import type { Chorus } from './chorus';
import { BENCH_X, DECK, FAN, gaugeAt, HALL, MID, PORTAL, SKID, TAP, TEETH, TOWER, UNIT, VENTS } from './foundryPlan';
import { Kit } from './kit';
import { lamp } from './machines';
import type { Matter } from './matter';
import { chance, Streaks } from './streaks';
import { armOf } from './workshopArm';
import { BENCH, benchAt, ROUND, TOOL_ARM } from './workshopPlan';

/** Use the actual profile, collars and connector banks of the map. A
 * board lies on a human bench. Its map symbol is enlarged to be legible. */
const BOARD = 4.35;
const TILT = Math.PI / 5, COS = Math.cos(TILT), SIN = Math.sin(TILT);
const SEAT = BENCH.top + 0.083 + 0.0875 * BOARD * SIN;
const slope = (y: number, z: number) => [y * COS - z * SIN, y * SIN + z * COS] as const;

/** The cradle stays with the bench even when its seat is empty. */
export function cradle(k: Kit) {
  k.part('cradle', () => {
    const [y, z] = slope(-0.025, 0);
    k.box('machine', p.slate, [BENCH_X, SEAT + y, BENCH.z + z], [1.84, 0.044, 0.76], { rot: [TILT, 0, 0] });
    for (const s of [-1, 1]) {
      const x = BENCH_X + s * 0.61;
      for (const u of [-0.24, 0.24]) {
        const height = SEAT - BENCH.top - 0.047 / COS - u * Math.tan(TILT);
        k.box('steel', p.steel, [x, BENCH.top + height / 2, BENCH.z + u], [0.09, height, 0.084]);
      }
      k.box('paint', p.ochre, [BENCH_X + s * 0.893, SEAT + y, BENCH.z + z], [0.06, 0.15, 0.78], { rot: [TILT, 0, 0] });
    }
  });
}
const tint = (c: Paint) => typeof c === 'number' ? c : c.color;
export function ordered(k: Kit, piece: NonNullable<FoundryFacts['piece']>) {
  const { item, board, stage } = piece;
  const scale = board ? BOARD : UNIT;
  k.part('workpiece', () => k.at(board ? [BENCH_X, SEAT, BENCH.z] : [MID, SKID.top + 0.003, SKID.z],
    board ? 0 : Math.PI, a => {
      weapon({
        box(c, at, size, rot) {
          const [x, y, z] = at;
          if (board) {
            a.box(c === p.brass ? 'steel' : 'paint', tint(c), [x, ...slope(y, z)], size,
              { rot: [TILT, 0, 0], bevel: 0.021 / scale });
            return;
          }
          a.box('paint', tint(c), at, size, { rot, bevel: 0.021 / scale });
          if (c === p.ochre) {
            const sign = Math.sign(z);
            a.rod('steel', p.slate, [x, y, z], [x, y, z + sign * 0.006], 0.0071, 0.0071, 12);
            a.rod('steel', p.steel, [x, y, z + sign * 0.006], [x, y, z + sign * 0.007], 0.0045, 0.0045, 6);
          } else if (c === p.slate) {
            for (let i = -3; i <= 3; i++) {
              const u = x + i * 0.041, v = z - size[2] / 2;
              a.box('steel', p.joint, [u, y, v], [0.032, 0.019, 0.003], { bevel: 0.001 });
              for (const d of [-0.011, 0.011])
                a.rod('steel', p.steel, [u + d, y, v], [u + d, y, v - 0.003], 0.0026, 0.0026, 6);
            }
          }
        },
        beam(c, from, to, r, tip = r) {
          a.rod('steel', tint(c), from, to, r, tip, 32);
          // The two turned ends have shallow seams, distinct from the
          // heavy brass collars which count the grade of the order.
          const [x, y, z] = from;
          for (const t of [0.09, 0.16, 0.86]) {
            const u = x + (to[0] - x) * t, v = r + (tip - r) * t;
            a.rod('steel', t === 0.16 ? p.steel : p.slate, [u, y, z], [u + 0.002, y, z], v + 0.0007, v + 0.0007, 32);
          }
        },
        drum(c, [x, y, z], r, h, top) {
          a.rod('steel', tint(c), [x + h / 2, y, z], [x - h / 2, y, z], r, top, 32);
          if (c !== p.brass) return;
          for (const s of [-1, 1]) {
            const u = x + s * (h / 2 - 0.0015);
            a.rod('steel', p.joint, [u - 0.0007, y, z], [u + 0.0007, y, z], r + 0.0004, r + 0.0004, 32);
          }
          for (let i = 0; i < 16; i++) {
            if (i % 8 === 0) continue; // the two side blocks
            const angle = i * Math.PI / 8;
            const face = (d: number) => [x, y + d * Math.sin(angle), z + d * Math.cos(angle)] as const;
            a.rod('steel', p.slate, face(r - 0.001), face(r + 0.0018), 0.0027, 0.0027, 6);
          }
        },
      }, [0, 0, 0], item, true, stage);
    }, scale));
}

function carriage(k: Kit, on: number) {
  k.box('machine', p.ochre, [0, -0.5, 0], [2.28, 1, 1.5], { bevel: 0.13 });
  k.box('steel', p.slate, [0, -0.96, 0], [2.03, 0.15, 1.56]);
  for (const x of [-0.71, 0.71]) {
    k.rod('machine', p.carbon, [x, -0.44, -0.87], [x, -0.44, 0.87], 0.35, 0.35, 18);
    k.rod('steel', p.brass, [x, -0.44, 0.87], [x, -0.44, 0.91], 0.22, 0.22, 16);
    k.rod('steel', p.black, [x, -0.44, 0.91], [x, -0.44, 0.94], 0.11, 0.11, 8);
  }
  lamp(k, p.amber, 3 * on, [0, -0.57, 0.79], [0.51, 0.13, 0.08]);
}

function caliper(k: Kit, on: number) {
  k.box('machine', p.frost, [0, -0.13, 0], [1.71, 0.26, 4.9], { bevel: 0.055 });
  k.box('paint', p.ochre, [0, 0.14, 0], [1.59, 0.28, 1.39]);
  k.rod('steel', p.brass, [0, -0.65, 0], [0, -0.26, 0], 0.59, 0.72, 20);
  for (const s of [-1, 1]) {
    const z = s * 2.56;
    k.box('paint', p.ochre, [0, -1.7, z], [0.87, 3.42, 0.3], { bevel: 0.055 });
    k.box('steel', p.steel, [0, -1.72, z + s * 0.16], [0.36, 2.94, 0.06]);
    k.girder('steel', p.steel, [0, 0.28, s * 0.34], [0, -0.07, z], 0.13, 0.11);
    k.box('machine', p.slate, [0, -3.39, z], [1.07, 0.37, 0.48]);
    lamp(k, p.blue, 4 * on, [0, -3.39, z + 0.246], [0.73, 0.114, 0.02]);
    for (const y of [-0.41, -0.84]) k.box('paint', p.black, [0, y, z], [0.9, 0.19, 0.49]);
  }
}

/** As at the smelter, streaks run over a steady bed of light. The fall
 * accelerates from the lip into the trough. Nothing fires or flashes. */
function pouring(m: Matter, root: T.Group) {
  const { x, z, lip, bottom, end } = TAP;
  const k = new Kit(), fall = lip - bottom, reach = end - x - 0.19;
  const path = (u: number) => [x, lip - u * u * fall, z + 0.27 + 0.59 * u] as const;
  k.part('metal', () => {
    lamp(k, 0xff6a12, 6, [x, lip + 0.051, z - 2.286], [0.76, 0.09, 5.13]);
    for (let i = 0; i < 10; i++) k.rod('lamp', new T.Color(0xff741c).multiplyScalar(5.8), path(i / 10), path((i + 1) / 10), 0.204 - i * 0.009, 0.2 - i * 0.009, 10);
    lamp(k, 0xff6818, 5.4, [x + reach / 2 - 0.16, bottom, z + 0.86], [reach + 0.32, 0.125, 0.77]);
  });
  const hot = m.mesh(k, 'Pour'), stream = new Streaks(60, 0xffc478, [0.053, 0.165, 0.052]);
  const run = new Streaks(42, 0xffc27a, [0.24, 0.017, 0.068]);
  root.add(hot, stream.mesh, run.mesh);
  return (time: number, lit: boolean) => {
    hot.visible = stream.mesh.visible = run.mesh.visible = lit;
    if (!lit) return;
    stream.set((i, point) => {
      const u = (chance(i, 1) + time * 1.61) % 1;
      point.set(...path(u)); point.x += (chance(i, 2) - 0.5) * 0.16; point.z += 0.17 - 0.07 * u;
      return 0.6 + chance(i, 3) * 0.4;
    });
    run.set((i, point) => {
      const u = (chance(i, 1) + time * 0.82 / reach) % 1;
      point.set(x + u * (reach - 0.14), bottom + 0.069, z + 0.86 + (chance(i, 2) - 0.5) * 0.68);
      return 0.6 + 0.4 * chance(i, 4);
    });
  };
}

export function foundryLine(m: Matter, root: T.Group, heard: Chorus, level: number, piece: FoundryFacts['piece'], on: number) {
  const part = (name: string, draw: (k: Kit) => void, group = root) => {
    const k = new Kit(); k.part(name, draw);
    const g = m.mesh(k, name); group.add(g); return g;
  };
  const pot = !!piece && !piece.board;
  const pour = pot ? pouring(m, root) : null;
  const carrier = new T.Group(), top = PORTAL.low - 0.365;
  carrier.name = 'Hoist'; root.add(carrier);
  part('Carriage', k => carriage(k, on), carrier);
  const jaws = part('Caliper', k => caliper(k, on), carrier);
  const wires = part('Cables', k => {
    for (const x of [-0.57, 0.57]) for (const z of [-0.49, 0.49])
      k.rod('steel', p.joint, [x, 0, z], [x, -1, z], 0.051, 0.051, 8);
  }, carrier);
  wires.position.y = -1.032;
  const shutters = TEETH.flatMap(x => VENTS.map(y => {
    const g = part('Louvre', k => {
      k.box('steel', p.steel, [0, 0, 0], [3.36, 1.22, 0.2], { bevel: 0.06 });
      k.box('paint', p.frost, [0, 0.48, 0.107], [3.24, 0.1, 0.035]);
      for (let i = -3; i <= 3; i++) k.box('machine', p.slate, [i * 0.434, -0.1, 0.106], [0.056, 0.89, 0.04]);
    });
    g.position.set(x, y, HALL.near); return g;
  }));
  const head = level < 2 ? null : part('Alignment head', k => {
    k.rod('steel', p.steel, [0, 0, 0], [0, 0.39, 0], 0.93, 0.93, 24);
    k.box('panel', p.pearl, [0, 1.11, 0], [3.69, 1.44, 1.55], { bevel: 0.16 });
    for (const x of [-1.12, 0, 1.12]) {
      k.rod('paint', p.cobalt, [x, 1.14, 0.72], [x, 1.14, 1.41], 0.47, 0.47, 16);
      k.rod('steel', p.brass, [x, 1.14, 1.41], [x, 1.14, 1.45], 0.41, 0.41, 16);
      k.rod('glass', p.blue, [x, 1.14, 1.45], [x, 1.14, 1.51], 0.35, 0.35, 16);
    }
  });
  head?.position.set(TOWER.x, TOWER.pivot + 0.005, TOWER.z);
  const fan = level < 3 ? null : part('Extractor wheel', k => {
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3;
      k.box('panel', i ? p.frost : p.ochre, [1.5 * Math.cos(angle), 1.5 * Math.sin(angle), 0],
        [2, 0.68, 0.2], { rot: [0, 0, angle + 0.21], bevel: 0.075 });
    }
    k.rod('steel', p.brass, [0, 0, -0.17], [0, 0, 0.55], 0.59, 0.52, 16);
  });
  fan?.position.set(FAN.x, FAN.y, FAN.z);
  const arm = armOf(m, root, BENCH_X, TOOL_ARM, piece?.board ? on : 0, 'Bench reader', 'lens');
  const boardTop = BOARD * (piece?.stage === 1 ? 0.034 : 0.072);
  let clock = 0;
  return (dt: number, pace: number) => {
    clock += dt * pace;
    const { x, y } = gaugeAt(pot ? clock : 0);
    carrier.position.set(x, top, SKID.z);
    jaws.position.y = y - top;
    wires.scale.y = top - y - 1.312;
    const angle = -0.45 * (1 - Math.cos(clock * Math.PI / 2));
    for (const g of shutters) g.rotation.x = angle;
    if (head) head.rotation.y = clock * Math.PI / 3 - 0.31;
    // At human scale a half-speed shaft keeps the tips below 6 m/s.
    if (fan) fan.rotation.z = clock * Math.PI / 1.6;
    if (piece?.board) {
      const a = benchAt(clock), [up, reach] = slope(boardTop, a.z);
      arm([a.x, SEAT + up + ROUND.gap, BENCH.z + reach]);
      const speed = Math.hypot(heard.speed('reader x', a.x), heard.speed('reader z', a.z));
      if (pace) heard.motor('bench', 'room/finish', [BENCH_X + a.x, SEAT + up, BENCH.z + reach], speed, 0.2, 0.32);
    } else arm([0, 1.38, -7.86]);
    pour?.(clock, pace > 0);
    const speed = heard.speed('gauge', x), lift = heard.speed('lift', y), swing = heard.speed('louvre', angle);
    if (!pace) return;
    for (const u of TEETH) heard.motor('vent/' + u, 'vent', [u, VENTS[1]!, HALL.near], swing, 0.71, 0.11);
    if (head) heard.motor('alignment', 'wheel', [TOWER.x, TOWER.pivot, TOWER.z], pace, 1, 0.19);
    if (fan) heard.motor('extractor', 'fan', [FAN.x, FAN.y, FAN.z], pace, 1, 0.24);
    if (pot) {
      heard.motor('carriage', 'room/rail', [x, top, SKID.z], speed, 5.4, 0.32);
      heard.motor('hoist', 'cable', [x, top - 1, SKID.z], lift, 0.62, 0.22);
      heard.motor('caliper', 'sampler', [x, y - 3.39, SKID.z + 2.56], speed, 5.4, 0.26);
      heard.voice({ id: 'tap', clip: 'pour', at: [TAP.x, TAP.bottom + 0.25, TAP.z + 0.86], power: 0.44 * Math.sqrt(pace) });
    }
  };
}
