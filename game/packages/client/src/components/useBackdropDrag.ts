/** @spec docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8/9/21 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/DAT.md §14.80 | docs/MANUAL_PLAN.md §10.78 */
import { useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import type { CourseSight } from '../scenes/courseSight';

/** Outside the sheet, a drag moves the chart and a click goes back. */
export function useBackdropDrag(sight: CourseSight | undefined, dismiss: () => void) {
  const grab = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const [held, hold] = useState(false);
  const own = (e: PointerEvent<HTMLElement>) => grab.current?.id === e.pointerId;
  return {
    'data-held': held || undefined,
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.target !== e.currentTarget || e.button !== 0 || !e.isPrimary) return;
      grab.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const g = grab.current;
      if (!g || !own(e)) return;
      const dx = e.clientX - g.x,
        dy = e.clientY - g.y;
      if (!g.moved && Math.hypot(dx, dy) < 4) return;
      grab.current = { ...g, x: e.clientX, y: e.clientY, moved: true };
      hold(true);
      sight?.pan(dx, dy);
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      if (!own(e)) return;
      const click = !grab.current?.moved;
      grab.current = null;
      hold(false);
      if (click) dismiss();
    },
    onPointerCancel() {
      grab.current = null;
      hold(false);
    },
    onWheel(e: WheelEvent<HTMLElement>) {
      if (e.target !== e.currentTarget || !e.deltaY || e.ctrlKey || e.metaKey) return;
      sight?.magnify(e.deltaY < 0 ? 1.16 : 1 / 1.16, e.clientX, e.clientY);
    },
  };
}
