/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { gameNow } from '../hooks/devClock';
import { motionSignal } from '../access/motionSignal';
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { useEffect, useRef, useState } from 'react';
import {
  ACESFilmicToneMapping,
  DirectionalLight,
  HemisphereLight,
  OrthographicCamera,
  Scene,
  SRGBColorSpace,
} from 'three';
import type { FlightProgramme, FlightRecord } from '@atg/shared';
import { watchMarker, disposeWatchMarker } from './watchMarker';
import { makePassagePort, type PassageState } from './passagePort';
import { drawReel } from './routingReel';
import { drawTransfer } from './transferGlass';
import type { Language, Mode } from './logbook';
import { createRenderer } from '../scenes/three/renderer';

type SceneState = {
  lang: Language;
  mode: Mode;
  steps: number;
  record?: FlightRecord;
  draft?: FlightProgramme;
  from: number;
  to: number;
  amount: number;
  limit: number;
};
const bearing = (seconds: number, still: boolean, state: SceneState): [PassageState, number] => {
  if (state.record?.blocked) return ['denied', 0];
  if (still) return ['opening', 0.94];
  const elapsed = seconds % 14;
  if (elapsed < 1.8) return ['idle', elapsed / 1.8];
  if (elapsed < 5) return ['approach', (elapsed - 1.8) / 3.2];
  if (elapsed < 7.6) return ['opening', (elapsed - 5) / 2.6];
  if (elapsed < 10.8) return ['transit', (elapsed - 7.6) / 3.2];
  return ['cooling', (elapsed - 10.8) / 3.2];
};

/** One local display at a time. Its demo is never a substitute for the
 * payment ledger. Hiding or removing the display releases the driver. */
export function TapeSignal(state: SceneState) {
  const canvas = useRef<HTMLCanvasElement>(null),
    live = useRef(state);
  const [failed, setFailed] = useState(false);
  const reload = useRef<() => void>(() => {});
  const kind = state.record
    ? 'reel'
    : state.mode === 'trade'
      ? 'aperture'
      : state.mode === 'shuttle'
        ? 'transfer'
        : 'relay';
  useEffect(() => {
    live.current = state;
    reload.current();
  }, [state]);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    setFailed(false);
    let draw: (seconds: number, still: boolean) => void,
      release = () => {};
    try {
      if (kind === 'reel') {
        const ctx = c.getContext('2d');
        if (!ctx || !ctx.createConicGradient || !ctx.roundRect) throw Error('Missing reader.');
        draw = (seconds, still) => {
          const z = live.current,
            r = z.record;
          if (!r) return;
          drawReel(ctx, c.width, c.height, {
            now: gameNow(),
            started: r.lastAt ?? r.anchor,
            due: r.due,
            phase: r.blocked ? 'paused' : r.completed && r.progress.index === 0 ? 'waiting' : 'playing',
            ordinal: r.completed * z.steps + r.progress.index + 1,
            total: z.steps,
            reduced: still,
            elapsed: seconds,
          });
        };
      } else if (kind === 'transfer') {
        const ctx = c.getContext('2d');
        if (!ctx) throw Error('Missing instruments.');
        draw = (seconds, still) => {
          const z = live.current;
          drawTransfer(
            ctx,
            c.width,
            c.height,
            z.from,
            z.to,
            z.limit,
            z.amount,
            seconds,
            still || !!z.record?.blocked,
            z.lang,
          );
        };
      } else {
        const aperture = kind === 'aperture';
        const renderer = createRenderer({
          canvas: c,
          alpha: true,
          antialias: true,
          powerPreference: 'low-power',
        });
        release = () => renderer.dispose();
        renderer.setSize(c.width, c.height, false);
        renderer.outputColorSpace = SRGBColorSpace;
        renderer.toneMapping = ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.23;
        const scene = new Scene();
        const height = aperture ? 2.36 : 2.08;
        const width = (height * c.width) / c.height;
        const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.01, 24);
        if (aperture) {
          camera.position.set(1.95, 1.24, 4.2);
          camera.lookAt(0, 0, 0);
        } else {
          camera.position.set(2.4, 2.4, 3.8);
          camera.lookAt(0, 0.39, 0);
        }
        const sun = new DirectionalLight(0xffe6bc, 3.25);
        sun.position.set(-2.2, 3.6, 2.75);
        const rim = new DirectionalLight(0x84e8ff, 5.25);
        rim.position.set(2, 1.2, -2.5);
        scene.add(sun, rim, new HemisphereLight(0xbdd8fc, 0x443020, 1.18));
        if (aperture) {
          const g = makePassagePort(37);
          scene.add(g.root);
          draw = (seconds, still) => {
            const [phase, x] = bearing(seconds, still, live.current);
            g.step(seconds, x, phase, still);
            renderer.render(scene, camera);
          };
          release = () => {
            g.dispose();
            renderer.dispose();
          };
        } else {
          const g = watchMarker(37);
          scene.add(g.root);
          draw = (seconds, still) => {
            const r = live.current.record;
            g.tick(
              seconds,
              r?.blocked ? 'held' : r ? 'posted' : 'clear',
              r?.blocked?.length ? 0 : 1,
              still,
            );
            renderer.render(scene, camera);
          };
          release = () => {
            disposeWatchMarker(g.root);
            renderer.dispose();
          };
        }
      }
    } catch {
      release();
      setFailed(true);
      return;
    }
    const motion = motionSignal();
    let id = 0,
      last = -Infinity,
      visible = true,
      start = performance.now();
    const tick = (ms: number) => {
      id = 0;
      if (!visible || document.hidden || !c.isConnected) return;
      if (ms - last >= 1000 / 25) {
        last = ms;
        try {
          draw(motion.matches ? 0 : (ms - start) / 1000, motion.matches);
        } catch {
          setFailed(true);
          visible = false;
          return;
        }
      }
      if (!motion.matches) id = requestAnimationFrame(tick);
    };
    const update = () => {
      cancelAnimationFrame(id);
      last = -Infinity;
      if (visible && !document.hidden) id = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      update();
    });
    observer.observe(c);
    reload.current = () => {
      if (motion.matches) update();
    };
    document.addEventListener('visibilitychange', update);
    motion.addEventListener('change', update);
    const lost = (event: Event) => {
      event.preventDefault();
      setFailed(true);
    };
    const restored = () => {
      setFailed(false);
      update();
    };
    c.addEventListener('webglcontextlost', lost);
    c.addEventListener('webglcontextrestored', restored);
    update();
    return () => {
      reload.current = () => {};
      visible = false;
      observer.disconnect();
      motion.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
      c.removeEventListener('webglcontextlost', lost);
      c.removeEventListener('webglcontextrestored', restored);
      cancelAnimationFrame(id);
      release();
    };
  }, [kind]);
  return (
    <div className={'fd-signal is-' + kind} aria-hidden="true">
      <canvas
        key={kind}
        hidden={failed}
        ref={canvas}
        width={640}
        height={kind === 'reel' ? 184 : kind === 'transfer' ? 220 : 380}
      />
      {failed && <span className="fd-standby">CRT · STBY</span>}
    </div>
  );
}
