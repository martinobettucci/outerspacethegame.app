/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import type { Group } from 'three';
import { coat, paint as p, TAU, type XYZ } from '../atelier';
import { face, up } from './motionPlan';
import { ProductionLine, stroke, type Track } from './stroke';

export class Home extends ProductionLine {
  override attach(model: Group) {
    super.attach(model);
    model.userData.evening = true;
  }
}

const across: XYZ = [1, 0, 0], vertical: XYZ = [Math.PI / 2, 0, 0];
const sides = [-1, 1];
const car: Track = { keys: [[0, 0, 0, 0], [2, 0, 0, 0], [6, 0, .222, 0],
  [9, 0, .222, 0], [13, 0, 0, 0], [14, 0, 0, 0]] };
const counter: Track = { keys: car.keys.map(([t, , y]) => [t, 0, -y, 0]) };
const road: Track = { keys: [[0, 0, 0, 0], [2, 0, 0, 0], [6, .36, 0, 0],
  [8, .36, 0, 0], [12, 0, 0, 0], [14, 0, 0, 0]] };

function lift(plan: Home, close: boolean) {
  const a = plan.kit, x = -.16, other = -.082, z = .157, head = .673;
  plan.fixed('cabin', () => {
    for (const side of sides) {
      const rail = x + side * .039;
      a.box(p.steel, [rail, .463, z], [.008, .336, .016]);
      for (const y of [.302, .525, .623]) a.box(p.brass, [rail, y, .108], [.009, .008, .084]);
    }
    a.box(p.slate, [-.137, .299, z], [.15, .012, .074]);
    a.box(p.carbon, [-.137, .722, z], [.15, .012, .068]);
    for (const dx of [-.205, -.067]) a.box(p.steel, [dx, .675, z], [.007, .082, .016]);
    for (const y of [.317, .539]) a.lamp(p.amber, [-.2, y, z + .01], [.011, .014, .004]);
  });
  plan.travel('cabin/car', car, () => {
    a.box(p.carbon, [x, .319, z], [.068, .01, .066]);
    a.box(coat.cladding(p.pearl), [x, .38, z], [.068, .01, .066]);
    a.box(p.glass, [x, .35, z], [.058, .052, .055]);
    for (const s of sides) a.box(p.brass, [x + s * .03, .35, z + .027], [.005, .051, .007]);
    a.lamp(p.ice, [x, .369, z + .029], [.05, .006, .003]);
    if (close) a.box(p.steel, [x, .349, z + .029], [.003, .043, .003]);
  });
  plan.travel('balance/weight', counter, () => {
    a.box(p.carbon, [other, .58, z], [.021, .054, .031]);
    for (let i = 0; i < 4; i++) a.box(p.ochre, [other, .56 + i * .013, z + .016], [.019, .008, .003]);
  });
  for (const [name, path, axis, bottom] of [['cabin', car, x, .385], ['balance', counter, other, .607]] as const) {
    plan.move(name + '/rope', { kind: 'column', floor: .385, track: path },
      (j, q) => j.stretch(1, head, 1 - stroke(path, q.time).y / (head - bottom)),
      () => a.drum(p.brass, [axis, (head + bottom) / 2, z], .0015, head - bottom, .0015, 8));
  }
  const pivot: XYZ = [(x + other) / 2, head, z];
  plan.fixed('balance', () => {
    a.box(p.steel, [pivot[0], head + .0195, .131], [.012, .039, .01]);
    a.beam(p.brass, [pivot[0], head, .13], [pivot[0], head, z - .0105], .005);
  });
  plan.fixed('balance/wrap', () => {
    // Circumscribed tangents keep the underside of the cable outside
    // the moving rim. The two vertical ends meet the changing falls.
    const r = (other - x) / 2, step = Math.PI / 16;
    const reach = r / Math.cos(step / 2);
    let from: XYZ = [x, head, z];
    for (let i = 0; i < 16; i++) {
      const t = (i + .5) * step;
      const to: XYZ = [pivot[0] - reach * Math.cos(t), head + reach * Math.sin(t), z];
      a.bar(p.brass, from, to, .00125, 6);
      from = to;
    }
    a.bar(p.brass, from, [other, head, z], .00125, 6);
  });
  plan.turn('balance/sheave', pivot, face, -.222 / .0375, 0, q => -stroke(car, q.time).y / .0375, () => {
    a.drum(p.steel, pivot, .0375, .012, .0375, 24, vertical);
    a.box(p.ochre, [pivot[0], head, z + .007], [.068, .006, .002]);
    a.drum(p.brass, pivot, .009, .021, .009, 12, vertical);
  });
  for (const s of sides) {
    const door: Track = { keys: [[0, 0, 0, 0], [.45, .029 * s, 0, 0], [1.45, .029 * s, 0, 0],
      [1.92, 0, 0, 0], [14, 0, 0, 0]] };
    plan.travel('entry/leaf' + s, door, () => {
      a.box(p.glass, [-.14 + s * .014, .15, .082], [.028, .08, .01]);
      a.box(p.brass, [-.14 + s * .002, .15, .088], [.003, .079, .003]);
      a.lamp(p.ice, [-.14 + s * .016, .177, .088], [.019, .005, .002]);
    });
  }
}

/** A rotary intake seated on the lid with the guard clear of the tips. */
function fan(plan: Home, id: 'wing' | 'airing', x: number, y: number, z: number, r: number) {
  const a = plan.kit;
  plan.fixed(id, () => {
    a.drum(p.carbon, [x, y - .009, z], r * 1.17, .01, r * 1.17, 24);
    for (const s of sides) a.box(p.steel, [x + s * 1.12 * r, y, z], [.005, .026, .012]);
    a.box(p.brass, [x, y + .014, z], [r * 2.32, .004, .008]);
  });
  plan.turn(id + '/rotor', [x, y, z], up, 0, TAU, q => q.time * (id === 'wing' ? -2.7 : 3.2), () => {
    a.drum(p.brass, [x, y + .002, z], r * .19, .012, r * .16, 10);
    for (let i = 0; i < 5; i++) {
      const t = TAU * i / 5;
      a.box(i ? p.pearl : p.ochre, [x + Math.cos(t) * .565 * r, y, z - Math.sin(t) * .565 * r],
        [r * .84, .005, r * .26], [0, t, 0]);
    }
  });
}

function court(plan: Home) {
  const a = plan.kit;
  plan.fixed('linen', () => {
    for (const x of [.108, .321]) {
      a.drum(p.slate, [x, .093, .119], .013, .018);
      a.beam(p.steel, [x, .102, .119], [x, .3, .119], .004, .0025);
    }
    a.beam(p.brass, [.108, .3, .119], [.321, .3, .119], .002);
  });
  for (let i = 0; i < 4; i++) {
    const x = .14 + .049 * i;
    const h = i % 2 ? .05 : .073;
    plan.turn('linen/cloth' + i, [x, .3, .119], across, -.38, .38,
      q => Math.sin(2.1 * q.time - .47 * i) * .38, () => a.as('detail', () => {
        a.box([p.terra, p.frost, p.cobalt, p.mint][i]!, [x, .296 - h / 2, .119], [.038, h, .002]);
        for (const s of sides) a.box(p.brass, [x + .014 * s, .2949, .119], [.004, .004, .004]);
        a.box(p.pearl, [x, .303 - h, .12], [.038, .006, .002]);
      }));
  }
  for (const s of sides) for (let i = 0; i < 3; i++) {
    const at: XYZ = [-.14 + s * .089, .33 + i * .026, .089];
    plan.turn('shades/' + s + '/' + i, at, across, -.2, 1.17,
      q => .485 + .685 * Math.sin(q.time * .54 + s * .8), () =>
        a.box(p.cobalt, at, [.047, .004, .021]));
  }
  if (plan.level >= 3) {
    plan.fixed('pergola', () => {
      for (const x of [.115, .415]) {
        a.beam(p.steel, [x, .146, .026], [x, .282, .026], .004);
        a.box(p.brass, [x, .282, .019], [.007, .008, .096]);
      }
    });
    for (let i = 0; i < 3; i++) {
      const at: XYZ = [.265, .282, -.01 + i * .031];
      plan.turn('pergola/slat' + i, at, across, -.18, .86,
        q => .34 + .52 * Math.cos(q.time * .45), () => a.box(i === 1 ? p.mint : p.frost, at, [.292, .005, .027]));
    }
  }
}

function bus(plan: Home) {
  const a = plan.kit, x = -.15, z = .409, r = .019;
  plan.fixed('shuttle', () => {
    a.box(p.slate, [.03, .098, z], [.55, .016, .091]);
    for (const s of sides) {
      a.box(p.steel, [.03, .091, z + .029 * s], [.55, .014, .01]);
      a.lamp(p.amber, [.03, .107, z + s * .043], [.53, .002, .003]);
    }
  });
  plan.travel('shuttle/chassis', road, () => a.as('detail', () => {
    a.box(p.slate, [x, .13, z], [.138, .023, .044]);
    a.box(p.ochre, [x, .15, z], [.144, .012, .067]);
    a.box(p.glass, [x, .171, z], [.127, .03, .063]);
    a.box(coat.cladding(p.pearl), [x, .19, z], [.13, .008, .068]);
    for (const s of sides) {
      a.lamp(p.ice, [x + .071 * s, .15, z], [.004, .008, .043]);
      for (const dx of [-.035, .006, .043])
        a.box(p.pearl, [x + dx, .171, z + .032 * s], [.004, .03, .003]);
    }
  }));
  for (const s of sides) {
    const u = x + s * .046;
    plan.tyre('shuttle/axle' + s, [u, .125, z], r, road, () => a.as('detail', () => {
      for (const edge of sides) {
        a.drum(p.black, [u, .125, z + edge * .03], r, .016, r, 16, vertical);
        a.drum(p.steel, [u, .125, z + edge * .039], .01, .002, .01, 8, vertical);
        a.box(p.brass, [u, .125, z + edge * .041], [.012, .003, .002]);
      }
    }));
  }
}

export function fittings(plan: Home, close: boolean) {
  lift(plan, close);
  fan(plan, 'airing', -.335, .254, .235, .061);
  if (plan.level >= 2) fan(plan, 'wing', .25, .477, -.3, .038);
  court(plan);
  bus(plan);
}
