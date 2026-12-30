/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

import { cycle, fitted } from './civicMotion';
import { ProductionLine } from './stroke';

export function build(level: number, a: Kit) {
  const line = new ProductionLine(a, level);
  const C = paint;
  const lv = Math.max(1, Math.min(3, Math.floor(level)));
  const TAU = Math.PI * 2,
    heart: V = [0, 0.5, 0];
  // Polar placement: angle, radius, height, tangential offset. Matching yaw is -angle.
  const at = (g: number, r: number, y: number, t = 0): V => [
    Math.cos(g) * r - Math.sin(g) * t,
    y,
    Math.sin(g) * r + Math.cos(g) * t,
  ];
  const add = (p: V, q: V, k = 1): V => [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k];
  const mix = (p: V, q: V, k: number): V => add(p, add(q, p, -1), k);
  const dot = (p: V, q: V): number => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const unit = (p: V): V => {
    const n = Math.hypot(p[0], p[1], p[2]) || 1;
    return [p[0] / n, p[1] / n, p[2] / n];
  };
  // Frame with local Y along p-q and local X facing "out"; Euler order is intrinsic XYZ (three.js default).
  const frame = (p: V, q: V, out: V) => {
    const d = add(q, p, -1),
      len = Math.hypot(d[0], d[1], d[2]),
      y = unit(d),
      x = unit(add(out, y, -dot(out, y)));
    const z: V = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    const lock = Math.abs(z[0]) > 0.99999;
    const rot: V = [
      lock ? Math.atan2(y[2], y[1]) : Math.atan2(-z[1], z[2]),
      Math.asin(Math.max(-1, Math.min(1, z[0]))),
      lock ? 0 : Math.atan2(-y[0], x[0]),
    ];
    return { x, z, len, rot, mid: mix(p, q, 0.5) };
  };
  const plate = (
    color: number,
    p: V,
    q: V,
    out: V,
    thick: number,
    width: number,
    shift = 0,
    fill = 1,
  ): void => {
    const f = frame(p, q, out);
    a.box(color, add(f.mid, f.x, shift), [thick, f.len * fill, width], f.rot);
  };

  // Reactor foundation, bronze bearing race and lower plasma injector
  a.drum(C.slate, [0, 0.1, 0], 0.235, 0.04, 0.228, 12);
  a.drum(C.carbon, [0, 0.135, 0], 0.2, 0.03, 0.185, 32);
  a.drum(C.brass, [0, 0.153, 0], 0.188, 0.008, 0.188, 48);
  a.drum(C.pearl, [0, 0.175, 0], 0.17, 0.04, 0.135, 24);
  a.drum(C.joint, [0, 0.205, 0], 0.1, 0.03, 0.085, 24);
  a.drum(C.brass, [0, 0.235, 0], 0.07, 0.03, 0.05, 24);
  a.drum(C.carbon, [0, 0.27, 0], 0.045, 0.05, 0.022, 20);
  for (let i = 0; i < 6; i++)
    a.lamp(C.blue, at((i * TAU) / 6, 0.096, 0.205), [0.008, 0.012, 0.04], [0, (-i * TAU) / 6, 0]);

  // Raw plasma: interlocked emissive cubes sharing one circumscribed sphere (radius about .085)
  const arcs: (() => void)[] = [];

  // Three twisting pincers; each upgrade closes them by one more hinged segment
  const segs = 4 + lv;
  for (let k = 0; k < 3; k++) {
    const angle = (t: number): number => 0.5 + (k * TAU) / 3 + 1.9 * t;
    const path = (t: number): V =>
      at(angle(t), 0.135 - 0.09 * t + 0.1 * Math.sin(Math.PI * t), 0.19 + 0.56 * t);
    a.box(C.carbon, at(angle(0), 0.135, 0.18), [0.07, 0.05, 0.08], [0, -angle(0), 0]);
    for (let i = 0; i < segs; i++) {
      const t = i / 7,
        p = path(t),
        q = path((i + 1) / 7),
        out = at(angle(t + 1 / 14), 1, 0);
      const w = 0.066 - 0.026 * t,
        pin = frame(p, q, out).z;
      a.beam(C.carbon, p, q, 0.017 - 0.005 * t, 0.016 - 0.005 * t);
      plate(i === 2 ? C.cobalt : C.pearl, p, q, out, 0.02, w, 0.02, 0.78);
      a.beam(C.brass, add(p, pin, -w * 0.55), add(p, pin, w * 0.55), 0.013);
      if (i === segs - 1) a.beam(C.brass, add(q, pin, -w * 0.5), add(q, pin, w * 0.5), 0.012);
    }
    const tip = path(segs / 7),
      claw = mix(tip, heart, 0.35),
      arc = frame(mix(claw,heart,.04), heart, at(angle(segs / 7) + Math.PI / 2, 1, 0));
    a.beam(C.brass, tip, claw, 0.012, 0.004);
    // The conductive trace meets the plasma. Keep it on the same
    // circuit as the field and clear of the mechanical injector.
    arcs.push(() => a.lamp(C.ice, arc.mid, [.005,arc.len,.005], arc.rot));
  }
  fitted(line, 'plasma', heart, q => q.civic?.piece === 'field', () => {
    for (let i = 0; i < 6; i++)
      a.lamp(i % 3 === 0 ? C.ice : C.plasma, heart, [.098,.098,.098], [i*.7,i*1.1,i*.4]);
    for (const arc of arcs) arc();
  });

  // Four radial heat-extraction fins, with ducted fans from level 2
  for (let i = 0; i < 4; i++) {
    const g = (i * TAU) / 4,
      yaw: V = [0, -g, 0],
      side = i === 0 || i === 3 ? 1 : -1;
    a.box(C.slate, at(g, 0.335, 0.1), [0.23, 0.04, 0.12], yaw);
    a.box(C.carbon, at(g, 0.335, 0.215), [0.19, 0.19, 0.05], yaw);
    for (let j = 0; j < 5; j++) {
      const h = 0.269 - 0.0143 * j;
      a.box(j % 2 ? C.steel : C.frost, at(g, 0.265 + 0.034 * j, 0.12 + h / 2), [0.011, h, 0.1], yaw);
    }
    plate(C.pearl, at(g, 0.245, 0.405), at(g, 0.435, 0.325), [0, 1, 0], 0.014, 0.075);
    a.box(C.pearl, at(g, 0.438, 0.2), [0.02, 0.22, 0.085], yaw);
    // The four fin roofs carry the wind rail. A narrow bearing gap
    // separates the bronze pads from the moving ring above them.
    const shoe = at(g,.25,.619);
    a.beam(C.steel,at(g,.266,.396),shoe,.007,.005);
    a.beam(C.cobalt,at(g,.342,.364),shoe,.006,.004);
    line.fixed('vaneSeat', () => a.drum(C.brass,at(g,.25,.6235),.013,.01,.011,10));
    a.lamp(C.ochre, at(g, 0.335, 0.15), [0.15, 0.014, 0.056], yaw);
    for (const t of [-0.04, 0.04]) a.beam(C.brass, at(g, 0.15, 0.165, t), at(g, 0.43, 0.165, t), 0.007);
    if (lv < 2) continue;
    const fan = (t: number, dr = 0, dy = 0): V => at(g, 0.345 + dr, 0.235 + dy, side * t);
    a.beam(C.pearl, fan(0.045), fan(0.066), 0.058);
    a.beam(C.black, fan(0.06), fan(0.068), 0.048);
    const axle = at(g,0,0,side);
    line.turn('duct/' + i, fan(.074), axle, -Math.PI, Math.PI, q => cycle(q.time, 5 / 6), () => {
      for (const s of [-1,1])
        plate(s > 0 ? C.frost : C.steel, fan(.074,-.03*s,-.03), fan(.074,.03*s,.03), axle,.004,.016);
      a.beam(C.brass, fan(.068), fan(.08), .012);
    });
    // Armoured power cable from fin to reactor
    const c0 = at(g, 0.3, 0.135, 0.066),
      c1 = at(g + 0.42, 0.262, 0.11),
      c2 = at(g + 0.5, 0.205, 0.165);
    a.beam(C.joint, c0, c1, 0.008);
    a.beam(C.terra, c1, c2, 0.008);
    a.beam(C.joint, c2, at(g + 0.52, 0.155, 0.178), 0.008);
  }

  // Air compressors: pressure vessel, motor, bronze flange, intake and delivery line
  let pumpIndex = 0;
  const compressor = (g: number): void => {
    a.box(C.carbon, at(g, 0.36, 0.095), [0.15, 0.03, 0.17], [0, -g, 0]);
    a.drum(C.pearl, at(g, 0.385, 0.17, -0.04), 0.04, 0.12, 0.04, 24);
    a.ball(C.frost, at(g, 0.385, 0.23, -0.04), [0.04, 0.022, 0.04]);
    a.drum(C.brass, at(g, 0.385, 0.17, -0.04), 0.0425, 0.012, 0.0425, 24);
    a.beam(C.cobalt, at(g, 0.31, 0.145, 0.045), at(g, 0.42, 0.145, 0.045), 0.034);
    a.beam(C.brass, at(g, 0.355, 0.145, 0.045), at(g, 0.368, 0.145, 0.045), 0.039);
    a.beam(C.black, at(g, 0.418, 0.145, 0.045), at(g, 0.428, 0.145, 0.045), 0.027);
    const tip = at(g,.434,.145,.045);
    line.turn('compressor/' + pumpIndex++, tip, at(g,1,0), -Math.PI, Math.PI, q => cycle(q.time,2.5), () => {
      a.beam(C.brass, at(g,.428,.145,.045), at(g,.441,.145,.045), .009);
      a.box(C.frost, tip,[.006,.049,.008],[0,-g,0]);
      a.box(C.ochre, tip,[.006,.008,.049],[0,-g,0]);
    });
    a.beam(C.steel, at(g, 0.385, 0.24, -0.04), at(g, 0.295, 0.22, -0.02), 0.009);
    a.beam(C.steel, at(g, 0.295, 0.22, -0.02), at(g, 0.155, 0.175), 0.009);
    a.lamp(C.lime, at(g, 0.395, 0.18, 0.045), [0.028, 0.006, 0.01], [0, -g, 0]);
  };
  compressor((TAU * 3) / 8);
  compressor((TAU * 7) / 8);
  if (lv >= 2) compressor((TAU * 5) / 8);

  // Shielded control cabin facing the camera, with impact bollards
  const f = TAU / 8,
    turn: V = [0, -f, 0];
  a.box(C.slate, at(f, 0.35, 0.095), [0.15, 0.03, 0.16], turn);
  a.box(C.pearl, at(f, 0.35, 0.1475), [0.1, 0.075, 0.13], turn);
  a.box(C.glass, at(f, 0.35, 0.2025), [0.07, 0.035, 0.1], turn);
  a.box(C.pearl, at(f, 0.35, 0.225), [0.085, 0.01, 0.115], turn);
  a.lamp(C.amber, at(f, 0.4, 0.155), [0.006, 0.022, 0.09], turn);
  for (const s of [-1, 1]) {
    a.box(C.joint, at(f, 0.402, 0.155, s * 0.016), [0.008, 0.028, 0.006], turn);
    a.lamp(C.amber, at(f, 0.35, 0.155, s * 0.065), [0.06, 0.02, 0.006], turn);
    a.beam(C.ochre, at(f, 0.45, 0.08, s * 0.07), at(f, 0.45, 0.125, s * 0.07), 0.007);
  }
  a.beam(C.steel, at(f, 0.325, 0.23, 0.04), at(f, 0.325, 0.28, 0.04), 0.004, 0.002);
  a.lamp(C.red, at(f, 0.37, 0.235, -0.04), [0.012, 0.012, 0.012], turn);

  // Level 3: containment ring, upper injector and transmission mast
  if (lv < 3) return line;
  for (let i = 0; i < 10; i++)
    a.beam(
      i % 2 ? C.brass : C.steel,
      at((i * TAU) / 10, 0.168, 0.5),
      at(((i + 1) * TAU) / 10, 0.168, 0.5),
      0.006,
    );
  a.drum(C.brass, [0, 0.73, 0], 0.022, 0.04, 0.04, 20);
  a.drum(C.pearl, [0, 0.765, 0], 0.06, 0.035, 0.045, 24);
  a.beam(C.steel, [0, 0.78, 0], [0, 0.895, 0], 0.012, 0.006);
  for (let i = 0; i < 3; i++) {
    const g = 0.5 + (i * TAU) / 3;
    a.drum(C.brass, [0, 0.8 + i * 0.025, 0], 0.03 - i * 0.005, 0.01, 0.026 - i * 0.005, 20);
    a.beam(C.cobalt, at(g, 0.045, 0.78), at(g, 0.075, 0.86), 0.006, 0.003);
  }
  a.lamp(C.plasma, [0, 0.898, 0], [0.016, 0.02, 0.016], [0, Math.PI / 4, 0]);
  return line;
}
