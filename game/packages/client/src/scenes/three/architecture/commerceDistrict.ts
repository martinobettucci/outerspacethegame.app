/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit): void {
  const { pearl, frost, steel, slate, carbon, black, glass, cobalt, mint, amber, blue, red, ice, brass } =
    paint;
  const H = Math.PI / 2,
    T = Math.PI / 3;

  const tower = (x: number, z: number, top: number, floors: number) => {
    const y0 = 0.19,
      step = (top - y0) / (floors + 1);
    a.drum(carbon, [x, 0.17, z], 0.078, 0.04, 0.074, 6);
    a.drum(glass, [x, (y0 + top) / 2, z], 0.066, top - y0, 0.066, 6);
    for (let i = 1; i <= floors; i++)
      a.drum(i % 2 ? cobalt : brass, [x, y0 + step * i, z], 0.071, 0.008, 0.071, 6);
    for (let i = 0; i < 3; i++) {
      // structural fins on the camera-side vertices
      const fx = x + 0.069 * Math.sin(i * T),
        fz = z + 0.069 * Math.cos(i * T);
      a.beam(pearl, [fx, 0.18, fz], [fx, top, fz], 0.0048, 0.0036);
    }
    for (let i = 0; i <= floors; i++) {
      // occupied floors, alternating faces
      const yaw = i % 2 ? H : T / 2,
        r = 0.0578;
      a.lamp(
        amber,
        [x + r * Math.sin(yaw), y0 + step * (i + 0.5), z + r * Math.cos(yaw)],
        [0.044, step * 0.3, 0.003],
        [0, yaw, 0],
      );
    }
    a.drum(pearl, [x, top + 0.008, z], 0.075, 0.022, 0.069, 6);
    a.drum(black, [x, top + 0.024, z], 0.056, 0.014, 0.05, 6);
  };

  // Podium, lit arcades and lower terrace
  a.box(carbon, [0, 0.112, -0.08], [0.88, 0.064, 0.75]);
  a.box(slate, [0, 0.1475, -0.079], [0.888, 0.007, 0.754]);
  a.box(pearl, [0, 0.147, 0.299], [0.892, 0.014, 0.01]);
  a.box(pearl, [0.443, 0.147, -0.081], [0.01, 0.014, 0.75]);
  a.box(slate, [0.23, 0.09, 0.36], [0.4, 0.02, 0.12]);
  a.lamp(ice, [0.23, 0.092, 0.421], [0.38, 0.003, 0.003]);
  for (let i = 0; i < 3; i++) {
    const h = 0.0125 * (i + 1),
      d = 0.05 - 0.014 * i;
    a.box(frost, [0.1, 0.1 + h / 2, 0.3 + d / 2], [0.1, h, d]);
  }
  for (let i = 0; i < 4; i++) a.lamp(amber, [0.19 + 0.065 * i, 0.12, 0.296], [0.048, 0.028, 0.004]);
  for (let i = 0; i < 5; i++) a.lamp(amber, [0.441, 0.112, 0.22 - 0.14 * i], [0.004, 0.034, 0.1]);
  for (const x of [0.22, 0.36]) {
    a.box(brass, [x, 0.109, 0.385], [0.05, 0.018, 0.025]);
    a.ball(mint, [x, 0.122, 0.385], [0.022, 0.014, 0.011]);
  }

  // Elevated town square with bronze-ringed globe
  a.drum(frost, [0.2, 0.1535, 0.17], 0.105, 0.005, 0.105, 6);
  a.drum(cobalt, [0.2, 0.155, 0.17], 0.07, 0.007, 0.07, 6);
  a.drum(pearl, [0.2, 0.166, 0.17], 0.03, 0.016, 0.024, 6);
  a.ball(glass, [0.2, 0.196, 0.17], [0.022, 0.022, 0.022]);
  a.drum(brass, [0.2, 0.196, 0.17], 0.032, 0.003, 0.032, 24, [0.4, 0, 0.3]);
  const posts: V[] = [
    [0.03, 0.151, 0.27],
    [0.37, 0.151, 0.27],
    [0.42, 0.151, 0.1],
  ];
  for (const [x, y, z] of posts) {
    a.beam(steel, [x, y, z], [x, y + 0.05, z], 0.003, 0.002);
    a.lamp(amber, [x, y + 0.053, z], [0.01, 0.007, 0.01]);
  }

  // Bonded trade house: grand steps, colonnade, stepped attic, glazed vault
  const hx = -0.24;
  for (let i = 0; i < 5; i++) {
    const h = 0.012 + 0.0115 * i,
      d = 0.135 - 0.025 * i;
    a.box(i % 2 ? frost : pearl, [hx, 0.08 + h / 2, 0.295 + d / 2], [0.34 - 0.012 * i, h, d]);
  }
  for (const s of [-1, 1]) {
    a.box(carbon, [hx + s * 0.183, 0.11, 0.36], [0.022, 0.06, 0.13]);
    a.lamp(amber, [hx + s * 0.183, 0.142, 0.365], [0.008, 0.005, 0.1]);
  }
  a.box(pearl, [hx, 0.157, 0.18], [0.35, 0.014, 0.24]);
  a.box(carbon, [hx, 0.232, 0.145], [0.3, 0.136, 0.16]);
  for (let i = 0; i < 6; i++) {
    const x = hx + (i - 2.5) * 0.058;
    a.drum(pearl, [x, 0.226, 0.27], 0.0115, 0.124, 0.009, 12);
    a.drum(brass, [x, 0.292, 0.27], 0.01, 0.008, 0.015, 12);
  }
  for (let i = 0; i < 5; i++) a.lamp(amber, [hx + (i - 2) * 0.058, 0.222, 0.2265], [0.032, 0.09, 0.004]);
  for (const z of [0.095, 0.145, 0.195]) a.lamp(amber, [-0.0895, 0.23, z], [0.004, 0.07, 0.026]);
  for (const z of [0.12, 0.17]) a.box(pearl, [-0.088, 0.23, z], [0.014, 0.132, 0.01]);
  a.box(pearl, [hx, 0.307, 0.18], [0.345, 0.022, 0.235]);
  a.box(brass, [hx, 0.307, 0.298], [0.33, 0.006, 0.004]);
  a.box(brass, [-0.067, 0.307, 0.18], [0.004, 0.006, 0.22]);
  a.box(carbon, [hx, 0.327, 0.17], [0.31, 0.018, 0.2]);
  a.box(pearl, [hx, 0.343, 0.165], [0.26, 0.014, 0.16]);
  a.drum(brass, [hx, 0.332, 0.272], 0.02, 0.008, 0.02, 6, [H, 0, 0]);
  a.drum(glass, [hx, 0.35, 0.16], 0.035, 0.2, 0.035, 20, [0, 0, H]);
  for (const o of [-0.07, 0, 0.07])
    a.drum(brass, [hx + o, 0.35, 0.16], 0.037, 0.005, 0.037, 20, [0, 0, H]);

  // Monorail guideway, pylons and three-car train
  a.box(pearl, [0, 0.335, 0.01], [0.91, 0.016, 0.022]);
  a.box(carbon, [0, 0.322, 0.01], [0.91, 0.012, 0.03]);
  a.lamp(blue, [0, 0.335, 0.0225], [0.9, 0.003, 0.003]);
  for (const x of [-0.42, -0.14, 0.14, 0.42]) {
    a.beam(steel, [x, 0.151, 0.01], [x, 0.316, 0.01], 0.011, 0.007);
    a.drum(black, [x, 0.157, 0.01], 0.018, 0.012, 0.014, 8);
    a.box(brass, [x, 0.312, 0.01], [0.03, 0.01, 0.04]);
  }
  for (const x of [0.06, 0.168, 0.276]) {
    a.box(pearl, [x, 0.367, 0.01], [0.102, 0.03, 0.044]);
    a.box(glass, [x, 0.371, 0.01], [0.092, 0.013, 0.047]);
    a.box(carbon, [x, 0.346, 0.01], [0.094, 0.018, 0.05]);
    a.lamp(amber, [x, 0.3575, 0.0325], [0.084, 0.003, 0.003]);
  }
  for (const x of [0.01, 0.326]) a.ball(pearl, [x, 0.367, 0.01], [0.035, 0.015, 0.022]);
  a.lamp(ice, [0.358, 0.365, 0.01], [0.006, 0.005, 0.014]);

  // Honeycomb towers: hex-grid pitch .1524 in X, .132 in Z
  tower(-0.152, -0.247, 0.58, 4);
  tower(0.076, -0.115, 0.42, 2);
  tower(0.076, -0.379, 0.5, 3);
  tower(0.152, -0.247, 0.46, 3);

  if (level >= 2) {
    tower(-0.229, -0.115, 0.5, 3);
    tower(-0.076, -0.379, 0.66, 4);
    tower(0.305, -0.247, 0.34, 2);
    // Enclosed skybridge above the line
    a.box(pearl, [-0.0765, 0.385, -0.115], [0.19, 0.01, 0.032]);
    a.box(glass, [-0.0765, 0.4, -0.115], [0.19, 0.02, 0.024]);
    a.lamp(amber, [-0.0765, 0.385, -0.098], [0.17, 0.003, 0.003]);
    // Station platform and glass lift over the square
    a.box(slate, [0.18, 0.318, 0.065], [0.2, 0.01, 0.046]);
    a.lamp(ice, [0.18, 0.318, 0.0885], [0.19, 0.003, 0.003]);
    for (const x of [0.1, 0.26]) a.beam(brass, [x, 0.151, 0.07], [x, 0.314, 0.07], 0.006, 0.004);
    a.drum(glass, [0.295, 0.243, 0.07], 0.016, 0.184, 0.016, 12);
    a.drum(brass, [0.295, 0.338, 0.07], 0.019, 0.007, 0.015, 12);
  }

  if (level >= 3) {
    // Exchange spire crowning the district
    tower(0, -0.247, 0.78, 5);
    a.drum(brass, [0, 0.83, -0.247], 0.032, 0.006, 0.026, 6);
    a.beam(pearl, [0, 0.8, -0.247], [0, 0.897, -0.247], 0.009, 0.002);
    a.lamp(red, [0, 0.9, -0.247], [0.007, 0.008, 0.007]);
    // Rooftop courier deck with docked shuttle
    a.drum(pearl, [0.305, 0.376, -0.247], 0.066, 0.01, 0.076, 24);
    a.lamp(blue, [0.305, 0.382, -0.202], [0.05, 0.003, 0.005]);
    a.ball(frost, [0.305, 0.394, -0.25], [0.036, 0.012, 0.018]);
    a.ball(glass, [0.32, 0.401, -0.25], [0.014, 0.008, 0.011]);
  }
}
