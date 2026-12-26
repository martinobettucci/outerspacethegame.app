/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
import {
  ACESFilmicToneMapping,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Scene,
} from 'three';
import { filmLoop } from '../../components/filmLoop';
import { createFreightCell, type FreightPhase } from './freightCell';
import { paintSurface, SurfaceLibrary } from './surfaces';
import { ownViewport } from './viewport';
import { createRenderer } from './renderer';

/** One loading monitor on the bridge, irrespective of how many holds are listed. */
export function mountCradle(canvas: HTMLCanvasElement, phase: FreightPhase, fail: () => void) {
  const renderer = createRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  });
  const release = ownViewport(renderer);
  const scene = new Scene();
  const camera = new OrthographicCamera(-2.04, 2.04, 1.065, -1.065, 0.1, 18);
  camera.position.set(3.2, 3.54, 8.5);
  camera.lookAt(0, 0.69, 0);
  const key = new DirectionalLight(0xffe6c6, 3.9);
  key.position.set(-2.5, 6.3, 4);
  const rim = new DirectionalLight(0x74c9ff, 3.2);
  rim.position.set(4, 2, -3);
  const cell = createFreightCell();
  cell.root.traverse((part) => {
    if (!(part instanceof Mesh) || !part.geometry.getAttribute('uv')) return;
    const metal = part.material;
    if (!(metal instanceof MeshStandardMaterial) || metal.emissive.getHex() || metal.metalness < 0.15)
      return;
    paintSurface(part, 'freight-steel');
  });
  scene.add(cell.root, key, rim, new HemisphereLight(0xecf5ff, 0x405669, 1.48));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setSize(560, 292, false);
  let live = true;
  let visible = false;
  let stop: (() => void) | undefined;
  const draw = () => {
    if (!live || !visible || !canvas.clientWidth || renderer.getContext().isContextLost()) return;
    renderer.render(scene, camera);
    canvas.dataset.painted = 'yes';
  };
  const skins = new SurfaceLibrary(scene, draw);
  canvas.addEventListener('webglcontextlost', fail);
  const observe = new IntersectionObserver(([entry]) => {
    if (!live || !entry || entry.isIntersecting === visible) return;
    visible = entry.isIntersecting;
    stop?.();
    stop = visible
      ? filmLoop((seconds, still) => {
          cell.pose(seconds, phase, still);
          draw();
        }, 1000 / 24)
      : undefined;
  });
  observe.observe(canvas);
  return {
    set(next: FreightPhase) {
      if (!live || next === phase) return;
      phase = next;
      // Reduced motion still needs a fresh pose when the server confirms.
      cell.pose(0, phase, true);
      draw();
    },
    close() {
      live = false;
      observe.disconnect();
      stop?.();
      canvas.removeEventListener('webglcontextlost', fail);
      skins.dispose();
      cell.dispose();
      release();
    },
  };
}
