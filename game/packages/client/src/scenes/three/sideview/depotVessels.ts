/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { RESOURCES, type ResourceId } from '@atg/shared';
import * as T from 'three';
import type { Vessel } from './depotPlan';
import type { Plates } from './frame';
import { Kit } from './kit';
import { hue, lamp } from './machines';
import type { Matter } from './matter';

/** Enamel of the shell and the lit colour behind the gauge. */
export function colours(id: ResourceId): [number, number] {
  if (id === 'water' || id === 'heavy_water') return [0x217087, 0x54defa];
  if (id === 'hydrogen' || id === 'oxygen' || id === 'deuterium') return [0x90a7ad, 0x83cfff];
  if (id.startsWith('fuel_')) return [0x924022, 0xff9a32];
  if (id.startsWith('food_')) return [0x64764b, 0xd7e687];
  if (id.startsWith('med_')) return [0xc1bba8, 0x7affbb];
  if (RESOURCES[id].tier === 'crystal') return [0x4d6379, 0x95c1fa];
  if (id === 'ore' || id === 'gold') return [0xb26929, 0xffbc51];
  return [0x566774, 0xb5dcdf];
}

/** A strip only changes height when the colony sends a new reading. It is
 * settled with the structure and never costs a matrix update per frame. */
export function column(m: Matter, root: T.Group, name: string, colour: number, lit: boolean,
  x: number, y: number, z: number, width: number, height: number) {
  const k = new Kit();
  k.part(name, () => {
    const ink = new T.Color(colour).multiplyScalar(lit ? 1.8 : 0.6);
    k.box(lit ? 'gauge' : 'paint', ink, [0, height / 2, 0], [width, height, 0.005], { bevel: 0 });
  });
  const bar = m.mesh(k, name);
  root.add(bar);
  let last = -1, base = -1;
  return (share: number, below = 0) => {
    if (share === last && below === base) return false;
    last = share; base = below;
    bar.visible = share > 0;
    bar.position.set(x, y + height * below, z);
    bar.scale.y = share;
    bar.updateMatrix();
    return true;
  };
}

/** A pressure tank has domed ends and a manifold. A silo drains through
 * a tapered hopper. Dry bins have stiffened sides and a sliding discharge gate. */
export function vessel(k: Kit, plates: Plates, p: Vessel, n: number, lit: boolean, root: T.Group, m: Matter) {
  const { x, y, z, width: w, height: h, kind, resource } = p;
  const [shell, ink] = colours(resource), r = w * 0.405, tall = h > 5, floor = h * 0.21, rim = h * 0.88;
  const face = w * 0.44, glass = w * 0.33, bottom = h * 0.28, length = h * 0.46;
  const name = kind + ' ' + n;
  k.part(name, () => k.at([x, y, z], 0, (a) => {
    // Bolted feet, well apart from the discharge valve.
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      const px = s * r * 0.64, pz = t * r * 0.64;
      a.box('steel', 0x565e65, [px, 0.04, pz], [0.31, 0.08, 0.32]);
      a.box('paint', hue.dark, [px, floor / 2 + 0.04, pz], [0.13, floor - 0.08, 0.14]);
      if (tall) a.box('paint', hue.hazard, [px, 0.35, pz], [0.14, 0.32, 0.15]);
    }
    const drum = (low: number, high: number, a0: number, a1: number, c: number) =>
      a.rod('paint', c, [0, low, 0], [0, high, 0], a0, a1, tall ? 32 : 20);
    if (kind === 'bin') {
      a.box('panel', shell, [0, (floor + rim) / 2, 0], [r * 2, rim - floor, r * 2], { bevel: 0.06 });
      for (const side of [-1, 1]) {
        a.box('steel', hue.steel, [side * (r - 0.03), (rim + floor) / 2, r], [0.09, rim - floor, 0.09]);
        for (let i = 1; i < (tall ? 10 : 4); i++)
          a.box('paint', shell, [side * r * 0.76, floor + (rim - floor) * i / (tall ? 10 : 4), r], [r * 0.3, 0.06, 0.07]);
      }
      a.box('machine', 0x414951, [0, floor * 0.72, 0], [r, floor * 0.56, r * 1.2]);
      a.box('steel', hue.steel, [0, floor * 0.45, r * 0.28], [r * 1.25, 0.06, r * 1.46]);
      a.box('paint', hue.hazard, [0, floor * 0.45, r * 1.04], [r * 0.55, 0.11, 0.08]);
      a.box('paint', 0x303c45, [0, rim, 0], [2 * r + 0.11, 0.12, 2 * r + 0.11]);
      a.ribs('paint', shell, [0, rim + 0.09, r * 0.8], 1.65 * r, 0.1, 0.18, 0.04);
    } else {
      const tank = kind === 'tank';
      drum(floor, rim, r, r, shell);
      drum(tank ? floor * 0.53 : floor * 0.33, floor, r * (tank ? 0.56 : 0.19), r, shell);
      drum(rim, h * 0.955, r, r * (tank ? 0.58 : 0.24), tank ? 0xafb9b9 : shell);
      drum(h * 0.955, h * 0.993, r * 0.23, r * 0.23, hue.dark);
      for (const at of [floor, floor + 0.08 * h, rim - 0.11 * h, rim]) {
        const d = tall ? 0.065 : 0.029;
        drum(at - d, at + d, r + 0.04, r + 0.04, at === rim ? shell : 0x424e57);
      }
      // Return pipe from the valve to the shoulder. An inspection wheel faces the lane.
      const pipe = r * 0.84, out = r * 0.76, radius = tall ? 0.073 : 0.036;
      a.hose('steel', 0x849598, [[0, floor * 0.45, 0], [0, floor * 0.45, out],
        [pipe, floor * 0.45, out], [pipe, floor, out], [pipe, rim - 0.24, out],
        [pipe, rim, out], [pipe * 0.6, rim + 0.04, 0.32 * r]], radius, 26, 7);
      a.rod('machine', hue.dark, [0, floor * 0.52, out], [0, floor * 0.52, r + 0.09], radius * 1.5);
      const wheel = tall ? 0.23 : 0.11;
      a.add('paint', tank ? 0x983821 : hue.hazard, new T.TorusGeometry(wheel, 0.024, 5, 14).translate(0, floor * 0.52, r + 0.1));
      for (const i of [-1, 1]) a.rod('paint', hue.dark, [-wheel * 0.7, floor * 0.52 - i * wheel * 0.7, r + 0.1],
        [wheel * 0.7, floor * 0.52 + i * wheel * 0.7, r + 0.1], 0.016, 0.016, 5);
    }
    // A black recess, brass graduations, the sealed glass and the large painted identifier.
    a.box('paint', 0x343e43, [0, h * 0.52, face - 0.055], [glass + 0.23, length + 0.22, 0.18]);
    a.box('shade', 0x0c181e, [0, bottom + length / 2, face + 0.046], [glass + 0.06, length + 0.055, 0.022], { bevel: 0 });
    for (let i = 0; i <= 10; i++) {
      const width = i % 5 === 0 ? 0.093 : 0.05;
      a.box('paint', 0xdcc493, [glass / 2 + 0.04 + width / 2, bottom + i * length / 10, face + 0.075], [width, 0.016, 0.022], { bevel: 0 });
    }
    a.box('glass', 0xbfe5ef, [0, bottom + length / 2, face + 0.122], [glass + 0.015, length + 0.018, 0.018], { bevel: 0 });
    a.box('paint', 0x1d343c, [0, h * 0.82, face - 0.015], [w * 0.55, h * 0.1, 0.16]);
    lamp(a, ink, lit ? 2.4 : 0, [0, h * 0.875, face + 0.035], [w * 0.38, 0.026, 0.025]);
  }));
  plates.put(String(n).padStart(2, '0'), [x, y + h * 0.82, z + face + 0.07], Math.min(h * 0.094, 0.58));
  return column(m, root, 'Contents ' + n, ink, lit, x, y + bottom, z + face + 0.085, glass, length);
}
