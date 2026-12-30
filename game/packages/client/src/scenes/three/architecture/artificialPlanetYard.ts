/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

import { slide } from './civicMotion';
import { up } from './motionPlan';
import { ProductionLine } from './stroke';

const PF = paint;
const PF_Y = 0.53; // planet and cradle centre height
const PF_DEG = Math.PI / 180;

/** Point at horizontal radius r, azimuth az (from +Z toward +X), height y. */
const pfAt = (r: number, az: number, y: number): V => [r * Math.sin(az), y, r * Math.cos(az)];
/** Point at distance d from the planet centre. */
const pfShell = (d: number, lon: number, lat: number): V =>
  pfAt(d * Math.cos(lat), lon, PF_Y + d * Math.sin(lat));
/** Intrinsic XYZ Euler (three.js default) turning local +Z to the outward normal. */
const pfFace = (lon: number, lat: number): V => [
  Math.atan2(-Math.sin(lat), Math.cos(lat) * Math.cos(lon)),
  Math.asin(Math.cos(lat) * Math.sin(lon)),
  Math.atan2(Math.sin(lat) * Math.sin(lon), Math.cos(lon)),
];

/** Fixed structure: pedestal, geodesic cradle, armillary rings, gantries, conduits. */
export function build(level: number, a: Kit) {
  const line = new ProductionLine(a, level);
  const R = .349,
    ringR = R * 0.894427,
    ringY = R * 0.447214;
  const top: V = [0, PF_Y + R, 0],
    bottom: V = [0, PF_Y - R, 0];
  const upper = (k: number): V => pfAt(ringR, (135 + 72 * k) * PF_DEG, PF_Y + ringY);
  const lower = (k: number): V => pfAt(ringR, (171 + 72 * k) * PF_DEG, PF_Y - ringY);
  const mix = (p: V, q: V, t: number): V => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
    p[2] + (q[2] - p[2]) * t,
  ];
  const node = (p: V) => a.ball(PF.brass, p, [0.02, 0.02, 0.02]);

  // Stepped pedestal and magnetic bearing cup, leaving a 6 mm-scale hover gap
  a.drum(PF.carbon, [0, 0.1, 0], 0.17, 0.04, 0.15, 12);
  a.drum(PF.pearl, [0, 0.135, 0], 0.13, 0.03, 0.1, 12);
  a.drum(PF.slate, [0, 0.17, 0], 0.07, 0.04, 0.055, 24);
  a.drum(PF.brass, [0, 0.2, 0], 0.05, 0.02, 0.05, 24);
  a.drum(PF.joint, [0, 0.2325, 0], 0.03, 0.045, 0.03, 20);
  a.drum(PF.brass, [0, 0.262, 0], 0.035, 0.02, 0.048, 24);
  a.lamp(PF.ice, [0, 0.274, 0], [0.05, 0.004, 0.05]);

  // Icosahedral cradle: 30 edges, 12 nodes, 5 raking legs
  node(top);
  node(bottom);
  for (let k = 0; k < 5; k++) {
    const u = upper(k),
      l = lower(k),
      next = upper(k + 1);
    a.beam(PF.steel, top, u, 0.009);
    a.beam(PF.brass, u, next, 0.009);
    a.beam(PF.steel, u, l, 0.009);
    a.beam(PF.steel, l, next, 0.009);
    a.beam(PF.brass, l, lower(k + 1), 0.009);
    a.beam(PF.steel, bottom, l, 0.009);
    node(u);
    node(l);
    if (level >= 2) {
      a.beam(PF.pearl, mix(u, l, 0.3), mix(u, l, 0.7), 0.015);
      a.beam(PF.pearl, mix(l, next, 0.3), mix(l, next, 0.7), 0.015);
    }
    const az = (171 + 72 * k) * PF_DEG;
    a.drum(PF.pearl, pfAt(0.4, az, 0.1025), 0.042, 0.045, 0.032, 10);
    a.beam(PF.slate, pfAt(0.4, az, 0.11), l, 0.016, 0.01);
    if (level >= 3) a.lamp(PF.plasma, pfAt(0.114, az, 0.135), [0.03, 0.01, 0.012], [0, az, 0]);
  }

  // Armillary rings: bronze meridian, then steel equator
  const meridian = (j: number): V =>
    pfAt(0.365 * Math.cos(j * 18 * PF_DEG), 135 * PF_DEG, PF_Y + 0.365 * Math.sin(j * 18 * PF_DEG));
  for (let j = 0; j < 20; j++) {
    a.beam(PF.brass, meridian(j), meridian(j + 1), 0.008);
    if (level >= 2)
      a.beam(
        PF.frost,
        pfAt(0.365, j * 18 * PF_DEG, PF_Y),
        pfAt(0.365, (j + 1) * 18 * PF_DEG, PF_Y),
        0.007,
      );
  }

  // Ground conduits with bronze couplings, one per level
  [63, 351, 135].slice(0, Math.max(1, Math.min(3, level))).forEach((deg) => {
    const az = deg * PF_DEG;
    a.beam(PF.cobalt, pfAt(0.12, az, 0.112), pfAt(0.42, az, 0.112), 0.024);
    a.beam(PF.brass, pfAt(0.39, az, 0.112), pfAt(0.43, az, 0.112), 0.031);
  });

  // Outboard gantry: mast, operator cabin, brass service arm and welding probe
  const gantry = (az: number) => {
    const p = (r: number, y: number): V => pfAt(r, az, y);
    const yaw: V = [0, az, 0],
      cabin = p(0.54, 0.615);
    a.box(PF.carbon, p(0.5515, 0.1), [0.1, 0.04, 0.1]);
    a.box(PF.slate, p(0.5515, 0.36), [0.036, 0.48, 0.036], yaw);
    a.box(PF.pearl, p(0.5515, 0.24), [0.048, 0.12, 0.048], yaw);
    a.box(PF.pearl, cabin, [0.06, 0.05, 0.085], yaw);
    a.lamp(PF.amber, [cabin[0] + 0.0219, cabin[1], cabin[2] + 0.0219], [0.004, 0.018, 0.06], yaw);
    a.beam(PF.brass, p(0.52, 0.6), p(0.358, 0.6), 0.014, 0.01);
    a.beam(PF.steel, p(0.54, 0.42), p(0.4, 0.595), 0.008);
    a.box(PF.joint, p(0.358, 0.6), [0.04, 0.05, 0.04], yaw);
    // Move the sleeve above the fixed meridian, never through it.
    const tip = p(.39,.64);
    a.beam(PF.steel, p(.412,.6), p(.412,.64), .012);
    slide(line, 'spotter/' + (az > 0 ? 1 : 2), pfAt(-.01,az,0), 6, () => {
      a.beam(PF.frost, p(.4,.64), tip, .008,.006);
      a.lamp(PF.blue, tip, [.01,.01,.01], yaw);
    });
  };
  gantry(135 * PF_DEG);
  if (level >= 2) gantry(-45 * PF_DEG);

  // Control house on the camera-facing corner
  const front: V = [0, 45 * PF_DEG, 0];
  a.box(PF.pearl, [0.37, 0.115, 0.37], [0.12, 0.07, 0.09], front);
  a.box(PF.glass, [0.37, 0.165, 0.37], [0.09, 0.03, 0.065], front);
  a.lamp(PF.amber, [0.402, 0.12, 0.402], [0.09, 0.016, 0.004], front);
  const pivot: V = [0,PF_Y,0];
  line.move('shell', { kind: 'turn', pivot, axis: up, low: -Math.PI, high: Math.PI }, (joint,q) => {
    if (q.civic?.piece) joint.seat(pivot, up, q.time * .26);
    else joint.unseat(pivot);
  }, () => a.as('detail', () => buildRotor(level, a)));
  return line;
}

/** Rotating planet: spin about Y at x=z=0. Swept radius stays below 0.27. */
function buildRotor(level: number, a: Kit): void {
  const sector = 30 * PF_DEG;
  a.ball(PF.black, [0, PF_Y, 0], [0.2, 0.2, 0.2]);

  // Full-depth bulkhead discs form the ribs and stay visible in open bays
  for (let k = 0; k < 6; k++)
    a.drum(k % 2 ? PF.slate : PF.steel, [0, PF_Y, 0], 0.24, 0.006, 0.24, 24, [
      0,
      (k + 0.5) * sector,
      Math.PI / 2,
    ]);
  a.drum(PF.brass, [0, PF_Y, 0], 0.246, 0.014, 0.246, 32);
  for (const s of [-1, 1]) {
    a.drum(PF.slate, [0, PF_Y + s * 0.119, 0], 0.2084, 0.006, 0.2084, 48);
    a.drum(PF.slate, [0, PF_Y + s * 0.206, 0], 0.123, 0.006, 0.123, 40);
    a.drum(PF.pearl, [0, PF_Y + s * 0.205, 0], s > 0 ? 0.115 : 0.07, 0.03, s > 0 ? 0.07 : 0.115, 24);
    a.drum(PF.brass, [0, PF_Y + s * 0.238, 0], 0.035, 0.02, 0.035, 24);
  }

  // Open construction bays per latitude band, south to north; upgrades close them
  const gaps = level >= 3 ? [0, 0, 1, 2] : level >= 2 ? [0, 2, 3, 4] : [2, 3, 5, 7];
  gaps.forEach((gap, b) => {
    const lat = (b - 1.5) * sector,
      width = b === 0 || b === 3 ? 0.058 : 0.1;
    for (let i = 0; i < 12; i++) {
      const lon = (i - (gap >> 1) + 1) * sector,
        turn = pfFace(lon, lat);
      if (i < gap) {
        a.box(i % 3 ? PF.brass : PF.cobalt, pfShell(0.2, lon, lat), [0.05, 0.045, 0.02], turn);
        if (i % 2 === 0) a.lamp(PF.amber, pfShell(0.212, lon, lat), [0.03, 0.008, 0.005], turn);
        continue;
      }
      const tone = (i * 5 + b * 3) % 7;
      const skin = tone === 0 ? PF.cobalt : tone === 3 ? PF.carbon : tone === 5 ? PF.frost : PF.pearl;
      a.box(skin, pfShell(0.22, lon, lat), [width, 0.1, 0.014], turn);
      if ((i + b) % 3 !== 0) continue;
      if (i % 2 === 0) a.lamp(PF.amber, pfShell(0.228, lon, lat), [0.042, 0.006, 0.004], turn);
      else a.box(PF.steel, pfShell(0.229, lon, lat), [0.03, 0.04, 0.008], turn);
    }
  });

  if (level >= 2)
    for (let k = 0; k < 6; k++)
      a.lamp(PF.blue, pfShell(0.246, k * 2 * sector, 0), [0.05, 0.005, 0.004], [0, k * 2 * sector, 0]);
  if (level >= 3) {
    for (let k = 0; k < 4; k++) {
      const lon = (45 + 90 * k) * PF_DEG;
      a.box(PF.pearl, pfShell(0.248, lon, 0), [0.04, 0.03, 0.02], [0, lon, 0]);
    }
    a.beam(PF.frost, [0, PF_Y + 0.245, 0], [0, PF_Y + .255, 0], 0.007, 0.003);
  }
}
