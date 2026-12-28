/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { relief } from '../architecture/gasworks';
import { gasDraw } from '../architecture/handoff';
import { ease, face } from '../architecture/motionPlan';
import { ProductionLine } from '../architecture/stroke';
import { across, desk, jacket, towards } from './sectionDetails';
import { bladeZ, pistonX, pistonY, pistonZ, ventX, ventY, ventZ } from './sectionBearings';
import { gasTint, type Gas } from './mineMaterials';
import { fill } from './mineRail';

const sides = [-1, 1];
const neck = -.226, back = -.206;

/** Alternate plates and downcomers are visible through the slit. Leave
 * a continuous sight tube on the cut right edge of each pressure wall. */
function cut(line: ProductionLine, id: string, x: number, colour: number, high: boolean) {
  const a = line.kit, r = high ? .103 : .134, n = high ? 8 : 4;
  const h = .217 + .068 * n, z = back, u = x + r, v = z + .076;
  line.fixed(id, () => {
    a.drum(p.slate, [x, .108, z], r + .025, .048, r + .007, 16);
    a.drum(p.frost, [x, .147, z], r - .034, .03, r, 16);
    a.drum(colour, [x, .171, z], r + .008, .018, r + .008, 20);
    jacket(a, [x, (.18 + h) / 2, z], r, h - .18, high ? p.frost : p.pearl);
    a.drum(p.brass, [x, h + .007, z], r + .01, .014, r + .01, 20);
    a.drum(p.pearl, [x, h + .039, z], r + .003, .05, .058, 20);
    a.drum(p.steel, [x, h + .067, z], .061, .012, .061, 16);
    a.drum(p.carbon, [x, h + .077, z], .04, .008, .04, 12);
    for (let k = 0; k < n; k++) {
      const t = .208 + .068 * k, side = k % 2 ? -1 : 1;
      a.drum(k % 2 ? p.steel : p.slate, [x, t, z], r - .006, .011, r - .006, 16);
      a.drum(colour, [x, t + .008, z], r - .014, .005, r - .014, 16);
      a.drum(p.brass, [x + side * (r - .04), t + .035, z], .017, .063, .017, 8);
      for (let j = -2; j <= 2; j++) {
        const s = j * .018;
        a.drum(j % 2 ? p.frost : p.pearl, [x + s, t + .02, z + .052], .008, .021, .005, 6);
      }
    }
    for (const s of sides) {
      a.box(colour, [x + s * r, (.18 + h) / 2, z + .048], [.018, h - .18, .017]);
      for (let k = 0; k <= n; k++)
        a.box(p.brass, [x + s * r, .202 + .068 * k, z + .059], [.009, .008, .005]);
    }
    a.beam(p.glass, [u, .173, v], [u, h, v], .011, .011, false, 8);
    for (const y of [.185, h - .01]) a.beam(p.brass, [u, y, v], [u, y, z + .04], .012);
  });
  line.flow(id + '/riser' + x + '/.201', [u, .201, v + .018], [u, h - .027, v + .018], .009, x);
}

function trap(line: ProductionLine, gas: Gas) {
  const a = line.kit, x = neck, y = .57, z = back, colour = gasTint[gas];
  cut(line, gas, x, colour, false);
  line.fixed(gas, () => {
    const cap = (u: number, t: number) => {
      a.drum(p.brass, [u, t, z], .033, .013, .033, 12);
      a.drum(p.steel, [u, t + .016, z], .027, .023, .019, 12);
      a.drum(colour, [u, t + .032, z], .029, .009, .029, 12);
      a.lamp(p.ice, [u, t + .012, z + .025], [.019, .008, .006]);
    };
    if (gas === 'hydrogen') {
      a.drum(colour, [x, .676, z], .036, .212, .019, 16);
      for (let k = 0; k < 6; k++) a.drum(p.frost, [x, .6 + .027 * k, z], .043 - .003 * k, .011, .043 - .003 * k, 12);
      cap(x, .782);
    } else if (gas === 'oxygen') {
      for (const s of sides) {
        const u = x + s * .078;
        a.beam(p.steel, [x, y, z], [u, .664, z], .022, .03, false, 12);
        a.drum(colour, [u, .712, z], .029, .106, .029, 12);
        for (const t of [.673, .735]) a.drum(p.frost, [u, t, z], .034, .015, .034, 12);
        cap(u, .765);
      }
    } else {
      const u = x + .126;
      for (let k = 0; k < 12; k++) {
        const elbow = (i: number): XYZ => [x + .063 * (1 - Math.cos(i * TAU / 24)), .717 + .063 * Math.sin(i * TAU / 24), z];
        a.beam(k % 3 ? colour : p.frost, elbow(k), elbow(k + 1), .023, .023, false, 10);
      }
      a.beam(p.brass, [x, y, z], [x, .717, z], .023);
      a.beam(p.steel, [u, .717, z], [u, .46, z], .02);
      a.beam(colour, [u, .46, z], [x + .09, .46, z], .021);
      for (let k = 0; k < 6; k++) a.drum(colour, [u, .549 + .023 * k, z], .034, .011, .034, 10);
    }
    a.beam(p.brass, [x, .146, z], [x, .146, .069], .021);
    a.beam(colour, [x, .146, .069], [-.151, .146, .069], .021);
    a.beam(p.glass, [x, .146, 0], [x, .146, .084], .012);
  });
  line.flow(gas + '/feed', [x, .173, -.053], [x, .173, .073], .01);
}

function tower(line: ProductionLine, colour: number) {
  const a = line.kit, x = .103, z = back;
  cut(line, 'column', x, colour, true);
  line.fixed('column', () => {
    a.beam(p.steel, [neck, .343, z - .093], [x, .343, z - .093], .017);
    a.beam(p.frost, [x, .846, z], [x, .846, z - .108], .026);
    a.beam(p.brass, [x, .846, z - .108], [-.045, .846, z - .108], .019);
    a.beam(colour, [-.045, .846, z - .108], [-.045, .143, z - .108], .019);
    a.beam(p.steel, [-.045, .143, z - .108], [x, .143, z - .108], .019);
    for (const y of [.192, .3, .433, .612, .788])
      a.drum(p.frost, [-.045, y, z - .108], .026, .018, .026, 10);
    // The access ladder stops on the lower landing.
    for (const s of sides) {
      const u = x + .142 + s * .022;
      a.beam(p.steel, [u, .09, z + .03], [u, .737, z + .03], .004);
    }
    for (let i = 0; i < 19; i++) a.bar(p.ochre, [x + .118, .102 + .033 * i, z + .03], [x + .166, .102 + .033 * i, z + .03], .003);
    for (const y of [.403, .686]) {
      a.box(p.slate, [x + .144, y, z], [.068, .011, .165]);
      for (const s of sides) {
        a.beam(p.brass, [x + .17, y, z + s * .082], [x + .17, y + .064, z + s * .082], .004);
      }
      a.beam(p.ochre, [x + .17, y + .064, z - .082], [x + .17, y + .064, z + .082], .004);
    }
  });
  line.flow('column/return', [-.045, .772, z - .075], [-.045, .449, z - .075], .009);
}

/** Cut away the front and crown of the compressor. The moving head,
 * rings and rod work between the two exposed runners. A fan below the
 * cylinder cools its ribbed block. The high unit works in opposition. */
function compressor(line: ProductionLine, i: number) {
  const a = line.kit, id = i ? 'cooler' : 'compressor';
  const x = pistonX(i), y = pistonY(i), z = pistonZ, v = y - .155;
  const hub: XYZ = [x, v, bladeZ];
  line.fixed(id, () => {
    for (const s of sides) {
      const w = x + s * .113;
      a.box(p.steel, [w, (.084 + y) / 2, .067], [.027, y - .084, .063]);
      a.box(p.slate, [w, .104, .067], [.056, .04, .135]);
      a.box(p.carbon, [w, v, .114], [.032, .22, .126]);
      for (let k = 0; k < 8; k++) a.box(p.frost, [w, v - .082 + .023 * k, .184], [.034, .009, .021]);
      a.drum(p.slate, [w, y, z], .061, .042, .061, 16, across);
      a.drum(p.ochre, [w + s * .024, y, z], .052, .008, .052, 16, across);
      a.drum(p.frost, [w + s * .031, y, z], .031, .006, .031, 12, across);
      for (const j of sides) a.box(p.terra, [w, y + .049, z + j * .026], [.036, .013, .012]);
      a.lamp(p.amber, [w, v + .096, .179], [.021, .009, .004]);
    }
    a.box(p.steel, [x, v, .09], [.231, .219, .087]);
    a.box(p.terra, [x, v, .149], [.223, .192, .032]);
    a.drum(p.joint, [x, v, .173], .092, .016, .092, 24, towards);
    a.drum(p.pearl, [x, v, .183], .076, .004, .076, 24, towards);
    a.box(p.carbon, [x, y - .05, z], [.2, .012, .09]);
    a.box(p.terra, [x, y, z - .057], [.216, .1, .015]);
    for (const s of sides) {
      a.box(p.frost, [x, y - .034, z + s * .048], [.213, .009, .008]);
      a.box(p.ochre, [x, y + .04, z + s * .048], [.231, .006, .006]);
    }
    for (let k = -3; k <= 3; k++) a.box(p.steel, [x + k * .024, y - .055, z + .046], [.012, .025, .018]);
  });
  line.fixed(id + '/guides', () => {
    for (const s of sides) a.box(p.brass, [x, y, z + s * .038], [.184, .015, .01]);
  });
  line.move(id + '/piston', { kind: 'travel', low: [-.031, 0, 0], high: [.031, 0, 0] },
    (j, q) => j.shift(.031 * Math.cos(TAU * q.time / 2.5 + i * Math.PI), 0, 0), () => {
      a.drum(p.steel, [x, y, z], .012, .118, .012, 12, across);
      a.drum(p.terra, [x, y, z], .033, .032, .033, 16, across);
      for (const s of sides) {
        a.drum(p.frost, [x + s * .018, y, z], .031, .004, .031, 16, across);
        a.drum(p.brass, [x + s * .023, y, z], .027, .006, .027, 12, across);
        a.drum(p.ochre, [x + s * .055, y, z], .016, .008, .016, 8, across);
      }
    });
  line.fixed(id + '/guard', () => {
    for (const s of sides) {
      a.box(p.ochre, [x + s * .086, v, bladeZ], [.011, .18, .022]);
      a.box(p.slate, [x, v + s * .086, bladeZ], [.162, .011, .022]);
    }
  });
  line.turn(id + '/fan', hub, face, -Math.PI, Math.PI, q => (i ? -1 : 1) * TAU * q.time * 1.2, () => {
    for (let k = 0; k < 6; k++) {
      const t = k * TAU / 6;
      a.box(!k ? p.terra : i ? p.mint : p.cobalt, [x + .046 * Math.cos(t), v + .046 * Math.sin(t), bladeZ],
        [.057, .022, .013], [0, 0, t + .21]);
    }
    a.drum(p.brass, hub, .022, .016, .022, 14, towards);
  });
}

// Three horizontal receiver bottles sit in a cradle under the optional
// exchanger. A manifold returns to the fixed elbow of the loading line.
function receivers(line: ProductionLine, gas: Gas) {
  const a = line.kit;
  line.fixed(gas, () => {
    for (const z of [-.298, -.086]) {
      a.box(p.carbon, [.371, .094, z], [.139, .02, .025]);
      for (const s of sides) a.box(p.brass, [.371 + s * .073, .164, z], [.009, .136, .025]);
      a.box(p.frost, [.371, .24, z], [.155, .017, .025]);
    }
    for (const [x, y] of [[.337, .138], [.405, .138], [.371, .196]] as const) {
      a.drum(gasTint[gas], [x, y, -.195], .031, .289, .031, 14, towards);
      for (const z of [-.298, -.086]) a.drum(p.brass, [x, y, z], .034, .021, .034, 12, towards);
      a.drum(p.pearl, [x, y, -.043], .03, .016, .013, 12, towards);
      a.beam(p.steel, [x, y, -.036], [.371, .17, -.009], .008);
    }
    a.beam(p.brass, [.371, .17, -.009], [.136, .17, -.009], .011);
    a.beam(p.steel, [.136, .17, -.009], [.136, .347, -.009], .014);
    a.beam(p.brass, [.136, .347, -.009], [.145, .347, .072], .013);
  });
}

function exchanger(line: ProductionLine, colour: number) {
  const a = line.kit;
  line.fixed('cooler', () => {
    const x = .371, z = -.21;
    for (const s of sides) {
      const u = x + s * .062;
      a.box(p.steel, [u, .492, z], [.021, .496, .094]);
      a.box(p.slate, [u, .255, z], [.039, .016, .228]);
      for (const v of [.313, .49, .714]) a.box(p.brass, [u, v, z + .068], [.029, .023, .012]);
    }
    for (let j = 0; j < 21; j++) {
      const y = .32 + .019 * j;
      a.box(j % 3 ? p.frost : colour, [x, y, z], [.119, .009, .131]);
    }
    a.beam(colour, [.192, .791, back], [x, .791, z], .021);
    a.beam(p.brass, [x, .791, z], [x, .726, z], .022);
    a.box(p.carbon, [x, .731, z], [.154, .029, .145]);
    a.box(p.slate, [x, .294, z], [.153, .038, .154]);
    a.beam(p.steel, [x, .294, z], [x, .294, .064], .021);
    a.beam(p.brass, [.178, .593, .069], [.178, .425, .069], .014);
    a.beam(p.steel, [.178, .425, .069], [.072, .425, .069], .014);
  });
  line.flow('cooler/exchanger', [.371, .322, -.117], [.371, .322, .03], .008);
}

function reliefBank(line: ProductionLine) {
  const a = line.kit, x = -.332, y = .307, z = ventZ;
  line.fixed('relief', () => {
    a.box(p.slate, [x, .108, z], [.233, .048, .215]);
    a.box(p.steel, [x, .24, z], [.21, .216, .159]);
    a.box(p.terra, [x, .367, z], [.214, .038, .16]);
    a.box(p.carbon, [x, .215, .253], [.171, .061, .009]);
    for (let j = -3; j <= 3; j++) a.lamp(p.ice, [x + .021 * j, .215, .259], [.012, .013, .004]);
    a.drum(p.brass, [x, y, .262], .052, .022, .052, 20, towards);
    a.drum(p.pearl, [x, y, .274], .047, .003, .047, 20, towards);
    for (let j = -4; j <= 4; j++) {
      const t = .3 * j;
      a.box(j === 4 ? p.red : p.black, [x + .039 * Math.sin(t), y + .039 * Math.cos(t), .276], [.003, .009, .001], [0, 0, -t]);
    }
    a.beam(p.brass, [x, .2, .11], [x, .2, -.103], .018);
    a.beam(p.steel, [x, .2, -.103], [neck, .2, -.103], .018);
  });
  const dial: XYZ = [x, y, .284];
  line.turn('relief/dial', dial, face, -1.2, 1.2,
    q => 1.2 - 2.4 * q.pressure * (.91 + .09 * Math.sin(TAU * q.time / 2.5)), () => {
      a.box(p.terra, [x, y + .016, .284], [.004, .036, .004]);
      a.drum(p.black, dial, .007, .012, .007, 8, towards);
    });
  for (let i = 0; i < line.level; i++) {
    const u = ventX(i), top = ventY(i);
    line.fixed('relief', () => {
      a.drum(p.steel, [u, (top + .386) / 2, z], .017, top - .386, .017, 12);
      for (let t = .398; t < top - .031; t += .033) a.drum(p.brass, [u, t, z], .023, .008, .023, 12);
      a.drum(p.terra, [u, top - .014, z], .018, .028, .026, 12);
    });
    for (const plume of [false, true]) {
      const start = top + (plume ? .049 : .004);
      line.move('relief/' + (plume ? 'vapour' : 'flare') + i,
        { kind: 'travel', low: [0, 0, 0], high: [0, plume ? .07 : 0, 0] }, (joint, q) => {
          const { u: phase, k } = relief(q.time, q.engaged, i, plume);
          joint.transform(u * (1 - k), start * (1 - k) + (plume ? ease(phase) * .07 : 0), z * (1 - k), k);
        }, () => a.drum(plume ? p.ice : p.amber, [u, start + (plume ? .012 : .02), z],
          plume ? .015 : .018, plume ? .024 : .04, plume ? .021 : .002, 8, undefined, true));
    }
  }
}

export function buildWell(level: number, a: Atelier, resource?: string) {
  const gas: Gas = resource === 'oxygen' || resource === 'deuterium' ? resource : 'hydrogen';
  const line = new ProductionLine(a, level), colour = gasTint[gas];
  trap(line, gas);
  receivers(line, gas);
  compressor(line, 0);
  reliefBank(line);
  if (level >= 2) tower(line, colour);
  if (level >= 3) {
    exchanger(line, colour);
    compressor(line, 1);
  }
  line.fixed('coupler', () => {
    a.beam(p.brass, [.072, .389, .072], [.145, .389, .072], .015);
    a.beam(p.steel, [.145, .389, .072], [.145, .347, .072], .015);
    a.beam(colour, [.145, .347, .072], [.145, .347, .218], .012);
  });
  line.flow('coupler/line', [.145, .366, .099], [.145, .366, .237], .008, 0, gasDraw);
  fill(line, colour);
  desk(line, 'coupler', [.336, .084, .238]);
  return line;
}
