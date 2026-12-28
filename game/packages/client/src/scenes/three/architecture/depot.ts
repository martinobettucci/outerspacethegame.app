/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { caseHeight, front, Handling, parcel, sides } from './handling';
import { ease, face } from './motionPlan';
import { stroke, type Track } from './stroke';

const lane = .296, deck = .162, weigh = -.016, dock = .274;
const radius = .016, roll = 3 * TAU * radius, start = weigh - roll;
const base: XYZ = [start, deck, lane];
const sample = (rise: number): Track => ({
  anchor: base,
  keys: [[0, 0, 0, 0, 0], [.45, 0, 0, 0], [.55, 0, 0, 0], [2.2, roll, 0, 0],
    [3.4, roll, 0, 0], [4.4, roll, rise, 0], [6.3, roll + dock - weigh, rise, 0],
    [7.1, roll + dock - weigh, 0, 0], [7.3, roll + dock - weigh, 0, 0],
    [7.8, roll + dock - weigh, 0, 0, 0], [10, 0, 0, 0, 0]],
});
const pick = (rise: number): Track => ({ keys: [[0, 0, 0, 0], [2.5, 0, 0, 0], [3.3, 0, -rise, 0],
  [3.4, 0, -rise, 0], [4.4, 0, 0, 0], [6.3, dock - weigh, 0, 0],
  [7.1, dock - weigh, -rise, 0], [7.3, dock - weigh, -rise, 0], [8, dock - weigh, 0, 0], [10, 0, 0, 0]] });

function line(plan: Handling, close: boolean) {
  const a = plan.kit, rise = .084 + .058 * (plan.level - 1);
  const ceiling = .316 + rise + (plan.level > 1 ? .114 : 0);
  plan.fixed('rollers', () => {
    for (const s of sides) {
      a.box(p.slate, [-.23, .107, lane + .055 * s], [.344, .046, .016]);
      a.box(p.brass, [-.238, .143, lane + s * .055], [.311, .01, .01]);
    }
    for (const x of [-.383, -.096])
      a.box(p.steel, [x, .1, lane], [.022, .032, .122]);
  });
  const path = sample(rise);
  for (let i = 0; i < 9; i++) {
    const x = start + (i - 2) * .036, at: XYZ = [x, deck - radius, lane];
    plan.turn('rollers/drum' + i, at, face, -TAU * 3, 0,
      q => -Math.min(roll, stroke(path, Math.min(q.time, 2.2)).x) / radius, () => {
        a.drum(i % 2 ? p.frost : p.steel, at, radius, .094, radius, 16, front);
        a.box(p.ochre, [x, at[1], lane + .048], [.006, .025, .002]);
        if (close) a.box(p.brass, [x, at[1] + .013, lane], [.009, .004, .092]);
      });
  }
  plan.fixed('scale', () => {
    a.box(p.carbon, [weigh, .114, lane], [.102, .06, .105]);
    a.box(p.steel, [weigh, .151, lane], [.117, .022, .113]);
    a.drum(p.slate, [weigh, .139, .376], .049, .055, .049, 24, front);
    a.drum(p.frost, [weigh, .139, .405], .044, .003, .044, 24, front);
    for (let i = -3; i <= 3; i++) {
      const t = i * .41;
      a.box(i === 3 ? p.red : p.carbon, [weigh + .037 * Math.sin(t), .139 + .037 * Math.cos(t), .4075],
        [.003, .008, .002], [0, 0, -t]);
    }
  });
  plan.turn('scale/needle', [weigh, .139, .411], face, -1.02, 1.02,
    q => !q.carrying ? 1.02 : 1.02 - 2.04 * ease((q.time - 2.2) / .32) * ease((3.72 - q.time) / .32), () => {
      a.box(p.terra, [weigh, .155, .411], [.005, .035, .003]);
      a.drum(p.brass, [weigh, .139, .411], .007, .005, .007, 10, front);
    });
  plan.fixed('gantry', () => {
    for (const x of [-.123, .39]) {
      for (const s of sides) {
        const z = lane + .114 * s;
        a.box(p.carbon, [x, .104, z], [.043, .04, .044]);
        a.beam(p.steel, [x, .124, z], [x, ceiling + .021, z], .012, .009);
        a.beam(p.brass, [x, ceiling - .062, z], [x, ceiling + .022, z - s * .063], .006);
      }
      a.box(p.ochre, [x, ceiling + .033, lane], [.038, .026, .275]);
    }
    a.box(p.slate, [.133, ceiling + .033, lane], [.557, .026, .041]);
    for (const sign of sides) {
      a.box(p.frost, [.133, ceiling + .04, lane + sign * .023], [.51, .01, .005]);
      a.lamp(p.ice, [.133, ceiling + .03, lane + sign * .023], [.085, .005, .005]);
    }
    a.box(p.slate, [dock, .114, lane], [.161, .06, .14]);
    a.box(p.pearl, [dock, .153, lane], [.18, .018, .157]);
    for (const s of sides) a.box(p.ochre, [dock + s * .072, .164, lane], [.014, .004, .154]);
  });
  plan.hoist('gantry', weigh, deck + caseHeight + rise, lane, ceiling, pick(rise));
  plan.travel('gantry/sample', path, () => a.as('detail', () => parcel(a, base, true)));
}

function bins(plan: Handling, close: boolean) {
  const a = plan.kit, z = -.248;
  for (let i = 0; i < plan.level; i++) {
    const x = -.346 + i * .17, y = .326 + .078 * i;
    const id = (['dryBin', 'twinBin', 'canopy'] as const)[i]!;
    plan.fixed(id, () => {
      for (const side of sides) {
        a.box(p.slate, [x + side * .069, (y + .084) / 2, z - .046], [.012, y - .084, .012]);
        a.box(p.carbon, [x + side * .069, .096, z - .046], [.025, .024, .061]);
      }
      a.drum(p.terra, [x, y - .05, z], .024, .1, .075, 8);
      a.drum(p.ochre, [x, y + .071, z], .075, .142, .075, 8);
      a.drum(p.slate, [x, y + .149, z], .079, .014, .079, 8);
      for (let h = 0; h <= 2; h++) a.drum(p.brass, [x, y + .065 * h, z], .077, .007, .077, 8);
      a.box(p.steel, [x, y - .115, z], [.063, .013, .058]);
      a.drum(p.slate, [x, (y - .1215 + .084) / 2, z], .022, y - .1215 - .084, .023, 8);
      if (close) for (const s of sides)
        a.box(p.pearl, [x + s * .056, y + .07, z + .04], [.008, .14, .027]);
    });
    plan.gauge(id, 'solid', [x, y + .011, z + .085], .115, p.amber);
    const gate: Track = { keys: [[0, 0, 0, 0], [5.8, 0, 0, 0], [6.8, .048, 0, 0],
      [7.85, .048, 0, 0], [8.85, 0, 0, 0], [10, 0, 0, 0]] };
    plan.travel(id + '/gate', gate, () => {
      a.box(p.steel, [x, y - .104, z], [.054, .008, .055]);
      a.box(p.ochre, [x, y - .104, z + .037], [.054, .008, .019]);
    });
  }
}

function vessels(plan: Handling) {
  const a = plan.kit, z = -.212;
  for (const [kind, id, x, paint] of [['liquid', 'liquidTank', .163, p.blue], ['gas', 'gasTank', .351, p.mint]] as const) {
    const round = kind === 'gas', top = round ? .501 : .389;
    plan.fixed(id, () => {
      a.drum(p.carbon, [x, .107, z], .09, .046);
      a.drum(round ? p.mint : p.cobalt, [x, (.13 + top) / 2, z], .081, top - .13);
      if (round) a.ball(p.frost, [x, top, z], [.081, .079, .081], false, true);
      else {
        a.drum(p.pearl, [x, top + .019, z], .081, .038, .06);
        a.drum(p.brass, [x, top + .035, z], .03, .025);
      }
      for (const y of [.137, .216, top - .01]) a.drum(p.steel, [x, y, z], .085, .012);
      a.beam(p.steel, [x, .166, z + .078], [x, .166, -.065], .012);
      a.beam(p.brass, [x, top, z - .031], [x, top + .107, z - .031], .012);
      a.beam(p.brass, [x, top + .107, z - .031], [x - .075, top + .107, z - .031], .011);
      a.lamp(paint, [x - .075, top + .107, z - .031], [.016, .018, .019]);
    });
    plan.gauge(id, kind, [x, .238, -.118], top - .26, paint);
    // A sight tube beside the level glass makes direction visible even
    // while the valve is wide open. The mark shrinks inside both ends.
    const tube = x + .054, sight: XYZ = [tube, .2, -.102];
    plan.fixed(id, () => {
      a.box(p.carbon, [tube, .253, -.116], [.021, .15, .017]);
      for (const y of [.178, .328]) a.beam(p.brass, [tube, y, -.163], [tube, y, -.116], .008);
    });
    plan.move(id + '/flow', { kind: 'travel', low: [0, 0, 0], high: [0, .106, 0] }, (joint, q) => {
      const t = ease((q.pulse - 1) / 8);
      const s = q.carrying && q.kind === kind ? ease(t * 9) * ease((1 - t) * 9) : 0;
      joint.transform(tube * (1 - s), .2 * (1 - s) + t * .106, -.102 * (1 - s), s);
    }, () => a.as('detail', () => a.box(paint, sight, [.016, .025, .009])));
    const at: XYZ = [x, .166, -.06];
    plan.turn(id + '/valve', at, face, -Math.PI, Math.PI, q => q.kind === kind
      ? q.direction * Math.PI * ease(q.pulse / 2) * ease((10 - q.pulse) / 2) : 0, () => {
      a.drum(p.brass, at, .009, .01, .009, 12, front);
      a.hoop(paint, at, .032, .004, [0, 0, 0]);
      a.box(p.ochre, [x + .03, .166, -.054], [.011, .012, .008]);
      for (let i = 0; i < 3; i++) a.box(i ? p.steel : p.pearl, at, [.064, .005, .006], [0, 0, i * Math.PI / 3]);
    });
  }
}

function station(plan: Handling, close: boolean) {
  const a = plan.kit;
  plan.fixed('scaleHouse', () => {
    a.box(p.joint, [-.325, .097, .019], [.23, .026, .162]);
    if (!close) a.box(p.pearl, [-.325, .151, .019], [.21, .082, .148]);
    else for (const s of sides) a.box(p.steel, [-.325 + s * .1, .151, .019], [.009, .082, .148]);
    a.box(p.glass, [-.325, .178, .095], [.197, .046, .006]);
    a.box(p.frost, [-.325, .204, .019], [.226, .014, .166]);
    a.lamp(p.amber, [-.351, .178, .099], [.094, .021, .003]);
    a.drum(p.steel, [-.39, .219, -.013], .026, .016, .021, 16);
  });
  if (plan.level > 1) plan.fixed('lookout', () => {
    const x = .37, z = .065;
    a.box(p.carbon, [x, .104, z], [.125, .04, .119]);
    for (const s of sides) for (const d of sides)
      a.beam(p.pearl, [x + s * .041, .124, z + d * .041], [x + s * .041, .624, z + d * .041], .007);
    for (let i = 0; i < 5; i++) {
      const y = .124 + .1 * i, dx = i % 2 ? .041 : -.041;
      a.beam(p.steel, [x + dx, y, z + .041], [x - dx, y + .1, z + .041], .004);
      a.beam(p.steel, [x + .041, y, z + dx], [x + .041, y + .1, z - dx], .004);
    }
    a.box(p.pearl, [x, .65, z], [.132, .055, .136]);
    a.box(p.glass, [x, .705, z], [.125, .055, .126]);
    a.lamp(p.amber, [x, .704, z + .064], [.101, .021, .003]);
    a.box(p.ochre, [x, .739, z], [.15, .013, .16]);
    a.beam(p.brass, [x, .741, z], [x, .846, z], .005, .002);
    a.lamp(p.red, [x, .85, z], [.012, .012, .012]);
  });
  if (plan.level >= 3) plan.fixed('canopy', () => {
    for (const x of [-.437, .086]) a.beam(p.steel, [x, .084, -.342], [x, .699, -.342], .007);
    for (const x of [-.437, .086]) a.beam(p.brass, [x, .69, -.342], [x, .69, -.123], .006);
    for (let i = 0; i < 6; i++)
      a.box(i % 2 ? p.frost : p.pearl, [-.175, .705, -.332 + i * .036], [.557, .015, .034]);
  });
}

export function build(level: number, a: Atelier, close = false) {
  const plan = new Handling(a, level);
  bins(plan, close);
  vessels(plan);
  station(plan, close);
  line(plan, close);
  return plan;
}
