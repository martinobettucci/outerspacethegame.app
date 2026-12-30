/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
import { Moon } from 'lucide-react';
import type { StandbyLack } from '@atg/shared';
import { formatPeople } from '../i18n/displayUnits';
import { needsLabels } from '../i18n/needsLabels';
import { resourceName, type Language } from '../i18n/terms';
import { workLabels } from '../i18n/workLabels';
import { ResourceIcon } from './InventoryVisuals';
import './standby.css';

export function Standby({ count, lang, whole }: { count: number; lang: Language; whole?: boolean }) {
  const number = formatPeople(lang, count, 3);
  const title = workLabels[lang].asleep(number);
  return <span data-standby="" className="crew-standby" role="img" aria-label={title} title={title}>
    <Moon size={14} aria-hidden />{!whole && number}
  </span>;
}

export const supplyName = (lang: Language, good: StandbyLack, living: boolean) =>
  good === 'water' && !living ? needsLabels[lang].coolant : resourceName(lang, good);

export function CrewSupplies({ lacks, living, lang }: { lacks: StandbyLack[]; living: boolean; lang: Language }) {
  return <span className="crew-supplies">{lacks.map(good => <span key={good}>
    <ResourceIcon resource={good} size={18} decorative />{supplyName(lang, good, living)}
  </span>)}</span>;
}
