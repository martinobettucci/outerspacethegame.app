/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { Group } from 'three';
import { Atelier, disposeTree, paint as p, rad } from '../atelier';
import { BuildingDrive } from '../architecture/buildingDrive';
import { face, WaterLine, waterDrive, type WaterPose } from '../architecture/waterDrive';
import { channel, condenser, dial, mainZ, returnBend } from '../architecture/waterParts';
import { siteLamps } from '../sky/siteLamps';
import type { Actuator } from '../worksite/equipment';

/** An opposed rocking pump. Each fork carries its pin on the arc of the
 * beam. The rod has room for that small sideways throw in the open gland. */
function pump(line: WaterLine, index: number, x: number) {
  const a = line.kit, y = .37, z = .279, throwX = .061, limit = rad(16);
  const angle = (q: WaterPose) => limit * Math.sin(q.beat + index * Math.PI);
  a.box(p.slate, [x, .098, z], [.19, .028, .129]);
  for (const sign of [-1, 1]) {
    const post = z + .039 * sign;
    a.box(p.carbon, [x, .244, post], [.032, .265, .025]);
    a.beam(p.brass, [x, y, z + .013 * sign], [x, y, z + .062 * sign], .019, .019, false, 12);
    a.box(p.ochre, [x, .245, post + sign * .013], [.012, .22, .004]);
    const foot = x + throwX * sign;
    a.beam(p.brass, [foot, .137, mainZ], [foot, .137, z], .011);
    a.drum(p.glass, [foot, .15, z], .031, .076, .031, 16);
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

/** The third point on the sampling rail discharges through this flow meter. */
function meter(line: WaterLine) {
  const a = line.kit;
  a.drum(p.slate, [.075, .096, .247], .066, .024);
  a.drum(p.glass, [.075, .16, .247], .049, .106);
  a.drum(p.brass, [.075, .213, .247], .056, .013);
  a.drum(p.steel, [.075, .244, .247], .017, .06);
  for (const x of [.012, .138]) {
    a.beam(p.steel, [x, .125, mainZ], [x, .125, .247], .008);
    a.beam(p.brass, [x, .125, .247], [x, .292, .247], .009);
  }
  a.hoop(p.brass, [.075, .292, .247], .063, .009, [0, 0, 0], false, Math.PI);
  a.beam(p.steel, [.075, .279, .247], [.075, .279, .296], .021);
  dial(line, 'meter', [.075, .279, .303], .053, true);
  line.flow('meter', [.138, .149, .26], [.138, .282, .26], .007, 0, q => q.draw);
}

/** A cutaway on the second pad, with the same fan bearings, probe, channel
 * and optional second pass as the plant. The adapter docks Z-up equipment. */
export function createWaterStation(seed: number, _crops?: unknown, level = 1, climate?: string,
  recipe?: string | null): Actuator {
  const a = new Atelier(12, 3.8, climate), line = new WaterLine(a, level);
  a.mark('foundation', () => {
    a.box(p.carbon, [0, .03, 0], [.923, .06, .844]);
    a.box(p.slate, [0, .072, 0], [.91, .024, .828]);
  });
  for (const x of [-.407, 0, .407]) {
    for (const z of [-.138, .018]) {
      a.box(p.pearl, [x, .258, z], [.043, .348, .035]);
      a.box(p.ochre, [x, .258, z + .017], [.019, .296, .005]);
    }
    a.box(p.steel, [x, .404, -.06], [.056, .055, .191]);
  }
  for (const x of [-.234, .234]) a.mark('feed', () => {
    a.drum(p.steel, [x, .106, -.29], .106, .044);
    a.drum(p.glass, [x, .225, -.29], .093, .202, .093, 18);
    a.ball(p.frost, [x, .326, -.29], [.094, .048, .094], false, true);
    for (const y of [.137, .235, .323]) a.drum(p.brass, [x, y, -.29], .099, .014);
    a.beam(p.steel, [x, .124, -.29], [x, .124, mainZ], .016);
    a.beam(p.brass, [x, .36, -.29], [x, .36, -.12], .011);
    a.beam(p.brass, [x, .36, -.12], [x, .447, -.12], .011);
    line.flow('feed-' + x, [x, .15, -.186], [x, .31, -.186], .008);
  });
  a.mark('gallery', () => channel(line));
  a.beam(p.brass, [-.42, .125, mainZ], [.375, .125, mainZ], .013);
  a.beam(p.brass, [-.42, .125, mainZ], [-.42, .5, mainZ], .013);
  a.beam(p.brass, [-.42, .5, mainZ], [-.42, .5, .03], .013);
  line.flow('riser', [-.42, .154, mainZ + .017], [-.42, .475, mainZ + .017]);
  if (recipe === 'heavy_water') returnBend(line);
  a.mark('condenser', () => condenser(line, true));
  a.mark('case-0', () => pump(line, 0, -.144));
  if (level >= 2) a.mark('case-1', () => pump(line, 1, -.349));
  if (level >= 3) a.mark('case-meter', () => meter(line));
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
