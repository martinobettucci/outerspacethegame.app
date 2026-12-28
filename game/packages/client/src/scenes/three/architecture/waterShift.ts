/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { Box3, Vector3 } from 'three';
import { paint as p } from '../atelier';
import { foldNormals, type Joint } from '../jointSkin';
import { ease, type WaterLine } from './waterDrive';
import { mainZ } from './waterParts';

/** Captive tank trailer. No journey or local stock figure can be inferred
 * from throughput. The flow meter is on the outside of the receiver. */
export function drawOff(line: WaterLine) {
  const a = line.kit, x = -.212, z = .423;
  a.mark('receiver', () => {
    a.box(p.slate, [x + .016, .093, z], [.225, .018, .087]);
    a.box(p.carbon, [x + .02, .127, z], [.2, .016, .055]);
    for (const u of [-.055, .043, .099]) for (const s of [-1, 1]) {
      a.drum(p.black, [x + u, .117, z + s * .029], .015, .011, .015, 10, [Math.PI / 2, 0, 0]);
      a.drum(p.frost, [x + u, .117, z + s * .035], .007, .003, .007, 8, [Math.PI / 2, 0, 0]);
    }
    a.beam(p.frost, [x - .076, .152, z], [x + .069, .152, z], .026, .026, false, 14);
    for (const u of [-.059, .055])
      a.beam(p.steel, [x + u, .152, z], [x + u + .007, .152, z], .028, .028, false, 14);
    a.box(p.ochre, [x + .095, .149, z], [.042, .042, .05]);
    a.box(p.glass, [x + .102, .16, z], [.032, .014, .052]);
    a.mark('filler', () => a.drum(p.brass, [x, .179, z], .016, .01, .016, 12));
    a.box(p.carbon, [x, .152, z + .027], [.076, .017, .004]);
    a.beam(p.brass, [x, .125, mainZ], [x, .125, .353], .009);
    a.beam(p.steel, [x, .084, .353], [x, .279, .353], .012);
    a.beam(p.brass, [x, .274, .353], [x, .274, z], .01);
    // Two guides flank the delivery head, leaving the full stroke open.
    for (const s of [-1, 1]) a.box(p.steel, [x + .014 * s, .242, z], [.005, .075, .016]);
    a.box(p.carbon, [x, .274, z], [.035, .018, .03]);
    // The sliding pipe remains inside the open sleeve at full extension.
    a.mark('sleeve', () => {
      for (const s of [-1, 1]) {
        a.box(p.frost, [x + s * .01, .2455, z], [.002, .039, .022]);
        a.box(p.frost, [x, .2455, z + s * .01], [.018, .039, .002]);
      }
    });
  });
  line.move('nozzle', { kind: 'travel', low: [0, -.024, 0], high: [0, 0, 0] },
    (joint, q) => joint.shift(0, -.024 * q.nozzle, 0), () => {
      a.drum(p.steel, [x, .236, z], .008, .053, .008, 10);
      a.drum(p.terra, [x, .213, z], .011, .01, .011, 10);
    });
  line.flow('draw', [x - .031, .152, z + .033], [x + .031, .152, z + .033], .006, 0, q => q.draw);
  line.flow('outlet', [x, .138, mainZ + .031], [x, .138, .336], .006, 0, q => q.draw);
}

export const walk = { start: .07, turn: .446, front: .394, end: .081, deck: .118 };
const quarter = Math.PI / 2;

/** On each stride one sole stays at the same mark while the other passes
 * it. A half stride leaves both soles together for each turn. */
function strides(progress: number, marks: number, length: number) {
  const step = Math.min(marks + 1, Math.max(0, progress * (marks + 1)));
  const index = Math.min(marks, Math.floor(step)), t = step - index;
  const before = Math.max(0, index - 1), after = Math.min(marks, index + 1);
  const ahead = before + ease(t) * (after - before);
  const stride = length / marks, swing = (ahead - index) * stride / 2;
  return { step, travel: (ahead + index) * stride / 2, side: index % 2 ? -1 : 1,
    swing, lift: .005 * Math.sin(Math.PI * t) ** 2 };
}

export function rounds(time: number) {
  const { start, turn, front, end } = walk, t = time % 48;
  const back = t >= 24, u = back ? 48 - t : t;
  const first = u < 12;
  const step = first ? strides((u - 2) / 9, 18, turn - start) : strides((u - 12) / 8, 16, front - end);
  const yaw = quarter * (1 - ease(u - 1) + ease(u - 11));
  // Face the ladder to read the head of the gauge, then turn to return.
  const heading = back ? quarter + 2 * quarter * ease(t - 24) - quarter * ease(t - 36) - quarter * ease(t - 46) : yaw;
  // One new foot on the deck at each whole stride, including the last
  // half step at a turn. Count in travel order on the way home too.
  const forward = (first ? 0 : 19) + step.step;
  const landings = 72 * Math.floor(time / 48) + Math.floor(back ? 72 - forward : forward);
  return { ...step, landings, x: first ? start + step.travel : turn,
    z: first ? front : front - step.travel, yaw: heading, back };
}

/** A whole sleeve belongs to one arm. Classifying individual corners
 * instead would also pull the edge of the jacket along with the elbow. */
function bindUniform(joint: Joint) {
  return joint.ranges.map(range => {
    const { rest } = range;
    const centre = new Box3().setFromArray(rest).getCenter(new Vector3());
    const side = Math.sign(centre.z - walk.front);
    const arm = Math.abs(centre.z - walk.front) > .008;
    const leg = centre.y - walk.deck < .027;
    const weights = new Float32Array(rest.length / 3);
    for (let i = 0; i < weights.length; i++) {
      const y = rest[i * 3 + 1]! - walk.deck;
      weights[i] = leg ? 1 - ease((y - .006) / .021) : arm ? ease((.046 - y) / .017) : 0;
    }
    return { ...range, side, leg, arm, weights };
  });
}

export function operator(line: WaterLine) {
  const a = line.kit, { start, turn, front, deck } = walk;
  a.mark('walkway', () => {
    a.box(p.slate, [.254, .114, front], [.424, .008, .044]);
    a.box(p.slate, [turn, .114, .219], [.04, .008, .306]);
    for (const x of [.05, .27, .441]) a.box(p.steel, [x, .097, front], [.012, .026, .036]);
    for (const z of [.074, .2, .32]) a.box(p.steel, [turn, .097, z], [.018, .026, .009]);
    a.box(p.ochre, [.254, .118, .414], [.422, .001, .003]);
    a.box(p.ochre, [.4645, .118, .219], [.003, .001, .304]);
  });
  let uniform: ReturnType<typeof bindUniform> | undefined;
  line.move('operator', { kind: 'walk' }, (joint, q) => {
    if (!q.pressure) {
      // No crew. Close the triangles on the deck in the same batch.
      for (const { position, rest } of joint.ranges)
        for (let i = 0; i < rest.length; i += 3) {
          position[i] = start;
          position[i+1] = deck;
          position[i+2] = front;
        }
      return;
    }
    uniform ??= bindUniform(joint);
    const pose = rounds(q.seconds + 48 * q.phase);
    const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw);
    const x0 = pose.x - start * c - front * s;
    const z0 = pose.z - front * c + start * s;
    const stride = pose.swing * pose.side * (pose.back ? -1 : 1);
    const bob = pose.lift * .26;
    for (const piece of uniform) {
      const { position, normal, rest, direction, side, leg, arm, weights } = piece;
      const swing = stride * side * (arm ? -1 : 1);
      const lift = leg ? bob + (pose.side === side ? pose.lift : 0) : 0;
      for (let i = 0, k = 0; i < rest.length; i += 3, k++) {
        const x = rest[i]! + swing * weights[k]!, z = rest[i+2]!;
        position[i] = x0 + x*c + z*s;
        position[i+1] = rest[i+1]! + lift * weights[k]! - bob;
        position[i+2] = z0 + z*c - x*s;
        if (!arm && !leg) {
          normal[i] = direction[i]! * c + direction[i+2]! * s;
          normal[i+2] = direction[i+2]! * c - direction[i]! * s;
        }
      }
      if (arm || leg) foldNormals(piece);
    }
  }, () => a.as('detail', () => {
    for (const s of [-1, 1]) {
      a.box(p.black, [start + .001, deck + .0025, front + s * .004], [.01, .005, .006]);
      a.box(p.cobalt, [start, deck + .016, front + s * .004], [.006, .023, .006]);
      a.box(p.ochre, [start, deck + .0365, front + s * .0105], [.005, .018, .005]);
    }
    a.box(p.ochre, [start, deck + .036, front], [.011, .02, .016]);
    a.box(p.ice, [start, deck + .036, front], [.012, .003, .017]);
    a.drum(p.carbon, [start, deck + .051, front], .007, .011, .007, 8);
    a.box(p.blue, [start + .006, deck + .051, front], [.003, .005, .01]);
    a.drum(p.amber, [start, deck + .057, front], .009, .005, .007, 8);
  }));
}
