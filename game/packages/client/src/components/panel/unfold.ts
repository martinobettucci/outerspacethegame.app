/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** The way to a control that a closed block hides: open its block, then every block around it. */
export function unfold(place: Element) {
  for (let fold = place.closest('details'); fold; fold = fold.parentElement?.closest('details') ?? null) fold.open = true;
}

/** The first thing that the captain can set there. The help mark is not an order. */
export function firstControl(place: Element): HTMLElement | null {
  if (place.matches('button, select, input, [tabindex]')) return place as HTMLElement;
  return [...place.querySelectorAll<HTMLElement>('select, input, button')]
    .find((control) => !control.matches(':disabled') && !control.matches('.ls-help-mark')) ?? null;
}
