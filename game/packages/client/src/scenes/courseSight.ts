/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O1-67 | docs/BACKLOG.md#O1-75 | docs/DESIGN_SYSTEM_APP.md §14.96, §14.100 */
/** @spec docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8/9/21 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/DAT.md §14.80 | docs/MANUAL_PLAN.md §10.78 */
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { motionSignal } from '../access/motionSignal';
import type { GalaxyBody, ShipView } from '../api';
import type { PlanView } from './three/orbit';
import { cartographicRadius } from './three/celestials';
import { shipReach } from './three/chartTraffic';
import { chartZoom, interpolatedShip } from './three/chartLayout';
import { between, frameCourse, type OpenGlass, type PlannedCourse, type Spot } from './three/courseLine';
import type { createChart } from './three/orrery';
import type { DebrisFamily } from './debrisField';

type Chart = Pick<ReturnType<typeof createChart>, 'rig' | 'view' | 'plan' | 'portrait' | 'wreckPortrait'>;
/** Handles the review sheet uses on the chart behind it. */
export interface CourseSight {
  /** Paint a contact as the chart shows it. False when this display has no globe. */
  portrait: (body: GalaxyBody, canvas: HTMLCanvasElement) => boolean;
  /** The same for a debris field. */
  wreckPortrait: (field: { id: string; family: DebrisFamily; amountT: number; containers?: boolean }, canvas: HTMLCanvasElement) => boolean;
  pan: (dx: number, dy: number) => void;
  magnify: (factor: number, clientX: number, clientY: number) => void;
}

const GLIDE_MS = 520;
/** Under this width the sheet needs the whole screen. */
export const SIDE_SHEET_PX = 1000;
/** A course can be longer than the ordinary chart shows. */
const FARTHEST = 0.002;

/** Room for a globe, the ring around it and its name plate. */
export const destinationReach = (body: GalaxyBody | undefined) =>
  body && ((scale: number) => cartographicRadius(body) * scale + 42);
/** The hull on the chart. Inside the globe of a world or a sun, docked there
 * or merely stopped close to it, it is drawn beside that globe. */
export function courseStart(ship: ShipView, bodies: readonly GalaxyBody[], at: number): Spot {
  const spot = interpolatedShip(ship, at);
  const host = ship.mission
    ? undefined
    : bodies.find((b) => b.id === (ship.dockedBodyId ?? ship.hoverBodyId)) ??
      bodies.find((b) => Math.hypot(b.x - spot.x, b.y - spot.y) <= cartographicRadius(b));
  return { ...spot, reach: shipReach(ship, host) };
}

type Box = Pick<DOMRect, 'left' | 'top' | 'bottom' | 'width' | 'height'>;
/** Glass left open beside the review sheet, between the reading at the top
 * and the zoom desk at the bottom. */
export function openGlass(chart: Box, sheet: Box | undefined, screen: number, above?: Box, below?: Box): OpenGlass {
  const whole = { left: 0, top: 0, right: chart.width, bottom: chart.height };
  if (!sheet || screen < SIDE_SHEET_PX) return whole;
  const top = above?.height ? above.bottom - chart.top : 0,
    bottom = below?.height ? below.top - chart.top : chart.height;
  return {
    left: 0,
    right: Math.min(chart.width, Math.max(160, sheet.left - chart.left)),
    ...(bottom - top >= 160 ? { top, bottom } : { top: 0, bottom: chart.height }),
  };
}

/** Show the ship, the course and its end together while the review is open.
 * The player's own framing returns when it closes, unless the player moved
 * the chart meanwhile: a hand always wins over the automatic view. */
export function useCourseSight(
  chartRef: RefObject<Chart | null>,
  mount: RefObject<HTMLElement | null>,
  target: (Spot & { id?: string }) | null,
  reach: Spot['reach'],
  from: () => Spot,
  display: unknown,
): CourseSight {
  const start = useRef(from);
  start.current = from;
  const size = useRef(reach);
  size.current = reach;
  const kept = useRef<PlanView | null>(null);
  const moved = useRef(false);
  const stop = useRef(() => {});
  const open = !!target;

  useEffect(() => {
    if (!open) return;
    return () => {
      const chart = chartRef.current,
        pose = kept.current;
      kept.current = null;
      stop.current();
      if (!chart) return;
      chart.rig.minZoom = chartZoom.minZoom;
      chart.view(moved.current ? chart.rig.view : (pose ?? chart.rig.view));
    };
  }, [open, chartRef]);

  const { x, y, id } = target ?? {};
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || x === undefined || y === undefined) return;
    const plan: PlannedCourse = { from: () => start.current(), to: { x, y }, id };
    if (!kept.current) {
      kept.current = { ...chart.rig.view };
      moved.current = false;
    }
    chart.rig.minZoom = FARTHEST;
    chart.plan(plan);
    const frame = (still: boolean) => {
      if (moved.current || !mount.current) return;
      const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
      const glass = openGlass(
        mount.current.getBoundingClientRect(),
        box('.course-slip'),
        window.innerWidth,
        box('.galaxy-scene__readout'),
        box('.galaxy-zoom'),
      );
      const goal = frameCourse(chart.rig, plan.from(), { x, y, reach: size.current }, glass, FARTHEST);
      stop.current();
      if (still || motionSignal().matches) {
        chart.view(goal);
        return;
      }
      const first = { ...chart.rig.view },
        began = performance.now();
      let tick = 0;
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - began) / GLIDE_MS));
        chart.view(between(first, goal, t));
        if (t < 1) tick = requestAnimationFrame(step);
      };
      tick = requestAnimationFrame(step);
      stop.current = () => cancelAnimationFrame(tick);
    };
    frame(false);
    // The chart measures itself first, on the same resize.
    let late = 0;
    const resized = () => {
      cancelAnimationFrame(late);
      late = requestAnimationFrame(() => requestAnimationFrame(() => frame(true)));
    };
    window.addEventListener('resize', resized);
    return () => {
      window.removeEventListener('resize', resized);
      cancelAnimationFrame(late);
      stop.current();
      chart.plan(null);
    };
  }, [x, y, id, display, chartRef, mount]);

  return useMemo(() => {
    const byHand = (act: (chart: Chart) => void) => {
      const chart = chartRef.current;
      if (!chart) return;
      stop.current();
      moved.current = true;
      act(chart);
      chart.view(chart.rig.view);
    };
    return {
      portrait: (body, canvas) => !!chartRef.current?.portrait(body, canvas),
      wreckPortrait: (field, canvas) => !!chartRef.current?.wreckPortrait(field, canvas),
      pan: (dx, dy) => byHand((chart) => chart.rig.pan(dx, dy)),
      magnify: (factor, clientX, clientY) =>
        byHand((chart) => {
          const box = mount.current?.getBoundingClientRect();
          chart.rig.magnify(factor, clientX - (box?.left ?? 0), clientY - (box?.top ?? 0));
        }),
    };
  }, [chartRef, mount]);
}
