/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§5, 14.40, 14.81 | docs/MANUAL_PLAN.md §§5, 10.19 */
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { colonyLabels } from '../i18n/colonyLabels';
import { useLanguage } from '../i18n/session';
import { motionSignal } from '../access/motionSignal';

interface Extent {
  readonly top: number;
  readonly bottom: number;
}
export interface Unseen {
  readonly above: number;
  readonly below: number;
}

/** Browsers place rows on fractions of a pixel, and a snapped list keeps its padding. */
const SLACK = 4;

/** Rows a player cannot read in full, on each side of the window of the list. */
export function unseenRows(rows: readonly Extent[], view: Extent): Unseen {
  let above = 0, below = 0;
  for (const row of rows) {
    if (row.bottom > view.bottom + SLACK) below++;
    else if (row.top < view.top - SLACK) above++;
  }
  return { above, below };
}

/** One key: down while works remain below, back to the first one at the end. */
export function WorksCue({ unseen, onPress }: { unseen: Unseen; onPress: () => void }) {
  const legends = colonyLabels[useLanguage()];
  const { above, below } = unseen;
  if (above + below === 0) return null;
  const Arrow = below ? ChevronDown : ChevronUp;
  return (
    <button type="button" className="planet-active-works__more" onClick={onPress}>
      <Arrow size={13} aria-hidden />
      {below ? legends.worksBelow(below) : legends.worksAbove(above)}
    </button>
  );
}

/** The list keeps its height on the map and says how many works it hides. */
export function WorksList({ children }: { children: ReactNode }) {
  const list = useRef<HTMLDivElement>(null);
  const [unseen, setUnseen] = useState<Unseen>({ above: 0, below: 0 });

  const measure = () => {
    const box = list.current;
    if (!box) return;
    const next = unseenRows(
      [...box.children].map((row) => row.getBoundingClientRect()),
      box.getBoundingClientRect(),
    );
    setUnseen((now) => (now.above === next.above && now.below === next.below ? now : next));
  };
  // Works start, finish and change height with every reading of the colony. The
  // window keeps its own height, so the rows are watched as well.
  useLayoutEffect(() => {
    measure();
    const watch = new ResizeObserver(measure);
    for (const box of [list.current!, ...list.current!.children]) watch.observe(box);
    return () => watch.disconnect();
  });

  const turn = () => {
    const box = list.current;
    if (!box) return;
    // @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137
    const still = motionSignal().matches;
    box.scrollTo({
      // Keep the last readable row in sight as a landmark.
      top: unseen.below ? box.scrollTop + box.clientHeight * 0.8 : 0,
      behavior: still ? 'auto' : 'smooth',
    });
  };
  return (
    <>
      <div className="planet-active-works__list" ref={list} onScroll={measure}>
        {children}
      </div>
      <WorksCue unseen={unseen} onPress={turn} />
    </>
  );
}
