/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { mineral, oreCuts, type Ore, type Solid } from './mineMaterials';
import { type Atelier, paint as p, TAU, type XYZ } from '../atelier';
import { beltPitch, beltRuns, beltTravel, drillDepth, lift, rockPath } from '../architecture/mine';
import { outlets } from '../architecture/handoff';
import { ease, face, up } from '../architecture/motionPlan';
import { ProductionLine, stroke, type Track } from '../architecture/stroke';
import { tip } from './mineRail';
import { across, desk, towards } from './sectionDetails';
import { bitY, boreZ, crownY, crushY, crushZ, pitHeight, shaftZ } from './sectionBearings';

const sides = [-1, 1], east: XYZ = [1, 0, 0], shaftX = -.245;
const rest = pitHeight - .22, hook = rest + .096, drumZ = -.31, r = .05;

/** Slice down the vein. Behind the open gallery the strata continue up
 * to the winder. The skip sits between the walls, never in the rock. */
function seam(line: ProductionLine, ore: Ore) {
  const a = line.kit;
  line.fixed('face', () => {
    const layers = [0x6a5245, 0x443c3a, ore[0], 0x835442, 0x574b49, 0x816c56, 0x4d4644];
    for (let i = 0; i < 7; i++) {
      const col = layers[i]!, y = .124 + i * .08;
      a.box(col, [-.22, y, -.348], [.442, .08, .102]);
      a.box(col, [-.407, y, -.09], [.068, .08, .42 - i * .02]);
      for (let j = 0; j < 4; j++) {
        const z = -.27 + j * .094;
        a.rock(j === 2 ? ore[0] : col, [-.404, i ? y : y + .023, z], [.044, .05, .058], [.34 * i, .22 * j, .4]);
      }
    }
    for (const [i, h] of [.1, .132, .164, .196].entries()) {
      a.box(layers[i]!, [-.186, h, .057], [.491, .032, .387]);
      for (let k = 0; k < 8; k++) {
        const x = -.397 + k * .06;
        a.rock((i + k) % 3 ? layers[i]! : ore[0], [x, i ? h : h + .008, .245], [.037, .017, .02], [i, .13 * k, 0]);
      }
    }
    for (let k = 0; k < 13; k++) {
      const u = -.394 + k * .035;
      a.rock(k % 3 ? ore[0] : ore[1], [u, .158 + .014 * Math.sin(.63 * k), .252],
        [.018, .011, .016], [k * .6, .13 * k, .18]);
      a.rock(k % 2 ? 0x7d675b : 0x514840, [u, .613, -.308],
        [.028, .036, .03], [.22 * k, .53 * k, .12]);
    }
    for (let k = 0; k < 8; k++) mineral(a, ore, [-.404 + k * .057, .212, .04], .85 + k % 3 * .13);
    for (let k = 0; k < 6; k++) mineral(a, ore, [-.369, .237 + .058 * k, -.234], .8);
    a.box(p.carbon, [shaftX, .271, shaftZ], [.169, .118, .128]);
    a.box(p.steel, [shaftX, .334, shaftZ], [.125, .008, .109]);
    a.lamp(p.amber, [shaftX, .298, shaftZ + .065], [.107, .011, .003]);
  });
}

function winder(line: ProductionLine, ore: Ore) {
  const a = line.kit, x = shaftX, z = shaftZ, y = crownY, axle = z - r - .003;
  line.fixed('lift', () => {
    for (const s of sides) {
      const u = x + s * .079;
      a.box(p.pearl, [u, .474, -.239], [.024, .547, .047]);
      a.box(p.slate, [u, .728, -.237], [.029, .026, .25]);
      for (const v of [drumZ, axle]) {
        a.box(p.terra, [u, .751, v], [.026, .061, .05]);
        a.drum(p.brass, [u, y, v], .019, .032, .019, 12, across);
        a.drum(p.slate, [u + s * .018, y, v], .009, .004, .009, 8, across);
      }
      for (const h of [.275, .423, .57, .707]) {
        a.box(p.steel, [u, h, -.243], [.039, .023, .069]);
        a.box(p.ochre, [u, h, -.207], [.016, .014, .005]);
      }
      a.lamp(p.amber, [u, .785, axle], [.019, .008, .023]);
    }
    // A cut I-section keeps the moving cage on its two ways.
    for (const v of [-.178, -.082]) {
      a.box(p.carbon, [x - .064, .492, v], [.016, .348, .017]);
      a.box(p.brass, [x - .058, .492, v], [.004, .348, .011]);
      a.beam(p.steel, [x - .079, .709, -.239], [x - .064, .66, v], .007);
    }
    for (let k = 0; k < 12; k++) {
      const h = .29 + k * .032;
      a.beam(p.steel, [x - .117, h, -.205], [x - .079, h, -.205], .003);
    }
    a.beam(p.ochre, [x - .117, .226, -.205], [x - .117, .68, -.205], .004);
  });
  line.fixed('winch/cable', () => {
    // The rope follows tangents outside the sheave up to the vertical fall.
    const delta = TAU / 40, radius = (r + .003) / Math.cos(delta / 2);
    let at: XYZ = [x, y + r + .003, drumZ];
    for (let i = 0; i <= 10; i++) {
      const angle = (i + .5) * delta;
      const next: XYZ = i === 10 ? [x, y, z] :
        [x, y + radius * Math.cos(angle), axle + radius * Math.sin(angle)];
      a.beam(p.joint, at, next, i === 0 || i === 10 ? .003 : .0025, undefined, false, 8);
      at = next;
    }
  });
  for (const [id, v] of [['drum', drumZ], ['sheave', axle]] as const) {
    line.turn('winch/' + id, [x, y, v], east, -.22 / r, 0, q => -stroke(lift, q.time).y / r, () => {
      a.drum(p.steel, [x, y, v], r, .056, r, 20, across);
      for (const s of sides) {
        a.drum(p.terra, [x + .032 * s, y, v], r, .008, r, 20, across);
        a.drum(p.brass, [x + .0495 * s, y, v], .016, .027, .016, 10, across);
        for (let k = 0; k < 6; k++) {
          const t = k * TAU / 6;
          a.box(k ? p.carbon : p.ice, [x + .039 * s, y + .03 * Math.cos(t), v + .03 * Math.sin(t)],
            [.006, .029, .009], [t, 0, 0]);
        }
      }
    });
  }
  line.travel('lift/skip', lift, () => {
    a.box(p.steel, [x, rest - .006, z], [.112, .012, .097]);
    for (const s of sides) {
      a.box(p.terra, [x, rest + .016, z + .044 * s], [.111, .032, .006]);
      a.lamp(p.amber, [x, rest + .016, z + .048 * s], [.071, .009, .002]);
      for (const side of sides)
        a.beam(p.ochre, [x + .047 * side, rest + .032, z + .044 * s], [x, hook - .009, z + .044 * s], .004);
    }
    a.box(p.slate, [x, hook - .006, z], [.029, .012, .098]);
  });
  line.move('winch/fall', { kind: 'column', floor: hook, track: lift },
    (j, q) => j.stretch(1, y, 1 - stroke(lift, q.time).y / (y - hook)),
    () => a.beam(p.joint, [x, hook, z], [x, y, z], .003, .003, false, 8));
  const path = rockPath();
  path.anchor = [x, rest, z];
  line.travel('lift/rock', path, () => mineral(a, ore, [x, rest, z], 1));
}

/** The two visible strands leave a slot down the middle for the fixed
 * runner. Treads withdraw into the nose before changing sides. */
function belt(line: ProductionLine, id: 'belt' | 'hopper' | 'split', x: number, y: number, z: number) {
  const a = line.kit, high = id === 'belt', run = high ? beltRuns.high : beltRuns.low;
  const point = (d: number, h: number, s = 0): XYZ => high ? [x + d, y + h, z + s] : [x + s, y + h, z + d];
  const box = (d: number, h: number, w: number): XYZ => high ? [d, h, w] : [w, h, d];
  const { length, links } = run, mid = length * .5, span = length - .036, pitch = beltPitch(run);
  line.fixed(id, () => {
    a.box(p.brass, point(mid, -.002), box(length, .004, .016));
    for (const h of [-.009, -.038]) a.box(p.joint, point(mid, h), box(length, .01, .078));
    for (const s of sides) {
      a.box(p.terra, point(mid, -.022, s * .043), box(length, .024, .008));
      for (const d of [.053, length - .053]) {
        a.box(p.slate, point(d, (.084 - y - .033) / 2, s * .044), box(.015, y - .117, .01));
        a.box(p.steel, point(d, .102 - y, s * .043), box(.037, .036, .023));
      }
      for (let k = 0; k < 5; k++) a.box(p.ochre, point(.044 + k * (length - .088) / 4, -.019, s * .048), box(.012, .012, .002));
    }
  });
  for (const at of [.024, length - .024]) {
    const radius = .023;
    line.turn(id + '/wheel' + at, point(at, -radius), high ? face : east, -Math.PI, Math.PI,
      q => (high ? -1 : 1) * beltTravel(run, q.time) / radius, () => {
        for (const s of sides) {
          const rot = high ? towards : across;
          a.drum(p.carbon, point(at, -radius, s * .048), .008, .002, .008, 8, rot);
          a.drum(p.steel, point(at, -radius, s * .055), radius, .012, radius, 12, rot);
          a.drum(p.brass, point(at, -radius, s * .064), .011, .006, .011, 8, rot);
          a.box(p.frost, point(at, -.009, s * .062), box(.006, .011, .002));
        }
      });
  }
  for (const s of sides) for (let i = 0; i < links; i++) {
    const h = s > 0 ? -.002 : -.045, axis = high ? 0 : 2, start = point(.018, h)[axis];
    line.move(id + '/tread' + s + '/' + i,
      { kind: 'travel', low: [0, 0, 0], high: box(span, 0, 0), strand: { axis, pitch, index: i, count: links, start } },
      (j, q) => {
        const d = (span + pitch * i + s * (beltTravel(run, q.time) % span)) % span;
        j.stretch(axis, start, ease(Math.min(d, span - d) / .013), d);
      }, () => {
        for (const side of sides) a.box(i % 2 ? p.steel : p.frost, point(.018, h, side * .024), box(.024, .004, .029));
      });
  }
}

/** A split casing shows both rolls approaching the nip. Each tooth
 * clears the swept circle of its neighbour, including the offset rows. */
function rolls(line: ProductionLine, ore: Ore) {
  const a = line.kit;
  line.fixed('jaw', () => {
    for (const x of [.065, .387]) {
      a.box(p.slate, [x, .333, -.236], [.03, .498, .054]);
      a.box(p.ochre, [x, .447, -.133], [.031, .033, .212]);
      a.box(p.pearl, [x, .476, .005], [.016, .205, .135]);
      a.lamp(p.amber, [x, .54, .074], [.012, .045, .004]);
    }
    a.box(p.steel, [.224, .631, -.141], [.256, .026, .13]);
    for (const s of sides) {
      a.box(p.carbon, [.219, .601, -.13 + s * .062], [.249, .057, .015]);
      a.box(p.brass, [.226, .587, -.13 + s * .071], [.213, .009, .005]);
    }
    a.box(p.terra, [.269, .571, -.116], [.208, .023, .163]);
    a.box(p.terra, [.225, .556, .012], [.306, .024, .094]);
    for (let k = 0; k < 8; k++) a.box(k % 2 ? p.carbon : p.ochre, [.123 + .029 * k, .557, .061], [.022, .015, .006], [0, 0, .37]);
    a.box(p.slate, [.224, .465, -.049], [.321, .152, .024]);
    // The sample leaves the split screen on the selected lower lane.
    for (let j = 0; j < 12; j++) a.box(p.brass, [.092 + .024 * j, .385, .021], [.011, .011, .13]);
    a.box(p.ochre, [.225, .383, .092], [.311, .018, .012]);
  });
  // Only fines fit through the gap. Show the crushed ribbon when the
  // rock leaves the upper feeder, with the same brake as the bit.
  line.travel('jaw/chips', {
    anchor: [.222, .465, .038], flow: true,
    keys: [[0, 0, 0, 0, 0], [7.5, 0, 0, 0, 0], [7.65, 0, 0, 0, 1], [7.9, 0, 0, 0, 1], [8, 0, 0, 0, 0], [16, 0, 0, 0, 0]],
  }, () => a.drum(ore[1], [.222, .465, .038], .0035, .148, .0035, 6));
  for (const [i, x] of [.145, .299].entries()) {
    const holder = i ? 'jaw' : 'hopper';
    line.fixed(holder, () => a.box(p.carbon, [x, crushY, -.03], [.123, .12, .014]));
    line.fixed(holder + '/bearing', () => a.drum(p.brass, [x, crushY, -.018], .02, .01, .02, 12, towards));
    const pivot: XYZ = [x, crushY, crushZ];
    line.turn(i ? 'jaw/mate' : 'jaw/roll0', pivot, face, -Math.PI, Math.PI,
      q => (i ? 1 : -1) * TAU * q.time / 2.5, () => {
        a.drum(p.steel, pivot, .055, .084, .055, 20, towards);
        a.drum(p.slate, [x, crushY, .073], .048, .006, .048, 16, towards);
        a.drum(p.brass, [x, crushY, .081], .023, .01, .023, 12, towards);
        a.drum(p.joint, [x, crushY, .088], .011, .005, .011, 6, towards);
        for (let j = 0; j < 11; j++) {
          const t = TAU * (j + i * .5) / 11;
          a.drum(j ? p.frost : p.ochre, [x + .037 * Math.cos(t), crushY + .037 * Math.sin(t), .079], .005, .006, .005, 6, towards);
          for (let k = 0; k < 3; k++) {
            const angle = t + k * TAU / 33;
            a.box(j ? p.frost : p.ochre, [x + .062 * Math.cos(angle), crushY + .062 * Math.sin(angle), .002 + k * .027],
              [.018, .017, .024], [0, 0, angle]);
          }
        }
      });
  }
}

function grade(line: ProductionLine, ore: Ore, lane: number) {
  const a = line.kit, x = outlets[lane]!, id = lane ? 'split' : 'hopper', offset = 16 * lane;
  const h = .329;
  belt(line, id, x, h, .009);
  line.fixed(id, () => {
    for (const s of sides) {
      a.box(p.steel, [x + s * .067, .21, .272], [.017, .252, .024]);
      a.box(p.ochre, [x + s * .067, .296, .272], [.021, .034, .028]);
    }
    a.drum(p.slate, [x, .266, .291], .022, .041, .067, 10);
    a.drum(lane ? p.ochre : p.terra, [x, .305, .291], .067, .041, .067, 10);
    a.drum(p.joint, [x, .327, .291], .061, .005, .061, 10);
    for (let k = 0; k < 10; k++) {
      const t = k * TAU / 10;
      a.box(p.frost, [x + .065 * Math.sin(t), .304, .291 + .065 * Math.cos(t)], [.008, .049, .008], [0, t, 0]);
    }
    a.box(p.slate, [x, .359, .29], [.15, .011, .164]);
    for (const s of sides) a.box(p.steel, [x + s * .069, .373, .29], [.012, .022, .16]);
    for (let k = 0; k < 7; k++) a.box(p.brass, [x, .367, .225 + k * .02], [.13, .006, .009]);
    for (let k = 0; k < 6; k++) mineral(a, ore, [x + (k % 2 ? -.032 : .032), .37, .236 + .02 * k], .37);
    a.lamp(p.amber, [x, .359, .376], [.107, .008, .006]);
  });
  line.travel(id + '/fines', {
    anchor: [x, h, .034], keys: [[0, 0, 0, 0, 0], [7.6 + offset, 0, 0, 0, 0], [8 + offset, 0, 0, 0, 1],
    [9.4 + offset, 0, 0, .15, 1], [9.7 + offset, 0, 0, .15, 0], [line.level > 1 ? 32 : 16, 0, 0, 0, 0]],
  }, () => mineral(a, ore, [x, h, .034], .52));
}

function drill(line: ProductionLine, ore: Ore, x: number, extra: boolean) {
  const a = line.kit, id = extra ? 'collector' : 'drill', z = boreZ;
  const feed: Track = { keys: [0, 1, 2, 3, 8, 9, 10, 11, 16].map(t => [t, 0, -drillDepth(t), 0]) };
  line.fixed(id, () => {
    a.drum(ore[0], [x, bitY - .041, z], .05, .01, .045, 12);
    for (const s of sides) {
      const u = x + .065 * s;
      a.box(p.steel, [u, .364, z], [.017, .306, .032]);
      a.box(p.ochre, [u, .361, z + .018], [.01, .248, .007]);
      for (let i = 0; i < 8; i++) a.box(p.carbon, [u, .259 + .029 * i, z + .023], [.013, .007, .003]);
      a.box(p.slate, [x + s * .027, .45, z], [.012, .114, .044]);
      a.box(p.steel, [x, .45, z + s * .026], [.064, .114, .008]);
    }
    a.box(p.terra, [x, .526, z], [.156, .04, .083]);
    a.drum(p.slate, [x, .564, z], .042, .037, .036, 10);
    for (let i = 0; i < 6; i++) a.box(p.frost, [x - .051 + i * .02, .527, z + .044], [.011, .02, .004]);
    a.lamp(p.ice, [x, .507, z + .036], [.082, .007, .007]);
  });
  const pivot: XYZ = [x, bitY, z];
  line.move(id + '/bit', { kind: 'turn', axis: up, pivot, low: -Math.PI, high: Math.PI, track: feed },
    (j, q) => {
      j.shift(0, -drillDepth(q.time), 0);
      j.turn(pivot, up, (extra ? -1 : 1) * TAU * q.time * .6);
    }, () => {
      a.drum(p.steel, [x, .383, z], .013, .222, .013, 12);
      a.drum(p.brass, [x, bitY + .016, z], .002, .032, .029, 10);
      for (let k = 0; k < 12; k++)
        a.box(k % 4 ? p.frost : p.terra, [x, .289 + .006 * k, z], [.06, .008, .012], [0, k * .46, 0]);
    });
  for (let k = 0; k < 5; k++) {
    const u = x - .038 + k * .019, v = z + .046;
    line.move(id + '/dust' + k, { kind: 'travel', low: [0, 0, 0], high: [0, .081, .017] },
      (j, q) => {
        const local = q.time % 8 - 1, t = (local + 1 + .2 * k) % 1;
        const scale = q.engaged * ease(local * 7) * ease((1 - local) * 7) * ease(t * 5) * ease((1 - t) * 4);
        j.transform(u * (1 - scale), .229 * (1 - scale) + .081 * t, v * (1 - scale) + .017 * t, scale);
      }, () => a.rock(k % 2 ? ore[1] : p.frost, [u, .229, v], [.006, .007, .006], [k, 0, k]));
  }
}

function extraction(line: ProductionLine) {
  const a = line.kit;
  line.fixed('collector', () => {
    for (const x of [-.08, -.288]) {
      a.beam(p.steel, [x, .251, .225], [x, .63, .225], .013);
      a.beam(p.steel, [x, .628, .225], [x, .628, .119], .013);
      a.drum(p.mint, [x, .628, .114], .053, .085, .037, 12);
      for (const h of [.598, .623, .648]) a.drum(p.brass, [x, h, .114], .052, .008, .052, 12);
      a.drum(p.carbon, [x, .685, .114], .022, .033, .022, 10);
      a.box(p.ochre, [x, .248, .222], [.098, .023, .026]);
    }
    a.beam(p.steel, [-.288, .702, .114], [-.08, .702, .114], .014);
    a.box(p.slate, [-.184, .7, .114], [.094, .047, .048]);
    a.lamp(p.ice, [-.184, .7, .14], [.065, .017, .006]);
  });
  for (const x of [-.08, -.288]) line.flow('collector/' + x, [x, .263, .243], [x, .587, .243], .008, 0,
    q => ease((q.time % 8 - 1) * 7) * ease((2 - q.time % 8) * 7));
}

export function buildPitSection(level: number, a: Atelier, mineral = 'ore') {
  const line = new ProductionLine(a, level), ore = oreCuts[mineral as Solid] ?? oreCuts.ore;
  seam(line, ore);
  winder(line, ore);
  belt(line, 'belt', shaftX + .056, pitHeight, shaftZ);
  rolls(line, ore);
  grade(line, ore, 0);
  drill(line, ore, -.08, false);
  if (level >= 2) grade(line, ore, 1);
  if (level >= 3) {
    drill(line, ore, -.288, true);
    extraction(line);
  }
  tip(line, ore[0]);
  desk(line, 'face', [-.187, .212, .209]);
  return line;
}
