/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
import * as T from 'three';
import type { Kit, V3 } from './kit';
import { lamp } from './machines';
import { shine, tone } from './labLooks';
import { CORE } from './labPlan';

const round = (a: number, r: number, y: number): V3 => [CORE.x + Math.cos(a) * r, y, CORE.z + Math.sin(a) * r];
/** The utility core that the building wears outside: a dark shaft in split pearl armour, lit slots
 * and the brass spiral of its main. Level two sets the cradle on it, level three the crown. */
export function core(k: Kit, level: number, on: number) {
  const { x, z, foot, armour, top } = CORE;
  k.part('core', () => {
    k.rod('machine', tone.carbon, [x, 0, z], [x, 0.3, z], foot, foot - 0.1, 36);
    k.rod('machine', tone.slate, [x, 0.3, z], [x, top - 0.6, z], 0.5, 0.5, 32);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 2 + (i + 0.5) * (Math.PI / 3);
      k.box('panel', tone.pearl, round(a, armour - 0.06, 2.65), [0.12, 3.9, 0.56], { rot: [0, -a, 0], bevel: 0.03 });
    }
    for (let i = -1; i <= 1; i++) for (const y of [1.6, 3.6]) lamp(k, tone.amber, 3.4 * on, round(Math.PI / 2 + i * (Math.PI / 3), 0.512, y), [0.09, 1, 0.03]);
    k.hose('paint', tone.brass, Array.from({ length: 25 }, (_, i) => round(-Math.PI / 2 + i * 0.75, armour + 0.13, 0.5 + i * 0.17)), 0.06, 150, 9);
    k.rod('machine', tone.carbon, [x, top - 0.6, z], [x, top - 0.34, z], 0.6, 0.9, 32);
    k.rod('steel', tone.brass, [x, top - 0.34, z], [x, top - 0.28, z], 0.94, 0.94, 32);
    k.rod('panel', tone.pearl, [x, top - 0.28, z], [x, top - 0.06, z], 0.92, 0.84, 32);
    k.rod('machine', tone.joint, [x, top - 0.06, z], [x, top, z], 0.6, 0.5, 28);
  });
  if (level > 1) k.part('cradle', () => {
    k.rod('steel', tone.brass, [x, top + 0.01, z], [x, top + 0.16, z], 0.34, 0.42, 18);
    k.rod('panel', tone.cobalt, [x, top + 0.16, z], [x, top + 0.62, z], 0.42, 1.06, 6);
    k.rod('steel', tone.blue, [x, top + 0.62, z], [x, top + 0.69, z], 1.1, 1.1, 6);
    k.rod('machine', tone.joint, [x, top + 0.69, z], [x, top + 0.71, z], 0.96, 0.96, 6);
    k.rod('steel', 0x9aa6ac, [x, top + 0.71, z], [x, top + 0.84, z], 0.28, 0.18, 16);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.rod('steel', tone.ice, round(i * (Math.PI / 3), 1.04, top + 0.68), round(i * (Math.PI / 3) + s * (Math.PI / 6), 0.72, top + 2), 0.02, 0.02, 7);
    for (let i = 0; i < 6; i++) k.rod('steel', tone.ice, round((i - 0.5) * (Math.PI / 3), 0.72, top + 2), round((i + 0.5) * (Math.PI / 3), 0.72, top + 2), 0.022, 0.022, 7);
  });
  if (level > 2) k.part('cradle', () => {
    k.rod('panel', tone.cobalt, [x, top + 2.03, z], [x, top + 2.68, z], 0.68, 0.05, 6);
    for (let i = 0; i < 6; i++) k.rod('steel', tone.ice, round((i + 0.5) * (Math.PI / 3), 0.72, top + 2.03), [x, top + 2.72, z], 0.022, 0.016, 7);
    for (let i = 0; i < 3; i++) lamp(k, tone.blue, 5 * on, round(Math.PI / 2 + (i - 1) * (Math.PI / 3), 1.13, top + 0.655), [0.34, 0.07, 0.07]);
    k.rod('lamp', shine(tone.ice, 6 * on), [x, top + 2.72, z], [x, top + 2.9, z], 0.08, 0.03, 12);
  });
}
/** The sample in the cradle: it turns while the lines work. */
export const sample = (k: Kit, on: number) => k.part('core sample', () => k.add('gauge', shine(tone.ice, 0.3 + 1.3 * on), new T.OctahedronGeometry(0.27, 0)));
