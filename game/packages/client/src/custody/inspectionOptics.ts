/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228
import { pictureDensity } from '../desktopPage/density';
import { motionSignal } from '../access/motionSignal';
/** @spec docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
import * as T from 'three';
import { ownViewport } from '../scenes/three/viewport';
import { disposeTree, lights, seedOf } from '../scenes/three/atelier';
import { Picture } from '../scenes/three/picture';
import { SurfaceLibrary } from '../scenes/three/surfaces';
import { createInspectionPlinth } from './inspectionPlinth';
import { exhibit, type View } from './inspectionOrbit';
import type { MobileCard } from './useCustody';
import { createRenderer } from '../scenes/three/renderer';

export type Optics = View & { mode: 'free' | 'packing' | 'sealed'; progress: number | null };
export function armProjector(
  canvas: HTMLCanvasElement,
  item: MobileCard,
  initial: Optics,
  failed: () => void,
) {
  let renderer: T.WebGLRenderer;
  try {
    renderer = createRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
    });
  } catch {
    failed();
    return;
  }
  const shut = ownViewport(renderer);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  const { body, size } = exhibit(item);
  const pad = createInspectionPlinth(seedOf(item.id));
  const machine = item.kind === 'unit';
  const altitude = (machine ? 0.118 : 0.3) + size.y / 2;
  body.position.y = altitude;
  // Use the shadowed steel beneath the object as a reference plane.
  for (const name of ['hex-deck', 'hull', 'machined-parts']) {
    const mesh = pad.group.getObjectByName(name) as
      | T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
      | undefined;
    if (mesh) {
      const surface = mesh.material;
      surface.roughness = Math.max(surface.roughness, 0.67);
      surface.envMapIntensity = 0.32;
      surface.color.multiplyScalar(0.47);
    }
  }
  scene.add(pad.group, body);
  const { sun, rim } = lights(scene, true);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.position.set(1, 5, 3);
  sun.intensity = 4.32;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.0025;
  rim.position.set(-2.2, 1, -3.3);
  rim.intensity = 2.45;
  const service = new T.PointLight(0xff9a47, 1.08, 3.8, 1.85);
  service.position.set(-1.32, 0.42, 0.9);
  scene.add(service);
  const wash = new T.DirectionalLight(0xade0ff, 0.75);
  wash.position.set(2, -1, 0.25);
  scene.add(wash);
  const quiet = motionSignal();
  let closed = false;
  let frame = 0,
    last = -Infinity,
    started = performance.now(),
    w = 0,
    h = 0;
  let view = initial;
  const glass = new Picture(renderer, { bloom: 0.34, contact: 1.75, exposure: 0.959, samples: 4 }, paint);
  const surface = new SurfaceLibrary(scene, paint);
  surface.ready.catch(paint);
  function resize() {
    if (closed) return;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (w <= 0 || h <= 0) return;
    renderer.setPixelRatio(Math.min(pictureDensity(1.8), 1800 / Math.max(w, h)));
    renderer.setSize(w, h, false);
    paint();
  }
  function paint() {
    if (closed || !w || !h || document.hidden) return;
    const now = performance.now();
    const seconds = quiet.matches ? 0 : (now - started) * 0.001;
    last = now;
    pad.tick(seconds, view.progress ?? 0, view.mode, quiet.matches);
    body.position.y = altitude + (quiet.matches || machine ? 0 : 0.012 * Math.sin(seconds * 1.08));
    const a = T.MathUtils.degToRad(view.azimuth);
    const b = T.MathUtils.degToRad(view.elevation);
    const focalHeight = altitude * T.MathUtils.clamp(0.5 + 0.25 * (view.magnification - 1), 0.47, 0.96);
    camera.position.set(
      8 * Math.cos(b) * Math.sin(a),
      focalHeight + 8 * Math.sin(b),
      8 * Math.cos(b) * Math.cos(a),
    );
    camera.lookAt(0, focalHeight, 0);
    const aspect = w / h;
    const height = Math.max(2.6, 3.35 / aspect, 2.4 * Math.sin(b) + 1.08) / view.magnification;
    camera.top = height * 0.5;
    camera.bottom = -camera.top;
    camera.right = height * aspect * 0.5;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    glass.draw(scene, camera, quiet.matches ? 0 : now);
  }
  function tick(t: number) {
    if (closed || quiet.matches || document.hidden) return;
    if (t - last > 1000 / 30 - 1.5) paint();
    frame = requestAnimationFrame(tick);
  }
  function wake() {
    cancelAnimationFrame(frame);
    resize();
    if (!quiet.matches && !closed && !document.hidden) frame = requestAnimationFrame(tick);
  }
  const monitor = new ResizeObserver(resize);
  monitor.observe(canvas);
  const onLoss = () => {
    if (!closed) failed();
  };
  canvas.addEventListener('webglcontextlost', onLoss);
  quiet.addEventListener('change', wake);
  document.addEventListener('visibilitychange', wake);
  wake();
  return {
    set(next: Optics) {
      view = next;
      paint();
    },
    close() {
      if (closed) return;
      closed = true;
      monitor.disconnect();
      cancelAnimationFrame(frame);
      quiet.removeEventListener('change', wake);
      document.removeEventListener('visibilitychange', wake);
      canvas.removeEventListener('webglcontextlost', onLoss);
      scene.remove(pad.group);
      pad.dispose();
      disposeTree(scene);
      surface.dispose();
      glass.dispose();
      shut();
    },
  };
}
