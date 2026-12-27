/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 | docs/MANUAL_PLAN.md §10.134 */
import { BASIC_RESOURCES } from '@atg/shared';
import { Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { paint as p, TAU, type Atelier, type XYZ } from '../atelier';

const radial = (angle: number, radius: number, y: number): XYZ =>
  [radius * Math.sin(angle), y, radius * Math.cos(angle)];

/** The two scales share the same casting. The close view exposes the latches,
 * the inlet vanes and a safety rail around the fixed bins. */
export function buildSeparator(base: Atelier, head: Atelier, close = false) {
  const count = BASIC_RESOURCES.length;
  const spokes = (f: (angle: number, i: number) => void) => {
    for (let i = 0; i < count; i++) f(TAU * i / count, i);
  };
  base.as('footing', () => {
    base.drum(p.slate, [0, 0.099, 0], 0.408, 0.046, 0.385, 24);
    base.drum(p.brass, [0, 0.123, 0], 0.38, 0.011, 0.38, 24);
    base.drum(p.carbon, [0, 0.133, 0], 0.375, 0.012, 0.375, 24);
  });
  // The drive shaft rises from the collection sump through the slewing ring.
  base.drum(p.steel, [0, 0.202, 0], 0.206, 0.136, 0.147, 12);
  base.drum(p.terra, [0, 0.324, 0], 0.142, 0.166, 0.142, 12);
  base.drum(p.carbon, [0, 0.414, 0], 0.172, 0.04, 0.172, 24);
  base.drum(p.brass, [0, 0.442, 0], 0.163, 0.02, 0.163, 24);
  base.drum(p.joint, [0, 0.461, 0], 0.148, 0.025, 0.148, 24);
  spokes((a, i) => {
    const at = (r: number, y: number) => radial(a, r, y);
    const turn: XYZ = [0, a, 0];
    const colour = [p.ochre, p.pearl, p.mint][i % 3]!;
    // Each throat has its own angled pipe, lined hopper, collar and inspection slit.
    base.beam(p.steel, at(0.152, 0.196), at(0.322, 0.18), 0.025, 0.023, false, 8);
    base.drum(p.slate, at(0.322, 0.173), 0.046, 0.069, 0.046, 8);
    base.drum(colour, at(0.322, 0.231), 0.032, 0.057, 0.066, 8);
    base.drum(colour, at(0.322, 0.293), 0.066, 0.068, 0.066, 8);
    base.drum(p.steel, at(0.322, 0.328), 0.073, 0.015, 0.073, 8);
    base.drum(p.black, at(0.322, 0.336), 0.058, 0.004, 0.058, 8);
    base.drum(p.brass, at(0.322, 0.254), 0.068, 0.009, 0.068, 8);
    base.drum(p.brass, at(0.322, 0.339), 0.037, 0.005, 0.037, 8);
    base.drum(p.joint, at(0.322, 0.342), 0.03, 0.003, 0.03, 8);
    base.box(p.joint, at(0.386, 0.29), [0.031, 0.048, 0.006], turn);
    base.box(p.brass, at(0.39, 0.283), [0.017, 0.027, 0.004], turn);
    base.beam(p.steel, at(0.139, 0.25), at(0.159, 0.404), 0.009);
    const rail = close ? 0.418 : 0.404;
    const top = close ? 0.249 : 0.201;
    base.beam(p.ochre, at(rail, 0.116), at(rail, top), 0.005);
    base.beam(p.ochre, at(rail, top), radial(a + TAU / count, rail, top), 0.005);
    base.beam(p.steel, at(0.375, 0.116), at(rail, 0.116), 0.014);
    if (close) {
      for (const sign of [-1, 1]) {
        base.box(p.frost, radial(a + sign * 0.123, 0.368, 0.305), [0.01, 0.055, 0.012], turn);
        base.drum(p.brass, radial(a + sign * 0.198, 0.322, 0.335), 0.006, 0.01, 0.006, 6);
      }
    }
  });

  // One rigid, balanced head. The downpipe sweeps clear of all the collars.
  head.as('plant', () => {
    head.drum(p.steel, [0, 0.487, 0], 0.203, 0.034, 0.203, 24);
    head.drum(p.ochre, [0, 0.529, 0], 0.186, 0.052, 0.176, 12);
    head.drum(p.black, [0, 0.564, 0], 0.172, 0.024, 0.172, 24);
    head.drum(p.pearl, [0, 0.627, 0], 0.129, 0.106, 0.217, 12);
    head.drum(p.brass, [0, 0.683, 0], 0.227, 0.018, 0.227, 24);
    head.drum(p.black, [0, 0.694, 0], 0.202, 0.01, 0.202, 24);
    head.drum(p.steel, [0, 0.7, 0], 0.177, 0.006, 0.177, 24);
    head.drum(p.joint, [0, 0.705, 0], 0.16, 0.005, 0.16, 24);
    head.drum(p.steel, [0, 0.737, 0], 0.098, 0.084, 0.044, 12);
    head.drum(p.brass, [0, 0.756, 0], 0.07, 0.011, 0.06, 12);
    head.drum(p.ochre, [0, 0.789, 0], 0.046, 0.026, 0.034, 12);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      head.box(i % 2 ? p.ochre : p.pearl, radial(a, 0.125, 0.716), [0.019, 0.042, 0.153], [0, a + 0.31, 0]);
      head.beam(p.brass, radial(a, 0.196, 0.492), radial(a, 0.21, 0.68), 0.009);
      head.drum(p.frost, radial(a, 0.215, 0.693), 0.008, 0.01, 0.008, 6);
      if (close) head.beam(p.steel, radial(a, 0.203, 0.5), radial(a + Math.PI / 3, 0.22, 0.679), 0.005);
    }
    head.box(p.ochre, [0, 0.507, 0.257], [0.102, 0.058, 0.2]);
    for (let i = 0; i < 5; i++)
      head.box(p.joint, [0, 0.539, 0.217 + i * 0.028], [0.076, 0.008, 0.012]);
    head.drum(p.steel, [0, 0.451, 0.322], 0.05, 0.081, 0.053, 12);
    head.drum(p.ochre, [0, 0.398, 0.322], 0.033, 0.034, 0.051, 12);
    head.box(p.steel, [0, 0.506, -0.216], [0.126, 0.047, 0.09]);
    head.box(p.terra, [0, 0.51, -0.286], [0.191, 0.092, 0.082]);
    for (const s of [-1, 1]) {
      head.beam(p.brass, [s * 0.044, 0.529, 0.345], [s * 0.07, 0.675, 0.203], 0.009);
      head.box(p.pearl, [s * 0.063, 0.51, -0.287], [0.018, 0.099, 0.089]);
    }
  });
  // Fit the operating lights only at handover. The crane has its own signals.
  head.as('lamp', () => {
    head.drum(p.blue, [0, 0.804, 0], 0.026, 0.007, 0.026, 12, undefined, true);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + Math.PI / 12;
      head.lamp(p.blue, radial(a, 0.178, 0.529), [0.054, 0.015, 0.012], [0, a, 0]);
    }
    head.lamp(p.amber, [0, 0.508, 0.36], [0.071, 0.023, 0.009]);
  });
}

/** Integrate only the visible interval. A new reading changes the speed
 * without a jump in angle, including after a long pause or a hidden tab. */
export function separatorDrive(head: Object3D, seed: number) {
  const lamps: MeshBasicMaterial[] = [];
  head.traverse(part => {
    if (part instanceof Mesh && part.material instanceof MeshBasicMaterial) lamps.push(part.material);
  });
  let previous: number | undefined;
  head.rotation.y = TAU * (seed % 101) / 101;
  return (seconds: number, load: number, still: boolean) => {
    const drive = Number.isFinite(load) ? Math.min(1, Math.max(0, load)) : 0;
    const dt = Math.min(0.25, Math.max(0, seconds - (previous ?? seconds)));
    previous = seconds;
    if (!still && drive) head.rotation.y += dt * drive * TAU / 7.5;
    for (const lamp of lamps) lamp.color.setScalar(1.35 * drive);
  };
}
