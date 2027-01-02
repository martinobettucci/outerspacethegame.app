/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/DESIGN_SYSTEM_APP.md §§14.138, 14.143–14.145 | docs/MOVEMENTS.md §§30–31 | docs/VARIANTS.md */
import { Group } from 'three';
import { Atelier, paint as p, rad, TAU, type XYZ } from '../atelier';
import { converters, post } from './powerPlant';

const height = (level: number) => [.59, .723, .868][level - 1]!;
const radius = (level: number) => [.247, .324, .402][level - 1]!;
const alongZ: XYZ = [Math.PI / 2, 0, 0];
const hub = .135;
const signal = 0xe66930;

export function build(level: number, a: Atelier) {
  const y = height(level);
  converters(level, a, signal);
  post(a, y - .045, signal);
  a.as('member', () => {
    if (level > 1) {
      for (const side of [-1, 1]) {
        const far: XYZ = [side * .178, .122, 0], near: XYZ = [side * .044, .344, 0];
        a.box(p.carbon, far, [.077, .042, .09]);
        a.beam(p.pearl, far, near, .026, .016, false, 8);
        if (level === 3) {
          a.beam(signal, [side * .174, .149, .017], [side * .039, .238, .018], .009);
          a.beam(p.steel, [side * .104, .245, .013], [side * .039, .16, .017], .01);
          a.beam(p.steel, [side * .104, .245, .013], [side * .036, .337, .019], .01);
          a.beam(p.carbon, [side * .16, .122, -.104], [side * .048, .322, 0], .014);
        }
      }
      a.drum(p.slate, [0, .35, 0], .064, .028, .058, 12);
      a.drum(signal, [0, .372, 0], .054, .016, .054, 12);
    }
    a.drum(p.carbon, [0, y - .058, 0], .038, .034, .038, 12);
    a.drum(p.brass, [0, y - .04, 0], .034, .009, .034, 12);
  });
}

function nacelle(level: number, a: Atelier, y: number) {
  const tail = .145 + level * .031;
  a.as('plant', () => {
    a.box(p.pearl, [0, y, -.015], [.081, .074, .148]);
    a.drum(p.slate, [0, y, .06], .043, .048, .046, 16, alongZ);
    a.drum(signal, [0, y, .086], .043, .013, .043, 16, alongZ);
    a.drum(p.steel, [0, y, .104], .022, .028, .022, 12, alongZ);
    a.beam(p.steel, [0, y, -.08], [0, y, -tail], .014, .009);
    a.box(p.ochre, [0, y + .021, -tail + .033], [.012, .073, .08], [-.23, 0, 0]);
    a.box(p.frost, [0, y + .058, -tail + .024], [.013, .017, .08], [-.23, 0, 0]);
  });
  for (const s of [-1, 1]) {
    a.box(p.cobalt, [s * .041, y + .004, -.028], [.005, .044, .088]);
    for (let i = 0; i < level + 2; i++)
      a.box(p.carbon, [s * .044, y + .004, .004 - i * .015], [.004, .029, .006]);
  }
}
function spinner(a: Atelier, y: number) {
  a.as('plant', () => {
    a.drum(p.carbon, [0, y, 0], .049, .044, .049, 16, alongZ);
    a.drum(p.frost, [0, y, .024], .05, .01, .05, 16, alongZ);
    a.drum(signal, [0, y, .05], .047, .044, .017, 16, alongZ);
    a.drum(p.pearl, [0, y, .075], .017, .009, .012, 12, alongZ);
  });
}

/** Taper and sweep along the radial spar. The signal tip is part of the blade,
 * so it feathers about that spar with the rest of the foil. */
function foil(a: Atelier, r: number) {
  a.beam(p.steel, [.038, 0, 0], [.067, 0, 0], .012, .011, false, 8);
  a.hull(p.pearl, [
    [.059, 0, .013, .009], [r * .34, -.005, .026, .008],
    [r * .58, -.004, .023, .006], [r * .87, -.017, .014, .004],
  ]);
  a.hull(signal, [[r * .87, -.017, .014, .004], [r * .95, -.026, .011, .004]]);
  a.hull(p.frost, [[r * .95, -.026, .011, .004], [r, -.035, .006, .003]]);
}

/** The works have a braked rotor. Its pitched foils arrive at commissioning.
 * The survey keeps the attachment, length, bearing and signal tips. */
export function parked(level: number, a: Atelier) {
  const y = height(level), count = 2 + level, r = radius(level);
  nacelle(level, a, y);
  a.as('plant', () => {
    a.drum(p.carbon, [0, y, hub], .049, .044, .049, 16, alongZ);
    a.drum(signal, [0, y, hub + .045], .048, .05, .017, 16, alongZ);
    for (let i = 0; i < count; i++) {
      const t = TAU * i / count;
      const at = (out: number): XYZ => [out * Math.cos(t), y + out * Math.sin(t), hub];
      a.beam(p.pearl, at(.04), at(r * .87), .019, .011, false, 6);
      a.beam(signal, at(r * .87), at(r), .011, .006, false, 6);
    }
  });
}

export function assembly(level: number, a: Atelier, front = false) {
  const simple = () => new Atelier(front ? 10 : 16, 3.55);
  nacelle(level, a, 0);
  const head = a.finish('yaw-head', front);
  head.position.y = height(level);
  head.rotation.y = .34;
  const centre = simple();
  spinner(centre, 0);
  const wheel = centre.finish('wheel', front);
  wheel.position.z = hub;
  wheel.rotation.z = .27;
  head.add(wheel);
  const count = 2 + level, blade = simple();
  foil(blade, radius(level));
  const blank = blade.finish('blade', true);
  for (let i = 0; i < count; i++) {
    const arm = new Group();
    arm.name = 'spar-' + i;
    arm.rotation.z = TAU * i / count;
    const leaf = i === 0 ? blank : blank.clone();
    leaf.name = 'blade-' + i;
    leaf.rotation.x = rad(9);
    arm.add(leaf);
    wheel.add(arm);
  }
  return head;
}
