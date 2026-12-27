/** @spec docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
import { useEffect, useRef, useState, useId } from 'react';
import { createPortal } from 'react-dom';
import { Analog, Indicator } from '../components/Hardware';
import { useDialogFocus } from '../components/useDialogFocus';
import { sound } from '../audio/effects';
import type { Lang } from './CustodyCounter';
import { type MobileCard } from './useCustody';
import { armProjector, type Optics } from './inspectionOptics';
import { percentSign } from '@atg/shared';
import { standardView, adjustView, inspectorKey, orbitBy, type Adjustment } from './inspectionOrbit';
import { InspectionReticle } from './InspectionReticle';
import './inspectionTable.css';

interface Props {
  unit: MobileCard;
  name: string;
  selected: string;
  still: string;
  lang: Lang;
  now: number;
  close: () => void;
}

export function InspectionTable({ unit, name, lang, still, now, close, selected }: Props) {
  const dialog = useDialogFocus(close);
  const title = useId(),
    legend = useId();
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const projector = useRef<ReturnType<typeof armProjector>>(undefined);
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const [view, setView] = useState(standardView);
  const [fallback, setFallback] = useState(false);
  const { azimuth, elevation, magnification } = view;
  const r = unit.receipt,
    v = unit.vehicle!;
  const optics: Optics = {
    ...view,
    mode: r?.phase ?? 'free',
    progress: r
      ? Math.max(0, Math.min(1, (now - r.orderedMs) / Math.max(1, r.dueMs - r.orderedMs)))
      : null,
  };
  const identity = JSON.stringify([unit.id, unit.key, v.level, v.accessories, v.upgrades]);
  const fr = lang === 'fr';
  const state =
    optics.mode === 'free'
      ? fr
        ? 'Disponible'
        : 'Available'
      : optics.mode === 'packing'
        ? fr
          ? 'Mise sous scellé'
          : 'Packing'
        : fr
          ? 'Sous scellé'
          : 'Sealed';
  const scale = Math.round(magnification * 100);

  const help = fr
    ? 'Glisser ou flèches pour orienter · Molette ou ± pour grossir · Origine pour recentrer'
    : 'Drag or arrows to turn · Wheel or ± to zoom · Home to centre';
  const label = fr ? 'Table d’inspection' : 'Inspection table';
  useEffect(() => {
    if (!canvas.current || fallback) return;
    const gear = armProjector(canvas.current, unit, optics, () => setFallback(true));
    projector.current = gear;
    return () => {
      projector.current = undefined;
      gear?.close();
    };
  }, [identity, fallback]);
  useEffect(() => {
    projector.current?.set(optics);
  }, [view, optics.mode, optics.progress]);
  useEffect(() => {
    const el = viewport.current;
    if (!el || fallback) return;
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey || !e.deltaY) return;
      e.preventDefault();
      setView((prev) => adjustView(prev, e.deltaY < 0 ? 'in' : 'out'));
      sound('detent');
    }
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [fallback]);
  const steer = (act: Adjustment) => {
    sound('detent');
    setView((prev) => adjustView(prev, act));
  };
  const controls: [Adjustment, string, string][] = [
    ['left', '↶', fr ? 'Tourner à gauche' : 'Turn left'],
    ['right', '↷', fr ? 'Tourner à droite' : 'Turn right'],
    ['down', '↓', fr ? 'Abaisser la vue' : 'Lower view'],
    ['up', '↑', fr ? 'Relever la vue' : 'Raise view'],
    ['out', '−', fr ? 'Éloigner' : 'Zoom out'],
    ['in', '+', fr ? 'Rapprocher' : 'Zoom in'],
    ['reset', fr ? 'Origine' : 'Home', fr ? 'Recentrer' : 'Reset view'],
  ];
  return createPortal(
    <div className="oi-curtain" lang={lang}>
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title}
        className="oi-shell"
        onKeyDown={(e) => {
          if (e.target instanceof HTMLInputElement || e.ctrlKey || e.altKey || e.metaKey || fallback)
            return;
          const cmd = inspectorKey(e.key);
          if (cmd) {
            e.preventDefault();
            e.stopPropagation();
            steer(cmd);
          }
        }}
      >
        <header>
          <h2 id={title}>
            <Indicator on />
            {label}
          </h2>
          <b title={name}>{name}</b>
          <code>{selected}</code>
          <button type="button" className="ls-button" onClick={close}>
            {fr ? 'Fermer' : 'Close'} <kbd>Esc</kbd>
          </button>
        </header>
        <div
          className="oi-optic"
          tabIndex={fallback ? undefined : 0}
          ref={viewport}
          role="group"
          aria-label={name + ' · ' + state}
          aria-describedby={legend}
          onPointerDown={(e) => {
            if (fallback || e.button !== 0 || pointer.current) return;
            e.currentTarget.focus({ preventScroll: true });
            e.currentTarget.setPointerCapture(e.pointerId);
            pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            const p = pointer.current;
            if (!p || e.pointerId !== p.id) return;
            const x = p.x - e.clientX,
              y = e.clientY - p.y;
            p.x = e.clientX;
            p.y = e.clientY;
            setView((prev) => orbitBy(prev, x * 0.37, y * 0.27));
          }}
          onLostPointerCapture={(e) => {
            if (pointer.current?.id === e.pointerId) pointer.current = null;
          }}
        >
          {fallback ? (
            <img src={still} alt={name} />
          ) : (
            <>
              <canvas ref={canvas} aria-hidden="true" />
              <InspectionReticle lang={lang} {...optics} name={name} serial={selected} rest={false} />
            </>
          )}
          <p className="oi-locator">
            {state} · {fr ? 'Entrepôt' : 'Warehouse'} {unit.warehouseTile}
          </p>
        </div>
        <footer>
          {!fallback && (
            <div className="oi-controls" role="group" aria-label={fr ? 'Orientation' : 'Orientation'}>
              {controls.map(([action, symbol, text]) => (
                <button
                  type="button"
                  key={action}
                  title={text}
                  className="ls-button"
                  aria-label={text}
                  onClick={() => steer(action)}
                >
                  {symbol}
                </button>
              ))}
              <Analog
                name={fr ? 'Grossissement' : 'Magnification'}
                kind="horizontal"
                min={70}
                max={300}
                step={1}
                value={scale}
                formatted={scale + percentSign(lang)}
                onValue={(value) => setView((prev) => ({ ...prev, magnification: value / 100 }))}
              />
              <output aria-live="off">
                {Math.round(azimuth) % 360}° / {Math.round(elevation)}° · {scale}{percentSign(lang)}
              </output>
            </div>
          )}
          <p id={legend}>
            {fallback
              ? fr
                ? 'Aperçu fixe · rendu 3D indisponible'
                : 'Still preview · 3D unavailable'
              : help}
          </p>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
