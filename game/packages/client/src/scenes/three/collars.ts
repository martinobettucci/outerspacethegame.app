/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.1 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.11 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { Atelier, type XYZ as V, paint as C } from './atelier';
import { finishHull, travel } from './hullMechanism';
import { berthSizes } from './hullDrive';
import { crusaderDocks } from '@atg/shared';

type Berths = ReturnType<typeof crusaderDocks>;
const places = crusaderDocks();

/** A stepped mounting puts each lock just ahead of its own armour belt.
 * Merge the three locks into one geometry per skin. */
export function addCollars(state?: Berths) {
  const frame = new Atelier(12, 1.3);
  const counts = { s: 0, m: 0, l: 0 };
  for (const [size, ox, oy, oz, f] of [
    ['s', 1.04, -0.089, 0.967, 0.653],
    ['m', -0.021, -0.068, 1.077, 0.786],
    ['l', -1.239, -0.046, 1.291, 0.895],
  ] as const) {
    const used = Math.min(places[size], Math.max(0, Math.floor(state?.[size] ?? 0)));
    counts[size] = used;
    const bank = berthSizes.indexOf(size);
    const pos = ([x, y, z]: V): V => [ox + f * x, oy + f * y, oz + f * z];
    const scale = ([x, y, z]: V): V => [f * x, f * y, f * z];
    frame.box(C.joint, [ox, oy, oz - 0.074], [0.95 * f, 0.344 * f, 0.168]);
    for (const sign of [-1, 1]) {
      frame.beam(C.slate, pos([0.44 * sign, 0.105, -0.2]), pos([0.42 * sign, 0.14, 0.006]), 0.042, 0.024);
      frame.beam(C.terra, pos([0.44 * sign, -0.1, -0.2]), pos([0.42 * sign, -0.168, 0.006]), 0.038, 0.018);
    }
    // Each guide is fixed to the top rail. The moving outside jaw
    // rises at the same occupied index as the strip below it.
    for (let i = 0; i < places[size]; i++) {
      const x = ((i + 0.5) / places[size] - 0.5) * 0.9;
      frame.box(C.steel, pos([x, 0.268, 0.029]), scale([0.062, 0.104, 0.022]));
      travel(frame, 'clamp', [0, 0.056 * f, 0], state => state.clamps[bank]! - i, () => {
        frame.box(C.ochre, pos([x, 0.24, 0.061]), scale([0.084, 0.044, 0.042]));
        frame.box(C.frost, pos([x, 0.254, 0.09]), scale([0.078, 0.016, 0.022]));
      });
    }
    collar(used, places[size], {
      box: (c, p, size, r) => frame.box(c, pos(p), scale(size), r),
      beam: (c, u, v, base, tip = base) => frame.beam(c, pos(u), pos(v), base * f, tip * f),
      drum: (c, p, r, h, t = r, n, rot) => frame.drum(c, pos(p), r * f, h * f, t * f, n, rot),
      lamp: (c, p, size, r) => frame.lamp(c, pos(p), scale(size), r),
      ball: (c, p, size) => frame.ball(c, pos(p), scale(size)),
    });
  }
  const result = finishHull(frame, 'flying-berths');
  result.userData.docked = counts;
  return result;
}

interface Kit {
  box(color: number, center: V, xyzSize: V, xyzEulerRadians?: V): void;
  beam(color: number, from: V, to: V, radius: number, endRadius?: number): void;
  drum(
    color: number,
    center: V,
    radius: number,
    height: number,
    topRadius?: number,
    segments?: number,
    xyzEulerRadians?: V,
  ): void;
  ball(color: number, center: V, radii: V): void;
  lamp(color: number, center: V, xyzSize: V, xyzEulerRadians?: V): void;
}

/** EVA docking lock, side-wall module. Faces +Z, mounts on z=0. 114 pieces. */
function collar(taken: number, capacity: number, a: Kit) {
  const SIDES = [-1, 1] as const;

  // Backing plate, sunk slightly into the hull (1)
  a.box(C.carbon, [0, -0.0125, -0.01], [0.96, 0.39, 0.04]);

  // Hull girders: recessed webs between projecting flanges (6)
  a.box(C.slate, [0, 0.165, 0.03], [0.97, 0.03, 0.06]);
  a.box(C.steel, [0, 0.181, 0.039], [0.98, 0.008, 0.078]);
  a.box(C.steel, [0, 0.149, 0.039], [0.98, 0.008, 0.078]);
  a.box(C.slate, [0, -0.18, 0.045], [0.97, 0.046, 0.09]);
  a.box(C.steel, [0, -0.155, 0.0575], [0.98, 0.01, 0.115]);
  a.box(C.steel, [0, -0.205, 0.0575], [0.98, 0.01, 0.115]);

  // Chamfered pressure collar: tunnel wall, rolled rim, corner bolts (24)
  const ring: ReadonlyArray<readonly [number, number]> = [
    [0.17, -0.06],
    [0.17, 0.06],
    [0.105, 0.125],
    [-0.105, 0.125],
    [-0.17, 0.06],
    [-0.17, -0.06],
    [-0.105, -0.125],
    [0.105, -0.125],
  ];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length] ?? p;
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    a.box(
      C.steel,
      [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.0425],
      [Math.hypot(dx, dy) + 0.0108, 0.026, 0.085],
      [0, 0, Math.atan2(dy, dx)],
    );
    a.beam(C.pearl, [p[0], p[1], 0.09], [q[0], q[1], 0.09], 0.013);
    a.ball(C.frost, [p[0], p[1], 0.09], [0.016, 0.016, 0.016]);
  });

  // Recessed hatch with lit porthole (4)
  const faceOut: V = [Math.PI / 2, 0, 0];
  a.drum(C.slate, [0, 0, 0.02], 0.088, 0.02, 0.078, 24, faceOut);
  a.drum(C.brass, [0, 0, 0.034], 0.048, 0.01, 0.045, 20, faceOut);
  a.drum(C.glass, [0, 0, 0.04], 0.038, 0.008, 0.036, 20, faceOut);
  a.lamp(C.blue, [0, 0, 0.0455], [0.046, 0.009, 0.005]);

  // Hatch locking dogs and flared docking guides (4 + 4)
  for (const sx of SIDES) {
    for (const sy of SIDES) {
      const k = Math.SQRT1_2;
      a.beam(
        C.terra,
        [sx * 0.046 * k, sy * 0.046 * k, 0.033],
        [sx * 0.094 * k, sy * 0.094 * k, 0.033],
        0.007,
        0.005,
      );
      a.beam(C.mint, [sx * 0.1375, sy * 0.0925, 0.095], [sx * 0.15, sy * 0.105, 0.15], 0.011, 0.005);
    }
  }

  // Spill lamps on the two tunnel walls the camera can see (2)
  a.lamp(C.blue, [0, -0.1095, 0.05], [0.16, 0.005, 0.03]);
  a.lamp(C.blue, [-0.1545, 0, 0.05], [0.005, 0.08, 0.03]);

  const FLOOD_TILT = 0.5;
  const LOUVER_TILT = 0.6;

  for (const s of SIDES) {
    const bayX = s * 0.315;

    // End post, two bolt-dots, lower girder gusset (4 per side)
    a.box(C.pearl, [s * 0.465, -0.0025, 0.0375], [0.05, 0.295, 0.075]);
    a.ball(C.brass, [s * 0.465, 0.1, 0.075], [0.009, 0.009, 0.005]);
    a.ball(C.brass, [s * 0.465, -0.1, 0.075], [0.009, 0.009, 0.005]);
    a.box(C.frost, [s * 0.19, -0.18, 0.101], [0.014, 0.04, 0.025]);

    // Intake cavity and two offset louver levels (7 per side)
    a.box(C.black, [bayX, 0, 0.012], [0.24, 0.28, 0.006]);
    for (const tier of SIDES) {
      for (let row = 0; row < 3; row++) {
        a.box(
          tier > 0 ? C.frost : C.steel,
          [bayX - tier * 0.022, tier * (0.028 + row * 0.04), tier > 0 ? 0.038 : 0.048],
          [0.18, 0.006, 0.042],
          [LOUVER_TILT, 0, 0],
        );
      }
    }

    // Amber intake stripes: between tiers and along the girder (2 per side)
    a.lamp(C.amber, [bayX, 0, 0.029], [0.21, 0.008, 0.03]);
    a.lamp(C.amber, [bayX, -0.19, 0.093], [0.2, 0.008, 0.006]);

    // Hooded floodlight aimed down and outward (2 per side)
    a.box(C.carbon, [s * 0.15, 0.165, 0.088], [0.05, 0.022, 0.03], [FLOOD_TILT, 0, 0]);
    a.lamp(
      C.ice,
      [s * 0.15, 0.165 - 0.017 * Math.sin(FLOOD_TILT), 0.088 + 0.017 * Math.cos(FLOOD_TILT)],
      [0.038, 0.014, 0.005],
      [FLOOD_TILT, 0, 0],
    );

    // Angled handrail, clear of the aperture (5 per side)
    const low: V = [s * 0.24, -0.115, 0.16];
    const high: V = [s * 0.3, 0.11, 0.16];
    a.beam(C.ochre, [s * 0.24, -0.155, 0.1], low, 0.007);
    a.beam(C.ochre, low, high, 0.007);
    a.beam(C.ochre, high, [s * 0.3, 0.165, 0.058], 0.007);
    a.ball(C.ochre, low, [0.009, 0.009, 0.009]);
    a.ball(C.ochre, high, [0.009, 0.009, 0.009]);
  }

  // Six ribbed clamp lights, filling from -X to +X (24)
  for (let i = 0; i < capacity; i++) {
    const x = ((i + 0.5) / capacity - 0.5) * 0.9;
    a.box(C.joint, [x, 0.191, 0.039], [0.1, 0.012, 0.062]);
    a.lamp(i < taken ? C.amber : C.blue, [x, 0.204, 0.039], [0.108, 0.023, 0.06]);
    for (const s of SIDES) {
      a.box(C.steel, [x + s * 0.016, 0.2065, 0.039], [0.007, 0.019, 0.052]);
    }
  }

  // Antenna post on the far end, silhouetted past the module (5)
  const mx = -0.465;
  const mz = 0.19;
  a.beam(C.steel, [mx, 0.02, 0.07], [mx, 0.02, mz], 0.009, 0.007);
  a.drum(C.brass, [mx, 0.02, mz], 0.012, 0.03, 0.009, 12);
  a.beam(C.frost, [mx, -0.03, mz], [mx, 0.198, mz], 0.006, 0.003);
  a.beam(C.frost, [mx - 0.027, 0.13, mz], [mx + 0.027, 0.13, mz], 0.003);
  a.lamp(C.red, [mx, 0.203, mz], [0.012, 0.012, 0.012]);
}
