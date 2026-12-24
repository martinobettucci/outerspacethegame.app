/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
import { useEffect, useRef, useState } from 'react';
import { BookOpen } from 'lucide-react';
import {
  OrthographicCamera,
  Scene,
  WebGLRenderer,
  DirectionalLight,
  HemisphereLight,
  ACESFilmicToneMapping,
} from 'three';
import { createChapterPointer } from '../scenes/three/chapterPointer';
import { ownViewport } from '../scenes/three/viewport';
import { useReducedMotion } from '../access/useReducedMotion';

export function ChapterWheel({ index, count }: { index: number; count: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [backup, fail] = useState(false);
  const reduced = useReducedMotion();
  const display = useRef<((i: number, n: number, frozen: boolean) => void) | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || backup) return;
    let engine: WebGLRenderer;
    try {
      engine = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      fail(true);
      return;
    }
    const release = ownViewport(engine);
    engine.setSize(170, 170, false);
    engine.toneMapping = ACESFilmicToneMapping;
    engine.toneMappingExposure = 1.22;
    const scene = new Scene();
    const device = createChapterPointer();
    const key = new DirectionalLight(0xffecc8, 3.8);
    key.position.set(-5, 5, 4);
    const rim = new DirectionalLight(0x84bffc, 2.4);
    rim.position.set(6, 1, 1);
    scene.add(device.group, key, rim, new HemisphereLight(0xdce9ff, 0x405363, 1.66));
    const camera = new OrthographicCamera(-1.04, 1.04, 1.04, -1.04, 0.01, 12);
    camera.position.set(0.13, 0.21, 5);
    camera.lookAt(0, 0, 0);
    let frame = 0;
    function lost() {
      fail(true);
    }
    canvas.addEventListener('webglcontextlost', lost);
    display.current = (i, n, frozen) => {
      cancelAnimationFrame(frame);
      device.setPage(i, n);
      const draw = (time: number) => {
        if (engine.getContext().isContextLost()) return;
        const changed = device.update(time / 1000, frozen);
        if (!changed && canvas.dataset.painted) return;
        engine.render(scene, camera);
        canvas.dataset.painted = 'yes';
        if (!frozen) frame = requestAnimationFrame(draw);
      };
      draw(performance.now());
    };
    return () => {
      display.current = null;
      cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost', lost);
      device.dispose();
      release();
    };
  }, [backup]);
  useEffect(() => display.current?.(index, count, reduced), [index, count, reduced]);
  return (
    <span className="hb-wheel" aria-hidden="true">
      {backup ? <BookOpen size={24} /> : <canvas ref={ref} />}
    </span>
  );
}
