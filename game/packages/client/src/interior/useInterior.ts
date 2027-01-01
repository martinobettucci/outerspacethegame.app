/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { useEffect, useMemo, useState } from 'react';
import { firstControl, unfold } from '../components/panel/unfold';
import type { Desk } from './roomPlan';

/** An order to the building panel, sent by an object of the room. The number
 * tells two equal orders apart. */
export interface DeskRequest {
  n: number;
  desk: Desk;
  item?: string;
  vehicle?: string;
}
/** What the building panel receives. */
export interface PanelInterior {
  inside: boolean;
  request: DeskRequest | null;
  enter: () => void;
  leave: () => void;
  /** The player opens the reserve from the panel: no object comes first. */
  forget: () => void;
}
/** Below this width the room and the panel do not fit side by side. */
const narrow = '(max-width: 980px), (max-height: 560px)';

/** One room at a time: the building selected on the colony, once entered.
 * Another selection, or none, leaves the room. */
export function useInterior(selected: string | null) {
  const [entered, setEntered] = useState<string | null>(null);
  const [folded, fold] = useState(false);
  const [request, ask] = useState<DeskRequest | null>(null);
  const open = !!entered && entered === selected;
  useEffect(() => {
    if (entered && entered !== selected) setEntered(null);
    ask(null);
  }, [entered, selected]);
  return useMemo(() => {
    const enter = () => {
      fold(window.matchMedia?.(narrow).matches ?? false);
      setEntered(selected);
    };
    const leave = () => {
      setEntered(null);
      // The panel may have been read down to its end: the key comes back in view.
      requestAnimationFrame(() => {
        const key = document.querySelector<HTMLElement>('.ls-building-panel [data-room-key]');
        key?.focus({ preventScroll: true });
        key?.scrollIntoView({ block: 'center', behavior: 'instant' });
      });
    };
    const panel: PanelInterior = { inside: open, request, enter, leave, forget: () => ask(null) };
    return {
      open,
      folded: open && folded,
      fold,
      leave,
      /** Leave without taking the keyboard: the caller sends it elsewhere. */
      quit: () => setEntered(null),
      panel,
      order(desk: Desk, item?: string, vehicle?: string) {
        // The reserve opens in its own window. The other desks are in the panel.
        if (desk !== 'store') fold(false);
        ask((last) => ({ n: (last?.n ?? 0) + 1, desk, item, vehicle }));
      },
    };
  }, [open, folded, request, selected]);
}

const places: Record<Exclude<Desk, 'store'>, string> = {
  landing: '[data-room-desk=landing]',
  press: '[data-room-desk=press]',
  shift: '[data-room-desk=shift]',
  scale: '.storage-curve',
  power: '[data-use-target="power"]',
  guard: '[data-use-target="repair"]',
  stand: '[data-block="works"]',
  level: '[data-room-desk=level]:enabled',
  recipe: '[data-room-desk=recipe]',
  pace: '[data-room-desk=pace]',
  seam: '[data-room-desk=recipe]',
  well: '[data-room-desk=recipe]',
  winder: '[data-room-desk=pace]',
  flow: '[data-room-desk=pace]',
  spires: '[data-room-desk=recipe]',
  beams: '[data-room-desk=pace]',
  control: '[data-room-desk=pace]',
  furnace: '[data-room-desk=recipe]',
  // The order itself, with the key that stops it.
  burner: '.burn-account',
  line: '[data-use-target^="line:"]',
  add: '[data-use-target="line-add"]',
  column: '[data-room-desk=recipe]',
  banks: '[data-room-desk=recipe]',
  reactor: '[data-room-desk=recipe]',
  bench: '[data-use-target^="make:"]',
  forged: '[data-room-desk=forged]',
  recycle: '[data-room-desk=recycle]',
  // The panel has put the slot of the counter in this block already.
  slot: '[data-use-target="market"]',
  pool: '[data-use-target="pool"]',
  // The starts of the day, with the key of the chart.
  probes: '[data-block="probes"]',
  // The key of the change is shut until another engine is chosen: the choice comes first.
  engine: '[data-use-target="recipe"]',
  // The orders of a yard, with the hulls under way.
  slip: '[data-use-target="hull"]',
  works: '[data-block=works]',
  post: '[data-block=post]',
  garrison: '[data-block=garrison]',
  integrity: '[data-block=integrity]',
};
/** Unfolds the block that holds these controls, brings it under the eyes and
 * gives the keyboard to its first control. `item` tells one line of a farm, or one accessory, from the others. */
export function showDesk(panel: HTMLElement | null, desk: Exclude<Desk, 'store'>, item?: string) {
  const section = panel?.querySelector<HTMLElement>(item && (desk === 'line' || desk === 'bench') ? `[data-use-target="${desk === 'line' ? 'line' : 'make'}:${item}"]` : places[desk]);
  if (!section) return false;
  unfold(section);
  section.scrollIntoView({ block: 'start', behavior: 'instant' });
  // A vacant post can have a folded list. Aim for its disclosure instead
  // of a hidden appointment button. A read-only block keeps its summary.
  const target = desk === 'post' ? section.querySelector<HTMLElement>('.building-post details > summary')
    : desk === 'bench' && item && section.matches('article') ? section.querySelector<HTMLElement>('[data-study]:not(:disabled), [data-use-key]:not(:disabled)')
    : null;
  const control = target ?? firstControl(section) ?? section.querySelector<HTMLElement>('summary') ?? section.closest('details')?.querySelector<HTMLElement>('summary');
  // During works the power reading can stand alone, with no switch.
  // A long account on a short screen can leave the key below the fold.
  if (control && control !== section && (target || ['post', 'works', 'garrison', 'integrity', 'power', 'guard', 'stand'].includes(desk)))
    control.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  control?.focus({ preventScroll: true });
  return true;
}
