/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2/§3 | docs/GAME_BOOK.md §25 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.122 | docs/MANUAL_PLAN.md §10.103 */
// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228
import { pictureDensity, pictureShare } from '../desktopPage/density';
import { useEffect, useRef } from 'react';
import { Crosshair, LocateFixed, Maximize, Minus, Plus } from 'lucide-react';
import type { Plot } from '@atg/shared';
import { useLanguage } from '../i18n/session';
import { localeFor } from '../i18n/catalogue';
import { bridgeLabels } from '../i18n/bridgeLabels';
import { industryLabels } from '../i18n/industryLabels';
import type { PlanCamera } from '../scenes/three/orbit';
import { chartRig, frameSight, paintChart, placeAt, steerRig, type ChartPicture } from './placeChart';

/** Choose a free place anywhere: a click or a tap, or the arrows and Enter on the centre. */
export function PlaceChart({ choose, locked, why, label, ...picture }: ChartPicture & { label?: string; locked: boolean; why: string; choose: (place: Plot) => void }) {
  const lang = useLanguage(), legends = industryLabels[lang];
  const canvas = useRef<HTMLCanvasElement>(null);
  const rig = useRef<PlanCamera | null>(null);
  const paint = useRef<() => void>(() => undefined);
  const latest = useRef({ picture, choose, locked, lang });
  latest.current = { picture, choose, locked, lang };
  useEffect(() => {
    const surface = canvas.current, ctx = surface?.getContext('2d');
    if (!surface || !ctx) return;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const at = rig.current;
      if (!at) return;
      const { picture, lang } = latest.current, dense = surface.width / at.width;
      ctx.setTransform(dense, 0, 0, dense, 0, 0);
      paintChart(ctx, at, picture, (n) => n.toLocaleString(localeFor(lang), { maximumFractionDigits: 2 }));
    };
    paint.current = () => { frame ||= requestAnimationFrame(draw); };
    const fit = () => {
      const width = surface.clientWidth, height = surface.clientHeight;
      if (!width || !height) return;
      const dense = Math.max(2 * pictureShare(), pictureDensity(Infinity));
      surface.width = Math.round(width * dense);
      surface.height = Math.round(height * dense);
      if (rig.current) rig.current.resize(width, height, 1);
      else rig.current = chartRig(latest.current.picture.yard, width, height);
      paint.current();
    };
    const pick = (x: number, y: number) => {
      const { choose, locked } = latest.current;
      if (rig.current && !locked) choose(placeAt(rig.current, x, y));
    };
    fit();
    if (!rig.current) return;
    // Registered before the shared gestures, which leave a handled key alone.
    const key = (event: KeyboardEvent) => {
      const at = rig.current;
      if (!at || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key === 'Enter' || event.key === ' ') pick(at.width / 2, at.height / 2);
      else if (!steerRig(at, event.key, event.shiftKey) && !/^[qe]$/i.test(event.key)) return;
      event.preventDefault();
      paint.current();
    };
    surface.addEventListener('keydown', key);
    const release = rig.current.attach(surface, () => { rig.current?.set({ yaw: 0 }); paint.current(); }, { select: pick });
    const watch = new ResizeObserver(fit);
    watch.observe(surface);
    return () => {
      watch.disconnect();
      release();
      surface.removeEventListener('keydown', key);
      cancelAnimationFrame(frame);
    };
  }, []);
  useEffect(() => paint.current());
  const steer = (move: (at: PlanCamera) => void) => () => {
    if (rig.current) move(rig.current);
    paint.current();
  };
  const keys = [
    [bridgeLabels[lang].zoomOut, Minus, steer((at) => at.magnify(1 / 1.6))],
    [bridgeLabels[lang].zoomIn, Plus, steer((at) => at.magnify(1.6))],
    [legends.centerHere, LocateFixed, steer((at) => at.reset())],
    [legends.showSight, Maximize, steer((at) => frameSight(at, picture.yard, picture.sight ?? []))],
  ] as const;
  return (
    <div className="place-chart">
      <canvas ref={canvas} tabIndex={0} role="application" aria-label={label ?? legends.placeChart} />
      <Crosshair size={30} className="place-chart__sight" aria-hidden />
      {/* The desk announces it below, often out of view on a small screen. */}
      {why && <p className="place-chart__why" aria-hidden>{why}</p>}
      <div className="place-chart__keys" role="group" aria-label={legends.chartView}>
        {keys.map(([label, Icon, press]) => (
          <button key={label} type="button" className="project-btn" aria-label={label} title={label} onClick={press}>
            <Icon size={18} aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}
