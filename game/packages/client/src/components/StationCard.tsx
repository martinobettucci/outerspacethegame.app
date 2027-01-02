/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§14, 17 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { ShipView } from '../api';
import { signCraft, type ColonyCraft } from '../scenes/colonyCraft';
import { whereLabels } from '../i18n/whereLabels';
import { CraftRoster } from './CraftRoster';

/** What one port or the warehouse holds, opened from its sign. */
export function StationCard({
  craft,
  buildingId,
  code,
  lang,
  command,
  close,
}: {
  craft: ColonyCraft;
  buildingId: string;
  code: string;
  lang: 'en' | 'fr';
  command: (ship: ShipView) => void;
  close: () => void;
}) {
  const words = whereLabels[lang];
  const card = useRef<HTMLElement>(null);
  useEffect(() => card.current?.focus({ preventScroll: true }), []);
  const group = signCraft(craft, buildingId);
  const load = craft.loads.find((l) => l.portId === buildingId);
  const port = craft.ports.find((p) => p.id === buildingId);
  const visitors = craft.plan.berths.filter((b) => b.portId === buildingId && b.guest?.visitor).length;
  const title = (load ? words.port : words.store) + (code ? ' ' + code : '');
  return (
    <aside
      ref={card}
      tabIndex={-1}
      className="station-card"
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button type="button" className="station-card__close" aria-label={words.close} onClick={close}>
          <X size={16} aria-hidden />
        </button>
      </header>
      {load && (
        <p className="station-card__gauge">
          {words.berths} <b>{load.taken + ' / ' + load.berths}</b>
        </p>
      )}
      {port && !port.open && <p>{words.closed}</p>}
      {!!load?.overflow && <p data-tone="warm">{words.over(load.overflow)}</p>}
      {visitors > 0 && <p>{words.visitors(visitors)}</p>}
      {group.craft.length ? (
        <CraftRoster groups={[group]} lang={lang} onSelect={command} />
      ) : (
        <p>{words.noneOfYours}</p>
      )}
    </aside>
  );
}
