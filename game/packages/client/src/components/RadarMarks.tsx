/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Diamond, X } from 'lucide-react';
import type { Language, ShipContact } from '@atg/shared';
import { radarLabels, radarLines } from '../i18n/radarLabels';
import { journalPosition } from '../i18n/probeJournal';
import { chartPanels, type ChartLabel } from '../scenes/three/chartLayout';
import type { PanelRect } from '../scenes/three/placeBadges';
import { joinFixes, placeRadar, TOUCH } from '../scenes/three/radarBerths';
import { useReducedMotion } from '../access/useReducedMotion';
import './radar.css';

type Point = { x: number; y: number };
type Position = Point & { id: string };
type Chart = { width: number; height: number; project: (x: number, y: number) => Point };
type Props = {
  rows: ShipContact[]; lang: Language; select: (ids: string[]) => void;
};
const screenBox = (p: Point, r: number) => ({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r });

/** Animate the short interval between two authorised samples. The index
 * and the card always use the latest reading, including during motion. */
function useFixes(rows: ShipContact[]) {
  const reduced = useReducedMotion();
  const prior = useRef<Position[]>([]);
  const [motion, setMotion] = useState<{ to: ShipContact[]; from: Position[]; t: number }>();
  useLayoutEffect(() => {
    const from = prior.current;
    prior.current = rows.map(({ id, x, y }) => ({ id, x, y }));
    const points = new Map(from.map(r => [r.id, r]));
    const moved = rows.some(r => {
      const p = points.get(r.id);
      return p && (p.x !== r.x || p.y !== r.y);
    });
    if (!moved || reduced) {
      setMotion(undefined);
      return;
    }
    const start = performance.now();
    let frame: number;
    function advance(at: number) {
      const t = (at - start) / 4_800;
      if (t >= 1) { setMotion(undefined); return; }
      setMotion({ to: rows, from, t });
      frame = requestAnimationFrame(advance);
    }
    advance(start);
    return () => cancelAnimationFrame(frame);
  }, [rows, reduced]);
  return useMemo(() => {
    const fixes = motion?.to === rows ? joinFixes(rows, motion.from, motion.t) : rows;
    return new Map(fixes.map(({ id, x, y }) => [id, { x, y }]));
  }, [rows, motion]);
}

/** One moving layer. A broadcast keeps its shape and follows the very
 * same interpolation while in range. No second button lies underneath. */
export function RadarMarks({ rows, samples, children, lang, select, selected, mount, rig, labels, marks, plots, aiming }: Props & {
  samples: ShipContact[]; children: (positions: ReadonlyMap<string, Point>) => ReactNode;
  selected: string[]; mount: HTMLElement | null; rig?: Chart;
  labels: ChartLabel[]; marks: Point[]; plots: (Point & { r: number })[]; aiming: boolean;
}) {
  const positions = useFixes(samples);
  const movingBeacons = samples.length > rows.length ? positions : null;
  const [panels, reserve] = useState<PanelRect[]>([]);
  // Measure the chart after layout and when a beacon moves across it.
  useLayoutEffect(() => {
    if (!rows.length || !mount?.parentElement) return;
    const bounds = mount.getBoundingClientRect();
    const obstacles = mount.parentElement.querySelectorAll(
      '.beacon-mark,.beacon-legend,.beacon-card,.galaxy-notice,.fleet-operations,.journal-marks text');
    const next = [...chartPanels(mount), ...Array.from(obstacles, node => {
      const r = node.getBoundingClientRect();
      return { x: r.left - bounds.left, y: r.top - bounds.top, w: r.width, h: r.height };
    })];
    reserve(previous => previous.length === next.length && previous.every((p, i) => {
      const q = next[i]!;
      return p.x === q.x && p.y === q.y && p.w === q.w && p.h === q.h;
    }) ? previous : next);
  }, [mount, labels, rows, selected, aiming, movingBeacons]);
  if (!rig || !rows.length) return children(positions);
  const fixes = rows.map(row => {
    const { x, y } = positions.get(row.id) ?? row;
    return { id: row.id, ...rig.project(x, y) };
  });
  const byId = new Map(rows.map(r => [r.id, r]));
  const boxes = placeRadar(fixes, rig.width, rig.height, [
    ...panels, ...marks.map(p => screenBox(p, 22)), ...plots.map(p => screenBox(p, p.r)),
    ...labels.flatMap(l => [
      { x: l.captionX - l.captionWidth / 2, y: l.y + l.lift, w: l.captionWidth, h: 22 },
      screenBox(l, Math.max(l.radius, 14)),
    ]),
  ]);
  const t = radarLabels[lang];
  return <>
    {children(positions)}
    <svg className="radar-leaders" aria-hidden="true" focusable="false">
      {boxes.map(({ ids, origin, icon }) =>
        Math.hypot(origin.x - icon.x, origin.y - icon.y) > 2 && <g key={ids[0]}>
          <line x1={origin.x} y1={origin.y} x2={icon.x} y2={icon.y} />
          <circle cx={origin.x} cy={origin.y} r={2.5} />
        </g>)}
    </svg>
    {boxes.map(({ ids, x, y, w, h, icon }) => {
      const row = byId.get(ids[0]!)!;
      const group = ids.length > 1;
      const title = group ? t.group(ids.length) : [t.open, row.name, row.ownerName, journalPosition(row, lang)].join(' · ');
      return <button key={row.id} type="button" className="radar-mark" aria-label={title} title={title}
        style={{ left: x, top: y, width: w, height: h }} disabled={aiming}
        aria-pressed={ids.some(id => selected.includes(id))} onClick={() => select(ids)}
        data-left={icon.x - x > TOUCH || undefined}>
        <span aria-hidden><Diamond size={group ? 36 : 24} strokeWidth={1.7} />
          {group ? <b>{ids.length}</b> : <i />}</span>
        {w > TOUCH && <span className="radar-name" aria-hidden><strong>{row.name}</strong><small>{row.ownerName}</small></span>}
      </button>;
    })}
  </>;
}

export function RadarCard({ rows, lang, select, close, defend }: Props & {
  close: () => void; defend: (id: string) => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const t = radarLabels[lang];
  const row = rows[0], single = rows.length === 1;
  useEffect(() => { button.current?.focus({ preventScroll: true }); }, [single]);
  if (!row) return null;
  const title = single ? row.name : t.group(rows.length);
  return <aside className="galaxy-panel galaxy-panel--body radar-card" aria-label={title}
    onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
    <header>
      <Diamond size={18} aria-hidden /><h2>{title}</h2>
      <button ref={button} className="chart-close" type="button" aria-label={t.close} onClick={close}>
        <X size={16} aria-hidden />
      </button>
    </header>
    {single ? <>
      <dl>{radarLines(row, lang).map(([name, value]) => <Fragment key={name}>
        <dt>{name}</dt><dd>{value}</dd>
      </Fragment>)}</dl>
      <button type="button" className="watch-key" onClick={() => defend(row.id)}>
        {t.defense}<ArrowRight size={16} aria-hidden />
      </button>
    </> : rows.map(r => <button key={r.id} type="button" className="watch-key radar-choice"
      onClick={() => select([r.id])}>
      <strong>{r.name} · {r.ownerName}</strong><small>{journalPosition(r, lang)}</small>
    </button>)}
  </aside>;
}
