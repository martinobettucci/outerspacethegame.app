/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
import * as T from 'three';
import { GUST_RATE, windPulse } from './sky/wind';
import { openAir } from './sky/openAir';

/** A pennant at each outer corner of the plots: the wind of the world, read at a
 * glance. It hangs in a calm and streams in a gale. One draw call for the masts,
 * one for the cloth. The scenery never takes a click. */
export function windPennants(cols: number, rows: number) {
  const root = new T.Group();
  root.name = 'wind-pennants';
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const, height = 0.62;
  const mast = new T.InstancedMesh(
    new T.CylinderGeometry(0.004, 0.008, height, 6).translate(0, height / 2, 0),
    new T.MeshStandardMaterial({ color: 0x8b969e, metalness: 0.6, roughness: 0.4 }),
    4,
  );
  const blow = { value: new T.Vector3(0.3, 0, 0) }, clock = { value: 0 };
  const material = new T.MeshStandardMaterial({ color: 0xd9872f, roughness: 0.8, side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { blow, clock });
    shader.vertexShader = windPulse + 'uniform vec3 blow;uniform float clock;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      float speed=length(blow.xz), along=position.x;
      vec2 lee=speed>.0001?blow.xz/speed:vec2(1.,0.);
      float gust=windPulse(instanceMatrix[3].xz,lee,clock*${GUST_RATE});
      float tension=speed*(.6+.4*gust);
      float rise=mix(1.42,.04,smoothstep(.015,.66,tension));
      float beat=sin(along*26.-clock*10.053096+instanceMatrix[3].x)*along*.29*tension;
      float seam=${height - .05};
      vec3 transformed=vec3(lee.x*cos(rise)*along-lee.y*beat,
        seam+(position.y-seam)*(1.-.45*along/.25)-sin(rise)*along+.3*beat,
        lee.y*cos(rise)*along+lee.x*beat);
    `);
  };
  const cloth = new T.InstancedMesh(new T.PlaneGeometry(0.25, 0.085, 10, 1).translate(0.125, height - 0.05, 0), material, 4);
  // The cloth is bent around its own mast: its first edge stays on it.
  const at = new T.Matrix4();
  corners.forEach(([x, z], i) => {
    at.makeTranslation((x * cols) / 2 + x * 0.09, 0, (z * rows) / 2 + z * 0.09);
    mast.setMatrixAt(i, at);
    cloth.setMatrixAt(i, at);
  });
  for (const mesh of [mast, cloth]) {
    mesh.raycast = () => undefined;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
  }
  mast.castShadow = true;
  cloth.onBeforeRender = (_, scene) => {
    const open = openAir(scene);
    if (open) blow.value.copy(open.wind);
  };
  return {
    root,
    tick(seconds: number, still: boolean) {
      if (!still) clock.value = seconds % 3600;
    },
  };
}
