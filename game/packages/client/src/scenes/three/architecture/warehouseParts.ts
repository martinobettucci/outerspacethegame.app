/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { coat, paint as p, TAU, type XYZ } from '../atelier';
import { caseHeight, front, Handling, parcel, sides } from './handling';
import { face, up } from './motionPlan';
import { stroke, type Track } from './stroke';

const dock = -.07, lane = .368, start = .18, ride = dock - start, base = .117;
const raised = .042, clear = .196, seat = .15, into = -.543;
const drive: Track = { keys: [[0, 0, 0, 0], [.45, 0, 0, 0], [2, ride, 0, 0],
  [4.55, ride, 0, 0], [6.5, 0, 0, 0], [10, 0, 0, 0]] };
const forks: Track = { keys: [[0, 0, 0, 0], [.45, 0, 0, 0], [2, ride, 0, 0],
  [2.2, ride, 0, 0], [3, ride, raised, 0], [3.2, ride, raised, 0], [4, ride, 0, 0],
  [4.55, ride, 0, 0], [6.5, 0, 0, 0], [10, 0, 0, 0]] };
const handoff: Track = { anchor: [start, base, lane], keys: [[0, 0, 0, 0, 0], [.38, 0, 0, 0],
  [.45, 0, 0, 0], [2, ride, 0, 0], [2.2, ride, 0, 0], [3, ride, raised, 0],
  [3.2, ride, raised, 0], [4, ride, clear - base, 0], [4.1, ride, clear - base, 0],
  [6.3, ride, clear - base, into], [7, ride, seat - base, into], [7.15, ride, seat - base, into],
  [7.55, ride, seat - base, into, 0], [10, 0, 0, 0, 0]] };
const pick: Track = { keys: [[0, 0, 0, 0], [2.2, 0, 0, 0], [3, 0, base + raised - clear, 0],
  [3.2, 0, base + raised - clear, 0], [4, 0, 0, 0], [4.1, 0, 0, 0], [6.3, 0, 0, into],
  [7, 0, seat - clear, into], [7.15, 0, seat - clear, into], [7.85, 0, 0, into],
  [7.9, 0, 0, into], [9.25, 0, 0, 0], [10, 0, 0, 0]] };

function dockDoors(plan: Handling) {
  const a = plan.kit;
  for (const s of sides) {
    const path: Track = { keys: [[0, 0, 0, 0], [2.5, 0, 0, 0], [3.9, .154 * s, 0, 0],
      [9.18, .154 * s, 0, 0], [10, 0, 0, 0]] };
    const x = dock + s * .08;
    plan.fixed('dock', () => {
      a.box(p.carbon, [dock + s * .185, .197, .185], [.05, .226, .03]);
      a.lamp(p.amber, [dock + s * .174, .252, .204], [.012, .045, .008]);
    });
    plan.travel('dock/leaf' + s, path, () => {
      a.box(p.pearl, [x, .189, .226], [.16, .2, .02]);
      a.box(p.cobalt, [x, .189, .239], [.114, .134, .006]);
      for (const y of [.129, .189, .249]) a.box(p.steel, [x, y, .244], [.132, .012, .004]);
      a.box(p.ochre, [dock + s * .01, .189, .239], [.012, .188, .006]);
      for (let i = 0; i < 5; i++)
        a.box(p.slate, [dock + s * .01, .126 + .029 * i, .243], [.012, .009, .002], [0, 0, s * .32]);
      a.lamp(p.blue, [x, .27, .238], [.061, .007, .004]);
    });
  }
}

function handler(plan: Handling, close: boolean) {
  const a = plan.kit, x = start + .137;
  plan.travel('forkTruck/chassis', drive, () => {
    a.box(p.slate, [x, .113, lane], [.146, .035, .057]);
    a.box(p.ochre, [x, .143, lane], [.138, .024, .093]);
    a.box(p.terra, [x + .047, .17, lane], [.048, .03, .088]);
    a.box(p.carbon, [x + .028, .18, lane], [.009, .05, .046]);
    for (const s of sides) {
      a.box(p.steel, [start + .064, .166, lane + .032 * s], [.012, .148, .011]);
      a.box(p.carbon, [x + .053, .204, lane + .036 * s], [.008, .076, .008]);
      a.lamp(p.ice, [start + .063, .224, lane + .04 * s], [.01, .01, .005]);
    }
    a.box(p.ochre, [x - .01, .245, lane], [.15, .01, .094]);
    a.lamp(p.amber, [x + .048, .256, lane], [.014, .012, .016]);
    a.box(p.glass, [x - .054, .198, lane], [.006, .075, .063], [0, 0, -.09]);
    if (close) {
      a.drum(p.black, [x - .031, .178, lane], .017, .007, .017, 12, [0, 0, .45]);
      a.beam(p.steel, [x - .014, .149, lane], [x - .031, .178, lane], .003);
    }
  });
  for (const s of sides) {
    const at: XYZ = [x + .047 * s, .103, lane];
    plan.move('forkTruck/axle' + s, { kind: 'turn', pivot: at, axis: face, low: 0, high: TAU, track: drive },
      (j, q) => j.roll(at[0], at[1], stroke(drive, q.time).x, .019), () => {
        for (const d of sides) {
          a.drum(p.black, [at[0], .103, lane + d * .038], .019, .019, .019, 16, front);
          a.drum(p.steel, [at[0], .103, lane + d * .049], .011, .003, .011, 8, front);
          a.box(p.ochre, [at[0], .103, lane + d * .052], [.017, .004, .003]);
        }
      });
  }
  plan.travel('fork/tines', forks, () => {
    // Bridge the tines under the centre of a small article.
    a.box(p.steel, [start, base - .004, lane], [.048, .008, .023]);
    for (const s of sides) {
      a.box(p.steel, [start, base - .005, lane + s * .02], [.113, .01, .017]);
      a.box(p.ochre, [start + .052, base + .023, lane + s * .02], [.01, .046, .021]);
    }
    a.box(p.ochre, [start + .052, base + .046, lane], [.01, .009, .078]);
  });

  // One uninterrupted rail through a slot above the leaves. The head,
  // both falls and the case pass between the moving edges.
  plan.fixed('bridgeCrane', () => {
    a.box(p.slate, [dock, .315, .093], [.06, .016, .678]);
    for (const s of sides) a.box(p.brass, [dock + s * .033, .314, .093], [.006, .012, .678]);
    a.box(p.steel, [dock, .1945, -.258], [.094, .221, .028]);
    a.box(p.slate, [dock, .111, lane + into], [.115, .054, .116]);
    a.box(p.frost, [dock, .144, lane + into], [.13, .012, .132]);
    for (const sign of sides)
      a.lamp(p.amber, [dock + .057 * sign, .1515, lane + into], [.007, .003, .116]);
  });
  plan.hoist('bridgeCrane', dock, clear + caseHeight, lane, .287, pick);
  plan.travel('bridgeCrane/case', handoff, () => a.as('detail', () => parcel(a, handoff.anchor!, false)));
}

function racks(plan: Handling) {
  const a = plan.kit, steps = plan.level, height = .094;
  // The outside end bay remains readable through closed doors. Each
  // occupied bay represents a band of the world gauge, never a named item.
  const bays = [[-.325, .344], [.081, -.187], [.081, .007], [-.221, -.187], [-.221, .007]];
  for (const [i, pair] of bays.entries()) {
    const [x, z] = pair as [number, number];
    plan.fixed('shelves', () => {
      for (const s of sides) for (const d of sides)
        a.box(p.steel, [x + .065 * s, .084 + steps * height / 2, z + d * .046],
          [.009, steps * height, .01]);
    });
    for (let row = 0; row < steps; row++) {
      const y = .106 + row * height;
      const name = (['shelves', 'upperRack', 'highRack'] as const)[row]!;
      plan.fixed(name, () => {
        a.box(p.slate, [x, y - .007, z], [.139, .014, .104]);
        a.box(coat.freight(p.ochre, x, .024), [x, y - .007, z + .055], [.118, .014, .006]);
        a.lamp(p.ice, [x + .045, y - .007, z + .059], [.015, .006, .002]);
      });
      const n = row * bays.length + i;
      plan.move(name + '/bin' + i, { kind: 'travel', high: [0, 0, 0], low: [0, 0, 0] }, (j, q) => {
        const s = q.levels.items * steps * bays.length > n ? 1 : 0;
        j.transform(x * (1 - s), y * (1 - s), z * (1 - s), s);
      }, () => a.as('detail', () => parcel(a, [x, y, z], false)));
    }
  }
  plan.gauge('shelves', 'items', [-.419, .103, .403], .07 + height * (steps - 1), p.amber);
}

export function warehouseTools(plan: Handling, close: boolean) {
  dockDoors(plan);
  handler(plan, close);
  racks(plan);
  const a = plan.kit;
  plan.fixed('extractor', () => {
    a.drum(p.steel, [dock, .545, .1], .045, .022);
    a.drum(p.black, [dock, .557, .1], .036, .002);
    for (const s of sides) a.box(p.steel, [dock + s * .043, .565, .1], [.007, .024, .012]);
  });
  plan.turn('extractor/rotor', [dock, .561, .1], up, 0, TAU, q => q.seconds * 3.2, () => {
    a.drum(p.brass, [dock, .562, .1], .006, .008);
    for (const s of sides) a.box(p.frost, [dock, .561, .1], [.071, .004, .01], [0, s * Math.PI / 4, 0]);
  });
  if (plan.level >= 3) {
    const at: XYZ = [dock + .04, .849, -.16];
    plan.turn('scanner/reader', at, up, -.92, .92, q => .92 * Math.sin(q.seconds * 1.6), () => {
      a.drum(p.ochre, [at[0], .832, at[2]], .012, .028);
      a.box(p.frost, at, [.074, .019, .028]);
      a.lamp(p.blue, [at[0], at[1], at[2] + .015], [.051, .009, .002]);
    });
  }
}
