/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, RotateCcw, RotateCw, Minus, Plus, Scan } from 'lucide-react';
import type { ApproachPhase as Phase } from './ApproachSelector';
import { seekOffset, type Moment, type Order } from './landing';
import { landingStage } from './stage';
import { labels } from './dispatch';

type Props = {
  order: Order;
  frame: Moment;
  phase: Phase;
  fr: boolean;
  still: boolean;
  playing: boolean;
  stamp: number;
  onAdvance: () => void;
};
export function Monitor({ order, frame, phase, fr, still, playing, stamp, onAdvance }: Props) {
  const [backup, fail] = useState(false);
  const surface = useRef<HTMLCanvasElement>(null);
  const runtime = useRef<ReturnType<typeof landingStage> | null>(null);
  const cursor = useRef({ elapsed: 0, stamp: -1, time: 0 });
  const advance = useRef(onAdvance);
  advance.current = onAdvance;
  useEffect(() => {
    const canvas = surface.current;
    if (!canvas || backup) return;
    const lost = () => fail(true);
    canvas.addEventListener('webglcontextlost', lost);
    try {
      if (
        canvas.getContext('webgl2', {
          alpha: false,
          antialias: false,
          powerPreference: 'high-performance',
        })
      )
        runtime.current = landingStage(canvas, lost);
      else lost();
    } catch (e) {
      console.error(e);
      lost();
    }
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      runtime.current?.dispose();
      runtime.current = null;
    };
  }, [backup]);
  useEffect(() => {
    const c = cursor.current;
    if (c.stamp !== stamp) {
      c.elapsed = seekOffset(frame, playing);
      c.stamp = stamp;
    }
    let id = 0,
      previous = performance.now(),
      stopped = false;
    const draw = (now: number) => {
      if (stopped) return;
      if (playing && !document.hidden) {
        const dt = Math.max(0, Math.min(now - previous, 180));
        c.elapsed += dt;
        c.time += dt;
      }
      previous = now;
      const progress = Math.min(1, c.elapsed / frame.duration);
      if (!backup && (!still || !id)) {
        runtime.current?.draw({ order, frame, phase, progress, time: c.time * 0.001, still });
      }
      if (!playing) return;
      if (c.elapsed >= frame.duration) {
        advance.current();
        return;
      }
      id = requestAnimationFrame(draw);
    };
    draw(previous);
    return () => {
      stopped = true;
      cancelAnimationFrame(id);
    };
  }, [order, frame, phase, playing, stamp, backup, still]);
  const copy = labels(fr);
  const controls = [
    ['q', fr ? 'Rotation gauche' : 'Rotate left', RotateCcw],
    ['e', fr ? 'Rotation droite' : 'Rotate right', RotateCw],
    ['PageUp', fr ? 'Incliner vers le haut' : 'Tilt up', ArrowUp],
    ['PageDown', fr ? 'Incliner vers le bas' : 'Tilt down', ArrowDown],
    ['-', fr ? 'Éloigner' : 'Zoom out', Minus],
    ['+', fr ? 'Rapprocher' : 'Zoom in', Plus],
    ['0', fr ? 'Recentrer' : 'Recenter', Scan],
  ] as const;
  const camera = fr
    ? 'Caméra tactique. Flèches pour déplacer, Q et E pour tourner, touches de page pour incliner, plus et moins pour le zoom, 0 pour recentrer.'
    : 'Tactical camera. Arrows to pan, Q and E to rotate, page keys to tilt, plus and minus to zoom, 0 to reset.';
  return (
    <div className="ds-monitor">
      {backup ? (
        <div className="ds-fallback">
          <strong>
            {fr ? 'Liaison texte' : 'Text link'} · {copy.phase[phase]}
          </strong>
          <span>
            {fr
              ? 'Vue 3D indisponible. Toutes les commandes de l’exercice restent accessibles.'
              : '3D unavailable. All exercise controls remain available.'}
          </span>
          <span>{copy.report(frame, order)}</span>
        </div>
      ) : (
        <>
          <canvas ref={surface} tabIndex={0} aria-label={camera} />
          <div className="ds-optics">
            {controls.map(([key, title, Icon]) => (
              <button
                type="button"
                aria-label={title}
                title={title + '  ·  ' + key}
                key={key}
                onClick={() => runtime.current?.command(key)}
              >
                <Icon aria-hidden size={16} />
              </button>
            ))}
          </div>
        </>
      )}
      <div className="ds-station">
        <i className="ds-lamp" data-active={playing} />
        {copy.phase[phase]}
      </div>
      <div className="ds-chapter">
        {phase !== frame.phase
          ? fr
            ? 'Aperçu seul'
            : 'Preview only'
          : order.trial
            ? fr
              ? 'Variante'
              : 'Variant'
            : fr
              ? 'Règle actuelle'
              : 'Current rule'}
      </div>
    </div>
  );
}
