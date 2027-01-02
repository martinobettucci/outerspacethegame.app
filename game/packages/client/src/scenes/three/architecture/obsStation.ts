/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

import { orderPanel } from './flightPanel';
import { flightCycles as drive, PointingMount, rail } from './flightCycles';
import { up } from './motionPlan';

export function build(level: number, a: Kit, rotor = a) {
  const line = new PointingMount(level, a, rotor, drive.sight);
  const { pearl, frost, steel, slate, carbon, joint, black, glass, cobalt, amber, red, ice, brass } =
    paint;
  const rad = (deg: number): number => (deg * Math.PI) / 180;
  const yaw = (deg: number): V => [0, rad(deg), 0];
  // Point at ground bearing deg, radial distance r, height y, sideways offset s.
  const loc = (deg: number, r: number, y: number, s = 0): V => {
    const q = rad(deg);
    return [Math.sin(q) * r + Math.cos(q) * s, y, Math.cos(q) * r - Math.sin(q) * s];
  };
  // Point on the dome sphere, and the rotation that turns local Z outward there.
  const domeR = 0.32,
    domeY = 0.309;
  const sph = (deg: number, el: number, r: number): V =>
    loc(deg, r * Math.cos(rad(el)), domeY + r * Math.sin(rad(el)));
  const aim = (deg: number, el: number): V => {
    const nx = Math.sin(rad(deg)) * Math.cos(rad(el)),
      ny = Math.sin(rad(el));
    const nz = Math.cos(rad(deg)) * Math.cos(rad(el)),
      h = Math.hypot(nx, nz);
    return [Math.atan2(-ny, nz), Math.asin(nx), Math.atan2((ny * nx) / h, nz / h)];
  };

  // Brass trimmed rotunda, dome track and azimuth turntable
  a.drum(joint, [0, 0.089, 0], 0.352, 0.018, 0.352, 48);
  a.drum(carbon, [0, 0.148, 0], 0.338, 0.1, 0.33, 48);
  a.drum(brass, [0, 0.2015, 0], 0.34, 0.007, 0.34, 48);
  a.drum(pearl, [0, 0.2275, 0], 0.332, 0.045, 0.322, 48);
  // Lay the continuous bearing deck with the frame. The dome turns
  // on these rings, so they cannot wait for the roof panels.
  a.as('deck', () => {
    a.drum(brass, [0, 0.253, 0], 0.326, 0.006, 0.326, 48);
    a.drum(steel, [0, 0.263, 0], 0.33, 0.014, 0.33, 48);
    a.drum(joint, [0, 0.273, 0], 0.3, 0.006, 0.3, 48);
    a.drum(brass, [0, 0.278, 0], 0.208, 0.004, 0.208, 40);
  });
  a.drum(slate, [0, 0.284, 0], 0.2, 0.012, 0.196, 40);
  for (const q of [0, 30, 60, 90, 180, 210, 240, 270])
    a.box(pearl, loc(q, 0.34, 0.15), [0.022, 0.104, 0.02], yaw(q));
  for (const q of [15, 75, 105, 345]) {
    a.box(black, loc(q, 0.335, 0.155), [0.07, 0.026, 0.007], yaw(q));
    a.lamp(amber, loc(q, 0.3385, 0.155), [0.058, 0.013, 0.004], yaw(q));
  }

  // Entrance vestibule, facing the camera
  const door = yaw(45);
  a.box(slate, loc(45, 0.375, 0.1225), [0.15, 0.085, 0.09], door);
  a.box(brass, loc(45, 0.375, 0.1625), [0.158, 0.005, 0.1], door);
  a.box(pearl, loc(45, 0.375, 0.171), [0.17, 0.012, 0.106], door);
  a.box(black, loc(45, 0.421, 0.1235), [0.05, 0.055, 0.006], door);
  for (const s of [-0.052, 0.052]) a.lamp(amber, loc(45, 0.4215, 0.13, s), [0.028, 0.018, 0.004], door);
  a.lamp(ice, loc(45, 0.425, 0.1545), [0.04, 0.003, 0.004], door);
  a.box(steel, loc(45, 0.435, 0.088), [0.07, 0.016, 0.022], door);
  a.box(frost, loc(45, 0.453, 0.084), [0.07, 0.008, 0.016], door);

  orderPanel(a, [.266,.186,.266]);
  // Tiered cream wings: radial center, width, height, depth
  const tiers: [number, number, number, number][] = [
    [0.37, 0.24, 0.2, 0.08],
    [0.445, 0.2, 0.145, 0.07],
    [0.512, 0.16, 0.09, 0.064],
  ];
  const wings: [number, number][] = [
    [135, -1],
    [315, 1],
  ]; // bearing, camera-facing side
  for (const [q, side] of wings) {
    for (const [r, w, h, d] of tiers.slice(0, level > 1 ? 3 : 2)) {
      const e = yaw(q),
        top = 0.08 + h,
        wy = 0.08 + h * 0.62;
      a.box(joint, loc(q, r, 0.089), [w + 0.008, 0.018, d + 0.006], e);
      a.box(pearl, loc(q, r, 0.08 + h / 2), [w, h, d], e);
      a.box(brass, loc(q, r, top + 0.003), [w + 0.006, 0.006, d + 0.004], e);
      a.box(glass, loc(q, r, top + 0.009), [w * 0.7, 0.006, d * 0.5], e);
      a.box(black, loc(q, r, wy, side * w * 0.5), [0.006, 0.034, d * 0.74], e);
      for (const o of [-0.013, 0.013])
        a.lamp(amber, loc(q, r + o, wy, side * (w * 0.5 + 0.003)), [0.004, 0.022, 0.017], e);
    }
    if (level > 2) {
      a.drum(slate, loc(q, 0.445, 0.2475), 0.029, 0.025, 0.027, 24);
      a.ball(glass, loc(q, 0.445, 0.26), [0.025, 0.025, 0.025]);
    }
  }

  line.head.fixed('dome', () => {
    rotor.drum(slate, [0,.3,0], .206,.02,.205,40);
    rotor.drum(brass, [0,.308,0], .33,.01,.33,48);
    rotor.drum(carbon, [0,.315,0], .302,.004,.302,48);
    rotor.drum(joint, [0,.318,0], .144,.002,.144,24);
    for (let deg = 0; deg <= 90; deg += 5)
      rotor.box(deg % 15 ? steel : frost, loc(deg,.272,.318), [.005,.002,deg % 15 ? .012 : .025], yaw(deg));
    // Open segmented dome: insulated petals, bronze ribs and crown hoop
    const elev = (i: number): number => 26 * i - (i * (i - 1)) / 2; // 0, 26, 51, 75 degrees
    for (let j = 0; j < 8; j++) {
      const seam = 120 + j * 30,
        ribRows = level > 1 && j > 0 && j < 6 ? 3 : 2;
      for (let i = 0; i < ribRows; i++)
        rotor.beam(
          brass,
          sph(seam, elev(i), domeR),
          sph(seam, elev(i + 1), domeR),
          j === 0 || j === 7 ? 0.008 : 0.005,
        );
      if (j === 7) continue;
      const mid = seam + 15,
        tall = level > 1 && j > 0 && j < 5;
      for (let i = 0; i < (tall ? 3 : 2); i++) {
        const el = (elev(i) + elev(i + 1)) / 2,
          e = aim(mid, el);
        const w = 2 * domeR * Math.cos(rad(el)) * Math.tan(rad(15)) * 0.95;
        const h = domeR * rad(elev(i + 1) - elev(i)) * 0.95;
        rotor.box(pearl, sph(mid, el, domeR * 0.97), [w, h, 0.012], e);
        rotor.box(carbon, sph(mid, el, domeR * 0.97 - 0.008), [w * 0.8, h * 0.8, 0.008], e);
      }
      if (tall) rotor.beam(steel, sph(seam, 75, domeR), sph(seam + 30, 75, domeR), 0.006);
    }
    if (level > 1) {
      // Dome maintenance gantries
      for (const g of [120, 300]) {
        for (const o of [-4, 4]) {
          rotor.beam(steel, sph(g + o, 0, 0.35), sph(g + o, 26, 0.35), 0.004);
          rotor.beam(steel, sph(g + o, 26, 0.35), sph(g + o, 51, 0.35), 0.004);
        }
        for (const el of [10, 22, 34, 46]) rotor.beam(frost, sph(g - 4, el, 0.35), sph(g + 4, el, 0.35), 0.0025);
        const y = 0.597,
          r = 0.225;
        rotor.box(slate, loc(g, r, y), [0.07, 0.006, 0.05], yaw(g));
        for (const s of [-0.032, 0.032])
          rotor.beam(steel, loc(g, r + 0.022, y, s), loc(g, r + 0.022, y + 0.035, s), 0.002);
        rotor.beam(brass, loc(g, r + 0.022, y + 0.035, -0.032), loc(g, r + 0.022, y + 0.035, 0.032), 0.0025);
      }
    }
  });
  // Two narrow leaves follow their own curved runners at the opening.
  for (const sign of [-1,1]) {
    const bearing = sign < 0 ? 109 : 341;
    const travel = -sign * .067;
    line.head.turn('shutter-' + sign, [0,0,0], up, Math.min(0, travel), Math.max(0, travel),
      q => travel * drive.focus(q), () => {
        // A roller sits on the brass lip under the foot of each leaf.
        rotor.drum(slate, loc(bearing, .32, .319), .008, .012, .008, 10);
        for (const height of [0,26]) {
          const from = Math.max(1.3,height), to = height + 26;
          const mid = (from+to)/2, edge = bearing + sign*4;
          rotor.beam(frost, sph(bearing,from,.327), sph(bearing,to,.327), .009);
          rotor.box(pearl, sph(edge,mid,.319), [.046*Math.cos(rad(mid)),.135,.011], aim(edge,mid));
          rotor.beam(brass, sph(edge+sign*4,from,.327), sph(edge+sign*4,to,.327), .004);
        }
      });
  }
  // Telescope frame: D optical axis, U elevation axis, W upward normal
  const len = Math.hypot(0.26, 0.72, 0.64),
    dx = 0.26 / len,
    dy = 0.72 / len,
    dz = 0.64 / len;
  const flat = Math.hypot(dx, dz),
    ux = -dz / flat,
    uz = dx / flat;
  const wx = -uz * dy,
    wy = uz * dx - ux * dz,
    wz = ux * dy;
  const pt = (t: number, u = 0, w = 0): V => [
    dx * t + ux * u + wx * w,
    0.523 + dy * t + wy * w,
    dz * t + uz * u + wz * w,
  ];
  line.head.turn('sightPitch', pt(0), [ux,0,uz], -.05,.05, drive.tilt, () => {
    const optics: [number, number, number, number, number][] = [
      // color, start, end, radius, end radius
      [joint, -0.175, -0.155, 0.05, 0.075],
      [slate, -0.155, -0.1, 0.08, 0.08],
      [brass, -0.1, -0.09, 0.088, 0.088],
      [pearl, -0.09, 0.07, 0.095, 0.105],
      [brass, 0.07, 0.08, 0.113, 0.113],
      [carbon, 0.08, 0.13, 0.1, 0.1],
      [pearl, 0.13, 0.225, 0.12, 0.148],
      [brass, 0.225, 0.237, 0.152, 0.152],
      [glass, 0.237, 0.247, 0.134, 0.122],
      [glass, 0.247, 0.256, 0.122, 0.09],
      [cobalt, 0.256, 0.262, 0.09, 0.045],
    ];
    for (const [c, t0, t1, r0, r1] of optics) rotor.beam(c, pt(t0), pt(t1), r0, r1);
    for (let i = 0; i < 16; i++) {
      const p = rad(i * 22.5),
        n = rad((i + 1) * 22.5),
        r = 0.146;
      rotor.beam(
        frost,
        pt(0.248, Math.cos(p) * r, Math.sin(p) * r),
        pt(0.248, Math.cos(n) * r, Math.sin(n) * r),
        0.007,
      );
    }
    for (let i = 0; i < 6; i++) {
      const c = Math.cos(rad(30 + i * 60)),
        s = Math.sin(rad(30 + i * 60));
      rotor.beam(steel, pt(-0.085, c * 0.1, s * 0.1), pt(0.135, c * 0.122, s * 0.122), 0.004);
    }
    if (level > 1) {
      // Guide telescope
      const k = 0.172 * Math.SQRT1_2;
      rotor.beam(joint, pt(0.17, -k * 0.78, k * 0.78), pt(0.17, -k, k), 0.01);
      rotor.beam(pearl, pt(0.09, -k, k), pt(0.255, -k, k), 0.017, 0.02);
      rotor.beam(brass, pt(0.255, -k, k), pt(0.265, -k, k), 0.023);
      rotor.beam(glass, pt(0.265, -k, k), pt(0.27, -k, k), 0.018, 0.012);
    }
    for (const s of [-1,1]) rotor.beam(steel, pt(0,s*.081),pt(0,s*.146),.026);
  });
  // The bearing housings stay with the fork. The short trunnions above
  // sit between those housings and the optical tube.
  line.head.fixed('fork', () => {
    const forkTurn: V = [0,Math.atan2(dx,dz),0];
    for (const s of [-1,1]) {
      rotor.box(slate,[ux*s*.167,.413,uz*s*.167],[.03,.22,.075],forkTurn);
      rotor.box(joint,[ux*s*.163,.319,uz*s*.163],[.046,.018,.1],forkTurn);
      rotor.beam(steel,pt(0,s*.146),pt(0,s*.19),.034);
      rotor.beam(brass,pt(0,s*.19),pt(0,s*.197),.022);
      rotor.beam(frost,pt(0,s*.182),[ux*s*.175+dx*.13,.312,uz*s*.175+dz*.13],.009);
    }
  });

  // Telescoping spires, one per level: bearing, radial distance, tip height
  const spires: [number, number, number][] = [
    [270, 0.42, 0.7],
    [180, 0.42, 0.8],
    [225, 0.5, 0.905],
  ];
  for (const [q, r, tip] of spires.slice(0, Math.max(1, Math.min(3, level)))) {
    const y1 = 0.08 + (tip - 0.08) * 0.45,
      y2 = 0.08 + (tip - 0.08) * 0.78;
    a.drum(joint, loc(q, r, 0.1), 0.026, 0.04, 0.019, 20);
    a.beam(pearl, loc(q, r, 0.08), loc(q, r, y1), 0.013, 0.011);
    a.drum(brass, loc(q, r, y1), 0.015, 0.01, 0.013, 20);
    // A hollow sleeve keeps the upper rod engaged throughout the lift.
    a.beam(frost, loc(q, r, y1), loc(q, r, y2-.034), .008, .009);
    for (let i = 0; i < 8; i++) {
      const t = i * 45;
      const [x, , z] = loc(q, r, y2), [u, , v] = loc(t, .007, 0);
      a.box(frost, [x+u,y2-.013,z+v], [.006,.042,.004], yaw(t));
      a.box(brass, [x+u,y2+.004,z+v], [.007,.008,.005], yaw(t));
    }
    rail(line, 'spire-' + q, [0,.024,0], q === 180 ? drive.baseline : q === 225 ? drive.relayLift : drive.focus, () => {
      a.beam(steel, loc(q,r,y2-.032), loc(q,r,tip-.03), .004, .002);
      a.drum(brass, loc(q,r,tip-.046), .018,.008,.018,12);
      a.lamp(red, loc(q,r,tip-.028), [.007,.007,.007]);
    });
  }
  return line;
}
