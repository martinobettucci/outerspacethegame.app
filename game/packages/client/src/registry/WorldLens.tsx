/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228
import { pictureDensity } from '../desktopPage/density';
import { motionSignal } from '../access/motionSignal';
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import * as T from 'three';
import { useEffect, useRef, useState } from 'react';
import { type Climate, type Pyramid, type Quality, COLONY_MIN_SETTLERS } from '@atg/shared';
import { makeLandfall } from './landfall';
import { makeFlotilla } from './flotilla';
import { makeSurveyFrame } from './surveyFrame';
import { ownViewport } from '../scenes/three/viewport';
import { seedOf } from '../scenes/three/atelier';
import { createRenderer } from '../scenes/three/renderer';

type World = { id: string; climate: Climate; grade: Quality; name: string };
interface Props {
  w: World;
  index: number;
  count: number;
  settled: boolean;
  cohorts: Pyramid;
  lang: 'en' | 'fr';
}

export function WorldLens(props: Props) {
  const node = useRef<HTMLCanvasElement>(null);
  const current = useRef(props);
  const redraw = useRef<() => void>(() => {});
  const [failed, setFailed] = useState(false);
  const { w, index, count } = props;
  useEffect(() => {
    current.current = props;
    redraw.current();
  }, [props]);
  useEffect(() => {
    const canvas = node.current;
    if (!canvas || failed) return;
    let renderer: T.WebGLRenderer;
    try {
      renderer = createRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFailed(true);
      return;
    }
    const release = ownViewport(renderer);
    const camera = new T.PerspectiveCamera(49, 1, 0.05, 30);
    camera.position.set(1.25, 0.6, 3);
    camera.lookAt(0, 0, 0);
    const scene = new T.Scene();
    const key = seedOf(w.id);
    const globe = makeLandfall(key, w.climate, w.grade),
      frame = makeSurveyFrame(key),
      convoy = makeFlotilla(key);
    const sun = new T.DirectionalLight(0xffecc9, 3.8);
    sun.position.set(-3.4, 1.9, 3);
    scene.add(sun, new T.HemisphereLight(0xd0eeff, 0xb75f44, 1.08), globe.root, convoy.root, frame.root);
    const still = motionSignal();
    let visible = false,
      step = 0,
      elapsed = 0,
      previous = 0,
      disposed = false;
    const stop = () => {
      if (step) cancelAnimationFrame(step);
      step = 0;
    };
    const tick = (ms: number) => {
      stop();
      if (!visible || document.hidden || disposed) return;
      if (ms - previous >= 1000 / 36 || still.matches || previous === 0) {
        elapsed += previous > 0 ? Math.max(0, Math.min(0.1, (ms - previous) * 0.001)) : 0;
        previous = ms;
        const { cohorts, settled } = current.current;
        const aboard = cohorts.children + cohorts.actives + cohorts.seniors;
        const t = still.matches ? 0 : elapsed;
        globe.sample(t, settled, still.matches);
        frame.sample(t, index, count, still.matches);
        convoy.root.visible = aboard > 0 && !settled && w.climate !== 'poison';
        if (convoy.root.visible) convoy.sample(t, cohorts, aboard >= COLONY_MIN_SETTLERS, still.matches);
        renderer.render(scene, camera);
      }
      if (!still.matches) step = requestAnimationFrame(tick);
    };
    const restart = () => {
      previous = 0;
      tick(performance.now());
    };
    const layout = () => {
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      const width = canvas.clientWidth,
        height = canvas.clientHeight;
      renderer.setPixelRatio(Math.min(pictureDensity(1.75), 1280 / width));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov =
        (2 * Math.atan(Math.tan(T.MathUtils.degToRad(24.5)) / Math.min(1, camera.aspect)) * 180) / Math.PI;
      camera.updateProjectionMatrix();
      restart();
    };
    const resize = new ResizeObserver(layout),
      sight = new IntersectionObserver(([entry]) => {
        visible = !!entry?.isIntersecting;
        restart();
      });
    const lost = () => {
      stop();
      setFailed(true);
    };
    canvas.addEventListener('webglcontextlost', lost);
    document.addEventListener('visibilitychange', restart);
    still.addEventListener('change', restart);
    resize.observe(canvas);
    sight.observe(canvas);
    redraw.current = () => {
      if (still.matches) restart();
    };
    layout();
    return () => {
      disposed = true;
      stop();
      redraw.current = () => {};
      resize.disconnect();
      sight.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      document.removeEventListener('visibilitychange', restart);
      still.removeEventListener('change', restart);
      globe.dispose();
      frame.dispose();
      convoy.dispose();
      release();
    };
  }, [w.id, w.climate, w.grade, index, count, failed]);
  return (
    <div className="rg-optic">
      {failed ? (
        <span aria-hidden="true" className={'rg-fallback rg-' + w.climate} />
      ) : (
        <canvas
          ref={node}
          role="img"
          aria-label={(props.lang === 'fr' ? 'Survol de ' : 'Orbital survey of ') + w.name}
        />
      )}
      <span className="rg-reticle" aria-hidden="true">
        ⦿ {String(index + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
      </span>
      <span className="rg-grade" aria-hidden="true">
        {w.grade}
      </span>
    </div>
  );
}
