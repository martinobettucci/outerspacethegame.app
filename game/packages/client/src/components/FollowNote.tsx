/** @spec docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 | docs/MANUAL_PLAN.md §10.131 */
/** The sentence the chart says when a captain takes or leaves the following of a
 * craft. The live region stays on the chart, so that every sentence is read. */
import { useLayoutEffect, useRef } from 'react';
import { fleetLabels } from '../i18n/fleetLabels';

export interface FollowChange {
  following: boolean;
  name: string;
}
/** The sentence stays this long, in milliseconds. */
export const FOLLOW_NOTE_MS = 4000;

export function FollowNote({ lang, change }: { lang: 'en' | 'fr'; change?: FollowChange }) {
  const box = useRef<HTMLDivElement>(null);
  const labels = fleetLabels[lang];
  // Under the strip of works, whatever its height at the moment.
  useLayoutEffect(() => {
    const note = box.current;
    const strip = note?.parentElement?.querySelector<HTMLElement>('.fleet-operations');
    if (!change || !note) return;
    const place = () => {
      note.style.top = (strip?.isConnected ? strip.offsetTop + strip.offsetHeight + 8 : 12) + 'px';
    };
    place();
    if (!strip) return;
    const watch = new ResizeObserver(place);
    watch.observe(strip);
    return () => watch.disconnect();
  }, [change]);
  return (
    <div ref={box} className="chart-follow-note" aria-live="polite">
      {change && <p role="status">{change.following ? labels.chartFollows(change.name) : labels.chartStays}</p>}
    </div>
  );
}
