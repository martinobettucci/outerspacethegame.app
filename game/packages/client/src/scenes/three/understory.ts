/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import * as T from 'three';
import { randomFrom, TAU } from './atelier';
import type { Field, reliefField } from './planetRelief';

/** Folded lance-shaped blades and small woody sprays. The lower edge of
 * every blade shares the buried .12 of the forest's root space. */
function tuft(woody: boolean) {
  const pos: number[] = [], colors: number[] = [], indices: number[] = [];
  const point = (a: number, reach: number, side: number, y: number, light: number) => {
    pos.push(reach * Math.cos(a) - side * Math.sin(a), y, reach * Math.sin(a) + side * Math.cos(a));
    colors.push(light, light, light * (1.1 - .2 * y));
  };
  for (let i = 0; i < (woody ? 9 : 6); i++) {
    const a = i * 2.4, long = i % 3 === 0;
    const r = long ? .11 : .24 + (i % 5) * .052, y = 1 - r * .8;
    const j = pos.length / 3, spread = woody ? .22 : .038;
    point(a, r * .19, -.022, 0, .31);
    point(a, r * .19, .022, 0, .31);
    point(a, r * .74, -spread, y * .67, .72);
    point(a, r * .62, spread, y * .7, .8);
    point(a, r + (woody ? .14 : .02), 0, y, 1.24);
    indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3, j + 2, j + 3, j + 4);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Both settings start with the same roots. A position is drawn once
 * when the coast is made. Only changes to the reserved ground thin it. */
export function undergrowth(grid: Field, land: ReturnType<typeof reliefField>, seed: number,
  cold: boolean, woody: boolean, light: boolean) {
  const count = woody ? (light ? 90 : 204) : light ? 210 : 570;
  const mesh = new T.InstancedMesh(tuft(woody), new T.MeshStandardMaterial({
    side: T.DoubleSide, vertexColors: true, roughness: .88,
  }), count);
  mesh.name = woody ? 'shrubs' : 'grass';
  mesh.receiveShadow = true;
  mesh.castShadow = woody && !light;
  mesh.raycast = () => {};
  const next = randomFrom(seed ^ (woody ? 0x746 : 0x175));
  const color = new T.Color(), matrix = new T.Matrix4();
  const roots: { x: number; z: number; height: number; matrix: T.Matrix4 }[] = [];
  for (let i = 0; i < 1800 && roots.length < count; i++) {
    const cx = (next() - .5) * (grid.cols + 4), cz = (next() - .5) * (grid.rows + 4);
    if (land.margin(cx, cz) > 1.95 || land.margin(cx, cz) < .15) continue;
    for (let j = 0; j < (woody ? 3 : 8) && roots.length < count; j++) {
      const x = cx + (next() - .5) * .43, z = cz + (next() - .5) * .34;
      const y = land.height(x, z);
      if (land.margin(x, z) < .16 || y < -.3 || Math.abs(land.height(x + .04, z + .04) - y) > .056) continue;
      const h = (woody ? .096 : .06) * (.95 + next() * .8);
      matrix.makeRotationY(TAU * next()).scale(new T.Vector3(h * 1.08, h, h));
      matrix.setPosition(x, y - .12 * h, z);
      mesh.setMatrixAt(roots.length, matrix);
      const tint = cold ? (woody ? 0x54818a : 0x92afb0) : (woody ? 0x547537 : 0x98a74b);
      mesh.setColorAt(roots.length, color.setHex(tint).multiplyScalar(.73 + .54 * next()));
      roots.push({ x, z, height: h, matrix: matrix.clone() });
    }
  }
  mesh.count = roots.length;
  return { mesh, roots };
}
