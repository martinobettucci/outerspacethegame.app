/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** The camera console of a scene: the colony, a room, the galaxy chart. On a
 * low screen, a panel that shares its column folds it to one bar; the line
 * opens it again until that panel closes. The keyboard keys of the camera and
 * the gestures on the picture do not depend on it. */
import { forwardRef, useLayoutEffect, useRef, useState, type HTMLAttributes } from 'react';
import { useLowScreen } from '../hooks/useLowScreen';
import './foldingConsole.css';

export const FoldingConsole = forwardRef<HTMLDivElement, {
  /** What the open panel is about, `null` while no panel shares the column. */
  panel: string | null;
  title: string;
  magnification: string;
  /** The console writes its title above its keys. */
  heading?: boolean;
} & Omit<HTMLAttributes<HTMLDivElement>, 'title'>>(function FoldingConsole(
  { panel, title, magnification, heading, children, ...box }, ref,
) {
  const low = useLowScreen();
  // Opened by hand for one panel: another panel folds it again.
  const [opened, open] = useState<string | null>(null);
  if (opened !== null && opened !== panel) open(null);
  const foldable = low && panel !== null;
  const folded = foldable && opened !== panel;

  const line = useRef<HTMLButtonElement>(null), keys = useRef<HTMLDivElement>(null);
  // A hidden control drops the focus on the page: it goes to what took its place.
  useLayoutEffect(() => {
    const at = document.activeElement;
    if (folded && at && keys.current?.contains(at)) line.current?.focus({ preventScroll: true });
    else if (!foldable && at === line.current) keys.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [folded, foldable]);

  return (
    <div {...box} ref={ref} data-fold={foldable ? (folded ? 'closed' : 'open') : undefined}>
      <button ref={line} type="button" className="console-line" hidden={!foldable}
        aria-expanded={!folded} onClick={() => open(folded ? panel : null)}>
        <span className="console-line__name">{title}</span>
        {folded && <b className="console-line__figure">{magnification}</b>}
      </button>
      {heading && !foldable && <span className="surface-code">{title}</span>}
      <div ref={keys} className="console-body" hidden={folded}>{children}</div>
    </div>
  );
});
