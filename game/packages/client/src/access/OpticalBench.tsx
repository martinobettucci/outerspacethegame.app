/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import { useEffect, useRef, useState } from 'react';
import {
  OrthographicCamera,
  Scene,
  WebGLRenderer,
  DirectionalLight,
  HemisphereLight,
  ACESFilmicToneMapping,
} from 'three';
import { SurfaceLibrary } from '../scenes/three/surfaces';
import { dressCabinet } from './dressCabinet';
import { ownViewport } from '../scenes/three/viewport';
import { filmLoop } from '../components/filmLoop';
import { calibrationGlass } from './calibrationGlass';
import { SignalPlate } from './SignalPlate';
import { MotionHold } from './MotionHold';
import { instrument } from './instrument';
import type { Lang } from './bridgeCopy';
import { createRenderer } from '../scenes/three/renderer';

export function OpticalBench({ lang }: { lang: Lang }) {
  const screen = useRef<HTMLCanvasElement>(null);
  const [failed, lose] = useState(false);
  useEffect(() => {
    const canvas = screen.current;
    if (!canvas || failed) return;
    let engine: WebGLRenderer;
    try {
      engine = createRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      lose(true);
      return;
    }
    const release = ownViewport(engine);
    const scene = new Scene();
    const key = new DirectionalLight(0xffe6c6, 3.8);
    key.position.set(-4, 7, 3);
    const edge = new DirectionalLight(0x84bffc, 2.4);
    edge.position.set(6, 1, 1);
    const dial = calibrationGlass(1605);
    scene.add(dial.root, key, edge, new HemisphereLight(0xcfe8ff, 0x405363, 1.52));
    const camera = new OrthographicCamera(-1.78, 1.78, 1.15, -1.15, 0.1, 10);
    camera.position.set(0.13, 0.21, 5);
    camera.lookAt(0, 0, 0);
    engine.toneMapping = ACESFilmicToneMapping;
    engine.toneMappingExposure = 1.16;
    engine.setSize(832, 538, false);
    const lost = () => lose(true);
    canvas.addEventListener('webglcontextlost', lost);
    let closed = false;
    const removeMetal = dressCabinet(dial.root);
    const skins = new SurfaceLibrary(scene);
    let painted = false;
    void skins.ready.then(() => {
      if (closed) return;
      painted = true;
      if (!engine.getContext().isContextLost()) {
        engine.render(scene, camera);
        canvas.dataset.painted = 'yes';
      }
    });
    const stop = filmLoop((seconds, freeze) => {
      if (!canvas.clientWidth || engine.getContext().isContextLost()) return;
      dial.step(seconds, freeze);
      engine.render(scene, camera);
      if (painted) canvas.dataset.painted = 'yes';
    }, 1000 / 25);
    return () => {
      closed = true;
      stop();
      skins.dispose();
      removeMetal();
      canvas.removeEventListener('webglcontextlost', lost);
      dial.dispose();
      release();
    };
  }, [failed]);
  return (
    <figure className="ots-glass">
      {failed ? (
        <SignalPlate lang={lang} />
      ) : (
        <canvas role="img" aria-label={instrument(lang, 'frame')} ref={screen} />
      )}
      <figcaption>
        <span>{instrument(lang, 'frame')}</span>
        {/* A still test picture says why, with the same plate as every screen. */}
        <MotionHold lang={lang}>
          <strong role="status" tabIndex={-1}>
            {instrument(lang, 'moving')}
          </strong>
        </MotionHold>
      </figcaption>
    </figure>
  );
}
