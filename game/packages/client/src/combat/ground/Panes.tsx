/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
import { useEffect, useRef, type ReactNode } from 'react';
import { RadioTower } from 'lucide-react';
import { HelpMark } from '../../codex/help';
import { useGroundText } from './Readings';

/** Remount only on an explicit subject change. A new hour keeps both
 * scrollers and the current position in the entry. */
export function Panes({ title,label,children,orders }: {
  title:string; label:string; children:ReactNode; orders:ReactNode;
}) {
  const { t } = useGroundText();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({preventScroll:true}); },[]);
  return <>
    <section className="def-lane def-cockpit" aria-label={t.reading}>
      <div className="def-head gd-heading">
        <div><span className="def-kicker">{label}</span>
          <h2 tabIndex={-1} ref={heading}>{title}</h2></div>
        <HelpMark topic="ground"/>
      </div>
      {children}
    </section>
    <section className="def-lane def-right" aria-label={t.command}>
      <h2 className="def-kicker"><RadioTower aria-hidden size={17}/>{t.command}</h2>
      {orders}
    </section>
  </>;
}
