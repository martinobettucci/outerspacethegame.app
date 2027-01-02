/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
import { useEffect, useId, useRef, useState } from 'react';
import {
  OrthographicCamera,
  Scene,
  WebGLRenderer,
  DirectionalLight,
  HemisphereLight,
  ACESFilmicToneMapping,
} from 'three';
import { createChapterPointer, MAX_SEGMENTS } from '../scenes/three/chapterPointer';
import { ownViewport } from '../scenes/three/viewport';
import { useReducedMotion } from '../access/useReducedMotion';
import { createRenderer } from '../scenes/three/renderer';

/** Plan view of the same zero-up clockwise dial when no context is available. */
export function ChapterFace({ index, count }: { index: number; count: number }) {
  const id = useId();
  const ticks = Math.min(count, MAX_SEGMENTS);
  const angle = (360 * index) / count;
  const lit = Math.round((index * ticks) / count) % ticks;
  return (
    <svg viewBox="0 0 100 100" width="62" height="62" aria-hidden="true">
      <defs>
        <linearGradient id={id + '-brass'} x1="0%" y1="0%" x2="95%" y2="100%">
          <stop stopColor="#62929a" />
          <stop offset=".18" stopColor="#fff4c9" />
          <stop offset=".4" stopColor="#795c39" />
          <stop offset=".7" stopColor="#b78a54" />
          <stop offset="1" stopColor="#534333" />
        </linearGradient>
        <radialGradient id={id + '-glass'} cx="32%" cy="20%" r="74%">
          <stop stopColor="#2d525b" />
          <stop offset="1" stopColor="#05131b" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" stroke="#010a10" strokeWidth="2" fill={`url(#${id}-brass)`} />
      <circle cx="50" cy="50" r="43" stroke="#081214" strokeWidth="3" fill={`url(#${id}-glass)`} />
      {Array.from({ length: ticks }, (_, i) => (
        <g key={i} transform={`rotate(${(i * 360) / ticks} 50 50)`}>
          <path
            stroke={i === lit ? '#ffca66' : '#92d1c7'}
            strokeWidth={i === lit ? 4 : 2.5}
            d="M50 10v9"
          />
          <path
            stroke="#68a1a0"
            strokeWidth="1.5"
            transform={`rotate(${180 / ticks} 50 50)`}
            d="M50 10v4"
          />
        </g>
      ))}
      <circle cx="50" cy="50" r="29" stroke="#69cebc" fill="none" strokeOpacity=".5" />
      <g transform={`rotate(${angle} 50 50)`}>
        <path d="M45 62L50 15L55 62Z" stroke="#281506" fill="#ffb355" />
        <path d="M49 40L50 15L51 40" fill="#ffefc3" />
      </g>
      <circle cx="50" cy="50" r="7" fill={`url(#${id}-brass)`} stroke="#181719" strokeWidth="2" />
    </svg>
  );
}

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
      engine = createRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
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
      {backup ? <ChapterFace count={count} index={index} /> : <canvas ref={ref} />}
    </span>
  );
}
