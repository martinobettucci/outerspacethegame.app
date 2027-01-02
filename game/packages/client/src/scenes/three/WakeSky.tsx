/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228
import { pictureDensity } from '../../desktopPage/density';
import { motionSignal } from '../../access/motionSignal';
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
import { HullDrive } from './hullDrive';
import { mountHull } from './hullMechanism';
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
import { ownViewport } from './viewport';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { useEffect, useRef } from 'react';
import * as T from 'three';
import { buildVessel } from './vessels';
import { disposeTree, halo, lights, randomFrom } from './atelier';
import { Picture } from './picture';
import { createRenderer } from './renderer';

/** The valley is a stationary distant environment. Actual articulated
 * spacecraft cross it at different altitudes. No vertex deformation of art. */
export function WakeSky() {
  const target = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = target.current;
    if (!canvas) return;
    const reduced = motionSignal();
    let renderer: T.WebGLRenderer;
    try {
      renderer = createRenderer({ canvas, alpha: true, powerPreference: 'low-power' });
    } catch {
      return;
    }
    const releaseCanvas = ownViewport(renderer);
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 70);
    camera.position.z = 12;
    const sky = new T.TextureLoader().load('/generated/awakening.webp', () => {
      if (dead) return;
      resize();
      canvas.style.opacity = '1';
    });
    let dead = false,
      frame = 0,
      last = -1000,
      loaded = false,
      flight = 0;
    sky.colorSpace = T.SRGBColorSpace;
    scene.background = sky;
    const sun = lights(scene);
    sun.sun.position.set(-2, -0.4, -5);
    sun.sun.intensity = 4.2;
    sun.rim.intensity = 1.44;
    const wing = [0, 1, 2].map((i) => {
      const ship = buildVessel({ hullCategory: 'combat', hullSize: 's' }, false, true);
      ship.scale.setScalar(i === 0 ? 0.025 : 0.014);
      ship.rotation.set(0.43, Math.PI + 0.41, 0.13);
      const paint = mountHull(ship);
      const drive = new HullDrive();
      scene.add(ship);
      // This distant flight belongs to the opening scene. It has no
      // pilot record, microphone, launch time or destination.
      const sight = { hullCategory: 'combat', hullSize: 's', status: 'transit', sighting: {} };
      return { ship, paint, drive, sight };
    });
    const dust = new T.BufferGeometry();
    const rand = randomFrom(1891);
    const dots = new Float32Array(165 * 3);
    for (let i = 0; i < 165; i++) {
      dots[i * 3] = rand() * 3 - 1.6;
      dots[i * 3 + 1] = rand() * 1.23 - 1.12;
      dots[i * 3 + 2] = rand() * 2;
    }
    dust.setAttribute('position', new T.BufferAttribute(dots, 3));
    const ash = new T.Points(
      dust,
      new T.PointsMaterial({
        color: 0xffc777,
        size: 1.55,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    scene.add(ash);
    const flare = halo(0xffa05b, 1, 0.245);
    scene.add(flare);
    const post = new Picture(renderer, { bloom: 0.21, contact: 0, samples: 0, exposure: 0.83 }, redraw);
    function redraw() {
      if (loaded && !dead) post.draw(scene, camera);
    }
    function resize() {
      if (!sky.image || !canvas || !canvas.clientHeight) return;
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        a = w / h,
        b = sky.image.width / sky.image.height;
      renderer.setPixelRatio(Math.min(pictureDensity(1.35), 1920 / w));
      renderer.setSize(w, h, false);
      camera.left = -a;
      camera.right = a;
      camera.updateProjectionMatrix();
      sky.repeat.set(Math.min(1, a / b), Math.min(1, b / a));
      sky.offset.set((1 - sky.repeat.x) * 0.42, (1 - sky.repeat.y) * 0.5);
      sky.updateMatrix();
      flare.position.set(
        (((0.305 - sky.offset.x) / sky.repeat.x) * 2 - 1) * a,
        ((0.598 - sky.offset.y) / sky.repeat.y) * 2 - 1,
        -0.12,
      );
      loaded = true;
      paint(performance.now());
    }
    function paint(now: number) {
      if (frame) cancelAnimationFrame(frame);
      if (!loaded || dead) return;
      if (reduced.matches || now - last >= 33) {
        if (!reduced.matches) flight += Math.min(0.07, (now - last) / 1000);
        const t = flight % 42;
        for (const [i, { ship: obj, paint, drive, sight }] of wing.entries()) {
          paint(drive.sample(sight, 0, flight, reduced.matches));
          const p = t / 21 - 0.17 - i * 0.037;
          obj.position.set(
            camera.right * (1.275 - p * 2.85),
            0.804 - p * 0.422 + (i === 1 ? 0.06 : i === 2 ? -0.078 : 0),
            0.33,
          );
          obj.rotation.x = 0.2 + 0.32 * Math.sin((p + 0.22) * 5);
          obj.rotation.y = Math.PI + 0.41 - 0.54 * p;
        }
        ash.position.set(0.13 * Math.sin(t * 0.1496), 0.084 * Math.sin(t * 0.2992), 0);
        flare.material.opacity = 0.247 + 0.023 * Math.sin(t * 1.1968);
        last = now;
        post.draw(scene, camera, now);
      }
      if (!reduced.matches && !document.hidden) frame = requestAnimationFrame(paint);
    }
    const resume = () => paint(performance.now());
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    reduced.addEventListener('change', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      reduced.removeEventListener('change', resume);
      document.removeEventListener('visibilitychange', resume);
      observer.disconnect();
      sky.dispose();
      post.dispose();
      disposeTree(scene);
      releaseCanvas();
    };
  }, []);
  return <canvas aria-hidden="true" ref={target} className="wake-sky" />;
}
