/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { Group } from 'three';
import { Atelier, disposeTree, paint as p, rad, TAU } from '../atelier';
import { BuildingDrive } from '../architecture/buildingDrive';
import { face, up, WaterLine, waterDrive, type WaterPose } from '../architecture/waterDrive';
import { dial, mainZ } from '../architecture/waterParts';
import { desk, jacket } from './sectionDetails';
import { coolingX, coolingY, coolingZ, filterX, filterZ, sampleX } from './sectionBearings';
import { sleepers } from './serviceStation';
import { siteLamps } from '../sky/siteLamps';
import type { Actuator } from '../worksite/equipment';

/** An opposed rocking pump. Each fork carries its pin on the arc of the
 * beam. The rod has room for that small sideways throw in the open gland. */
function pump(line: WaterLine, index: number, x: number) {
  const a = line.kit, y = .37, z = .279, throwX = .061, limit = rad(16);
  const angle = (q: WaterPose) => limit * Math.sin(q.beat + index * Math.PI);
  a.box(p.slate, [x, .098, z], [.19, .028, .129]);
  for (const h of [.127, .204, .267]) {
    a.box(p.steel, [x, h, z], [.033, .013, .077]);
    a.beam(p.brass, [x, h, z + .048], [x, h, z + .064], .007);
  }
  for (const sign of [-1, 1]) {
    const post = z + .039 * sign;
    a.box(p.carbon, [x, .244, post], [.032, .265, .025]);
    a.beam(p.brass, [x, y, z + .013 * sign], [x, y, z + .062 * sign], .019, .019, false, 12);
    a.box(p.ochre, [x, .245, post + sign * .013], [.012, .22, .004]);
    const foot = x + throwX * sign;
    a.beam(p.brass, [foot, .137, mainZ], [foot, .137, z], .011);
    jacket(a, [foot, .15, z], .032, .073, p.steel);
    a.drum(p.glass, [foot, .15, z], .023, .06, .023, 16);
    for (const h of [.134, .155, .174]) a.drum(p.mint, [foot, h, z], .024, .005, .024, 12);
    for (const h of [.119, .188]) a.drum(p.steel, [foot, h, z], .034, .012, .034, 16);
    for (const h of [.21, .262]) a.mark('gland-' + index, () => a.hoop(p.brass, [foot, h, z], .025, .006));
    for (const side of [-1, 1]) a.box(p.frost, [foot + side * .025, .224, z], [.007, .071, .008]);
    line.flow('pump-' + index + '-' + sign, [foot, .13, z + .035], [foot, .176, z + .035], .008);
    const reach = throwX * Math.sin(limit), play = throwX * (1 - Math.cos(limit));
    line.move('piston-' + index + '-' + sign, { kind: 'travel', low: [-play, -reach, 0], high: [play, reach, 0] },
      (joint, q) => {
        const t = angle(q);
        joint.shift(sign * throwX * (Math.cos(t) - 1), sign * throwX * Math.sin(t), 0);
      }, () => {
        a.drum(p.steel, [foot, .262, z], .009, .096, .009, 10);
        a.box(p.terra, [foot, .31, z], [.02, .014, .044]);
        for (const side of [-1, 1]) {
          a.box(p.steel, [foot, .341, z + .018 * side], [.014, .068, .008]);
          a.beam(p.brass, [foot, y, z + .012 * side], [foot, y, z + .026 * side], .009);
        }
      });
  }
  line.turn('pump-' + index, [x, y, z], face, -limit, limit, angle, () => {
    a.box(p.pearl, [x, y, z], [.16, .023, .024]);
    a.box(p.terra, [x, y + .011, z], [.109, .004, .023]);
  });
}

export function createWaterStation(seed: number, _crops?: unknown, level = 1, climate?: string,
  recipe?: string | null): Actuator {
  const a = new Atelier(12, 3.8, climate), line = new WaterLine(a, level);
  sleepers(a, -.361, .406);
  filter(line);
  feeds(line, recipe === 'heavy_water');
  line.fixed('condenser', () => cooler(line));
  line.fixed('case-0', () => pump(line, 0, -.144));
  if (level >= 2) line.fixed('case-1', () => {
    pump(line, 1, -.349);
    reserve(line);
  });
  if (level >= 3) line.fixed('case-meter', () => meter(line));
  desk(line, 'feed', [.055, .084, .359]);
  const base = a.finish('water-cutaway');
  line.attach(base);
  const group = new Group();
  group.name = 'water-station';
  group.userData.poweredPlant = true;
  group.rotation.x = Math.PI / 2;
  group.add(base);
  const run = waterDrive(base)!, lamps = siteLamps(group);
  let study: BuildingDrive | undefined;
  return {
    group,
    tick(seconds, load, held, sky, frame) {
      const reading = frame ?? (study ??= new BuildingDrive(seed / 4294967296)).sample(seconds, load, held);
      run(reading, 0, held);
      lamps(Math.max(0, -(sky?.sun.height ?? 0)), reading.activity);
    },
    dispose() { disposeTree(group); },
  };
}

/** Cut the filter through the settling layers. The suspended tip still
 * dips 75 mm into the surface, even on a very slow line. */
function filter(line: WaterLine) {
  const a = line.kit, x = filterX, z = filterZ;
  line.fixed('filter', () => {
    for (const sign of [-1, 1]) {
      const end = x + .216 * sign;
      a.box(p.joint, [end, .118, z], [.065, .068, .25]);
      a.box(p.pearl, [end, .331, z], [.028, .358, .25]);
      a.box(p.ochre, [end, .331, z + .128], [.015, .358, .006]);
      for (const h of [.181, .265, .401, .467])
        a.beam(p.brass, [end, h, z + .13], [end, h, z + .139], .006);
    }
    a.box(p.slate, [x, .161, z], [.43, .025, .236]);
    a.box(p.carbon, [x, .339, z - .106], [.407, .33, .021]);
    for (const [i, h] of [.202, .28, .358, .436].entries()) {
      a.box(p.steel, [x, h - .024, z], [.405, .012, .191]);
      a.box([p.glass, p.carbon, 0x93633d, 0xc0a580][i]!, [x, h + .003, z], [.402, .042, .177]);
      for (let k = 0; k < 16; k++) {
        const u = x - .186 + .0248 * k;
        if (i === 1 || i === 2) a.rock(i === 1 ? p.slate : p.brass, [u, h + .002, z + .09],
          [.011, .014 + (k % 4) * .001, .008], [.3 * k, .16 * k, k]);
        else a.box(i ? p.pearl : p.mint, [u, h + .003, z + .091], [.014, .024, .004]);
        a.box(p.joint, [u, h - .024, z + .096], [.013, .005, .002]);
      }
    }
    a.box(p.steel, [x, .466, z], [.402, .012, .192]);
    for (const side of [-1, 1]) {
      const rail = z + side * .107;
      a.box(p.pearl, [x, .49, rail], [.465, .052, .025]);
      line.fixed('rail', () => a.box(p.brass, [x, .5225, rail], [.469, .013, .028]));
    }
    line.fixed('water', () => a.box(0x247f93, [x, .4835, z], [.403, .023, .183]));
    for (const [i, d] of [-.047, .063, -.067].entries())
      line.flow('channel-' + i, [x - .189, .498, z + d], [x + .189, .498, z + d], .004, i / 3);
    for (let i = 0; i < 5; i++) {
      const u = x - .16 + .08 * i;
      a.beam(p.brass, [u, .184, z], [u, .123, z], .009);
      a.beam(p.brass, [u, .123, z], [u, .123, mainZ], .009);
    }
  });
  line.move('bridge', { kind: 'travel', low: [-.16, 0, 0], high: [.16, 0, 0] },
    (joint, q) => joint.shift(sampleX(q.bridge) - x, 0, 0), () => {
      for (const s of [-1, 1]) {
        const rail = z + s * .107;
        a.box(p.carbon, [x, .539, rail], [.068, .02, .026]);
        a.box(p.terra, [x, .555, rail], [.053, .012, .026]);
        a.box(p.steel, [x, .591, rail], [.022, .06, .021]);
        a.beam(p.brass, [x, .621, rail], [x, .637, rail], .013);
        a.box(p.frost, [x + s * .007, .6, z], [.006, .068, .017]);
      }
      a.box(p.pearl, [x, .64, z], [.044, .021, .245]);
      a.box(p.carbon, [x, .667, z], [.068, .034, .057]);
      a.lamp(p.amber, [x, .668, z + .03], [.045, .014, .004]);
    });
  line.move('probe', { kind: 'travel', low: [-.16, -.03, 0], high: [.16, 0, 0] },
    (joint, q) => joint.shift(sampleX(q.bridge) - x, -.03 * q.dip, 0), () => {
      a.drum(p.brass, [x, .575, z], .004, .1, .004, 8);
      a.drum(p.terra, [x, .526, z], .006, .012, .006, 8);
    });
}

function feeds(line: WaterLine, heavy: boolean) {
  const a = line.kit;
  line.fixed('feed', () => {
    for (const [i, x] of [.171, .35].entries()) {
      const z = -.21, hue = i ? heavy ? p.plasma : p.mint : heavy ? p.glass : p.cobalt;
      const h = i ? .351 : .421;
      a.drum(p.carbon, [x, .103, z], .084, .038, .079, 16);
      jacket(a, [x, .122 + h / 2, z], .075, h);
      a.drum(hue, [x, .122 + h / 2, z], .047, h, .047, 16);
      for (const s of [-1, 1])
        a.beam(p.brass, [x + s * .053, .122, z + .018], [x + s * .053, h + .122, z + .018], .005);
      for (let j = 0; j < 7; j++) a.drum(j % 2 ? p.steel : p.brass, [x, .148 + (h - .053) * j / 6, z], .057, .011, .057, 16);
      a.drum(p.steel, [x, .135 + h, z], .079, .026, .067, 16);
      a.ball(p.frost, [x, .148 + h, z], [.067, .035, .067], false, true);
      // A paired hydrogen header and a single oxygen neck, or a
      // broad water inlet and the return circuit of the heavy line.
      for (const d of i || heavy ? [0] : [-.026, .026]) {
        const r = !i && heavy ? .028 : .014;
        a.drum(hue, [x + d, .193 + h, z], r, .052, r, 12);
        a.drum(p.brass, [x + d, .219 + h, z], r + .005, .008, r + .005, 12);
        a.drum(p.joint, [x + d, .224 + h, z], r - .002, .002, r - .002, 12);
      }
      a.beam(p.brass, [x, .125, z], [x, .125, mainZ], .014);
      line.flow('feed-' + x, [x, h + .106, z + .065], [x, .143, z + .065], .008);
      for (let j = 0; j < 9; j++) a.box(p.ice, [x + .032, .163 + j * .031, z + .061],
        [j % 4 ? .009 : .017, .003, .004]);
    }
    a.beam(p.brass, [-.42, .125, mainZ], [.38, .125, mainZ], .013);
    for (let i = 0; i < 8; i++) a.beam(p.steel, [-.42 + .1 * i, .125, mainZ], [-.41 + .1 * i, .125, mainZ], .017);
    a.beam(p.brass, [-.42, .125, mainZ], [-.42, .487, mainZ], .013);
    a.beam(p.brass, [-.42, .487, mainZ], [-.42, .487, -.176], .013);
    a.beam(p.brass, [-.42, .487, -.176], [-.39, .487, -.176], .013);
    line.flow('riser', [-.42, .155, mainZ + .018], [-.42, .475, mainZ + .018]);
  });
  if (!heavy) return;
  line.fixed('heavy-return', () => {
    for (const x of [-.056, .044]) {
      a.beam(p.steel, [x, .125, mainZ], [x, .125, .188], .013);
      a.beam(p.brass, [x, .125, .188], [x, .329, .188], .013);
      for (const h of [.151, .312]) a.drum(p.terra, [x, h, .188], .019, .015, .019, 10);
    }
    a.hoop(p.brass, [-.006, .329, .188], .05, .013, [0, 0, 0], false, Math.PI);
    line.flow('return-up', [-.056, .17, .205], [-.056, .296, .205], .007);
    line.flow('return-down', [.044, .296, .205], [.044, .17, .205], .007, .5);
  });
}

function cooler(line: WaterLine) {
  const a = line.kit, z = coolingZ;
  a.box(p.carbon, [.283, .098, z], [.327, .028, .203]);
  for (const x of [.142, .424]) a.box(p.pearl, [x, .165, z], [.029, .106, .166]);
  for (let i = 0; i < 5; i++) {
    const h = .126 + i * .018;
    a.beam(p.brass, [.156, h, z + .067], [.41, h, z + .067], .007);
    for (let k = 0; k < 12; k++) a.box(p.steel, [.17 + .02 * k, h, z], [.005, .018, .148]);
  }
  a.box(p.frost, [.283, .224, z], [.321, .014, .178]);
  a.beam(p.brass, [.32, .128, mainZ], [.32, .128, .21], .012);
  line.flow('cooling', [.16, .172, .364], [.406, .172, .364], .009);
  for (const [i, x] of coolingX.entries()) {
    line.fixed('lip-' + i, () => {
      a.drum(p.slate, [x, .239, z], .073, .016, .067, 20);
      line.fixed('backing-' + i, () => a.drum(p.black, [x, .25, z], .062, .006, .062, 20));
      line.fixed('boss-' + i, () => a.drum(p.brass, [x, coolingY, z], .014, .014, .014, 16));
      a.drum(p.carbon, [x, .27, z], .009, .006, .009, 8);
      a.hoop(p.brass, [x, .261, z], .069, .004);
      for (let k = 0; k < 8; k++) {
        const u = x + .069 * Math.cos(TAU * k / 8), v = z + .069 * Math.sin(TAU * k / 8);
        a.drum(p.steel, [u, .246, v], .003, .028, .003, 6);
      }
    });
    line.turn('fan-' + i, [x, coolingY, z], up, -Math.PI, Math.PI,
      q => TAU * (q.seconds * (i ? -69 : 72) / 60 + q.phase + i / 12), () => {
        for (let k = 0; k < 6; k++) {
          const t = k * TAU / 6;
          a.box(k ? p.pearl : p.ochre, [x + .036 * Math.cos(t), coolingY, z - .036 * Math.sin(t)],
            [.044, .005, .013], [0, t, 0]);
        }
      });
  }
}

/** A relief receiver above the additional pump. Leave the plunger visible. */
function reserve(line: WaterLine) {
  const a = line.kit;
  for (const x of [-.391, -.307]) a.box(p.steel, [x, .225, .056], [.012, .282, .024]);
  a.drum(p.carbon, [-.349, .365, .056], .062, .031, .067, 16);
  jacket(a, [-.349, .495, .056], .062, .23);
  for (let i = 0; i < 9; i++) a.drum(i % 2 ? p.brass : p.glass, [-.349, .394 + .024 * i, .056],
    i % 2 ? .052 : .046, .023, i % 2 ? .052 : .046, 14);
  a.drum(p.slate, [-.349, .618, .056], .068, .022, .054, 16);
  a.drum(p.ochre, [-.349, .647, .056], .026, .036, .021);
  a.beam(p.brass, [-.349, .125, mainZ], [-.349, .125, .056], .01);
  a.beam(p.brass, [-.349, .125, .056], [-.349, .36, .056], .01);
  line.flow('pump-1-0', [-.349, .39, .115], [-.349, .593, .115], .008);
}

function meter(line: WaterLine) {
  const a = line.kit, x = .265, z = .044;
  for (const s of [-1, 1]) {
    const u = x + s * .076;
    a.drum(p.slate, [u, .113, z], .036, .058, .032, 10);
    a.drum(p.pearl, [u, .369, z], .026, .458, .026, 10);
    for (let i = 0; i < 8; i++) a.drum(p.brass, [u, .173 + .056 * i, z], .033, .011, .033, 10);
    a.beam(p.brass, [u, .125, z], [u, .125, mainZ], .011);
    a.beam(p.brass, [u, .568, z], [u, .663, z], .018);
  }
  a.hoop(p.brass, [x, .663, z], .076, .016, [0, 0, 0], false, Math.PI);
  a.box(p.slate, [x, .619, z], [.152, .046, .054]);
  dial(line, 'meter', [x, .616, z + .04], .083, true);
  line.flow('meter', [x + .076, .19, z + .04], [x + .076, .56, z + .04], .011, 0, q => q.draw);
}
