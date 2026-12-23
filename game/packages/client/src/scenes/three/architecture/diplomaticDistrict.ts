/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit): void {
  const C = paint;
  const lv = Math.max(1, Math.min(3, Math.floor(level)));
  const pivot = -0.26,
    diag = Math.PI / 4,
    half = 0.84,
    sectors = 8,
    dt = (2 * half) / sectors,
    floorY = 0.08;
  // Polar point about the rear pivot; t = 0 faces the camera diagonal.
  const at = (r: number, t: number, y: number): V => [
    pivot + r * Math.sin(diag + t),
    y,
    pivot + r * Math.cos(diag + t),
  ];
  // Forward distance d and lateral offset v along the processional axis.
  const axis = (d: number, v: number, y: number): V => [
    pivot + (d + v) * Math.SQRT1_2,
    y,
    pivot + (d - v) * Math.SQRT1_2,
  ];
  // Yaw then outward-down pitch, expressed as intrinsic XYZ Euler angles (Three.js default order).
  const turn = (t: number, pitch = 0): V => {
    const s = Math.sin(diag + t),
      c = Math.cos(diag + t),
      S = Math.sin(pitch),
      K = Math.cos(pitch);
    return [Math.atan2(S, c * K), Math.asin(s * K), Math.atan2(-s * S, c)];
  };
  const chord = (r: number): number => 2 * r * Math.tan(dt / 2);
  const mirror = (i: number): number => Math.min(i, sectors - 1 - i);
  const sides = [-1, 1];

  // Recessed ground hall, glowing portals and arcade
  a.drum(C.carbon, axis(0.15, 0, 0.175), 0.2, 0.19, 0.2, 40);
  for (const p of [-0.42, 0, 0.42]) {
    a.lamp(
      C.amber,
      axis(0.15 + 0.2 * Math.cos(p), 0.2 * Math.sin(p), 0.178),
      [p === 0 ? 0.06 : 0.042, 0.11, 0.008],
      turn(p),
    );
  }
  for (let j = 0; j < 6; j++) {
    const t = (j - 2.5) * dt;
    a.drum(C.pearl, at(0.4, t, 0.175), 0.011, 0.19, 0.016, 16);
    if (j < 5) {
      a.beam(C.brass, at(0.4, t, 0.212), at(0.4, t + dt / 2, 0.261), 0.006);
      a.beam(C.brass, at(0.4, t + dt, 0.212), at(0.4, t + dt / 2, 0.261), 0.006);
    }
  }

  // Three warm ceremonial steps
  [C.terra, C.ochre, C.brass].forEach((color, i) => {
    const front = 0.6 - i * 0.05,
      h = 0.014 * (i + 1);
    a.box(color, axis((0.36 + front) / 2, 0, floorY + h / 2), [0.34 - i * 0.05, h, front - 0.36], turn(0));
  });

  // Twelve flags, splayed so every banner reads from the camera
  const cloth = [C.cobalt, C.ochre, C.pearl];
  for (const s of sides)
    for (let k = 0; k < 6; k++) {
      const d = 0.6 + k * 0.048,
        v = 0.3 - k * 0.036,
        h = 0.3 - k * 0.014;
      a.beam(C.frost, axis(d, s * v, floorY), axis(d, s * v, floorY + h), 0.0035, 0.002);
      a.box(
        cloth[k % 3] ?? C.cobalt,
        axis(d, s * (v + 0.015), floorY + h - 0.085),
        [0.026, 0.15, 0.003],
        turn(s * 0.15),
      );
    }

  // One senate tier per level, each cantilevered 0.10 beyond the last
  for (let n = 0; n < lv; n++) {
    const R = 0.42 + n * 0.1,
      y = 0.27 + n * 0.115;
    for (let i = 0; i < sectors; i++) {
      const t = -half + (i + 0.5) * dt,
        rot = turn(t);
      a.box(C.pearl, at(R - 0.06, t, y + 0.0125), [chord(R), 0.025, 0.12], rot);
      const pane: V = at(R - 0.067, t, y + 0.0475),
        size: V = [chord(R - 0.012), 0.045, 0.11];
      if (mirror(i) % 2 === n % 2) a.box(C.glass, pane, size, rot);
      else a.lamp(C.amber, pane, size, rot);
      a.box(
        n === 1 ? C.frost : C.pearl,
        at(R - 0.054, t, y + 0.0925),
        [chord(R + 0.012), 0.045, 0.132],
        rot,
      );
      if (i % 2 === 0) a.beam(C.brass, at(R, t - dt / 2, y + 0.018), at(R, t - dt / 2, y + 0.078), 0.005);
    }
    a.beam(C.brass, at(R, half, y + 0.018), at(R, half, y + 0.078), 0.005);
    const spread = n === 0 ? 0.76 : n === 1 ? 0.46 : 0.66;
    for (const s of sides) {
      a.box(C.carbon, at(R / 2, s * half, y + 0.0575), [0.014, 0.115, R], turn(s * half));
      a.beam(C.pearl, at(R - 0.05, s * spread, floorY), at(R - 0.035, s * spread, y + 0.01), 0.02, 0.012);
      a.drum(C.brass, at(R - 0.05, s * spread, floorY + 0.015), 0.028, 0.03, 0.022, 20);
    }
  }

  // Stained-glass roof fan: lifted and widened with every tier
  const r0 = 0.06,
    rim = 0.43 + (lv - 1) * 0.1,
    eave = 0.278 + lv * 0.115,
    rise = 0.11 + lv * 0.02;
  const apex = eave + rise,
    pitch = Math.atan2(rise, rim - r0),
    rings = Math.min(4, lv + 2),
    step = (rim - r0) / rings;
  const roofY = (r: number): number => apex - ((r - r0) / (rim - r0)) * rise;
  const stained = [C.ochre, C.glass, C.cobalt, C.mint, C.terra];
  for (let i = 0; i <= sectors; i++) {
    const t = -half + i * dt,
      mid = t + dt / 2;
    a.beam(C.brass, at(r0, t, apex + 0.004), at(rim, t, eave + 0.004), 0.008);
    if (i === sectors) break;
    for (let q = 0; q < rings; q++) {
      const r = r0 + (q + 0.5) * step,
        tone = (q * 2 + mirror(i)) % stained.length;
      const size: V = [chord(r), 0.008, (step * 0.965) / Math.cos(pitch)];
      if (tone === 0) a.lamp(C.amber, at(r, mid, roofY(r)), size, turn(mid, pitch));
      else a.box(stained[tone] ?? C.glass, at(r, mid, roofY(r)), size, turn(mid, pitch));
    }
    a.beam(C.pearl, at(r0, mid, apex + 0.005), at(rim, mid, eave + 0.005), 0.003);
    if (lv >= 2)
      a.lamp(
        i % 2 === 0 ? C.ice : C.blue,
        at(rim + 0.004, mid, eave - 0.026),
        [0.034, 0.008, 0.006],
        turn(mid),
      );
  }
  const gableR = (r0 + rim) / 2;
  for (const s of sides) {
    a.box(
      C.carbon,
      at(gableR, s * half, roofY(gableR) - rise * 0.3),
      [0.012, rise * 0.6, (rim - r0) / Math.cos(pitch)],
      turn(s * half, pitch),
    );
  }
  a.drum(C.carbon, at(0, 0, (floorY + apex) / 2), 0.062, apex - floorY, 0.062, 28);
  a.drum(C.brass, at(0, 0, apex + 0.008), 0.072, 0.024, 0.05, 28);

  // Level 2: twin domed consulates
  if (lv >= 2)
    for (const s of sides) {
      a.drum(C.pearl, axis(0.3, s * 0.45, 0.11), 0.055, 0.06, 0.05, 28);
      a.ball(C.glass, axis(0.3, s * 0.45, 0.14), [0.047, 0.05, 0.047]);
      a.beam(C.brass, axis(0.3, s * 0.45, 0.185), axis(0.3, s * 0.45, 0.26), 0.005, 0.002);
    }

  // Level 3: beacon towers and a crowning halo spire
  if (lv >= 3) {
    for (const s of sides) {
      a.drum(C.pearl, axis(0.15, s * 0.35, 0.34), 0.042, 0.52, 0.027, 28);
      a.drum(C.glass, axis(0.15, s * 0.35, 0.625), 0.029, 0.05, 0.034, 28);
      a.drum(C.brass, axis(0.15, s * 0.35, 0.658), 0.036, 0.016, 0.042, 28);
      a.lamp(C.ice, axis(0.15, s * 0.35, 0.676), [0.024, 0.02, 0.024], turn(0));
    }
    a.ball(C.glass, at(0, 0, 0.845), [0.028, 0.028, 0.028]);
    a.beam(C.brass, at(0, 0, 0.8), at(0, 0, 0.904), 0.006, 0.002);
    const halo = (i: number): V =>
      axis(0, 0.055 * Math.cos((i * Math.PI) / 4), 0.845 + 0.055 * Math.sin((i * Math.PI) / 4));
    for (let i = 0; i < 8; i++) a.beam(C.brass, halo(i), halo(i + 1), 0.004);
  }
}
