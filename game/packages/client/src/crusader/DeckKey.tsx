/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { useEffect, useRef } from 'react';
import { ArrowUpRight, Ship } from 'lucide-react';
import { deckLabels } from '../i18n/deckLabels';
import { useLanguage } from '../i18n/session';
import './decks.css';

export function DeckKey({ open, returning }: { open: () => void; returning?: boolean }) {
  const key = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (returning) key.current?.focus(); }, [returning]);
  return <button type="button" className="upper-key chart-key" ref={key} aria-haspopup="dialog" onClick={open}>
    <Ship size={17} aria-hidden />{deckLabels[useLanguage()].title}<ArrowUpRight size={16} aria-hidden />
  </button>;
}
