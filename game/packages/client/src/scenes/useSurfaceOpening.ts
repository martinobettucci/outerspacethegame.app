/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { focusCrew } from '../components/teamWatch';

/** A plan or a register entry can be below the picture. The recipe picker
 * gives focus back to its plan in a passive cleanup. Wait for that handoff
 * before showing the plots, without moving the colony camera. */
export function useSurfaceOpening(plan: string | null, building: string | null) {
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = scene.current;
    if (!root || (!plan && !building) || root.scrollHeight <= root.clientHeight) return;
    if (plan && root.querySelector('.ls-card-dock')?.contains(document.activeElement)) {
      root.querySelector<HTMLElement>('.planet-canvas canvas, .surface-fallback button')?.focus({ preventScroll: true });
    }
    root.scrollTop = 0;
  }, [plan, building]);
  return scene;
}

/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 */
/** An alert opens its building and puts the cursor in the crew field. The panel
 * first takes the focus for its close key, twice in development mode, so the
 * field takes it on the next frame, when the opening has settled. */
export function useCrewRequest(scene: RefObject<Element>, building: string | null) {
  const [asked, ask] = useState<string | null>(null);
  useEffect(() => {
    if (!asked || building !== asked) return;
    ask(null);
    requestAnimationFrame(() => focusCrew(scene.current));
  }, [asked, building, scene]);
  return ask;
}
