/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1-67 | docs/BACKLOG.md#O1-75 | docs/DESIGN_SYSTEM_APP.md §14.96, §14.100 */
/** @spec docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8/9/21 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/DAT.md §14.80 | docs/MANUAL_PLAN.md §10.78 | docs/ASSET_PIPELINE.md §10.12 */
import * as T from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import type { GalaxyBody } from '../../api';
import { disposeTree, lights, seedOf } from './atelier';
import { celestial } from './celestials';
import { driftWreckage, FIELD_REACH } from './driftWreckage';
import type { DebrisFamily } from '../debrisField';

/** Radii shown around the centre: a corona and a disc need more room. */
export const portraitReach = (b: Pick<GalaxyBody, 'bodyType' | 'artificial'>) =>
  b.bodyType === 'star' ? 1.95 : b.bodyType === 'black_hole' ? 1.04 : b.artificial ? 1.5 : 1.2;

type Library = {
  weather: Parameters<typeof celestial>[2];
  environment: T.Texture | null;
  finish: (root: T.Object3D) => void;
};
/** Puts its subject in the scene and says how far around it the camera looks. */
type Sitter = (scene: T.Scene) => { reach: number; face?: (camera: T.OrthographicCamera) => void };

/** One still picture of a contact by the renderer that draws the chart: the
 * globe on the sheet is the globe on the chart. No second graphics context. */
export function worldPortrait(
  renderer: T.WebGLRenderer,
  canvas: HTMLCanvasElement,
  body: GalaxyBody,
  sun: GalaxyBody | undefined,
  eye: T.Quaternion,
  library: Library,
  speed?: () => number,
) {
  return still(renderer, canvas, eye, library.environment, (scene) => {
    const world = celestial(body, sun, library.weather, speed);
    if (body.artificial) library.finish(world.root);
    world.root.position.set(0, 0, 0);
    scene.add(world.root);
    const reach = world.radius * portraitReach(body);
    return { reach, face: (camera) => world.tick(camera, 0, canvas.width / (2 * reach)) };
  });
}

/** The wreckage of a debris field, built as the chart builds it. */
export function fieldPortrait(
  renderer: T.WebGLRenderer,
  canvas: HTMLCanvasElement,
  field: { id: string; family: DebrisFamily; amountT: number; containers?: boolean },
  eye: T.Quaternion,
  library: Library,
) {
  return still(renderer, canvas, eye, library.environment, (scene) => {
    const { root, settle } = driftWreckage(seedOf(field.id), field.amountT, field.family, field.containers ? 'containers' : 'debris');
    if (field.containers) settle(undefined, eye);
    library.finish(root);
    scene.add(root);
    return { reach: FIELD_REACH };
  });
}

function still(
  renderer: T.WebGLRenderer,
  canvas: HTMLCanvasElement,
  eye: T.Quaternion,
  environment: T.Texture | null,
  sitter: Sitter,
) {
  const c = canvas.getContext('2d');
  if (!c || renderer.getContext().isContextLost()) return false;
  const size = canvas.width;
  const scene = new T.Scene();
  scene.environment = environment;
  scene.environmentIntensity = 0.62;
  const { sun: key, rim } = lights(scene);
  key.intensity = 2.19;
  rim.intensity = 1.61;
  const { reach, face } = sitter(scene);
  const camera = new T.OrthographicCamera(-reach, reach, reach, -reach, 0.1, reach * 8);
  camera.quaternion.copy(eye);
  camera.position.set(0, 0, reach * 4).applyQuaternion(eye);
  camera.updateMatrixWorld(true);
  face?.(camera);

  const hdr = new T.WebGLRenderTarget(size, size, {
    type: renderer.extensions.get('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
    samples: Math.min(4, renderer.capabilities.maxSamples),
  });
  const print = new T.WebGLRenderTarget(size, size, { depthBuffer: false });
  // The chart's own film curve, without its phosphor mask.
  const film = new T.ShaderMaterial({
    uniforms: { image: { value: hdr.texture } },
    vertexShader: 'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: /* glsl */ `
      varying vec2 at;uniform sampler2D image;
      void main(){
        vec3 x=max(vec3(0.),texture2D(image,at).rgb)*.91;
        x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
        gl_FragColor=vec4(mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x)),1.);
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new FullScreenQuad(film);
  const target = renderer.getRenderTarget();
  const color = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha();
  const pixels = new Uint8Array(size * size * 4);
  try {
    renderer.setClearColor(0x02070d, 1);
    renderer.setRenderTarget(hdr);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(print);
    quad.render(renderer);
    renderer.readRenderTargetPixels(print, 0, 0, size, size, pixels);
  } finally {
    renderer.setRenderTarget(target);
    renderer.setClearColor(color, alpha);
    quad.dispose();
    film.dispose();
    hdr.dispose();
    print.dispose();
    scene.environment = null;
    disposeTree(scene);
  }
  const image = c.createImageData(size, size);
  const row = size * 4;
  for (let y = 0; y < size; y++) image.data.set(pixels.subarray((size - 1 - y) * row, (size - y) * row), y * row);
  c.putImageData(image, 0, 0);
  return true;
}
