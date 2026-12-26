/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
type P = [number, number];
export function toggle(): { base: T.Group; moving: T.Group } {
  const base = new T.Group(),
    moving = new T.Group();
  const mat = (color: number, metalness: number, roughness: number) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const gun = mat(0x59636f, 0.5, 0.42),
    blued = mat(0x26303e, 0.55, 0.36);
  const alu = mat(0xaab4bd, 0.5, 0.34),
    steel = mat(0xc3c7ca, 0.58, 0.3);
  const chrome = mat(0xe6ebef, 0.62, 0.16),
    brass = mat(0xc99a45, 0.58, 0.3);
  const rubber = mat(0x111315, 0, 0.85),
    ivory = mat(0xf0e2c2, 0.02, 0.45);
  const red = mat(0xb32c0c, 0.05, 0.42);
  const put = (g: T.Group, geo: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
  };
  const ngon = (n: number, r: number) =>
    Array.from(
      { length: n },
      (_, i) => new T.Vector2(Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r),
    );
  // Half-extents w,h; k=1 gives chamfered corners, k>1 gives rounded corners.
  const rect = (w: number, h: number, r: number, k: number) =>
    Array.from({ length: 4 * (k + 1) }, (_, n) => {
      const q = Math.floor(n / (k + 1)),
        a = ((q + (n % (k + 1)) / k) * Math.PI) / 2;
      const sx = q === 0 || q === 3 ? 1 : -1,
        sy = q < 2 ? 1 : -1;
      return new T.Vector2(sx * (w - r) + Math.cos(a) * r, sy * (h - r) + Math.sin(a) * r);
    });
  const ext = (pts: T.Vector2[], z0: number, z1: number, b: number, hole?: T.Vector2[]) => {
    const s = new T.Shape(pts);
    if (hole) s.holes.push(new T.Path(hole));
    return new T.ExtrudeGeometry(s, {
      depth: z1 - z0 - 2 * b,
      steps: 1,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelOffset: -b,
      bevelSegments: 1,
    }).translate(0, 0, z0 + b);
  };
  // Doubled interior profile points keep machined edges crisp around a smooth sweep.
  const rev = (p: P[], seg: number) =>
    new T.LatheGeometry(
      p.flatMap(([r, y], i) =>
        i === 0 || i === p.length - 1 ? [new T.Vector2(r, y)] : [new T.Vector2(r, y), new T.Vector2(r, y)],
      ),
      seg,
    );
  const lat = (p: P[], seg = 64) => rev(p, seg).rotateX(Math.PI / 2);
  const loft = (rings: [number, number, number][], n: number) => {
    const pos: number[] = [],
      idx: number[] = [];
    const f = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.6);
    rings.forEach(([z, hx, hy], i) => {
      for (let j = 0; j < n; j++) {
        const t = (j / n) * Math.PI * 2,
          a = i * n + j,
          b = i * n + ((j + 1) % n);
        pos.push(hx * f(Math.cos(t)), hy * f(Math.sin(t)), z);
        if (i < rings.length - 1) idx.push(a, b, b + n, a, b + n, a + n);
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  put(base, ext(rect(0.95, 0.95, 0.15, 1), -0.35, -0.285, 0.015), rubber);
  put(base, ext(rect(0.91, 0.91, 0.14, 1), -0.3, -0.2, 0.03), gun);
  put(base, ext(rect(0.6, 0.86, 0.1, 1), -0.23, -0.16, 0.02), blued);
  put(
    base,
    lat([
      [0.575, -0.18],
      [0.575, -0.145],
      [0.565, -0.135],
      [0.54, -0.135],
      [0.54, -0.18],
    ]),
    ivory,
  );
  const brushed = Array.from({ length: 6 }, (_, i): P => [0.52 - i * 0.02, i % 2 ? -0.131 : -0.124]);
  put(base, lat([[0.53, -0.18], [0.53, -0.135], ...brushed, [0.4, -0.13]]), alu);
  put(base, ext(ngon(6, 0.47), -0.14, -0.02, 0.028, ngon(64, 0.3)), steel);
  const face = Array.from({ length: 4 }, (_, i): P => [0.36 - i * 0.02, i % 2 ? -0.005 : 0.002]);
  put(base, lat([[0.37, -0.04], [0.37, -0.008], ...face, [0.29, -0.002], [0.29, -0.04]]), alu);
  put(
    base,
    lat([
      [0.305, -0.15],
      [0.305, 0.02],
      [0.29, 0.035],
      [0.25, 0.035],
      [0.235, 0.02],
      [0.235, -0.15],
    ]),
    blued,
  );
  put(base, new T.TorusGeometry(0.222, 0.018, 10, 64), rubber, 0, 0, 0.018);
  const v = (y: number, z: number) => new T.Vector3(0, y, z),
    path = new T.CurvePath<T.Vector3>();
  path.add(new T.LineCurve3(v(-0.55, -0.2), v(-0.48, 0.42)));
  path.add(new T.QuadraticBezierCurve3(v(-0.48, 0.42), v(-0.457, 0.62), v(-0.3, 0.62)));
  path.add(new T.LineCurve3(v(-0.3, 0.62), v(0.3, 0.62)));
  path.add(new T.QuadraticBezierCurve3(v(0.3, 0.62), v(0.457, 0.62), v(0.48, 0.42)));
  path.add(new T.LineCurve3(v(0.48, 0.42), v(0.55, -0.2)));
  const rail = new T.TubeGeometry(path, 56, 0.055, 16);
  const ribs = [-0.18, -0.09, 0, 0.09, 0.18].flatMap((y): P[] => [
    [0.064, y - 0.025],
    [0.078, y - 0.01],
    [0.078, y + 0.02],
  ]);
  const grip = rev([[0.05, -0.225], [0.064, -0.225], ...ribs, [0.064, 0.225], [0.05, 0.225]], 24);
  const foot = lat(
    [
      [0.095, -0.21],
      [0.095, -0.17],
      [0.08, -0.15],
      [0.072, -0.15],
      [0.066, -0.11],
      [0.05, -0.11],
    ],
    32,
  );
  const screw = ext(ngon(28, 0.075), -0.21, -0.145, 0.015, ngon(6, 0.035));
  const rivet = lat(
    [
      [0.032, -0.17],
      [0.032, -0.15],
      [0.02, -0.138],
      [0, -0.135],
    ],
    20,
  );
  const index = ext(rect(0.09, 0.022, 0.01, 2), -0.17, -0.145, 0.006);
  for (const s of [-1, 1]) {
    put(base, rail, alu, s * 0.74);
    put(base, grip, rubber, s * 0.74, 0, 0.62);
    put(base, index, ivory, 0, s * 0.7);
    for (const t of [-1, 1]) {
      put(base, foot, brass, s * 0.74, t * 0.55);
      put(base, screw, steel, s * 0.75, t * 0.75);
      put(base, rivet, brass, s * 0.5, t * 0.75);
    }
  }
  put(moving, new T.SphereGeometry(0.21, 40, 24), chrome);
  put(
    moving,
    rev(
      [
        [0, -0.345],
        [0.04, -0.345],
        [0.055, -0.33],
        [0.055, 0.33],
        [0.04, 0.345],
        [0, 0.345],
      ],
      32,
    ).rotateZ(Math.PI / 2),
    brass,
  );
  put(
    moving,
    loft(
      [
        [0.1, 0.1, 0.085],
        [0.22, 0.115, 0.09],
        [0.25, 0.15, 0.11],
        [0.3, 0.15, 0.11],
        [0.33, 0.125, 0.09],
        [0.5, 0.165, 0.097],
        [0.72, 0.205, 0.105],
      ],
      48,
    ),
    chrome,
  );
  put(moving, ext(rect(0.235, 0.125, 0.05, 5), 0.655, 0.72, 0.015), brass);
  put(moving, ext(rect(0.28, 0.145, 0.055, 6), 0.7, 0.8, 0.025), ivory);
  put(moving, ext(rect(0.272, 0.132, 0.05, 6), 0.78, 0.87, 0.004), red);
  put(moving, ext(rect(0.29, 0.15, 0.06, 6), 0.845, 1.03, 0.03, rect(0.19, 0.045, 0.03, 5)), ivory);
  put(moving, ext(rect(0.205, 0.057, 0.035, 5), 0.86, 0.995, 0.008), red);
  return { base, moving };
}
